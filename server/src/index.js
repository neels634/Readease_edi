/**
 * ReadEase AI server.
 *   ANTHROPIC_API_KEY=... node src/index.js        (or sign in with `ant auth login`)
 * Environment:
 *   PORT (8787) · HOST (127.0.0.1) · READEASE_AI_PROVIDER (anthropic | gemini)
 *   GEMINI_API_KEY (selects Gemini when no ANTHROPIC_API_KEY is set)
 *   READEASE_MODEL (claude-opus-5-5 / gemini-flash-latest) · READEASE_EFFORT (low, Claude only)
 * Values can also be put in server/.env (KEY=value per line; never committed).
 *   READEASE_ALLOWED_EXTENSION_IDS (comma-separated; empty = any extension)
 *   READEASE_RATE_LIMIT (requests per minute per IP, 30)
 */
import { createServer } from 'node:http';
import './env.js'; // loads server/.env (git-ignored) before anything reads process.env
import { createApp } from './app.js';
import { createProvider } from './providers/index.js';

const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';
const provider = createProvider();
const handler = createApp({
  provider,
  allowedExtensionIds: (process.env.READEASE_ALLOWED_EXTENSION_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
  rateLimit: Number(process.env.READEASE_RATE_LIMIT || 30),
});

createServer(handler).listen(port, host, () => {
  console.log(`ReadEase AI server on http://${host}:${port} · provider ${provider.name} · model ${provider.model}`);
});
