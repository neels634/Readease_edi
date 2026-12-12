/**
 * Google Gemini provider (Generative Language REST API, no extra dependency).
 * The key comes from the server environment only (GEMINI_API_KEY, usually set
 * in server/.env); it is never sent to the extension or committed to git.
 */
import { ProviderError } from './anthropic.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function createGeminiProvider() {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.READEASE_MODEL || 'gemini-flash-latest';

  async function call({ system, contents, maxTokens, json }) {
    if (!key) throw new ProviderError('The AI server has no GEMINI_API_KEY. Add it to server/.env and restart.', 503);
    let res;
    try {
      res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(55_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
        }),
      });
    } catch {
      throw new ProviderError('The AI server could not reach the AI provider.', 502);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 400 && /api key/i.test(data?.error?.message || '')) throw new ProviderError('The Gemini API key is not valid.', 503);
      if (res.status === 401 || res.status === 403) throw new ProviderError('The Gemini API key is not valid or not allowed to use this model.', 503);
      if (res.status === 429) throw new ProviderError('The AI service is busy. Please try again in a moment.', 429);
      if (res.status === 404) throw new ProviderError(`The Gemini model "${model}" is not available to this key (${(data?.error?.message || 'not found').slice(0, 160)}). Set READEASE_MODEL in server/.env.`, 502);
      if (res.status === 400) throw new ProviderError('The AI service could not process this text.', 400);
      throw new ProviderError(`AI provider error (${res.status}).`, 502);
    }
    if (data.promptFeedback?.blockReason) throw new ProviderError('The AI declined to answer this text.', 422);
    const cand = data.candidates?.[0];
    if (!cand) throw new ProviderError('The AI returned no answer. Please try again.', 502);
    if (cand.finishReason === 'SAFETY' || cand.finishReason === 'PROHIBITED_CONTENT') throw new ProviderError('The AI declined to answer this text.', 422);
    const text = (cand.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
    return { text, truncated: cand.finishReason === 'MAX_TOKENS' };
  }

  const toContents = (messages) => messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));

  return {
    name: 'gemini',
    model,
    async generate({ system, messages, maxTokens = 4000, schema }) {
      if (!schema) return call({ system, contents: toContents(messages), maxTokens });
      const sys = `${system}\n\nReply with only a JSON object that matches this JSON Schema:\n${JSON.stringify(schema)}`;
      const out = await call({ system: sys, contents: toContents(messages), maxTokens, json: true });
      try {
        return { text: out.text, json: JSON.parse(out.text.replace(/^```(?:json)?\s*|\s*```$/g, '')) };
      } catch {
        throw new ProviderError('The AI returned an incomplete diagram. Please try again.', 502);
      }
    },
    async describeImage({ system, imageUrl, prompt }) {
      let img;
      try {
        img = await fetch(imageUrl, { signal: AbortSignal.timeout(15_000), redirect: 'follow' });
      } catch {
        throw new ProviderError('Could not download the image.', 502);
      }
      const mimeType = (img.headers.get('content-type') || '').split(';')[0];
      if (!img.ok || !mimeType.startsWith('image/')) throw new ProviderError('Could not download the image.', 502);
      const buf = Buffer.from(await img.arrayBuffer());
      if (buf.length > MAX_IMAGE_BYTES) throw new ProviderError('The image is too large to describe.', 413);
      return call({
        system,
        maxTokens: 1500,
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data: buf.toString('base64') } }, { text: prompt }] }],
      });
    },
  };
}
