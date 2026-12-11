/**
 * Word-by-word reading: one word highlighted at a time and shown large in a
 * bar. → / ← step, Space plays/pauses at the chosen words-per-minute, Esc exits.
 */
import { layer } from '../ui/host.js';
import { h } from '../../utils/dom.js';
import { TextMap, readableBlocks, words, blockFor } from '../../utils/text.js';
import { setHighlight, clearHighlight } from './highlighter.js';
import { findArticle } from './extractor.js';
import { toast } from '../ui/toast.js';

let bar = null;
let seq = []; // { map, start, end, text }
let i = 0;
let timer = 0;
let wpm = 120;

function show() {
  const w = seq[i];
  if (!w) return;
  const r = w.map.range(w.start, w.end);
  setHighlight('rf-step', r);
  bar.querySelector('.rf-step-word').textContent = w.text;
  bar.querySelector('.rf-bar-label').textContent = `${i + 1}/${seq.length}`;
  const rect = r?.getBoundingClientRect();
  if (rect && (rect.top < 60 || rect.bottom > innerHeight - 140)) r.startContainer.parentElement?.scrollIntoView({ block: 'center' });
}

function step(d) {
  i = Math.max(0, Math.min(seq.length - 1, i + d));
  show();
}

function play() {
  if (timer) { clearInterval(timer); timer = 0; updatePlay(); return; }
  timer = setInterval(() => {
    if (i >= seq.length - 1) { clearInterval(timer); timer = 0; updatePlay(); return; }
    step(1);
  }, 60000 / wpm);
  updatePlay();
}

function updatePlay() {
  const b = bar?.querySelector('[data-play]');
  if (b) { b.textContent = timer ? '⏸' : '▶'; b.setAttribute('aria-label', timer ? 'Pause' : 'Play'); }
}

function onKey(e) {
  if (!bar) return;
  if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
  else if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
  else if (e.key === ' ' && !e.target.closest?.('input,textarea,[contenteditable]')) { play(); e.preventDefault(); }
  else if (e.key === 'Escape') stopStepper();
}

export function startStepper(rate = 120) {
  stopStepper();
  wpm = rate;
  const sel = document.getSelection();
  const root = findArticle(true).root;
  const blocks = readableBlocks(root);
  let startBlock = sel && !sel.isCollapsed ? blockFor(sel.anchorNode) : blocks.find((b) => b.getBoundingClientRect().top > 0);
  let from = Math.max(0, blocks.indexOf(startBlock));
  seq = [];
  for (const block of blocks.slice(from, from + 80)) {
    const map = new TextMap(block);
    for (const w of words(map.text)) seq.push({ map, ...w });
  }
  if (!seq.length) { toast('No readable text found here.', { tone: 'warn' }); return; }
  i = 0;
  const btn = (label, text, onclick, extra = {}) => h('button', { class: 'rf-icon-btn', type: 'button', 'aria-label': label, title: label, onclick, text, ...extra });
  bar = h('div', { class: 'rf-bar rf-bar-stepper', role: 'toolbar', 'aria-label': 'Word by word reading' },
    btn('Previous word', '←', () => step(-1)),
    h('span', { class: 'rf-step-word', 'aria-live': 'polite' }),
    btn('Next word', '→', () => step(1)),
    btn('Play', '▶', () => play(), { 'data-play': '' }),
    h('span', { class: 'rf-bar-label' }),
    btn('Close word by word', '×', () => stopStepper()));
  layer('float').append(bar);
  addEventListener('keydown', onKey, true);
  show();
  bar.querySelector('[data-play]').focus();
}

export function stopStepper() {
  clearInterval(timer);
  timer = 0;
  bar?.remove();
  bar = null;
  clearHighlight('rf-step');
  removeEventListener('keydown', onKey, true);
}
