import { layer } from './host.js';
import { h } from '../../utils/dom.js';

/**
 * Accessible toast (role=status, announced politely). Optional action button.
 * @param {string} message
 * @param {{action?: {label: string, run: () => void}, timeout?: number, tone?: 'info'|'warn'|'error'}} opts
 */
export function toast(message, { action, timeout = 4000, tone = 'info' } = {}) {
  const box = layer('float');
  let stack = box.querySelector('.rf-toasts');
  if (!stack) {
    stack = h('div', { class: 'rf-toasts', role: 'status', 'aria-live': 'polite' });
    box.append(stack);
  }
  const close = () => t.remove();
  const t = h(
    'div',
    { class: `rf-toast rf-tone-${tone}` },
    h('span', { class: 'rf-toast-dot', 'aria-hidden': 'true' }),
    h('span', { class: 'rf-toast-text', text: message }),
    action && h('button', { class: 'rf-btn rf-btn-sm', type: 'button', onclick: () => { close(); action.run(); }, text: action.label }),
    h('button', { class: 'rf-icon-btn', type: 'button', 'aria-label': 'Dismiss', onclick: close, text: '×' })
  );
  stack.append(t);
  if (timeout) setTimeout(close, timeout);
  return close;
}
