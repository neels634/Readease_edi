/**
 * Text size scaling that works on px-based sites (where root font-size tricks
 * fail). Two passes: read every original computed size, then write scaled px.
 * Original inline values are kept in a WeakMap and restored exactly.
 */
import { isOurNode } from '../../utils/text.js';

const originals = new WeakMap(); // el -> { inline, priority, basePx }
let tracked = new Set();
let scale = 1;
const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|SVG|PATH|IMG|VIDEO|CANVAS|IFRAME|BR|HR|INPUT|SELECT|TEXTAREA|OPTION)$/;
const MAX_ELEMENTS = 8000;

function hasDirectText(el) {
  for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
  return false;
}

function candidates(root) {
  const out = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let n = root.nodeType === 1 ? root : walker.nextNode();
  while (n && out.length < MAX_ELEMENTS) {
    if (!SKIP.test(n.tagName.toUpperCase()) && !originals.has(n) && !isOurNode(n) && hasDirectText(n)) out.push(n);
    n = walker.nextNode();
  }
  return out;
}

function scaledAncestorRatio(el) {
  let p = el.parentElement;
  while (p) {
    const o = originals.get(p);
    if (o) return o.basePx / parseFloat(getComputedStyle(p).fontSize || o.basePx);
    p = p.parentElement;
  }
  return 1;
}

function track(els, isNew) {
  // read pass
  const reads = els.map((el) => {
    let px = parseFloat(getComputedStyle(el).fontSize) || 16;
    if (isNew && scale !== 1) px *= scaledAncestorRatio(el);
    return [el, px];
  });
  // write pass
  for (const [el, px] of reads) {
    originals.set(el, { inline: el.style.getPropertyValue('font-size'), priority: el.style.getPropertyPriority('font-size'), basePx: px });
    tracked.add(el);
    el.style.setProperty('font-size', `${round(px * scale)}px`, 'important');
  }
}

const round = (n) => Math.round(n * 100) / 100;

export function setTextScale(next) {
  if (next === scale && (next === 1 || tracked.size)) return;
  scale = next;
  if (scale === 1) return restoreAll();
  if (!tracked.size) return track(candidates(document.body), false);
  for (const el of tracked) {
    const o = originals.get(el);
    if (o && el.isConnected) el.style.setProperty('font-size', `${round(o.basePx * scale)}px`, 'important');
  }
}

/** Called by the mutation observer for newly added subtrees. */
export function scaleNewNodes(nodes) {
  if (scale === 1) return;
  for (const node of nodes) if (node.nodeType === 1 && node.isConnected) track(candidates(node), true);
}

export function restoreAll() {
  for (const el of tracked) {
    const o = originals.get(el);
    if (!o) continue;
    if (o.inline) el.style.setProperty('font-size', o.inline, o.priority);
    else el.style.removeProperty('font-size');
    originals.delete(el);
  }
  tracked = new Set();
  scale = 1;
}

export const currentScale = () => scale;
