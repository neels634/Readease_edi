/**
 * Focus tools: reading ruler, paragraph isolation, article dimming and the
 * "current sentence" highlight. All drawing happens in fixed, pointer-events:none
 * layers, so scrolling, clicking and selecting on the page keep working.
 */
import { layer } from '../ui/host.js';
import { h, rafThrottle } from '../../utils/dom.js';
import { TextMap, blockFor, caretAt, readableBlocks, sentences } from '../../utils/text.js';
import { setHighlight, clearHighlight } from './highlighter.js';
import { findArticle } from './extractor.js';

const state = {
  ruler: null, // ruler config or null
  isolation: false,
  dimArticle: false,
  sentenceHover: false,
  pointer: { x: innerWidth / 2, y: innerHeight * 0.4 },
  fixedY: null,
  isoBlock: null,
  listening: false,
};

let dimEls = null;
let bandEl = null;

/* ---------------- spotlight (4 dim panels around a clear rect) ---------------- */
function ensureDim() {
  if (dimEls) return;
  const L = layer('dim');
  dimEls = ['top', 'bottom', 'left', 'right'].map((side) => {
    const d = h('div', { class: `rf-dim rf-dim-${side}`, 'aria-hidden': 'true' });
    L.append(d);
    return d;
  });
  bandEl = h('div', { class: 'rf-band', 'aria-hidden': 'true' }, h('div', { class: 'rf-band-line' }));
  layer('ruler').append(bandEl);
}

function hideSpotlight() {
  dimEls?.forEach((d) => (d.style.display = 'none'));
  if (bandEl) bandEl.style.display = 'none';
}

function drawSpotlight(rect, { opacity, color, band, tint, tintOpacity, guide }) {
  ensureDim();
  const W = innerWidth;
  const H = innerHeight;
  const top = Math.max(0, rect.top);
  const bottom = Math.min(H, rect.bottom);
  const left = Math.max(0, rect.left);
  const right = Math.min(W, rect.right);
  const bg = hexToRgba(color, opacity);
  const set = (el, t, l, w, hgt) => {
    el.style.cssText = `display:block;top:${t}px;left:${l}px;width:${Math.max(0, w)}px;height:${Math.max(0, hgt)}px;background:${bg}`;
  };
  set(dimEls[0], 0, 0, W, top);
  set(dimEls[1], bottom, 0, W, H - bottom);
  set(dimEls[2], top, 0, left, bottom - top);
  set(dimEls[3], top, right, W - right, bottom - top);
  if (band) {
    bandEl.style.cssText = `display:block;top:${top}px;left:${left}px;width:${right - left}px;height:${bottom - top}px;background:${hexToRgba(tint, tintOpacity)}`;
    bandEl.firstChild.style.display = guide ? 'block' : 'none';
  } else bandEl.style.display = 'none';
}

function hexToRgba(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return `rgba(0,0,0,${a})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ---------------- ruler geometry ---------------- */
function lineHeightOf(el) {
  const cs = getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight);
  return Number.isFinite(lh) ? lh : parseFloat(cs.fontSize) * 1.3;
}

function rulerRect() {
  const r = state.ruler;
  const y = r.follow === 'fixed' ? (state.fixedY ?? innerHeight * (r.fixedPosition / 100)) : state.pointer.y;
  const x = r.follow === 'fixed' ? innerWidth / 2 : state.pointer.x;
  const widthPx = (innerWidth * r.widthPct) / 100;
  const left = (innerWidth - widthPx) / 2;
  let top;
  let height;
  if (r.mode === 'custom') {
    height = r.height;
    top = y - height / 2;
  } else {
    const caret = caretAt(Math.min(innerWidth - 2, Math.max(2, x)), y);
    const block = caret ? blockFor(caret.node) : null;
    if (r.mode === 'paragraph' && block) {
      const br = block.getBoundingClientRect();
      return { top: br.top - 6, bottom: br.bottom + 6, left, right: left + widthPx };
    }
    const lh = block ? lineHeightOf(block) : 28;
    const lines = r.mode === 'line' ? 1 : r.lines;
    height = lh * lines + 8;
    // Snap to the line box under the pointer for a steady band
    let center = y;
    if (caret && caret.node.nodeType === 3) {
      try {
        const range = document.createRange();
        const off = Math.min(caret.offset, caret.node.nodeValue.length - 1);
        range.setStart(caret.node, Math.max(0, off));
        range.setEnd(caret.node, Math.max(0, off) + 1);
        const rr = range.getClientRects()[0];
        if (rr && Math.abs(rr.top + rr.height / 2 - y) < lh) center = rr.top + rr.height / 2 + ((lines - 1) * lh) / 2;
      } catch { /* keep pointer y */ }
    }
    top = center - height / 2;
  }
  return { top, bottom: top + height, left, right: left + widthPx };
}

/* ---------------- render loop ---------------- */
const render = rafThrottle(() => {
  if (state.ruler) {
    const r = state.ruler;
    const rect = rulerRect();
    drawSpotlight(rect, { opacity: r.opacity, color: r.dimColor, band: true, tint: r.color, tintOpacity: r.tintOpacity, guide: r.guideLine });
    if (state.sentenceHover) hoverSentence(r.follow === 'fixed' ? innerWidth / 2 : state.pointer.x, (rect.top + rect.bottom) / 2, rect);
  } else if (state.isolation && state.isoBlock) {
    const br = state.isoBlock.getBoundingClientRect();
    drawSpotlight({ top: br.top - 10, bottom: br.bottom + 10, left: br.left - 14, right: br.right + 14 }, { opacity: 0.6, color: '#0b0d12' });
  } else if (state.dimArticle) {
    const { root, isArticle } = findArticle();
    if (isArticle) {
      const br = root.getBoundingClientRect();
      drawSpotlight({ top: br.top - 8, bottom: br.bottom + 8, left: br.left - 16, right: br.right + 16 }, { opacity: 0.5, color: '#0b0d12' });
    } else hideSpotlight();
  } else hideSpotlight();

  if (!state.ruler && state.sentenceHover) hoverSentence(state.pointer.x, state.pointer.y);
});

/* ---------------- sentence under pointer / ruler ---------------- */
const mapCache = new WeakMap();
function mapFor(block) {
  let m = mapCache.get(block);
  if (!m || m.text.length !== block.textContent.length) {
    m = new TextMap(block);
    mapCache.set(block, m);
  }
  return m;
}

let lastSentenceKey = '';
function hoverSentence(x, y, bandRect) {
  const caret = caretAt(x, y);
  const block = caret && caret.node.nodeType === 3 ? blockFor(caret.node) : null;
  if (!block) {
    if (lastSentenceKey) { clearHighlight('rf-hover'); lastSentenceKey = ''; }
    return;
  }
  if (bandRect) {
    const br = block.getBoundingClientRect();
    if (br.bottom < bandRect.top || br.top > bandRect.bottom) return;
  }
  const map = mapFor(block);
  const pos = map.offsetOf(caret.node, caret.offset);
  if (pos < 0) return;
  const s = sentences(map.text).find((seg) => pos >= seg.start && pos <= seg.end);
  if (!s) return;
  const key = `${s.start}:${s.end}:${map.text.length}`;
  if (key === lastSentenceKey && mapCache.get(block) === map) return;
  lastSentenceKey = key;
  setHighlight('rf-hover', map.range(s.start, s.end));
}

/* ---------------- paragraph isolation navigation ---------------- */
function isolationFromPointer() {
  const caret = caretAt(state.pointer.x, state.pointer.y);
  const b = caret ? blockFor(caret.node) : null;
  if (b && b !== state.isoBlock) state.isoBlock = b;
}

export function stepParagraph(dir) {
  if (!state.isolation) return false;
  const blocks = readableBlocks(findArticle().root);
  if (!blocks.length) return false;
  let i = blocks.indexOf(state.isoBlock);
  if (i === -1) i = blocks.findIndex((b) => b.getBoundingClientRect().top > 0) - (dir > 0 ? 1 : 0);
  i = Math.max(0, Math.min(blocks.length - 1, i + dir));
  state.isoBlock = blocks[i];
  state.keyboardIso = true;
  state.isoBlock.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  render();
  return true;
}

/** Move a fixed ruler with the keyboard. */
export function nudgeRuler(dir) {
  if (!state.ruler) return false;
  const step = 24;
  if (state.ruler.follow === 'fixed') {
    state.fixedY = Math.max(20, Math.min(innerHeight - 20, (state.fixedY ?? innerHeight * (state.ruler.fixedPosition / 100)) + dir * step));
  } else {
    state.pointer.y = Math.max(10, Math.min(innerHeight - 10, state.pointer.y + dir * step));
  }
  render();
  return true;
}

/* ---------------- listeners ---------------- */
function onPointer(e) {
  state.pointer.x = e.clientX;
  state.pointer.y = e.clientY;
  if (state.isolation && !state.keyboardIso) isolationFromPointer();
  if (state.isolation && state.keyboardIso && Math.abs(e.movementY) > 12) state.keyboardIso = false;
  render();
}
const onScroll = () => render();

function listen(on) {
  if (on === state.listening) return;
  state.listening = on;
  const fn = on ? 'addEventListener' : 'removeEventListener';
  window[fn]('pointermove', onPointer, { passive: true, capture: true });
  window[fn]('scroll', onScroll, { passive: true, capture: true });
  window[fn]('resize', onScroll, { passive: true });
}

export function applyFocus(cfg) {
  const prevRuler = state.ruler;
  state.ruler = cfg?.ruler || null;
  state.isolation = !!cfg?.paragraphIsolation;
  state.dimArticle = !!cfg?.dimSurroundings;
  state.sentenceHover = !!cfg?.sentenceHover;
  if (!state.isolation) state.isoBlock = null;
  if (state.ruler && (!prevRuler || prevRuler.follow !== state.ruler.follow)) state.fixedY = null;
  if (!state.sentenceHover) { clearHighlight('rf-hover'); lastSentenceKey = ''; }
  const active = state.ruler || state.isolation || state.dimArticle || state.sentenceHover;
  listen(!!active);
  if (!active) hideSpotlight();
  else render();
}

/** Temporarily toggles the ruler (keyboard shortcut) without changing settings. */
export function isRulerOn() {
  return !!state.ruler;
}
