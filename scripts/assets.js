/** Copies bundled fonts into public/fonts and builds the ESL word list. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import './build-wordlist.js';

const require = createRequire(import.meta.url);
const fonts = [
  ['@fontsource/opendyslexic', 'opendyslexic-latin', 'opendyslexic'],
  ['@fontsource/atkinson-hyperlegible', 'atkinson-hyperlegible-latin', 'atkinson'],
  ['@fontsource/lexend', 'lexend-latin', 'lexend'],
];
mkdirSync('public/fonts', { recursive: true });
for (const [pkg, prefix, name] of fonts) {
  const dir = join(dirname(require.resolve(`${pkg}/package.json`)), 'files');
  for (const w of ['400', '700']) copyFileSync(join(dir, `${prefix}-${w}-normal.woff2`), `public/fonts/${name}-${w}.woff2`);
}
console.log('fonts copied');
