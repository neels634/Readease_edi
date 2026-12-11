/**
 * READFLOW AI server.
 *   ANTHROPIC_API_KEY=... node src/index.js        (or sign in with `ant auth login`)
 * Environment:
 *   PORT (8787) · HOST (127.0.0.1) · READFLOW_AI_PROVIDER (anthropic)
 *   READFLOW_MODEL (claude-opus-5-5) · READFLOW_EFFORT (low)
 *   READFLOW_ALLOWED_EXTENSION_IDS (comma-separated; empty = any extension)
 *   READFLOW_RATE_LIMIT (requests per minute per IP, 30)
 */
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { createProvider } from './providers/index.js';

const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';
const provider = createProvider();
const handler = createApp({
  provider,
  allowedExtensionIds: (process.env.READFLOW_ALLOWED_EXTENSION_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
  rateLimit: Number(process.env.READFLOW_RATE_LIMIT || 30),
});

createServer(handler).listen(port, host, () => {
  console.log(`READFLOW AI server on http://${host}:${port} · provider ${provider.name} · model ${provider.model}`);
});
