/**
 * Renders the "Visualize" AI result: a small JSON diagram spec, drawn with
 * plain HTML/CSS (no external libraries, no innerHTML).
 *
 * Spec: { type: 'flow'|'hierarchy'|'comparison'|'timeline'|'cycle',
 *         title, nodes?: [{label, detail?, children?}], columns?, rows? }
 */

const el = (doc, tag, cls, text) => {
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = String(text);
  return e;
};

function nodeCard(doc, n) {
  const card = el(doc, 'div', 'rf-dg-node');
  card.append(el(doc, 'div', 'rf-dg-label', n.label ?? n.title ?? ''));
  if (n.detail) card.append(el(doc, 'div', 'rf-dg-detail', n.detail));
  return card;
}

function tree(doc, nodes, depth = 0) {
  const ul = el(doc, 'ul', 'rf-dg-tree');
  ul.setAttribute('role', depth ? 'group' : 'tree');
  for (const n of nodes || []) {
    const li = el(doc, 'li');
    li.setAttribute('role', 'treeitem');
    li.append(nodeCard(doc, n));
    if (n.children?.length) li.append(tree(doc, n.children, depth + 1));
    ul.append(li);
  }
  return ul;
}

export function renderDiagram(spec, { doc = document } = {}) {
  const wrap = el(doc, 'figure', 'rf-dg');
  if (!spec || typeof spec !== 'object') {
    wrap.append(el(doc, 'p', null, 'No diagram could be produced for this text.'));
    return wrap;
  }
  const type = spec.type || 'flow';
  wrap.dataset.type = type;
  if (spec.title) wrap.append(el(doc, 'figcaption', 'rf-dg-title', spec.title));

  if (type === 'hierarchy') {
    wrap.append(tree(doc, spec.nodes));
  } else if (type === 'comparison' && Array.isArray(spec.columns)) {
    const table = el(doc, 'table', 'rf-dg-table');
    const thead = el(doc, 'thead');
    const hr = el(doc, 'tr');
    for (const c of spec.columns) hr.append(el(doc, 'th', null, c));
    thead.append(hr);
    const tbody = el(doc, 'tbody');
    for (const row of spec.rows || []) {
      const tr = el(doc, 'tr');
      row.forEach((cell, i) => tr.append(el(doc, i === 0 ? 'th' : 'td', null, cell)));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.append(table);
  } else {
    // flow, timeline, cycle: ordered steps with connectors
    const ol = el(doc, 'ol', 'rf-dg-steps');
    (spec.nodes || []).forEach((n, i) => {
      const li = el(doc, 'li', 'rf-dg-step');
      if (type === 'timeline' && n.when) li.append(el(doc, 'div', 'rf-dg-when', n.when));
      li.append(nodeCard(doc, n));
      ol.append(li);
      if (i < spec.nodes.length - 1) {
        const arrow = el(doc, 'li', 'rf-dg-arrow', type === 'timeline' ? '│' : '↓');
        arrow.setAttribute('aria-hidden', 'true');
        ol.append(arrow);
      }
    });
    if (type === 'cycle' && spec.nodes?.length > 1) {
      const back = el(doc, 'li', 'rf-dg-arrow', '↺ back to the start');
      back.setAttribute('aria-hidden', 'true');
      ol.append(back);
    }
    wrap.append(ol);
  }
  return wrap;
}

/** Shared CSS for diagrams (used by the in-page panel and the side panel). */
export const DIAGRAM_CSS = `
.rf-dg{margin:.5rem 0;padding:0}
.rf-dg-title{font-weight:700;margin-bottom:.5rem}
.rf-dg-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;align-items:stretch}
.rf-dg-arrow{text-align:center;opacity:.6;font-size:1.1em;line-height:1.4}
.rf-dg-node{border:1.5px solid var(--rf-border,#cbd5e1);border-left:4px solid var(--rf-accent,#4f46e5);border-radius:10px;padding:.5rem .7rem;background:var(--rf-surface-2,#f8fafc)}
.rf-dg-label{font-weight:650}
.rf-dg-detail{font-size:.9em;opacity:.85;margin-top:.15rem}
.rf-dg-when{font-size:.8em;font-weight:700;color:var(--rf-accent,#4f46e5);margin:0 0 .2rem}
.rf-dg-tree{list-style:none;margin:0;padding-left:0}
.rf-dg-tree .rf-dg-tree{padding-left:1.1rem;border-left:2px solid var(--rf-border,#cbd5e1);margin:.35rem 0 .35rem .6rem}
.rf-dg-tree li{margin:.35rem 0}
.rf-dg-table{border-collapse:collapse;width:100%;font-size:.92em}
.rf-dg-table th,.rf-dg-table td{border:1px solid var(--rf-border,#cbd5e1);padding:.35rem .5rem;text-align:left;vertical-align:top}
.rf-dg-table thead th{background:var(--rf-surface-2,#f1f5f9)}
`;
