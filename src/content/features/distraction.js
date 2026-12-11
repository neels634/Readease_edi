/**
 * Hides sidebars and page chrome by marking elements with data-rf-hidden
 * (styled display:none by pagestyle.js). The article itself and anything
 * containing it is never hidden. Unmarking restores the page.
 */
import { findArticle } from './extractor.js';

const SIDEBAR = 'aside, [role="complementary"], #sidebar, .sidebar, [class*="sidebar" i], [id*="sidebar" i], .vector-column-end, #mw-panel, .mw-portlet-coll-print_export, [class*="related-" i], [class*="recommended" i], [class*="newsletter" i], [class*="cookie-banner" i]';
const CHROME = 'header, nav, footer, [role="banner"], [role="navigation"], [role="contentinfo"], aside, [role="complementary"]';

const marked = new Set();

function safeToHide(el, article) {
  if (!el || el === document.body || el === document.documentElement) return false;
  if (el.closest('readflow-root')) return false;
  if (article && (el.contains(article) || article.contains(el))) return false;
  if (el.matches('dialog[open], [role="dialog"], [aria-modal="true"]')) return false;
  return true;
}

function mark(el) {
  el.setAttribute('data-rf-hidden', '');
  marked.add(el);
}

export function applyDistraction({ hideSidebars, simplifiedView }) {
  unmarkAll();
  if (!hideSidebars && !simplifiedView) return;
  const { root, isArticle } = findArticle(true);
  const article = isArticle ? root : null;
  if (hideSidebars) {
    for (const el of document.querySelectorAll(SIDEBAR)) if (safeToHide(el, article ?? document.querySelector('main'))) mark(el);
  }
  if (simplifiedView && article) {
    // walk up from the article: hide chrome-like siblings at every level
    let node = article;
    while (node && node !== document.body) {
      const parent = node.parentElement;
      if (!parent) break;
      for (const sib of parent.children) {
        if (sib === node) continue;
        if (sib.matches(CHROME) || sib.querySelector(':scope > nav, :scope > [role="navigation"]')) {
          if (safeToHide(sib, article)) mark(sib);
        }
      }
      node = parent;
    }
  }
}

export function unmarkAll() {
  for (const el of marked) el.removeAttribute('data-rf-hidden');
  marked.clear();
}
