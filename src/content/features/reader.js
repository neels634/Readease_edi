/**
 * Reader view (the "simplified reading interface"): a clean, sanitised copy of
 * the article inside ReadEase's shadow DOM, styled with the user's reading
 * settings. The original page is untouched underneath; Esc closes.
 * Optional per-paragraph AI simplification keeps the original paragraph visible.
 */
import { layer } from '../ui/host.js';
import { h } from '../../utils/dom.js';
import { findArticle, pageTitle } from './extractor.js';
import { readPage, stop as stopSpeech } from './tts.js';
import { askAI, hasConsent, grantConsent, aiAvailable } from '../ai.js';
import { renderMarkdown } from '../../utils/markdown.js';
import { toast } from '../ui/toast.js';
import { ensureFont } from './fonts.js';

const KEEP = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'EM', 'STRONG', 'B', 'I', 'MARK', 'SUB', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'FIGURE', 'FIGCAPTION', 'IMG', 'A', 'BR', 'DL', 'DT', 'DD', 'HR', 'CAPTION']);
const DROP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'NAV', 'ASIDE', 'FOOTER', 'FORM', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'IFRAME', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'OBJECT', 'EMBED', 'TEMPLATE', 'DIALOG', 'HEADER']);
const DROP_SEL = '.mw-editsection, sup.reference, .reference, [aria-hidden="true"], .navbox, .noprint, .mw-jump-link, .shortdescription, [role="navigation"], [data-rf-hidden], .ad, .ads, [class*="advert" i], [class*="share" i], [class*="social" i]';

let view = null;
let fontStep = 0;
let theme = 'auto';
let lastCfg = null;
let savedOverflow = null;

function sanitize(src, dest, depth = 0) {
  if (depth > 40) return;
  for (const node of src.childNodes) {
    if (node.nodeType === 3) { dest.append(node.nodeValue); continue; }
    if (node.nodeType !== 1) continue;
    const tag = node.tagName.toUpperCase();
    if (DROP.has(tag) || node.matches(DROP_SEL)) continue;
    if (node.checkVisibility && !node.checkVisibility()) continue;
    if (KEEP.has(tag)) {
      const el = document.createElement(tag.toLowerCase());
      if (tag === 'IMG') {
        const s = node.currentSrc || node.src;
        if (!/^https?:/i.test(s)) continue;
        el.src = s;
        el.alt = node.alt || '';
        el.loading = 'lazy';
        el.referrerPolicy = 'no-referrer';
      } else if (tag === 'A') {
        const href = node.href;
        if (/^https?:/i.test(href)) { el.href = href; el.target = '_blank'; el.rel = 'noopener noreferrer'; }
      } else if ((tag === 'TD' || tag === 'TH') && node.colSpan > 1) el.colSpan = node.colSpan;
      sanitize(node, el, depth + 1);
      if (tag !== 'IMG' && tag !== 'BR' && tag !== 'HR' && !el.textContent.trim() && !el.querySelector('img')) continue;
      dest.append(el);
    } else {
      sanitize(node, dest, depth + 1); // flatten div/span/section
    }
  }
}

function themeColors(cfg) {
  const t = theme === 'auto' ? (cfg.colors ? 'page' : 'light') : theme;
  if (t === 'page' && cfg.colors) return { bg: cfg.colors.bg, fg: cfg.colors.fg, link: cfg.colors.link };
  return { light: { bg: '#fbfbf8', fg: '#1d1f24', link: '#0b57d0' }, dark: { bg: '#15171c', fg: '#e8e8e8', link: '#8ab4f8' }, sepia: { bg: '#f4ecd8', fg: '#433422', link: '#8a4b0f' } }[t] || { bg: '#fbfbf8', fg: '#1d1f24', link: '#0b57d0' };
}

function applyVars(cfg) {
  if (!view) return;
  const t = cfg.typography;
  const c = themeColors(cfg);
  const size = 19 * t.fontScale * (1 + fontStep * 0.1);
  Object.entries({
    '--rd-bg': c.bg, '--rd-fg': c.fg, '--rd-link': c.link,
    '--rd-font': t.fontFamily || 'Charter, Georgia, "Iowan Old Style", serif',
    '--rd-size': `${size}px`, '--rd-lh': String(t.lineHeight || 1.7),
    '--rd-ls': `${t.letterSpacing || 0}em`, '--rd-ws': `${t.wordSpacing || 0}em`,
    '--rd-ps': `${t.paragraphSpacing || 1.1}em`, '--rd-width': `${t.readingWidth || 68}ch`,
  }).forEach(([k, v]) => view.style.setProperty(k, v));
}

async function simplifyParagraph(p, btn) {
  if (!aiAvailable()) return toast('The AI assistant is turned off in settings.', { tone: 'warn' });
  if (!hasConsent()) {
    if (!confirm('Send this paragraph to the ReadEase AI service to simplify it?')) return;
    await grantConsent();
  }
  const existing = p.nextElementSibling?.nextElementSibling;
  if (existing?.classList.contains('rf-simplified')) { existing.remove(); btn.textContent = 'Simplify'; return; }
  btn.disabled = true;
  btn.textContent = 'Simplifying…';
  const res = await askAI({ action: 'simplify', text: p.textContent.trim() });
  btn.disabled = false;
  if (!res.ok) { btn.textContent = 'Simplify'; return toast(res.error, { tone: 'error' }); }
  const box = h('div', { class: 'rf-simplified', role: 'note', 'aria-label': 'Simplified version' });
  box.append(renderMarkdown(res.content, { headingBase: 4 }));
  btn.parentElement.after(box);
  btn.textContent = 'Hide simple version';
}

export function openReader(cfg) {
  lastCfg = cfg;
  closeReader();
  if (cfg.typography.fontFile) ensureFont(cfg.typography.fontFile);
  const { root, isArticle } = findArticle(true);
  if (!isArticle) toast('No clear article found; showing the main page text.', { tone: 'warn' });
  const doc = h('article', { class: 'rf-reader-doc', lang: document.documentElement.lang || 'en' });
  if (!root.querySelector('h1')) doc.append(h('h1', { text: pageTitle() }));
  sanitize(root, doc);
  if (cfg.ai.enabled) {
    for (const p of doc.querySelectorAll('p')) {
      if (p.textContent.trim().length < 140) continue;
      const btn = h('button', { class: 'rf-btn rf-btn-sm', type: 'button', text: 'Simplify' });
      btn.addEventListener('click', () => simplifyParagraph(p, btn));
      p.after(h('span', { class: 'rf-para-tools' }, btn));
    }
  }
  const themeSel = h('select', { class: 'rf-select', 'aria-label': 'Reader colours' },
    [['auto', 'Colours: auto'], ['light', 'Light'], ['dark', 'Dark'], ['sepia', 'Sepia']].map(([v, l]) => h('option', { value: v, text: l, selected: v === theme })));
  themeSel.addEventListener('change', () => { theme = themeSel.value; applyVars(lastCfg); });
  const bar = h('div', { class: 'rf-reader-bar', role: 'toolbar', 'aria-label': 'Reader view tools' },
    h('span', { class: 'rf-logo', 'aria-hidden': 'true', text: 'R' }),
    h('button', { class: 'rf-btn rf-btn-sm', type: 'button', 'aria-label': 'Smaller text', onclick: () => { fontStep = Math.max(-4, fontStep - 1); applyVars(lastCfg); }, text: 'A−' }),
    h('button', { class: 'rf-btn rf-btn-sm', type: 'button', 'aria-label': 'Larger text', onclick: () => { fontStep = Math.min(10, fontStep + 1); applyVars(lastCfg); }, text: 'A+' }),
    themeSel,
    h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => readPage(doc), text: '🔊 Read aloud' }),
    h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => stopSpeech(), text: 'Stop' }),
    h('button', { class: 'rf-btn rf-btn-sm rf-btn-primary', type: 'button', onclick: closeReader, text: 'Close reader (Esc)' }));
  view = h('div', { class: 'rf-reader', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Reader view: ${pageTitle()}` }, bar, doc);
  view.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeReader(); });
  layer('float').append(view);
  applyVars(cfg);
  savedOverflow = [document.documentElement.style.getPropertyValue('overflow'), document.documentElement.style.getPropertyPriority('overflow')];
  document.documentElement.style.setProperty('overflow', 'hidden', 'important');
  bar.querySelector('.rf-btn-primary').focus();
}

export function closeReader() {
  if (!view) return;
  stopSpeech();
  view.remove();
  view = null;
  if (savedOverflow?.[0]) document.documentElement.style.setProperty('overflow', savedOverflow[0], savedOverflow[1]);
  else document.documentElement.style.removeProperty('overflow');
}

export function updateReader(cfg) {
  lastCfg = cfg;
  applyVars(cfg);
}

export const readerOpen = () => !!view;
