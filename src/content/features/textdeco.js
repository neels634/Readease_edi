/**
 * Viewport text decorations: syllable colouring (dyslexia) and difficult-word
 * marking (ESL). Only blocks on screen are processed and results are cached,
 * so long pages stay fast. Rendering uses the CSS Highlight API.
 */
import { TextMap, readableBlocks, words } from '../../utils/text.js';
import { splitSyllables } from '../../utils/syllables.js';
import { setHighlight, clearHighlight } from './highlighter.js';
import { findArticle } from './extractor.js';
import { debounce } from '../../utils/dom.js';

const LEVEL_RANK = { beginner: 2500, intermediate: 6000, advanced: 11000 };
let rank = null; // Map word -> rank
let rankPromise = null;
const state = { syllables: false, vocab: null, listening: false };
let cache = new WeakMap(); // block -> { len, syl: Range[], vocab: Range[], vocabWords: [] }

function loadRanks() {
  if (rank) return Promise.resolve(rank);
  if (!rankPromise) {
    rankPromise = fetch(chrome.runtime.getURL('data/wordlist.txt'))
      .then((r) => r.text())
      .then((txt) => {
        rank = new Map();
        txt.split('\n').forEach((w, i) => rank.set(w, i));
        return rank;
      });
  }
  return rankPromise;
}

/** Strip common inflections to find the dictionary form. */
function lemmaRank(w) {
  const tries = [w];
  if (w.endsWith('ies')) tries.push(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) tries.push(w.slice(0, -2));
  if (w.endsWith('s')) tries.push(w.slice(0, -1));
  if (w.endsWith('ed')) tries.push(w.slice(0, -2), w.slice(0, -1));
  if (w.endsWith('ing')) tries.push(w.slice(0, -3), w.slice(0, -3) + 'e');
  if (w.endsWith('ly')) tries.push(w.slice(0, -2));
  if (w.endsWith('er')) tries.push(w.slice(0, -2));
  if (w.endsWith('est')) tries.push(w.slice(0, -3));
  let best = Infinity;
  for (const t of tries) {
    const r = rank.get(t);
    if (r != null && r < best) best = r;
  }
  return best;
}

export function isDifficult(word, level) {
  if (!rank) return false;
  const w = word.toLowerCase().replace(/[’]/g, "'");
  if (w.length < 4 || /\d/.test(w)) return false;
  return lemmaRank(w) > LEVEL_RANK[level];
}

function decorate(block) {
  let c = cache.get(block);
  const len = block.textContent.length;
  if (c && c.len === len && c.level === state.vocab?.level) return c;
  const map = new TextMap(block);
  c = { len, level: state.vocab?.level, syl: [], vocab: [] };
  for (const w of words(map.text)) {
    if (state.vocab && rank && /^[a-z]/.test(w.text) && isDifficult(w.text, state.vocab.level)) {
      const r = map.range(w.start, w.end);
      if (r) c.vocab.push(r);
    }
    if (state.syllables) {
      const parts = splitSyllables(w.text);
      if (parts.length > 1) {
        let off = w.start;
        parts.forEach((p, i) => {
          const r = map.range(off, off + p.length);
          if (r) c.syl.push([i % 2, r]);
          off += p.length;
        });
      }
    }
  }
  cache.set(block, c);
  return c;
}

const refresh = debounce(() => {
  if (!state.syllables && !state.vocab) return;
  const blocks = readableBlocks(findArticle().root).filter((b) => {
    const r = b.getBoundingClientRect();
    return r.bottom > -200 && r.top < innerHeight + 200;
  }).slice(0, 60);
  const a = [], b = [], v = [];
  for (const block of blocks) {
    const c = decorate(block);
    if (state.syllables) for (const [alt, r] of c.syl) (alt ? b : a).push(r);
    if (state.vocab) v.push(...c.vocab);
  }
  if (state.syllables) { setHighlight('rf-syl-a', a); setHighlight('rf-syl-b', b); }
  if (state.vocab) setHighlight('rf-vocab', v);
}, 120);

function listen(on) {
  if (on === state.listening) return;
  state.listening = on;
  const fn = on ? 'addEventListener' : 'removeEventListener';
  window[fn]('scroll', refresh, { passive: true, capture: true });
  window[fn]('resize', refresh, { passive: true });
}

export function applyTextDeco({ syllables, vocab }) {
  const changed = state.syllables !== !!syllables || state.vocab?.level !== vocab?.level;
  state.syllables = !!syllables;
  state.vocab = vocab || null;
  if (changed) cache = new WeakMap();
  if (!state.syllables) { clearHighlight('rf-syl-a'); clearHighlight('rf-syl-b'); }
  if (!state.vocab) clearHighlight('rf-vocab');
  listen(state.syllables || !!state.vocab);
  if (state.vocab && !rank) loadRanks().then(() => { cache = new WeakMap(); refresh(); });
  refresh();
}

/** Content changed (mutation observer). */
export function refreshTextDeco() {
  if (state.syllables || state.vocab) refresh();
}

export { loadRanks };
