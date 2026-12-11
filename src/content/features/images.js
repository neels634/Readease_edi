/**
 * AI image descriptions (low vision). Hovering a meaningful image shows a
 * "Describe" button; the description appears in a card and can be applied as
 * alt text (original alt restored when the feature is turned off).
 */
import { layer } from '../ui/host.js';
import { h } from '../../utils/dom.js';
import { describeImage, hasConsent, grantConsent, aiAvailable } from '../ai.js';
import { renderMarkdown, markdownToText } from '../../utils/markdown.js';
import { speakText } from './tts.js';
import { toast } from '../ui/toast.js';

let enabled = false;
let btn = null;
let card = null;
let current = null;
const altChanges = new Map(); // img -> original alt (or null)

function removeBtn() { btn?.remove(); btn = null; current = null; }
function closeCard() { card?.remove(); card = null; }

function onOver(e) {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || img === current) return;
  const r = img.getBoundingClientRect();
  if (r.width < 80 || r.height < 60) return;
  removeBtn();
  current = img;
  btn = h('button', { class: 'rf-btn rf-btn-sm rf-imgbtn', type: 'button', 'aria-label': 'Describe this image with READFLOW', style: { top: `${Math.max(4, r.top + 6)}px`, left: `${Math.max(4, r.left + 6)}px` }, onclick: () => describe(img), text: '🖼 Describe' });
  layer('float').append(btn);
}

function onScroll() {
  // keep the button attached to its image while the page scrolls
  if (!btn || !current) return;
  const r = current.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return removeBtn();
  btn.style.top = `${Math.max(4, r.top + 6)}px`;
  btn.style.left = `${Math.max(4, r.left + 6)}px`;
}

export async function describe(img) {
  removeBtn();
  closeCard();
  if (!aiAvailable()) return toast('The AI assistant is turned off in settings.', { tone: 'warn' });
  const src = img.currentSrc || img.src;
  if (!/^https?:/i.test(src)) return toast('This image cannot be described (it is not a public web image).', { tone: 'warn' });
  const body = h('div', { class: 'rf-result', 'aria-live': 'polite' });
  card = h('div', { class: 'rf-wordcard', role: 'dialog', 'aria-label': 'Image description', style: { top: '80px', right: '20px' } },
    h('div', { class: 'rf-row', style: { justifyContent: 'space-between' } }, h('h2', { text: 'Image description' }), h('button', { class: 'rf-icon-btn', type: 'button', 'aria-label': 'Close', onclick: closeCard, text: '×' })),
    body);
  card.addEventListener('keydown', (e) => e.key === 'Escape' && closeCard());
  layer('float').append(card);
  const go = async () => {
    body.replaceChildren(h('div', { class: 'rf-loading', role: 'status', 'aria-label': 'Describing image' }, h('div', { class: 'rf-skel' }), h('div', { class: 'rf-skel', style: { width: '70%' } })));
    const res = await describeImage(src, img.alt);
    if (!card) return;
    if (!res.ok) return body.replaceChildren(h('p', { class: 'rf-error', role: 'alert', text: res.error }));
    const text = markdownToText(res.content);
    body.replaceChildren(renderMarkdown(res.content), h('div', { class: 'rf-row' },
      h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => speakText(text), text: '🔊 Read aloud' }),
      h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => {
        if (!altChanges.has(img)) altChanges.set(img, img.getAttribute('alt'));
        img.setAttribute('alt', text.split('\n')[0].slice(0, 300));
        toast('Description added as alt text for screen readers.');
      }, text: 'Use as alt text' })));
    body.querySelector('button')?.focus();
  };
  if (!hasConsent()) {
    body.replaceChildren(h('p', { text: 'Send this image\'s web address to the AI service to describe it?' }),
      h('div', { class: 'rf-row' }, h('button', { class: 'rf-btn rf-btn-primary rf-btn-sm', type: 'button', onclick: async () => { await grantConsent(); go(); }, text: 'Allow' }),
        h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: closeCard, text: 'Not now' })));
    body.querySelector('button').focus();
  } else go();
}

export function setImageDescriptions(on) {
  if (on === enabled) return;
  enabled = on;
  const fn = on ? 'addEventListener' : 'removeEventListener';
  document[fn]('mouseover', onOver, true);
  window[fn]('scroll', onScroll, { passive: true, capture: true });
  if (!on) {
    removeBtn();
    closeCard();
    for (const [img, alt] of altChanges) alt == null ? img.removeAttribute('alt') : img.setAttribute('alt', alt);
    altChanges.clear();
  }
}
