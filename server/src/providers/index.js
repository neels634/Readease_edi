/**
 * Provider abstraction. Every provider implements:
 *   name, model
 *   generate({ system, messages, maxTokens, schema? }) -> { text, json? }
 *   describeImage({ system, imageUrl, prompt }) -> { text }
 * Add a provider by creating a module here and registering it below; the
 * extension and prompts never change.
 */
import { createAnthropicProvider } from './anthropic.js';

const REGISTRY = {
  anthropic: createAnthropicProvider,
};

export function createProvider(name = process.env.READFLOW_AI_PROVIDER || 'anthropic') {
  const factory = REGISTRY[name];
  if (!factory) throw new Error(`Unknown AI provider "${name}". Available: ${Object.keys(REGISTRY).join(', ')}`);
  return factory();
}
