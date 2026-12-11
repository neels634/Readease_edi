/** Zips dist/ into readease-<version>.zip for the Chrome Web Store. */
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
const out = `readease-${version}.zip`;
rmSync(out, { force: true });
execFileSync('zip', ['-r', '-X', `../${out}`, '.', '-x', '*.map'], { cwd: 'dist', stdio: 'inherit' });
console.log(`Packaged ${out}`);
