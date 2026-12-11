/**
 * Text mapping utilities. A TextMap flattens the text nodes of an element so
 * sentences/words found in the flat string can be turned back into DOM Ranges
 * (used by highlights and speech) without modifying the page.
 */

export const BLOCK_SELECTOR = 'p, li, dd, dt, blockquote, h1, h2, h3, h4, h5, h6, figcaption, td, th, pre, summary, caption';
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'MATH', 'TEXTAREA', 'INPUT', 'SELECT', 'BUTTON']);

export function isOurNode(node) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  return !!el?.closest?.('readease-root, [data-rf-ui]');
}

export function textNodesOf(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || SKIP_TAGS.has(p.tagName.toUpperCase())) return NodeFilter.FILTER_REJECT;
      if (p.closest('sup.reference, .mw-editsection, [aria-hidden="true"], readease-root')) return NodeFilter.FILTER_REJECT;
      return n.nodeValue.length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
}

export class TextMap {
  constructor(el) {
    this.el = el;
    this.nodes = textNodesOf(el);
    this.starts = [];
    let text = '';
    for (const n of this.nodes) {
      this.starts.push(text.length);
      text += n.nodeValue;
    }
    this.text = text;
  }

  /** Locate flat offset → { node, offset } */
  locate(pos) {
    const { nodes, starts } = this;
    if (!nodes.length) return null;
    let lo = 0, hi = nodes.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= pos) lo = mid; else hi = mid - 1;
    }
    const node = nodes[lo];
    return { node, offset: Math.min(pos - starts[lo], node.nodeValue.length) };
  }

  /** Flat offset of a (textNode, offset) pair, or -1 */
  offsetOf(node, offset) {
    const i = this.nodes.indexOf(node);
    return i === -1 ? -1 : this.starts[i] + offset;
  }

  range(start, end) {
    const a = this.locate(start);
    const b = this.locate(Math.max(start, end));
    if (!a || !b) return null;
    const r = document.createRange();
    try {
      r.setStart(a.node, a.offset);
      r.setEnd(b.node, b.offset);
    } catch {
      return null;
    }
    return r;
  }
}

const segCache = new Map();
function segmenter(granularity, lang = 'en') {
  const key = granularity + lang;
  if (!segCache.has(key)) segCache.set(key, new Intl.Segmenter(lang, { granularity }));
  return segCache.get(key);
}

/** Sentences as {start, end, text}, whitespace trimmed. */
export function sentences(text, lang) {
  const out = [];
  for (const seg of segmenter('sentence', lang).segment(text)) {
    const raw = seg.segment;
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const start = seg.index + lead;
    out.push({ start, end: start + trimmed.length, text: trimmed });
  }
  return out;
}

/** Word-like segments as {start, end, text}. */
export function words(text, lang) {
  const out = [];
  for (const seg of segmenter('word', lang).segment(text)) {
    if (seg.isWordLike) out.push({ start: seg.index, end: seg.index + seg.segment.length, text: seg.segment });
  }
  return out;
}

export function caretAt(x, y) {
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    if (p && p.offsetNode) return { node: p.offsetNode, offset: p.offset };
  }
  if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y);
    if (r) return { node: r.startContainer, offset: r.startOffset };
  }
  return null;
}

/** Closest readable block for a node. */
export function blockFor(node) {
  let el = node?.nodeType === 1 ? node : node?.parentElement;
  if (!el || isOurNode(el)) return null;
  const direct = el.closest(BLOCK_SELECTOR);
  if (direct) return direct;
  while (el && el !== document.body) {
    const d = getComputedStyle(el).display;
    if (d !== 'inline' && d !== 'contents' && el.textContent.trim().length > 20) return el;
    el = el.parentElement;
  }
  return null;
}

/** Readable blocks inside root: innermost matches, visible, with text. */
export function readableBlocks(root) {
  const all = [...root.querySelectorAll(BLOCK_SELECTOR)];
  const set = new Set(all);
  return all.filter((el) => {
    if (isOurNode(el)) return false;
    if (el.closest('nav, footer, [role="navigation"], .navbox, .reflist, .mw-references-wrap')) return false;
    for (const child of el.querySelectorAll(BLOCK_SELECTOR)) if (set.has(child)) return false;
    if (el.checkVisibility && !el.checkVisibility()) return false;
    return el.textContent.trim().length > 1;
  });
}

export function wordCount(text) {
  return (text.match(/\S+/g) || []).length;
}
