/**
 * In-page AI reading assistant: a small button near selected text and a
 * compact, draggable, keyboard-accessible panel with the ten actions.
 * Only the selected text is sent, only after the user clicks an action,
 * and only after consent.
 */
import { layer } from './host.js';
import { h } from '../../utils/dom.js';
import { renderMarkdown, markdownToText } from '../../utils/markdown.js';
import { renderDiagram } from '../../utils/diagram.js';
import { AI_ACTIONS, LANGUAGES, MSG } from '../../shared/constants.js';
import { askAI, aiAvailable, hasConsent, grantConsent } from '../ai.js';
import { speakText, readSelection } from '../features/tts.js';
import { toast } from './toast.js';
import { isEditable } from '../../utils/dom.js';
import { saveNote, loadSettings } from '../../shared/storage.js';
import { send } from '../../services/messaging.js';
import { pageTitle } from '../features/extractor.js';

let bubble = null;
let panel = null;
let enabled = false;
let opts = { keepHistory: true, allowSavingNotes: true, targetLanguage: 'es' };
let session = null; // { text, turns: [{action, question?, content, data?}] }

/* ---------------- selection bubble ---------------- */
function currentSelection() {
  const sel = document.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const text = sel.toString().trim();
  if (text.length < 2) return null;
  const node = sel.anchorNode;
  const el = node?.nodeType === 1 ? node : node?.parentElement;
  if (isEditable(el) || el?.closest?.('readease-root')) return null;
  return { text: text.slice(0, 8000), rect: sel.getRangeAt(0).getBoundingClientRect() };
}

function hideBubble() {
  bubble?.remove();
  bubble = null;
}

function showBubble(sel) {
  hideBubble();
  const top = sel.rect.bottom + 8 > innerHeight - 50 ? sel.rect.top - 46 : sel.rect.bottom + 8;
  const left = Math.min(innerWidth - 230, Math.max(8, sel.rect.left + sel.rect.width / 2 - 100));
  bubble = h('div', { class: 'rf-bubble', role: 'toolbar', 'aria-label': 'ReadEase', style: { top: `${top}px`, left: `${left}px` } },
    h('button', { type: 'button', onclick: () => openAssistant(sel.text) }, h('span', { class: 'rf-logo', 'aria-hidden': 'true', text: 'R' }), 'Ask ReadEase'),
    h('button', { type: 'button', 'aria-label': 'Read selection aloud', title: 'Read aloud', onclick: () => { readSelection(); hideBubble(); } }, '🔊'));
  layer('float').append(bubble);
}

function onSelectionEnd(e) {
  if (!enabled || !aiAvailable()) return;
  if (e.target?.closest?.('readease-root') || e.composedPath?.().some((n) => n?.tagName === 'ReadEase-ROOT')) return;
  setTimeout(() => {
    const sel = currentSelection();
    if (sel) showBubble(sel);
    else hideBubble();
  }, 10);
}

function onKeyUp(e) {
  if (e.shiftKey && e.key.startsWith('Arrow')) onSelectionEnd(e);
}

function onScrollHide() {
  if (bubble) hideBubble();
}

export function setAssistant(on, options) {
  opts = { ...opts, ...options };
  if (on === enabled) return;
  enabled = on;
  const fn = on ? 'addEventListener' : 'removeEventListener';
  document[fn]('mouseup', onSelectionEnd, true);
  document[fn]('keyup', onKeyUp, true);
  window[fn]('scroll', onScrollHide, { passive: true, capture: true });
  if (!on) hideBubble();
}

/* ---------------- panel ---------------- */
export function closeAssistant() {
  panel?.remove();
  panel = null;
  session = null;
}

export function openAssistant(text, { action } = {}) {
  hideBubble();
  const selText = text || currentSelection()?.text;
  if (!selText) {
    toast('Select some text first, then open the assistant.', { tone: 'warn' });
    return;
  }
  if (!aiAvailable()) {
    toast('The AI assistant is turned off in ReadEase settings.', { tone: 'warn' });
    return;
  }
  closeAssistant();
  session = { text: selText, turns: [] };
  buildPanel();
  if (action) run(action);
  else panel.querySelector('.rf-chip')?.focus();
}

function buildPanel() {
  const resultBox = h('div', { class: 'rf-result', 'aria-live': 'polite', 'aria-busy': 'false' });
  const actions = h('div', { class: 'rf-actions', role: 'group', 'aria-label': 'Assistant actions' },
    AI_ACTIONS.map((a) => h('button', { class: 'rf-chip', type: 'button', title: a.hint, 'aria-pressed': 'false', 'data-action': a.id, onclick: () => run(a.id), text: a.label })));
  const langSel = h('select', { class: 'rf-select', 'aria-label': 'Translate to' },
    LANGUAGES.map(([code, name]) => h('option', { value: code, text: name, selected: code === opts.targetLanguage })));
  const input = h('input', { type: 'text', placeholder: 'Ask a follow-up question…', 'aria-label': 'Follow-up question', maxlength: '500' });
  const form = h('form', { class: 'rf-followup', onsubmit: (e) => { e.preventDefault(); const q = input.value.trim(); if (q) { input.value = ''; run('followup', q); } } },
    input, h('button', { class: 'rf-btn rf-btn-primary', type: 'submit', text: 'Ask' }));
  const head = h('div', { class: 'rf-panel-head' },
    h('span', { class: 'rf-logo', 'aria-hidden': 'true', text: 'R' }),
    h('h2', { id: 'rf-panel-title', text: 'ReadEase Assistant' }),
    h('button', { class: 'rf-icon-btn', type: 'button', 'aria-label': 'Open in side panel', title: 'Open in side panel', onclick: openSidePanel, text: '⇲' }),
    h('button', { class: 'rf-icon-btn', type: 'button', 'aria-label': 'Close assistant', title: 'Close (Esc)', onclick: closeAssistant, text: '×' }));
  panel = h('section', { class: 'rf-panel', role: 'dialog', 'aria-labelledby': 'rf-panel-title', 'aria-modal': 'false' },
    head,
    h('div', { class: 'rf-panel-body' },
      h('details', { class: 'rf-orig' }, h('summary', { text: 'Original text' }), h('p', { text: session.text })),
      actions,
      h('div', { class: 'rf-row rf-muted' }, h('label', { text: 'Translate to ' }, langSel)),
      resultBox,
      h('div', { class: 'rf-row rf-result-tools', hidden: true },
        h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => speakText(markdownToText(lastContent())), text: '🔊 Read aloud' }),
        h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: copyResult, text: 'Copy' }),
        opts.allowSavingNotes && h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: saveResult, text: 'Save note' }))),
    form);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeAssistant(); } });
  // position: right side, near the top; draggable by its header
  panel.style.top = '72px';
  panel.style.right = '20px';
  makeDraggable(panel, head);
  layer('float').append(panel);
  panel._lang = langSel;
}

function makeDraggable(el, handle) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    const move = (ev) => {
      el.style.left = `${Math.max(0, Math.min(innerWidth - 80, ev.clientX - dx))}px`;
      el.style.top = `${Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy))}px`;
      el.style.right = 'auto';
    };
    const up = () => { removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); };
    addEventListener('pointermove', move, true);
    addEventListener('pointerup', up, true);
  });
}

const lastContent = () => session?.turns.at(-1)?.content || '';

function setPressed(action) {
  panel.querySelectorAll('.rf-chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.action === action)));
}

function showConsent(onAllow) {
  const box = panel.querySelector('.rf-result');
  box.replaceChildren(h('div', { class: 'rf-consent' },
    h('h3', { text: 'Send this text to the AI service?' }),
    h('p', { text: 'To answer, ReadEase sends only the text you selected (and the page title, if enabled) to your ReadEase AI server, which forwards it to the AI provider.' }),
    h('ul', {}, h('li', { text: 'The rest of the page is never sent.' }), h('li', { text: 'Nothing is stored unless you press "Save note".' }), h('li', { text: 'You can withdraw consent in Settings → Privacy.' })),
    h('div', { class: 'rf-row' },
      h('button', { class: 'rf-btn rf-btn-primary', type: 'button', onclick: async () => { await grantConsent(); onAllow(); }, text: 'Allow and continue' }),
      h('button', { class: 'rf-btn', type: 'button', onclick: () => box.replaceChildren(h('p', { class: 'rf-muted', text: 'Nothing was sent. You can still use read-aloud and the reading tools.' })), text: 'Not now' }))));
  box.querySelector('.rf-btn-primary').focus();
}

async function run(action, question) {
  if (!panel || !session) return;
  if (!hasConsent()) return showConsent(() => run(action, question));
  setPressed(action === 'followup' ? null : action);
  const box = panel.querySelector('.rf-result');
  const tools = panel.querySelector('.rf-result-tools');
  if (!opts.keepHistory || action !== 'followup') { session.turns = []; box.replaceChildren(); }
  const loading = h('div', { class: 'rf-loading', role: 'status', 'aria-label': 'Thinking' }, h('div', { class: 'rf-skel', style: { width: '90%' } }), h('div', { class: 'rf-skel', style: { width: '75%' } }), h('div', { class: 'rf-skel', style: { width: '82%' } }));
  if (question) box.append(h('p', { class: 'rf-turn-q', text: question }));
  box.append(loading);
  box.setAttribute('aria-busy', 'true');
  tools.hidden = true;
  const history = session.turns.flatMap((t) => [{ role: 'user', content: t.question || t.action }, { role: 'assistant', content: t.content }]);
  const res = await askAI({ action, text: session.text, question, history, targetLanguage: panel._lang.value });
  if (!panel) return;
  loading.remove();
  box.setAttribute('aria-busy', 'false');
  if (!res.ok) {
    box.append(h('div', { class: 'rf-error', role: 'alert' },
      h('strong', { text: 'Could not get an answer. ' }), h('span', { text: res.error || 'Unknown error' }),
      h('div', { class: 'rf-row', style: { marginTop: '8px' } }, h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => run(action, question), text: 'Try again' }))));
    return;
  }
  session.turns.push({ action, question, content: res.content || '', data: res.data });
  if (action === 'visualize' && res.data) box.append(renderDiagram(res.data));
  box.append(renderMarkdown(res.content || ''));
  tools.hidden = false;
}

async function copyResult() {
  try {
    await navigator.clipboard.writeText(markdownToText(lastContent()));
    toast('Copied.');
  } catch {
    toast('Copy failed: the page blocked clipboard access.', { tone: 'warn' });
  }
}

async function saveResult() {
  const s = await loadSettings();
  if (!s.privacy.allowSavingNotes) return toast('Saving notes is turned off in Privacy settings.', { tone: 'warn' });
  const turn = session.turns.at(-1);
  await saveNote({ title: `${turn.action === 'followup' ? 'Answer' : turn.action[0].toUpperCase() + turn.action.slice(1)}: ${session.text.slice(0, 60)}`, content: turn.content, original: session.text, sourceTitle: pageTitle(), sourceUrl: location.href });
  toast('Saved to ReadEase notes (side panel).');
}

function openSidePanel() {
  send(MSG.OPEN_SIDE_PANEL, { payload: { text: session?.text, turns: session?.turns || [] } });
}

export function selectionText() {
  return currentSelection()?.text || '';
}
