/**
 * ReadEase background service worker (MV3).
 * - First-run onboarding, context menus, keyboard commands
 * - Focus timer and break reminders (chrome.alarms survive worker suspension)
 * - Page zoom for low vision
 * - The only place that talks to the AI backend (and only on user action)
 */
import { MSG, STORAGE_KEYS } from '../shared/constants.js';
import { loadSettings, saveSettings, loadOnboarding, onSettingsChanged } from '../shared/storage.js';

const AI_TIMEOUT_MS = 60000;

/* ------------------------------------------------------------------ */
/* install / menus                                                     */
/* ------------------------------------------------------------------ */
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await createMenus();
  if (reason === 'install') {
    const ob = await loadOnboarding();
    if (!ob.completed && !ob.skipped) chrome.tabs.create({ url: chrome.runtime.getURL('src/onboarding/index.html') });
  }
  syncFatigueAlarm(await loadSettings());
});

chrome.runtime.onStartup.addListener(async () => syncFatigueAlarm(await loadSettings()));

async function createMenus() {
  await chrome.contextMenus.removeAll();
  const menus = [
    { id: 'rf-ask', title: 'Ask ReadEase about “%s”', contexts: ['selection'] },
    { id: 'rf-simplify', title: 'Simplify with ReadEase', contexts: ['selection'] },
    { id: 'rf-read-selection', title: 'Read aloud', contexts: ['selection'] },
    { id: 'rf-read-here', title: 'ReadEase: Read aloud from here', contexts: ['page'] },
    { id: 'rf-reader', title: 'ReadEase: Open reader view', contexts: ['page'] },
    { id: 'rf-describe', title: 'Describe image with ReadEase', contexts: ['image'] },
  ];
  for (const m of menus) chrome.contextMenus.create(m);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  const to = (msg) => chrome.tabs.sendMessage(tab.id, msg).catch(() => notify('ReadEase cannot run on this page.'));
  switch (info.menuItemId) {
    case 'rf-ask': return to({ type: MSG.OPEN_ASSISTANT, text: info.selectionText });
    case 'rf-simplify': return to({ type: MSG.OPEN_ASSISTANT, text: info.selectionText, action: 'simplify' });
    case 'rf-read-selection': return to({ type: MSG.TTS_READ_SELECTION, text: info.selectionText });
    case 'rf-read-here': return to({ type: MSG.TTS_READ_SELECTION, fromHere: true });
    case 'rf-reader': return to({ type: MSG.OPEN_READER });
    case 'rf-describe': return to({ type: MSG.DESCRIBE_IMAGE_IN_PAGE, src: info.srcUrl });
  }
});

/* ------------------------------------------------------------------ */
/* keyboard commands                                                   */
/* ------------------------------------------------------------------ */
chrome.commands.onCommand.addListener(async (command, tab) => {
  const s = await loadSettings();
  if (command === 'toggle-readease') {
    s.enabled = !s.enabled;
    await saveSettings(s);
    return toastActive(`ReadEase ${s.enabled ? 'on' : 'off'}`);
  }
  if (command === 'toggle-ruler') {
    const focus = ['adhd', 'add'].find((p) => s.activeProfiles.includes(p));
    if (focus) s.profiles[focus].ruler = !s.profiles[focus].ruler;
    else s.universal.ruler = !s.universal.ruler;
    const on = focus ? s.profiles[focus].ruler : s.universal.ruler;
    await saveSettings(s);
    return toastActive(`Focus ruler ${on ? 'on' : 'off'}`);
  }
  const tabId = tab?.id ?? (await activeTab())?.id;
  if (!tabId) return;
  if (command === 'read-aloud') chrome.tabs.sendMessage(tabId, { type: 'rf:tts:toggle' }).catch(() => {});
  if (command === 'open-assistant') chrome.tabs.sendMessage(tabId, { type: MSG.OPEN_ASSISTANT }).catch(() => {});
});

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

async function toastActive(message, tone = 'info') {
  const tab = await activeTab();
  if (!tab?.id) return false;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: MSG.SHOW_TOAST, message, tone });
    return true;
  } catch {
    return false;
  }
}

function notify(message, title = 'ReadEase') {
  chrome.notifications.create({ type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon-128.png'), title, message, priority: 1 });
}

/* ------------------------------------------------------------------ */
/* timers                                                              */
/* ------------------------------------------------------------------ */
async function getTimer() {
  const data = await chrome.storage.session.get(STORAGE_KEYS.timer);
  return data[STORAGE_KEYS.timer] || null;
}

async function setTimer(t) {
  if (t) await chrome.storage.session.set({ [STORAGE_KEYS.timer]: t });
  else await chrome.storage.session.remove(STORAGE_KEYS.timer);
}

async function startFocus({ focusMinutes, breakMinutes }) {
  const endsAt = Date.now() + focusMinutes * 60000;
  await setTimer({ mode: 'focus', endsAt, focusMinutes, breakMinutes });
  await chrome.alarms.clear('rf-focus');
  chrome.alarms.create('rf-focus', { when: endsAt });
}

async function remind(message) {
  const shown = await toastActive(message);
  if (!shown) notify(message);
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'rf-focus') {
    const t = await getTimer();
    if (!t) return;
    if (t.mode === 'focus') {
      const endsAt = Date.now() + t.breakMinutes * 60000;
      await setTimer({ ...t, mode: 'break', endsAt });
      chrome.alarms.create('rf-focus', { when: endsAt });
      remind(`Focus session done. Take a ${t.breakMinutes}-minute break: look away, stretch, drink water.`);
    } else {
      await setTimer(null);
      remind('Break over. Ready for another focus session? Start it from the ReadEase popup.');
    }
  }
  if (alarm.name === 'rf-fatigue') {
    remind('Time for a short eye break: look at something 20 feet away for 20 seconds.');
  }
});

async function syncFatigueAlarm(s) {
  const want = s.enabled && s.activeProfiles.includes('fatigue') && s.profiles.fatigue.breakReminders;
  const existing = await chrome.alarms.get('rf-fatigue');
  const period = Math.max(1, s.profiles.fatigue.breakInterval);
  if (!want) {
    if (existing) chrome.alarms.clear('rf-fatigue');
  } else if (!existing || existing.periodInMinutes !== period) {
    chrome.alarms.create('rf-fatigue', { delayInMinutes: period, periodInMinutes: period });
  }
}

onSettingsChanged((s) => syncFatigueAlarm(s));

/* ------------------------------------------------------------------ */
/* AI relay                                                            */
/* ------------------------------------------------------------------ */
function friendlyError(err, url) {
  if (err?.name === 'AbortError') return 'The AI service took too long to answer. Please try again.';
  if (err instanceof TypeError) return `Cannot reach the ReadEase AI server at ${url}. Start it (npm run server) or change the address in Settings → AI Assistant.`;
  return err?.message || 'Unexpected error';
}

async function callBackend(path, body) {
  const s = await loadSettings();
  if (!s.ai.enabled) return { ok: false, error: 'The AI assistant is turned off in settings.' };
  if (!s.ai.consent) return { ok: false, error: 'Please allow ReadEase to send the selected text to the AI service first.' };
  const base = s.ai.backendUrl.replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) return { ok: false, error: 'The AI server address in settings is not a valid http(s) URL.' };
  if (/^http:\/\//i.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base)) {
    return { ok: false, error: 'For your privacy, remote AI servers must use https://.' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  try {
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-ReadEase-Version': chrome.runtime.getManifest().version },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      credentials: 'omit',
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || `AI server error (${res.status})` };
    return { ok: true, content: data.content || '', data: data.data ?? null };
  } catch (err) {
    return { ok: false, error: friendlyError(err, base) };
  } finally {
    clearTimeout(timer);
  }
}

function cleanRequest(r = {}) {
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);
  return {
    action: str(r.action, 32),
    text: str(r.text, 8000),
    question: str(r.question, 1000),
    history: Array.isArray(r.history) ? r.history.slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 6000) })) : [],
    profiles: Array.isArray(r.profiles) ? r.profiles.slice(0, 6) : [],
    options: r.options || {},
    pageTitle: str(r.pageTitle, 200),
  };
}

/* ------------------------------------------------------------------ */
/* messages                                                            */
/* ------------------------------------------------------------------ */
const HANDLED = new Set([MSG.TTS_SPEAK, MSG.TTS_CANCEL, MSG.AI_REQUEST, MSG.AI_IMAGE, MSG.AI_HEALTH, MSG.SET_ZOOM, MSG.TIMER_START, MSG.TIMER_STOP, MSG.TIMER_GET, MSG.OPEN_SIDE_PANEL, MSG.OPEN_OPTIONS]);

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!HANDLED.has(msg?.type)) return false;
  const handle = async () => {
    switch (msg?.type) {
      case MSG.AI_REQUEST:
        return callBackend('/v1/assist', cleanRequest(msg.request));
      case MSG.AI_IMAGE: {
        const r = msg.request || {};
        if (!/^https?:\/\//i.test(r.imageUrl || '')) return { ok: false, error: 'Only public web images can be described.' };
        return callBackend('/v1/describe-image', { imageUrl: String(r.imageUrl).slice(0, 2000), alt: String(r.alt || '').slice(0, 300), profiles: r.profiles || [], pageTitle: r.pageTitle });
      }
      case MSG.AI_HEALTH: {
        const s = await loadSettings();
        try {
          const res = await fetch(s.ai.backendUrl.replace(/\/+$/, '') + '/health', { cache: 'no-store' });
          const data = await res.json();
          return { ok: res.ok, ...data };
        } catch (err) {
          return { ok: false, error: friendlyError(err, s.ai.backendUrl) };
        }
      }
      case MSG.SET_ZOOM: {
        const tabId = sender.tab?.id;
        if (!tabId) return { ok: false };
        try {
          await chrome.tabs.setZoomSettings(tabId, { scope: 'per-tab' });
          await chrome.tabs.setZoom(tabId, Math.min(3, Math.max(0.5, Number(msg.zoom) || 1)));
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      }
      case MSG.TTS_SPEAK: {
        // chrome.tts has no page user-activation requirement, unlike speechSynthesis
        const tabId = sender.tab?.id;
        if (!tabId) return { ok: false, error: 'No tab' };
        const voices = await chrome.tts.getVoices();
        if (!voices.length) return { ok: false, error: 'No speech voices are installed on this device.' };
        const voiceName = voices.some((v) => v.voiceName === msg.voice) ? msg.voice : undefined;
        const forward = (e) => chrome.tabs.sendMessage(tabId, { type: MSG.TTS_EVENT, id: msg.id, event: e.type, charIndex: e.charIndex, length: e.length, error: e.errorMessage }).catch(() => {});
        chrome.tts.speak(String(msg.text).slice(0, 4000), {
          voiceName,
          lang: voiceName ? undefined : msg.lang,
          rate: Math.min(10, Math.max(0.1, Number(msg.rate) || 1)),
          pitch: Math.min(2, Math.max(0, Number(msg.pitch) || 1)),
          volume: Math.min(1, Math.max(0, Number(msg.volume ?? 1))),
          enqueue: false,
          onEvent: forward,
        });
        return { ok: true };
      }
      case MSG.TTS_CANCEL:
        chrome.tts.stop();
        return { ok: true };
      case MSG.TIMER_START:
        await startFocus(msg);
        return { ok: true, timer: await getTimer() };
      case MSG.TIMER_STOP:
        await chrome.alarms.clear('rf-focus');
        await setTimer(null);
        return { ok: true };
      case MSG.TIMER_GET:
        return { ok: true, timer: await getTimer() };
      case MSG.OPEN_SIDE_PANEL: {
        await chrome.storage.session.set({ 'rf.sidepanel': { ...(msg.payload || {}), at: Date.now() } });
        const windowId = sender.tab?.windowId ?? (await activeTab())?.windowId;
        try {
          await chrome.sidePanel.open({ windowId });
          return { ok: true };
        } catch (err) {
          if (sender.tab?.id) chrome.tabs.sendMessage(sender.tab.id, { type: MSG.SHOW_TOAST, message: 'Open the side panel from the ReadEase toolbar popup.', tone: 'warn' }).catch(() => {});
          return { ok: false, error: err.message };
        }
      }
      case MSG.OPEN_OPTIONS:
        chrome.runtime.openOptionsPage();
        return { ok: true };
      default:
        return undefined;
    }
  };
  handle().then(reply, (err) => reply({ ok: false, error: err?.message || String(err) }));
  return true; // keep the channel open for the async reply
});

// session storage must be readable by the side panel and popup
chrome.storage.session.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
