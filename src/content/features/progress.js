/** Reading progress bar with percentage and estimated time left. */
import { layer } from '../ui/host.js';
import { h, rafThrottle } from '../../utils/dom.js';
import { findArticle } from './extractor.js';
import { wordCount } from '../../utils/text.js';

let bar = null;
let words = 0;
const WPM = 220;

const update = rafThrottle(() => {
  if (!bar) return;
  const { root, isArticle } = findArticle();
  let pct;
  if (isArticle) {
    const r = root.getBoundingClientRect();
    const total = r.height - innerHeight * 0.6;
    pct = total <= 0 ? 1 : Math.min(1, Math.max(0, -r.top / total));
  } else {
    const max = document.documentElement.scrollHeight - innerHeight;
    pct = max <= 0 ? 1 : scrollY / max;
  }
  const p = Math.round(pct * 100);
  bar.querySelector('.rf-progress-fill').style.transform = `scaleX(${pct})`;
  const mins = Math.max(0, Math.ceil(((1 - pct) * words) / WPM));
  const label = bar.querySelector('.rf-progress-label');
  label.textContent = p >= 100 ? 'Finished' : `${p}% · ${mins} min left`;
  bar.setAttribute('aria-valuenow', String(p));
});

export function setProgress(on) {
  if (!on) {
    if (bar) {
      bar.remove();
      bar = null;
      removeEventListener('scroll', update, true);
      removeEventListener('resize', update);
    }
    return;
  }
  if (bar) return update();
  words = wordCount(findArticle(true).root.innerText || '');
  bar = h(
    'div',
    { class: 'rf-progress', role: 'progressbar', 'aria-label': 'Reading progress', 'aria-valuemin': '0', 'aria-valuemax': '100' },
    h('div', { class: 'rf-progress-fill' }),
    h('div', { class: 'rf-progress-label' })
  );
  layer('chrome').append(bar);
  addEventListener('scroll', update, { passive: true, capture: true });
  addEventListener('resize', update, { passive: true });
  update();
}
