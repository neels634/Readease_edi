/**
 * Hover text magnifier (low vision): the sentence under the pointer is shown
 * enlarged in a docked panel, which moves to the top when the pointer is low.
 * Hold Shift to freeze it in place.
 */
import { layer } from '../ui/host.js';
import { h, rafThrottle } from '../../utils/dom.js';
import { TextMap, blockFor, caretAt, sentences } from '../../utils/text.js';

let panel = null;
let scale = 2;
let lastText = '';

const onMove = rafThrottle((e) => {
  if (!panel || e.shiftKey) return;
  const caret = caretAt(e.clientX, e.clientY);
  const block = caret && caret.node.nodeType === 3 ? blockFor(caret.node) : null;
  if (!block) { panel.style.display = 'none'; lastText = ''; return; }
  const map = new TextMap(block);
  const pos = map.offsetOf(caret.node, caret.offset);
  const s = sentences(map.text).find((x) => pos >= x.start && pos <= x.end);
  const text = (s ? s.text : map.text).slice(0, 400);
  const base = parseFloat(getComputedStyle(block).fontSize) || 16;
  panel.style.fontSize = `${Math.max(24, Math.min(64, base * scale))}px`;
  panel.style.lineHeight = '1.4';
  const low = e.clientY > innerHeight * 0.55;
  panel.style.top = low ? '16px' : '';
  panel.style.bottom = low ? '' : '16px';
  panel.style.display = 'block';
  if (text !== lastText) {
    panel.textContent = text;
    lastText = text;
  }
});

export function setMagnifier(cfg) {
  if (!cfg) {
    if (panel) { panel.remove(); panel = null; removeEventListener('pointermove', onMove, true); }
    return;
  }
  scale = cfg.scale;
  if (panel) return;
  panel = h('div', { class: 'rf-mag', 'aria-hidden': 'true', style: { display: 'none' } });
  layer('float').append(panel);
  addEventListener('pointermove', onMove, { passive: true, capture: true });
}
