/** Sanity checks on dist/ after a build. Fails loudly if something is missing. */
import { existsSync, readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
const required = [
  'content.js', 'background.js',
  manifest.action.default_popup, manifest.options_page, manifest.side_panel.default_path, 'src/onboarding/index.html',
  ...Object.values(manifest.icons), 'data/wordlist.txt', 'fonts/opendyslexic-400.woff2',
];
const missing = required.filter((f) => !existsSync(`dist/${f}`));
if (missing.length) {
  console.error('Build is missing files:', missing);
  process.exit(1);
}
const content = readFileSync('dist/content.js', 'utf8');
if (/^\s*import\s/m.test(content)) {
  console.error('content.js must not contain ES imports');
  process.exit(1);
}
console.log(`ReadEase ${manifest.version} built: dist/ (content.js ${(content.length / 1024).toFixed(0)} KB)`);
