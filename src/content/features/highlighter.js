/**
 * Thin wrapper around the CSS Custom Highlight API. Highlights are pure
 * rendering: no DOM changes, nothing to undo on the page.
 */
const supported = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';

export function setHighlight(name, ranges) {
  if (!supported) return false;
  const list = (Array.isArray(ranges) ? ranges : [ranges]).filter(Boolean);
  if (!list.length) {
    CSS.highlights.delete(name);
    return true;
  }
  const hl = new Highlight(...list);
  if (name === 'rf-word' || name === 'rf-step') hl.priority = 2;
  CSS.highlights.set(name, hl);
  return true;
}

export function clearHighlight(name) {
  if (supported) CSS.highlights.delete(name);
}

export function clearAllHighlights() {
  if (!supported) return;
  for (const key of [...CSS.highlights.keys()]) if (key.startsWith('rf-')) CSS.highlights.delete(key);
}

export const highlightsSupported = supported;
