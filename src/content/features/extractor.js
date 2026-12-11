/**
 * Resilient article detection. Tries known article containers first
 * (Wikipedia, docs sites, news), then scores candidates by paragraph text
 * density, then falls back to <main> or <body>. Never modifies content;
 * it only marks the chosen root with a data attribute that is removed on cleanup.
 */
import { isOurNode } from '../../utils/text.js';

const KNOWN = [
  '#mw-content-text .mw-parser-output', // Wikipedia / MediaWiki
  'article[itemprop="articleBody"]',
  '[itemprop="articleBody"]',
  '.markdown-body', // GitHub, many docs
  'main article',
  '.theme-doc-markdown', // Docusaurus
  '.rst-content [role="main"]', // Read the Docs / Sphinx
  '.md-content__inner', // MkDocs Material
  '.post-content', '.entry-content', '.article-body', '.article__body', '.story-body',
  'article',
  '[role="main"]',
  'main',
];

const NEGATIVE = /comment|sidebar|footer|nav|menu|promo|related|share|social|advert|banner|cookie|subscribe|newsletter|breadcrumb|widget|sponsor/i;

let cached = null;
let cachedAt = 0;

function textLen(el) {
  let n = 0;
  for (const p of el.querySelectorAll('p')) n += p.textContent.trim().length;
  return n;
}

function scoreCandidates() {
  const scores = new Map();
  for (const p of document.querySelectorAll('p')) {
    if (isOurNode(p)) continue;
    const len = p.textContent.trim().length;
    if (len < 60) continue;
    const pts = 1 + Math.min(3, Math.floor(len / 100)) + (p.textContent.match(/,/g) || []).length * 0.25;
    let node = p.parentElement;
    let depth = 0;
    while (node && node !== document.documentElement && depth < 3) {
      const sig = `${node.id} ${node.className}`;
      const penalty = typeof sig === 'string' && NEGATIVE.test(sig) ? 0.3 : 1;
      scores.set(node, (scores.get(node) || 0) + (pts * penalty) / (depth + 1));
      node = node.parentElement;
      depth++;
    }
  }
  let best = null;
  let bestScore = 0;
  for (const [node, s] of scores) {
    if (s > bestScore) { best = node; bestScore = s; }
  }
  return bestScore >= 5 ? best : null;
}

/** Returns { root, isArticle } and caches it for 3s (pages change). */
export function findArticle(force = false) {
  if (!force && cached && Date.now() - cachedAt < 3000 && cached.root.isConnected) return cached;
  let root = null;
  for (const sel of KNOWN) {
    const el = document.querySelector(sel);
    if (el && textLen(el) > 400) { root = el; break; }
  }
  if (!root) root = scoreCandidates();
  const isArticle = !!root;
  if (!root) root = document.querySelector('main') || document.body;
  cached = { root, isArticle };
  cachedAt = Date.now();
  return cached;
}

export function markArticle(on) {
  document.querySelectorAll('[data-rf-article]').forEach((el) => el.removeAttribute('data-rf-article'));
  if (!on) return null;
  const { root, isArticle } = findArticle(true);
  if (isArticle && root !== document.body) root.setAttribute('data-rf-article', '');
  return isArticle ? root : null;
}

export function pageTitle() {
  return document.querySelector('h1')?.textContent.trim() || document.title;
}
