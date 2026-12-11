/** Development: rebuild everything on change (load dist/ as an unpacked extension). */
import { spawn } from 'node:child_process';
import { watch } from 'node:fs';

let running = false;
let again = false;
function build() {
  if (running) { again = true; return; }
  running = true;
  const p = spawn('npm', ['run', 'build'], { stdio: 'inherit', env: { ...process.env, RF_DEV: '1' } });
  p.on('exit', () => {
    running = false;
    console.log('\n[watch] built. Reload the extension in chrome://extensions');
    if (again) { again = false; build(); }
  });
}
build();
let t;
watch('src', { recursive: true }, () => { clearTimeout(t); t = setTimeout(build, 300); });
watch('public', { recursive: true }, (_, f) => { if (!String(f).startsWith('fonts') && !String(f).startsWith('data')) { clearTimeout(t); t = setTimeout(build, 300); } });
