/**
 * Claude provider (Anthropic API) using the official SDK.
 * Credentials come from the server environment only (ANTHROPIC_API_KEY or an
 * `ant auth login` profile); they are never sent to the extension.
 */
import Anthropic from '@anthropic-ai/sdk';

export class ProviderError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

export const NO_CREDENTIALS = 'The AI server has no Claude credentials. Put ANTHROPIC_API_KEY=... in server/.env (or run `ant auth login`) and restart the server.';

export function createAnthropicProvider() {
  const client = new Anthropic({ maxRetries: 2, timeout: 55_000 });
  const model = process.env.READEASE_MODEL || 'claude-opus-5-5';
  const effort = process.env.READEASE_EFFORT || 'low'; // reading help is latency-sensitive

  async function call(params) {
    let res;
    try {
      res = await client.beta.messages.create({
        model,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default', // re-run on a fallback model if a safety classifier declines
        output_config: { effort, ...(params.output_config || {}) },
        max_tokens: params.max_tokens,
        system: params.system,
        messages: params.messages,
      });
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) throw new ProviderError('The AI server is not configured with a valid API key.', 503);
      if (err instanceof Anthropic.RateLimitError) throw new ProviderError('The AI service is busy. Please try again in a moment.', 429);
      if (err instanceof Anthropic.BadRequestError) throw new ProviderError('The AI service could not process this text.', 400);
      if (err instanceof Anthropic.APIConnectionError) throw new ProviderError('The AI server could not reach the AI provider.', 502);
      if (err instanceof Anthropic.APIError) throw new ProviderError(`AI provider error (${err.status ?? 'unknown'}).`, 502);
      // No key or sign-in at all: the SDK throws a plain Error before any request is sent.
      if (/authentication method/i.test(err?.message || '')) throw new ProviderError(NO_CREDENTIALS, 503);
      throw err;
    }
    if (res.stop_reason === 'refusal') throw new ProviderError('The AI declined to answer this text.', 422);
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    return { text, truncated: res.stop_reason === 'max_tokens' };
  }

  return {
    name: 'anthropic',
    model,
    async generate({ system, messages, maxTokens = 4000, schema }) {
      const out = await call({
        system,
        messages,
        max_tokens: maxTokens,
        output_config: schema ? { format: { type: 'json_schema', schema } } : undefined,
      });
      if (schema) {
        try {
          return { text: out.text, json: JSON.parse(out.text) };
        } catch {
          throw new ProviderError('The AI returned an incomplete diagram. Please try again.', 502);
        }
      }
      return out;
    },
    async describeImage({ system, imageUrl, prompt }) {
      return call({
        system,
        max_tokens: 1500,
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'url', url: imageUrl } }, { type: 'text', text: prompt }] }],
      });
    },
  };
}
