/**
 * ReadEase content script entry. Loads settings, applies them, keeps them in
 * sync across tabs, and answers commands from the popup, side panel and
 * background worker.
 */
import { loadSettings, onSettingsChanged, saveSettings } from '../shared/storage.js';
import { computeEffective } from '../shared/effective.js';
import { MSG } from '../shared/constants.js';
import { apply, getConfig } from './engine.js';
import * as tts from './features/tts.js';
import { openReader, closeReader, readerOpen } from './features/reader.js';
import { startStepper, stopStepper } from './features/wordstepper.js';
import { openAssistant, closeAssistant, selectionText } from './ui/assistant.js';
import { toggleAutoScroll } from './features/autoscroll.js';
import { stepParagraph, nudgeRuler } from './features/focus.js';
import { describe as describeImage } from './features/images.js';
import { findArticle, pageTitle } from './features/extractor.js';
import { toast } from './ui/toast.js';
import { isEditable } from '../utils/dom.js';
import { wordCount } from '../utils/text.js';
import { clamp } from '../shared/deep.js';

(function main() {
  if (window.__readeaseLoaded || document.contentType?.includes('xml') && !document.body) return;
  window.__readeaseLoaded = true;
  const host = location.hostname;
  let settings = null;

  const refresh = (s) => {
    settings = s;
    apply(computeEffective(s, host));
  };

  loadSettings().then(refresh).catch((err) => console.warn('[ReadEase] could not load settings', err));
  onSettingsChanged(refresh);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => settings && refresh(settings));

  /* ---------- "read from here" needs the right-clicked element ---------- */
  let lastContextTarget = null;
  document.addEventListener('contextmenu', (e) => { lastContextTarget = e.target; }, true);

  async function changeFontScale(delta) {
    const s = settings;
    s.universal.fontScale = Math.round(clamp(s.universal.fontScale + delta, 0.7, 3) * 100) / 100;
    await saveSettings(s);
    toast(`Text size ${Math.round(s.universal.fontScale * 100)}%`, { timeout: 1500 });
  }

  /* ---------- messages from popup / side panel / worker ---------- */
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    const cfg = getConfig();
    const on = !!cfg?.enabled;
    const need = () => { toast('ReadEase is turned off for this page.', { tone: 'warn' }); reply({ ok: false, error: 'ReadEase is off for this page' }); };
    switch (msg?.type) {
      case MSG.GET_PAGE_INFO: {
        const { isArticle, root } = findArticle(true);
        reply({ ok: true, title: pageTitle(), host, isArticle, words: wordCount(root.innerText || ''), enabled: on, speech: tts.speechState(), excluded: settings?.privacy.excludedSites.includes(host) });
        return;
      }
      case MSG.GET_SELECTION:
        reply({ ok: true, text: selectionText() || document.getSelection()?.toString().trim().slice(0, 8000) || '', title: pageTitle() });
        return;
      case MSG.TTS_READ_PAGE:
        if (!on) return need();
        reply({ ok: readerOpen() ? true : tts.readPage() });
        return;
      case MSG.TTS_READ_SELECTION: {
        if (!on) return need();
        let ok;
        if (msg.fromHere && lastContextTarget) ok = tts.readFrom(lastContextTarget);
        else if (msg.text && document.getSelection()?.isCollapsed) ok = tts.speakText(msg.text);
        else ok = tts.readSelection() || (msg.text ? tts.speakText(msg.text) : false);
        if (!ok && !msg.text) toast('Select some text to read it aloud.', { tone: 'warn' });
        reply({ ok: !!ok });
        return;
      }
      case MSG.TTS_PAUSE: tts.pause(); reply({ ok: true }); return;
      case MSG.TTS_RESUME: tts.resume(); reply({ ok: true }); return;
      case MSG.TTS_STOP: tts.stop(); reply({ ok: true }); return;
      case MSG.TTS_STATUS: reply({ ok: true, ...tts.speechState() }); return;
      case 'rf:tts:toggle': {
        const st = tts.speechState().state;
        if (st === 'playing' || st === 'paused') tts.togglePause();
        else if (!document.getSelection()?.isCollapsed) tts.readSelection();
        else tts.readPage();
        reply({ ok: true });
        return;
      }
      case MSG.OPEN_READER:
        if (!on) return need();
        openReader(cfg); reply({ ok: true }); return;
      case MSG.CLOSE_READER: closeReader(); reply({ ok: true }); return;
      case MSG.START_WORD_STEPPER:
        if (!on) return need();
        startStepper(cfg.wordStepWpm); reply({ ok: true }); return;
      case MSG.OPEN_ASSISTANT:
        if (!on) return need();
        openAssistant(msg.text, { action: msg.action }); reply({ ok: true }); return;
      case MSG.TOGGLE_AUTOSCROLL: {
        if (!on) return need();
        const running = toggleAutoScroll(cfg.autoScroll?.speed || settings.universal.autoScrollSpeed);
        toast(running ? 'Auto-scroll on. Scroll or press a key to pause.' : 'Auto-scroll off.', { timeout: 2000 });
        reply({ ok: true, running });
        return;
      }
      case MSG.DESCRIBE_IMAGE_IN_PAGE: {
        if (!on) return need();
        const img = [...document.images].find((i) => i.currentSrc === msg.src || i.src === msg.src);
        if (img) describeImage(img);
        reply({ ok: !!img });
        return;
      }
      case MSG.FONT_STEP:
        changeFontScale(msg.delta).then(() => reply({ ok: true }));
        return true;
      case MSG.SHOW_TOAST:
        toast(msg.message, { tone: msg.tone || 'info', timeout: msg.timeout ?? 6000 });
        reply({ ok: true });
        return;
      default:
        return;
    }
  });

  /* ---------- in-page keyboard shortcuts ---------- */
  document.addEventListener('keydown', (e) => {
    const cfg = getConfig();
    if (!cfg?.enabled || !cfg.shortcuts.inPage) return;
    if (e.key === 'Escape') {
      closeAssistant();
      stopStepper();
      if (readerOpen()) closeReader();
      return;
    }
    if (isEditable(e.target)) return;
    if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      if (stepParagraph(dir) || nudgeRuler(dir)) e.preventDefault();
      return;
    }
    if (!(e.altKey && e.shiftKey) || e.ctrlKey || e.metaKey) return;
    const k = e.code;
    const actions = {
      Equal: () => changeFontScale(0.1),
      Minus: () => changeFontScale(-0.1),
      KeyV: () => (readerOpen() ? closeReader() : openReader(cfg)),
      KeyW: () => startStepper(cfg.wordStepWpm),
      KeyP: () => tts.togglePause(),
      KeyX: () => tts.stop(),
      KeyO: () => toggleAutoScroll(cfg.autoScroll?.speed || settings.universal.autoScrollSpeed),
    };
    if (actions[k]) {
      e.preventDefault();
      actions[k]();
    }
  }, true);
})();
