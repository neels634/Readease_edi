/**
 * The engine turns an effective config into page changes, feature by
 * feature. Every feature is idempotent and reversible, so applying a new
 * config (or `null`) always leaves the page in the right state.
 */
import { setUiTheme, removeHost, ensureOnTop } from './ui/host.js';
import { applyPageStyle } from './features/pagestyle.js';
import { setTextScale, scaleNewNodes, restoreAll as restoreText } from './features/textscale.js';
import { ensureFont } from './features/fonts.js';
import { markArticle } from './features/extractor.js';
import { applyDistraction, unmarkAll } from './features/distraction.js';
import { applyOverlay } from './features/overlay.js';
import { applyFocus } from './features/focus.js';
import { setLinkBlocking } from './features/linkblock.js';
import { setProgress } from './features/progress.js';
import { setAutoScroll } from './features/autoscroll.js';
import { setMagnifier } from './features/magnifier.js';
import { applyTextDeco, refreshTextDeco } from './features/textdeco.js';
import { setImageDescriptions } from './features/images.js';
import { setSpeechOptions, stop as stopSpeech } from './features/tts.js';
import { setWordCards } from './ui/wordcard.js';
import { setAssistant, closeAssistant } from './ui/assistant.js';
import { closeReader, updateReader, readerOpen } from './features/reader.js';
import { stopStepper } from './features/wordstepper.js';
import { clearAllHighlights } from './features/highlighter.js';
import { setAiConfig } from './ai.js';
import { send } from '../services/messaging.js';
import { MSG } from '../shared/constants.js';
import { debounce } from '../utils/dom.js';

let current = null; // last applied effective config
let observer = null;

const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function getConfig() {
  return current;
}

export function apply(cfg) {
  const prev = current;
  current = cfg;
  setAiConfig(cfg);
  if (!cfg?.enabled) return teardown(prev);

  setUiTheme(cfg.appearance);
  const t = cfg.typography;
  if (t.fontFile) ensureFont(t.fontFile);
  applyPageStyle(cfg);
  setTextScale(t.fontScale);
  markArticle(t.readingWidth > 0 || cfg.dimSurroundings);
  if (!prev?.enabled || prev.hideSidebars !== cfg.hideSidebars || prev.simplifiedView !== cfg.simplifiedView) {
    applyDistraction({ hideSidebars: cfg.hideSidebars, simplifiedView: cfg.simplifiedView });
  }
  applyOverlay(cfg.overlay);
  applyFocus(cfg);
  setLinkBlocking(cfg.links.block);
  setProgress(cfg.progress);
  if (!sameJSON(prev?.autoScroll ?? null, cfg.autoScroll)) setAutoScroll(cfg.autoScroll);
  setMagnifier(cfg.magnifier);
  applyTextDeco({ syllables: cfg.syllables, vocab: cfg.vocab });
  setImageDescriptions(!!cfg.imageDescriptions);
  setSpeechOptions(cfg.speech);
  setWordCards(!!cfg.wordCards, cfg.vocab);
  setAssistant(cfg.ai.enabled && cfg.ai.showSelectionButton, {
    keepHistory: cfg.ai.keepHistory,
    targetLanguage: cfg.esl?.translateTo || 'es',
    allowSavingNotes: true,
  });
  if (readerOpen()) updateReader(cfg);
  if ((prev?.pageZoom ?? 1) !== cfg.pageZoom || !prev?.enabled) {
    if (cfg.pageZoom !== 1 || (prev?.pageZoom ?? 1) !== 1) send(MSG.SET_ZOOM, { zoom: cfg.pageZoom });
  }
  observe(true);
}

function teardown(prev) {
  observe(false);
  applyPageStyle(null);
  restoreText();
  markArticle(false);
  unmarkAll();
  applyOverlay(null);
  applyFocus(null);
  setLinkBlocking(false);
  setProgress(false);
  setAutoScroll(null);
  setMagnifier(null);
  applyTextDeco({ syllables: false, vocab: null });
  setImageDescriptions(false);
  setWordCards(false, null);
  setAssistant(false, {});
  closeAssistant();
  closeReader();
  stopStepper();
  stopSpeech();
  clearAllHighlights();
  if (prev?.enabled && prev.pageZoom !== 1) send(MSG.SET_ZOOM, { zoom: 1 });
  removeHost();
}

/* ---------- dynamic pages: re-apply to new content ---------- */
let pending = [];
const flush = debounce(() => {
  if (!current?.enabled) return;
  const nodes = pending;
  pending = [];
  scaleNewNodes(nodes);
  if (current.hideSidebars || current.simplifiedView) applyDistraction({ hideSidebars: current.hideSidebars, simplifiedView: current.simplifiedView });
  refreshTextDeco();
  ensureOnTop();
}, 400);

function observe(on) {
  if (on && !observer) {
    observer = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1 && n.tagName !== 'READFLOW-ROOT' && !n.closest?.('readflow-root')) pending.push(n);
        }
      }
      if (pending.length) flush();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  } else if (!on && observer) {
    observer.disconnect();
    observer = null;
    flush.cancel();
    pending = [];
  }
}
