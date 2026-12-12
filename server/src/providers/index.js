/**
 * Provider abstraction. Every provider implements:
 *   name, model
 *   generate({ system, messages, maxTokens, schema? }) -> { text, json? }
 *   describeImage({ system, imageUrl, prompt }) -> { text }
 * Add a provider by creating a module here and registering it below; the
 * extension and prompts never change.
 */
import { createAnthropicProvider } from './anthropic.js';
import { createGeminiProvider } from './gemini.js';

const REGISTRY = {
  anthropic: createAnthropicProvider,
  gemini: createGeminiProvider,
};

// Default: Gemini when only a Gemini key is configured, otherwise Claude.
const defaultName = () => process.env.READEASE_AI_PROVIDER || (process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY ? 'gemini' : 'anthropic');

export function createProvider(name = defaultName()) {
  const factory = REGISTRY[name];
  if (!factory) throw new Error(`Unknown AI provider "${name}". Available: ${Object.keys(REGISTRY).join(', ')}`);
  return factory();
}
