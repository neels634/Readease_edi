/**
 * Reversible link blocking for focus mode. Only real navigation links are
 * stopped: buttons, forms, in-page anchors (#...), javascript: handlers and
 * role="button" links keep working. A toast offers to open the blocked link.
 */
import { isOurNode } from '../../utils/text.js';
import { toast } from '../ui/toast.js';

let active = false;
let lastToast = null;

function navigatingAnchor(target) {
  const a = target?.closest?.('a[href]');
  if (!a || isOurNode(a)) return null;
  const href = a.getAttribute('href').trim();
  if (!href || href.startsWith('#') || href.toLowerCase().startsWith('javascript:')) return null;
  if (a.getAttribute('role') === 'button' || a.hasAttribute('download')) return null;
  return a;
}

function onClick(e) {
  if (e.button > 1) return;
  const a = navigatingAnchor(e.target);
  if (!a) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  lastToast?.();
  const url = a.href;
  lastToast = toast('Link blocked while focus mode is on.', {
    action: { label: 'Open link', run: () => window.open(url, a.target === '_blank' ? '_blank' : '_self', 'noopener') },
    timeout: 3500,
  });
}

export function setLinkBlocking(on) {
  if (on === active) return;
  active = on;
  const fn = on ? 'addEventListener' : 'removeEventListener';
  for (const type of ['click', 'auxclick']) window[fn](type, onClick, true);
  document.documentElement.toggleAttribute('data-rf-links-blocked', on);
}
