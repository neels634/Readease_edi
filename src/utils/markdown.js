/**
 * Minimal, safe Markdown → DOM renderer for AI output. Never uses innerHTML:
 * every piece of model output becomes a text node, so there is no HTML injection.
 * Supports headings, paragraphs, bullet/numbered lists, blockquotes, **bold**,
 * *italic*, `code` and ==highlight==.
 */

function inline(parent, text, doc) {
  const re = /(\*\*[^*]+\*\*|==[^=]+==|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) parent.append(doc.createTextNode(text.slice(last, m.index)));
    const tok = m[0];
    let el;
    if (tok.startsWith('**')) { el = doc.createElement('strong'); el.textContent = tok.slice(2, -2); }
    else if (tok.startsWith('==')) { el = doc.createElement('mark'); el.textContent = tok.slice(2, -2); }
    else if (tok.startsWith('`')) { el = doc.createElement('code'); el.textContent = tok.slice(1, -1); }
    else { el = doc.createElement('em'); el.textContent = tok.slice(1, -1); }
    parent.append(el);
    last = m.index + tok.length;
  }
  if (last < text.length) parent.append(doc.createTextNode(text.slice(last)));
}

/**
 * @param {string} md
 * @param {{doc?: Document, headingBase?: number}} opts headingBase shifts levels so
 *   "#" becomes an h3 inside panels (keeps a logical heading hierarchy).
 * @returns {DocumentFragment}
 */
export function renderMarkdown(md, { doc = document, headingBase = 3 } = {}) {
  const frag = doc.createDocumentFragment();
  const lines = String(md || '').replace(/\r/g, '').split('\n');
  let list = null;
  let listType = null;
  let para = [];

  const flushPara = () => {
    if (!para.length) return;
    const p = doc.createElement('p');
    inline(p, para.join(' '), doc);
    frag.append(p);
    para = [];
  };
  const closeList = () => { list = null; listType = null; };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flushPara(); closeList(); continue; }
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      flushPara(); closeList();
      const level = Math.min(6, headingBase + m[1].length - 1);
      const h = doc.createElement('h' + level);
      inline(h, m[2], doc);
      frag.append(h);
    } else if ((m = line.match(/^\s*[-*•]\s+(.*)$/)) || (m = line.match(/^\s*(\d+)[.)]\s+(.*)$/))) {
      flushPara();
      const ordered = /^\s*\d/.test(line);
      const type = ordered ? 'ol' : 'ul';
      if (!list || listType !== type) {
        list = doc.createElement(type);
        listType = type;
        frag.append(list);
      }
      const li = doc.createElement('li');
      inline(li, ordered ? m[2] : m[1], doc);
      list.append(li);
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flushPara(); closeList();
      const q = doc.createElement('blockquote');
      inline(q, m[1], doc);
      frag.append(q);
    } else {
      closeList();
      para.push(line.trim());
    }
  }
  flushPara();
  return frag;
}

/** Plain text version of markdown (for speech and clipboard). */
export function markdownToText(md) {
  return String(md || '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|\s)[*_]([^*_]+)[*_]/g, '$1$2')
    .replace(/^\s*[-*•]\s+/gm, '• ')
    .trim();
}
