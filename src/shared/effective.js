/**
 * Resolve stored settings + active profiles into one "effective config" that
 * the content script applies. Pure function: easy to unit test.
 */
import { CONTRAST_SCHEMES, FONTS, PAGE_THEMES, TINTS } from './constants.js';

const has = (s, id) => s.activeProfiles.includes(id);

export function computeEffective(settings, hostname = '') {
  const s = settings;
  const off = !s.enabled || (hostname && s.privacy.excludedSites.includes(hostname));
  if (off) return { enabled: false };

  const P = s.profiles;
  const adhd = has(s, 'adhd');
  const add = has(s, 'add');
  const dys = has(s, 'dyslexia');
  const lv = has(s, 'lowVision');
  const fat = has(s, 'fatigue');
  const esl = has(s, 'esl');

  /* ---------- Focus (ADHD / ADD share components, keep their own settings) ---------- */
  const focusSources = [adhd && P.adhd, add && P.add].filter(Boolean);
  const any = (key) => focusSources.some((p) => p[key]);
  const first = focusSources[0];
  const focus = first
    ? {
        source: adhd ? 'adhd' : 'add',
        dimSurroundings: any('dimSurroundings'),
        paragraphIsolation: any('paragraphIsolation'),
        hideAds: focusSources.some((p) => p.removeDistractions && p.hideAds),
        hideSidebars: focusSources.some((p) => p.removeDistractions && p.hideSidebars),
        simplifiedView: focusSources.some((p) => p.removeDistractions && p.simplifiedView),
        blockLinks: any('blockLinks'),
        highlightSentence: any('highlightSentence'),
        autoScroll: any('autoScroll'),
        autoScrollSpeed: first.autoScrollSpeed,
        timer: first.timer,
      }
    : null;

  /* ---------- Ruler: a focus profile's own ruler wins, else the universal one ---------- */
  const rulerProfile = focusSources.find((p) => p.ruler);
  const ruler = rulerProfile ? rulerProfile.rulerConfig : s.universal.ruler ? s.ruler : null;

  /* ---------- Typography (Dyslexia → Fatigue → Low Vision, universal on top) ---------- */
  const typo = { font: 'original', fontScale: 1, letterSpacing: 0, wordSpacing: 0, lineHeight: 0, paragraphSpacing: 0, leftAlign: false, bold: false, readingWidth: 0 };
  if (lv) {
    Object.assign(typo, { fontScale: P.lowVision.fontScale, lineHeight: P.lowVision.lineHeight, paragraphSpacing: P.lowVision.paragraphSpacing, bold: P.lowVision.boldText });
    if (P.lowVision.readingWidthEnabled) typo.readingWidth = P.lowVision.readingWidth;
  }
  if (fat) {
    const f = P.fatigue;
    Object.assign(typo, { font: f.font, letterSpacing: f.letterSpacing, wordSpacing: f.wordSpacing, lineHeight: Math.max(typo.lineHeight, f.lineHeight), paragraphSpacing: Math.max(typo.paragraphSpacing, f.paragraphSpacing) });
    typo.fontScale = Math.max(typo.fontScale, f.fontScale);
  }
  if (dys) {
    const d = P.dyslexia;
    Object.assign(typo, { font: d.font, letterSpacing: d.letterSpacing, wordSpacing: d.wordSpacing, lineHeight: Math.max(typo.lineHeight, d.lineHeight), paragraphSpacing: Math.max(typo.paragraphSpacing, d.paragraphSpacing), leftAlign: d.leftAlign });
    typo.fontScale = Math.max(typo.fontScale, d.fontScale);
  }
  const u = s.universal;
  typo.fontScale = round(typo.fontScale * u.fontScale);
  if (u.lineHeight) typo.lineHeight = u.lineHeight;
  if (u.wordSpacing) typo.wordSpacing = u.wordSpacing;
  if (u.letterSpacing) typo.letterSpacing = u.letterSpacing;
  typo.fontFamily = FONTS[typo.font]?.css || null;
  typo.fontFile = FONTS[typo.font]?.file || null;

  /* ---------- Colour scheme: one at a time, by priority ---------- */
  let colors = null;
  if (lv && P.lowVision.contrast !== 'off') {
    const c = P.lowVision.contrast;
    colors = c === 'custom'
      ? { scheme: 'custom', fg: P.lowVision.customFg, bg: P.lowVision.customBg, link: P.lowVision.customLink }
      : { scheme: c, ...CONTRAST_SCHEMES[c] };
    colors.strong = true; // strip background images for real contrast
  } else if (dys && P.dyslexia.customColors) {
    colors = { scheme: 'dyslexia', fg: P.dyslexia.textColor, bg: P.dyslexia.backgroundColor, link: P.dyslexia.textColor };
  } else if (fat && P.fatigue.readingTheme === 'sepia') {
    colors = { scheme: 'sepia', ...PAGE_THEMES.sepia };
  } else if (u.pageTheme !== 'original') {
    colors = { scheme: u.pageTheme, ...PAGE_THEMES[u.pageTheme] };
  }

  /* ---------- Overlay filters (backdrop-filter layer) ---------- */
  const overlay = { grayscale: false, brightness: 1, warmth: 0, tint: null, tintOpacity: 0 };
  if (lv) {
    overlay.grayscale = P.lowVision.grayscale;
    if (TINTS[P.lowVision.colorFilter]) {
      overlay.tint = TINTS[P.lowVision.colorFilter].color;
      overlay.tintOpacity = P.lowVision.colorFilterOpacity;
    }
  }
  if (dys && TINTS[P.dyslexia.tint] && !overlay.tint) {
    overlay.tint = TINTS[P.dyslexia.tint].color;
    overlay.tintOpacity = P.dyslexia.tintOpacity;
  }
  if (fat) {
    overlay.brightness = P.fatigue.brightness;
    if (P.fatigue.readingTheme === 'warm' || P.fatigue.readingTheme === 'sepia') overlay.warmth = P.fatigue.warmth;
  }

  const speechRate = esl ? P.esl.speechRate : s.speech.rate;

  return {
    enabled: true,
    activeProfiles: [...s.activeProfiles],
    focus,
    ruler,
    typography: typo,
    colors,
    overlay,
    links: {
      highlight: lv && P.lowVision.highlightLinks,
      underline: lv && P.lowVision.underlineLinks,
      block: !!focus?.blockLinks,
    },
    cursor: lv && P.lowVision.largeCursor ? { size: P.lowVision.cursorSize } : null,
    strongFocus: lv && P.lowVision.strongFocus,
    magnifier: lv && P.lowVision.magnifier ? { scale: P.lowVision.magnifierScale } : null,
    pageZoom: lv ? P.lowVision.pageZoom : 1,
    reduceMotion: (lv && P.lowVision.reduceMotion) || s.appearance.reduceMotion,
    imageDescriptions: lv && P.lowVision.imageDescriptions,
    sentenceHover: (dys && P.dyslexia.sentenceHighlight) || !!focus?.highlightSentence,
    syllables: dys && P.dyslexia.syllableHighlight,
    paragraphIsolation: !!focus?.paragraphIsolation || (dys && P.dyslexia.paragraphIsolation) || (fat && P.fatigue.paragraphMode),
    dimSurroundings: !!focus?.dimSurroundings,
    hideAds: !!focus?.hideAds,
    hideSidebars: !!focus?.hideSidebars,
    simplifiedView: !!focus?.simplifiedView || (dys && P.dyslexia.simplifiedView),
    autoScroll: focus?.autoScroll || u.autoScroll ? { speed: focus?.autoScroll ? focus.autoScrollSpeed : u.autoScrollSpeed } : null,
    progress: u.progress || (fat && P.fatigue.progress),
    vocab: esl && P.esl.markVocabulary ? { level: P.esl.level } : null,
    wordCards: esl && P.esl.wordCards,
    esl: esl ? { ...P.esl } : null,
    wordStepWpm: P.dyslexia.wordStepWpm,
    speech: { ...s.speech, rate: speechRate },
    ai: { ...s.ai },
    appearance: { ...s.appearance },
    shortcuts: { ...s.shortcuts },
  };
}

const round = (n) => Math.round(n * 100) / 100;
