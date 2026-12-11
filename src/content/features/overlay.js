/**
 * Colour filter layer: grayscale, brightness and tints drawn by a fixed,
 * click-through element using backdrop-filter. Unlike `filter` on <html>,
 * this never changes page layout or breaks position:fixed elements.
 */
import { layer } from '../ui/host.js';

let el = null;
let warmEl = null;

export function applyOverlay(o) {
  const needed = o && (o.grayscale || o.brightness < 1 || o.warmth > 0 || o.tint);
  if (!needed) {
    el?.remove(); warmEl?.remove();
    el = warmEl = null;
    return;
  }
  const L = layer('filter');
  if (!el) {
    el = document.createElement('div');
    el.className = 'rf-filter';
    el.setAttribute('aria-hidden', 'true');
    warmEl = document.createElement('div');
    warmEl.className = 'rf-filter';
    warmEl.setAttribute('aria-hidden', 'true');
    L.append(el, warmEl);
  }
  const filters = [];
  if (o.grayscale) filters.push('grayscale(1)');
  if (o.brightness < 1) filters.push(`brightness(${o.brightness})`);
  el.style.backdropFilter = filters.join(' ') || 'none';
  el.style.background = o.tint ? hexA(o.tint, o.tintOpacity) : 'transparent';
  el.style.mixBlendMode = o.tint ? 'multiply' : 'normal';
  warmEl.style.background = o.warmth > 0 ? `rgba(255,170,60,${o.warmth})` : 'transparent';
  warmEl.style.mixBlendMode = 'multiply';
}

function hexA(hex, a) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
