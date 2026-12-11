/**
 * Text-to-speech with sentence and word highlighting.
 * Speech is queued sentence by sentence (reliable highlighting, avoids Chrome's
 * long-utterance cut-off). Word highlight uses `boundary` events when the
 * voice provides them; sentence highlight always works.
 */
import { TextMap, readableBlocks, sentences, blockFor } from '../../utils/text.js';
import { setHighlight, clearHighlight } from './highlighter.js';
import { findArticle } from './extractor.js';
import { layer } from '../ui/host.js';
import { h } from '../../utils/dom.js';
import { toast } from '../ui/toast.js';
import { MSG } from '../../shared/constants.js';
import { speak as engineSpeak, cancel as engineCancel } from './speech-engine.js';

let opts = { voice: '', rate: 1, pitch: 1, volume: 1, highlightSentence: true, highlightWord: true, autoScroll: true };
let items = []; // { map, start, end, text }
let index = 0;
let state = 'idle'; // idle | playing | paused
let bar = null;
let token = 0;

export function setSpeechOptions(next) {
  opts = { ...opts, ...next };
  if (bar) updateBar();
}

function buildItems(blockRanges) {
  const out = [];
  for (const { block, from = 0, to = Infinity } of blockRanges) {
    const map = new TextMap(block);
    for (const s of sentences(map.text)) {
      if (s.end <= from || s.start >= to) continue;
      const start = Math.max(s.start, from);
      const end = Math.min(s.end, to);
      const text = map.text.slice(start, end).replace(/\s+/g, ' ').trim();
      if (text && /[\p{L}\p{N}]/u.test(text)) out.push({ map, start, end, text });
    }
  }
  return out;
}

function broadcast() {
  chrome.runtime.sendMessage({ type: MSG.TTS_STATUS, state, index, total: items.length }).catch(() => {});
}

function speakCurrent() {
  const my = ++token;
  const item = items[index];
  if (!item) return finish();
  const sentenceRange = item.map.range(item.start, item.end);
  // map speech-text offsets (whitespace collapsed) back to original offsets
  const raw = item.map.text.slice(item.start, item.end);
  const offsets = [];
  let collapsed = '';
  for (let i = raw.length - raw.trimStart().length; i < raw.length; i++) {
    const ch = raw[i];
    if (/\s/.test(ch)) {
      if (collapsed.endsWith(' ')) continue;
      collapsed += ' ';
    } else collapsed += ch;
    offsets.push(i);
  }
  engineSpeak(item.text, opts, {
    onstart: () => {
      if (my !== token) return;
      if (opts.highlightSentence) setHighlight('rf-sentence', sentenceRange);
      if (opts.autoScroll && sentenceRange) {
        const r = sentenceRange.getBoundingClientRect();
        if (r.top < 80 || r.bottom > innerHeight - 120) {
          sentenceRange.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
      }
      updateBar();
    },
    onboundary: (charIndex, charLength) => {
      if (my !== token || !opts.highlightWord) return;
      const a = offsets[charIndex];
      if (a == null) return;
      let len = charLength;
      if (!len) {
        const m = /^[\p{L}\p{N}'’-]+/u.exec(item.text.slice(charIndex));
        len = m ? m[0].length : 1;
      }
      const b = offsets[Math.min(offsets.length - 1, charIndex + len - 1)];
      setHighlight('rf-word', item.map.range(item.start + a, item.start + (b ?? a) + 1));
    },
    onend: () => {
      if (my !== token || state !== 'playing') return;
      clearHighlight('rf-word');
      index++;
      if (index < items.length) speakCurrent();
      else finish();
    },
    onerror: (err) => {
      if (my !== token) return;
      const noVoices = 'speechSynthesis' in window && !speechSynthesis.getVoices().length;
      toast(err === 'not-allowed' ? 'Click anywhere on the page once, then try reading aloud again.'
        : noVoices ? 'No speech voices are installed on this device. Install a voice in your system settings.'
        : `Read-aloud stopped: ${err}`, { tone: 'error' });
      finish();
    },
  });
}

function finish() {
  state = 'idle';
  token++;
  clearHighlight('rf-sentence');
  clearHighlight('rf-word');
  bar?.remove();
  bar = null;
  broadcast();
}

function start(newItems) {
  if (!newItems.length) {
    toast('No readable text found here.', { tone: 'warn' });
    return false;
  }
  stop();
  items = newItems;
  index = 0;
  state = 'playing';
  showBar();
  speakCurrent();
  broadcast();
  return true;
}

/* ---------------- public API ---------------- */

/** Read the main article (or a custom root such as the reader view). */
export function readPage(root) {
  const r = root || findArticle(true).root;
  const blocks = readableBlocks(r);
  // start from the first block visible on screen
  let first = blocks.findIndex((b) => b.getBoundingClientRect().bottom > 60);
  if (first < 0) first = 0;
  return start(buildItems(blocks.slice(first).map((block) => ({ block }))));
}

/** Read from a given element to the end of the article. */
export function readFrom(el) {
  const block = blockFor(el);
  if (!block) return readPage();
  const root = findArticle().root.contains(block) ? findArticle().root : document.body;
  const blocks = readableBlocks(root);
  const i = blocks.indexOf(block);
  return start(buildItems((i >= 0 ? blocks.slice(i) : [block]).map((b) => ({ block: b }))));
}

/** Read the current selection with highlights. */
export function readSelection(selection = document.getSelection()) {
  if (!selection || selection.isCollapsed) return false;
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
  let blocks = readableBlocks(container).filter((b) => range.intersectsNode(b));
  if (!blocks.length) {
    const b = blockFor(container);
    if (b) blocks = [b];
  }
  if (!blocks.length) return speakText(selection.toString());
  const parts = blocks.map((block, i) => {
    const part = { block };
    const map = new TextMap(block);
    if (i === 0 && block.contains(range.startContainer)) {
      const o = range.startContainer.nodeType === 3 ? map.offsetOf(range.startContainer, range.startOffset) : -1;
      if (o >= 0) part.from = o;
    }
    if (i === blocks.length - 1 && block.contains(range.endContainer)) {
      const o = range.endContainer.nodeType === 3 ? map.offsetOf(range.endContainer, range.endOffset) : -1;
      if (o >= 0) part.to = o;
    }
    return part;
  });
  return start(buildItems(parts));
}

/** Speak arbitrary text (AI answers, words). No page highlighting. */
export function speakText(text, { rate } = {}) {
  if (!text?.trim()) return false;
  stop();
  engineSpeak(text.trim(), { ...opts, rate: rate ?? opts.rate }, { onerror: (e) => toast(`Read-aloud stopped: ${e}`, { tone: 'error' }) });
  return true;
}

export function pause() {
  if (state !== 'playing') return;
  state = 'paused';
  token++; // ignore the cancelled utterance's events
  engineCancel(); // cancel + restart from the sentence is more reliable than pause() across voices
  updateBar();
  broadcast();
}

export function resume() {
  if (state !== 'paused') return;
  state = 'playing';
  speakCurrent();
  broadcast();
}

export function togglePause() {
  if (state === 'playing') pause();
  else if (state === 'paused') resume();
}

export function stop() {
  if (state === 'idle') { engineCancel(); return; }
  token++;
  engineCancel();
  finish();
}

export function skip(dir) {
  if (state === 'idle') return;
  index = Math.max(0, Math.min(items.length - 1, index + dir));
  state = 'playing';
  speakCurrent();
}

export function changeRate(delta) {
  opts.rate = Math.round(Math.max(0.5, Math.min(2.5, opts.rate + delta)) * 10) / 10;
  if (state === 'playing') speakCurrent();
  updateBar();
}

export const speechState = () => ({ state, index, total: items.length });

/* ---------------- floating player ---------------- */
function showBar() {
  if (bar) return updateBar();
  const btn = (label, text, onclick, cls = 'rf-icon-btn') => h('button', { class: cls, type: 'button', 'aria-label': label, title: label, onclick, text });
  bar = h(
    'div',
    { class: 'rf-bar', role: 'toolbar', 'aria-label': 'ReadEase read aloud' },
    h('span', { class: 'rf-logo', 'aria-hidden': 'true', text: 'R' }),
    btn('Previous sentence', '⏮', () => skip(-1)),
    btn('Pause', '⏸', () => togglePause()),
    btn('Next sentence', '⏭', () => skip(1)),
    btn('Slower', '−', () => changeRate(-0.1)),
    h('span', { class: 'rf-bar-label', 'aria-live': 'polite' }),
    btn('Faster', '+', () => changeRate(0.1)),
    btn('Stop reading', '■', () => stop())
  );
  layer('float').append(bar);
  updateBar();
}

function updateBar() {
  if (!bar) return;
  const playBtn = bar.querySelectorAll('button')[1];
  playBtn.textContent = state === 'paused' ? '▶' : '⏸';
  playBtn.setAttribute('aria-label', state === 'paused' ? 'Resume' : 'Pause');
  playBtn.title = playBtn.getAttribute('aria-label');
  bar.querySelector('.rf-bar-label').textContent = `${opts.rate.toFixed(1)}× · ${Math.min(index + 1, items.length)}/${items.length}`;
}
