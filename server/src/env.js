/** Minimal .env loader: reads server/.env if present; real environment variables win. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

try {
  const text = readFileSync(fileURLToPath(new URL('../.env', import.meta.url)), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trimStart().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
} catch (err) {
  if (err.code !== 'ENOENT') console.warn('Could not read server/.env:', err.message);
}
