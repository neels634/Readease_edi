/**
 * Generates public/data/wordlist.txt (loaded lazily by the content script only
 * when vocabulary marking is on): the 12,000 most frequent English
 * words (SUBTLEX-US spoken frequency, via the `subtlex-word-frequencies`
 * package). Used offline to estimate which words may be difficult for
 * English learners. No network or AI needed.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const list = JSON.parse(readFileSync(require.resolve('subtlex-word-frequencies/index.json'), 'utf8'));
const seen = new Set();
const words = [];
for (const { word } of list) {
  const w = word.toLowerCase();
  if (!/^[a-z][a-z'-]*$/.test(w) || seen.has(w)) continue;
  seen.add(w);
  words.push(w);
  if (words.length >= 12000) break;
}
mkdirSync('public/data', { recursive: true });
writeFileSync('public/data/wordlist.txt', words.join('\n'));
console.log(`wordlist: ${words.length} words`);
