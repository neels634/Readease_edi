/**
 * Builds one stylesheet from the effective config and attaches it through
 * document.adoptedStyleSheets. Removing the sheet restores the page exactly.
 */

const sheet = new CSSStyleSheet();
let attached = false;

const NOT_OURS = ':not(readease-root)';
const ICONISH =
  ':not(code, pre, pre *, kbd, samp, svg, svg *, math, math *, i[class], [class*="icon" i], [class*="fa-"], [class*="glyph" i], .material-icons, .material-symbols-outlined, .material-symbols-rounded, [aria-hidden="true"], readease-root)';

const AD_SELECTORS = [
  'ins.adsbygoogle', '[id^="google_ads_"]', '[id^="div-gpt-ad"]', '[id*="gpt-ad" i]',
  'iframe[src*="doubleclick.net"]', 'iframe[src*="googlesyndication"]', 'iframe[id^="google_ads_iframe"]',
  'iframe[src*="amazon-adsystem"]', '[data-ad-slot]', '[data-ad-unit]', '[data-adunit]', '[data-google-query-id]',
  '[class*="ad-slot" i]', '[class*="ad-container" i]', '[class*="adContainer"]', '[class*="advert" i]', '[id*="advert" i]',
  '[aria-label="Advertisement" i]', '[aria-label="Sponsored" i]', '.taboola', '[id^="taboola"]', '.OUTBRAIN', '.trc_related_container',
  '[class*="sponsor" i]:not(body):not(html)', '.ad', '.ads', '.adsbox', '.ad-banner', '#ad', '#ads',
];

function cursorSvg(size) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32"><path d="M3 2 L3 26 L9.5 20 L14 30 L18.5 28 L14 18.5 L23 18.5 Z" fill="#000" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") 2 2, auto`;
}

export function buildCss(cfg) {
  const t = cfg.typography;
  const css = [];
  const scope = 'body';

  // Highlight API styles (always present; cheap)
  css.push(`
    ::highlight(rf-sentence){background-color:${cfg.speech.sentenceColor};color:#111}
    ::highlight(rf-word){background-color:${cfg.speech.wordColor};color:#000}
    ::highlight(rf-hover){background-color:color-mix(in srgb, ${cfg.speech.sentenceColor} 70%, transparent)}
    ::highlight(rf-syl-a){color:#b91c1c}
    ::highlight(rf-syl-b){color:#1d4ed8}
    ::highlight(rf-vocab){text-decoration:underline dotted 2px;text-decoration-color:#7c3aed;text-underline-offset:3px;background-color:rgba(124,58,237,.08)}
    ::highlight(rf-step){background-color:${cfg.speech.wordColor};color:#000}
  `);

  if (t.fontFamily) {
    css.push(`${scope}, ${scope} *${ICONISH}{font-family:${t.fontFamily} !important}`);
  }
  if (t.letterSpacing) css.push(`${scope} *:not(code, pre, pre *, kbd)${NOT_OURS}{letter-spacing:${t.letterSpacing}em !important}`);
  if (t.wordSpacing) css.push(`${scope} *:not(code, pre, pre *, kbd)${NOT_OURS}{word-spacing:${t.wordSpacing}em !important}`);
  if (t.lineHeight) {
    css.push(`${scope} :is(p, li, dd, dt, blockquote, td, th, figcaption, span, a, div, article, section, h1, h2, h3, h4, h5, h6)${NOT_OURS}{line-height:${t.lineHeight} !important}`);
  }
  if (t.paragraphSpacing) {
    css.push(`${scope} :is(p, blockquote, ul, ol, dl)${NOT_OURS}{margin-bottom:${t.paragraphSpacing}em !important}`);
  }
  if (t.leftAlign) css.push(`${scope} :is(p, li, dd, blockquote, div, td, figcaption)${NOT_OURS}{text-align:left !important;hyphens:none !important}`);
  if (t.bold) css.push(`${scope} *${ICONISH}{font-weight:700 !important}`);
  if (t.readingWidth) {
    css.push(`[data-rf-article]{max-width:${t.readingWidth}ch !important;margin-left:auto !important;margin-right:auto !important}`);
  }

  if (cfg.colors) {
    const c = cfg.colors;
    css.push(`
      html, body{background-color:${c.bg} !important;color:${c.fg} !important}
      body *:not(img, video, canvas, picture, iframe, svg, svg *, math *, input[type="checkbox"], input[type="radio"], readease-root){
        background-color:transparent !important;color:${c.fg} !important;border-color:color-mix(in srgb, ${c.fg} 35%, transparent) !important;
        text-shadow:none !important;box-shadow:none !important}
      body :is(header, nav, aside, footer, table, thead, pre, code, input, textarea, select, button, dialog, [role="dialog"], [role="menu"], [role="banner"]):not(readease-root){
        background-color:${c.bg} !important}
      body a:not(readease-root), body a *{color:${c.link} !important}
      body :is(input, textarea, select, button){border:1px solid ${c.fg} !important}
      body mark{background-color:${c.link} !important;color:${c.bg} !important}
      ${c.strong ? `body *:not(img, video, picture, readease-root){background-image:none !important}` : ''}
      svg{color:${c.fg}}
    `);
  }

  if (cfg.links.highlight) {
    const linkBg = cfg.colors ? cfg.colors.link : '#ffe600';
    const linkFg = cfg.colors ? cfg.colors.bg : '#000';
    css.push(`body a[href]:not(readease-root){background-color:${linkBg} !important;color:${linkFg} !important;outline:1px solid ${linkFg};border-radius:2px;padding:0 .1em}
      body a[href] *{color:${linkFg} !important}`);
  }
  if (cfg.links.underline) {
    css.push(`body a[href]{text-decoration:underline !important;text-decoration-thickness:2px !important;text-underline-offset:3px !important}`);
  }
  if (cfg.links.block) {
    css.push(`html[data-rf-links-blocked] body a[href]:not([href^="#"]):not([href^="javascript:"]):not([role="button"]){cursor:not-allowed !important;text-decoration-style:dashed !important}`);
  }

  if (cfg.cursor) {
    const cur = cursorSvg(Math.min(128, cfg.cursor.size));
    css.push(`html, html *:not(readease-root){cursor:${cur} !important}`);
  }
  if (cfg.strongFocus) {
    css.push(`body :focus-visible{outline:4px solid #ff8c00 !important;outline-offset:3px !important;box-shadow:0 0 0 7px rgba(0,0,0,.85) !important}`);
  }
  if (cfg.reduceMotion) {
    css.push(`*, *::before, *::after{animation-duration:.001ms !important;animation-iteration-count:1 !important;transition-duration:.001ms !important;transition-delay:0s !important;scroll-behavior:auto !important}`);
  }
  if (cfg.hideAds) {
    css.push(`${AD_SELECTORS.map((s) => `body ${s}`).join(',')}{display:none !important}`);
  }
  // Elements marked by distraction.js (sidebars, simplified view)
  css.push(`[data-rf-hidden]{display:none !important}`);
  return css.join('\n');
}

export function applyPageStyle(cfg) {
  sheet.replaceSync(cfg ? buildCss(cfg) : '');
  if (!attached && cfg) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    attached = true;
  } else if (attached && !cfg) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
    attached = false;
  }
}
