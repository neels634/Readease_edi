/**
 * Heuristic English syllable splitter (no dictionary). Good enough to give
 * visual rhythm for syllable highlighting; not a hyphenation authority.
 */
const VOWELS = 'aeiouy';
const isV = (c) => VOWELS.includes(c);

export function splitSyllables(word) {
  const w = word.toLowerCase();
  if (w.length <= 3 || !/^[a-z']+$/.test(w)) return [word];
  // indices of vowel groups
  const groups = [];
  let i = 0;
  while (i < w.length) {
    if (isV(w[i]) && !(w[i] === 'y' && i === 0)) {
      const s = i;
      while (i < w.length && isV(w[i])) i++;
      groups.push([s, i]);
    } else i++;
  }
  // silent trailing 'e' (but not "-le")
  if (groups.length > 1) {
    const last = groups[groups.length - 1];
    if (last[0] === w.length - 1 && w.endsWith('e') && !w.endsWith('le')) groups.pop();
    else if (w.endsWith('es') || w.endsWith('ed')) {
      if (last[0] === w.length - 2 && !/[td]e[sd]$/.test(w) && !/(s|z|x|ch|sh)es$/.test(w)) groups.pop();
    }
  }
  if (groups.length <= 1) return [word];
  const cuts = [];
  for (let g = 0; g < groups.length - 1; g++) {
    const endV = groups[g][1];
    const nextV = groups[g + 1][0];
    const cons = nextV - endV;
    let cut;
    if (cons <= 1) cut = endV; // V-CV
    else if (cons === 2) {
      const pair = w.slice(endV, endV + 2);
      cut = /^(ch|sh|th|ph|wh|ck|ng|gh)$/.test(pair) ? (pair === 'ck' || pair === 'ng' ? endV + 2 : endV) : endV + 1; // VC-CV
    } else cut = endV + 1; // VC-CCV
    cuts.push(cut);
  }
  const parts = [];
  let prev = 0;
  for (const c of cuts) {
    if (c > prev && c < w.length) {
      parts.push(word.slice(prev, c));
      prev = c;
    }
  }
  parts.push(word.slice(prev));
  return parts.filter(Boolean);
}

export function countSyllables(word) {
  return splitSyllables(word).length;
}
