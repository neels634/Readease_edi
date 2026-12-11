/**
 * ESL word card: double-click a word (or click a marked difficult word) to see
 * pronunciation instantly and, on request, an AI definition, synonyms,
 * example sentence and translation.
 */
import { layer } from './host.js';
import { h, isEditable } from '../../utils/dom.js';
import { renderMarkdown } from '../../utils/markdown.js';
import { speakText } from '../features/tts.js';
import { askAI, hasConsent, grantConsent, aiAvailable } from '../ai.js';
import { caretAt, blockFor, TextMap, words, sentences } from '../../utils/text.js';
import { isDifficult } from '../features/textdeco.js';

let card = null;
let state = { enabled: false, esl: null, vocab: null };

function close() {
  card?.remove();
  card = null;
}

function wordAt(x, y) {
  const caret = caretAt(x, y);
  if (!caret || caret.node.nodeType !== 3) return null;
  const block = blockFor(caret.node);
  if (!block) return null;
  const map = new TextMap(block);
  const pos = map.offsetOf(caret.node, caret.offset);
  const w = words(map.text).find((s) => pos >= s.start && pos <= s.end);
  if (!w) return null;
  const sentence = sentences(map.text).find((s) => w.start >= s.start && w.start <= s.end)?.text || '';
  return { word: w.text, sentence, rect: map.range(w.start, w.end)?.getBoundingClientRect() };
}

function show({ word, sentence, rect }) {
  close();
  const body = h('div', { class: 'rf-result', 'aria-live': 'polite' });
  const define = async () => {
    if (!aiAvailable()) { body.replaceChildren(h('p', { class: 'rf-muted', text: 'The AI assistant is turned off in settings.' })); return; }
    if (!hasConsent()) {
      body.replaceChildren(h('p', { text: `Send the word "${word}" and its sentence to the AI service for a definition?` }),
        h('div', { class: 'rf-row' }, h('button', { class: 'rf-btn rf-btn-primary rf-btn-sm', type: 'button', onclick: async () => { await grantConsent(); define(); }, text: 'Allow' }),
          h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: close, text: 'Not now' })));
      return;
    }
    body.replaceChildren(h('div', { class: 'rf-loading', role: 'status', 'aria-label': 'Loading definition' }, h('div', { class: 'rf-skel' }), h('div', { class: 'rf-skel', style: { width: '70%' } })));
    const res = await askAI({ action: 'define', text: word, question: sentence });
    if (!card) return;
    body.replaceChildren(res.ok ? renderMarkdown(res.content, { headingBase: 3 }) : h('p', { class: 'rf-error', role: 'alert', text: res.error }));
  };
  card = h('div', { class: 'rf-wordcard', role: 'dialog', 'aria-label': `Word: ${word}` },
    h('div', { class: 'rf-row', style: { justifyContent: 'space-between' } },
      h('h2', { text: word }),
      h('button', { class: 'rf-icon-btn', type: 'button', 'aria-label': 'Close', onclick: close, text: '×' })),
    h('div', { class: 'rf-row' },
      h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => speakText(word, { rate: 0.7 }), text: '🔊 Say it' }),
      h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => speakText(word, { rate: 0.45 }), text: '🐢 Slowly' }),
      h('button', { class: 'rf-btn rf-btn-sm rf-btn-primary', type: 'button', onclick: define, text: 'Meaning & translation' })),
    body);
  card.addEventListener('keydown', (e) => e.key === 'Escape' && close());
  const top = rect && rect.bottom + 230 < innerHeight ? rect.bottom + 8 : Math.max(8, (rect?.top ?? 200) - 240);
  card.style.top = `${top}px`;
  card.style.left = `${Math.min(innerWidth - 350, Math.max(8, rect?.left ?? 20))}px`;
  layer('float').append(card);
  card.querySelector('.rf-btn-primary').focus({ preventScroll: true });
}

function onDblClick(e) {
  if (isEditable(e.target) || e.target.closest?.('readease-root, a, button')) return;
  const w = wordAt(e.clientX, e.clientY);
  if (w && /\p{L}/u.test(w.word)) show(w);
}

function onClick(e) {
  if (!state.vocab || e.detail !== 1 || isEditable(e.target) || e.target.closest?.('readease-root, a, button, input, label, summary')) return;
  const sel = document.getSelection();
  if (sel && !sel.isCollapsed) return;
  const w = wordAt(e.clientX, e.clientY);
  if (w && /^[a-z]/.test(w.word) && isDifficult(w.word, state.vocab.level)) show(w);
}

function onDocClick(e) {
  if (card && !e.composedPath().includes(card)) close();
}

export function setWordCards(enabled, vocab) {
  state.vocab = vocab;
  if (enabled === state.enabled) return;
  state.enabled = enabled;
  const fn = enabled ? 'addEventListener' : 'removeEventListener';
  document[fn]('dblclick', onDblClick, true);
  document[fn]('click', onClick, false);
  document[fn]('pointerdown', onDocClick, true);
  if (!enabled) close();
}
