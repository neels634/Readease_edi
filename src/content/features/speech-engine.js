/**
 * Speech back-ends behind one interface:
 *  - Web Speech API (speechSynthesis) in the page, used when the page has had
 *    a user interaction (Chrome blocks page speech otherwise: "not-allowed").
 *  - chrome.tts through the background worker, used when speech is started
 *    from the popup, context menu or a keyboard command on an untouched page.
 * Both report start / word boundary / end / error the same way.
 */
import { MSG } from '../../shared/constants.js';

let seq = 0;
const pending = new Map(); // id -> handlers (chrome.tts path)

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== MSG.TTS_EVENT) return;
  const h = pending.get(msg.id);
  if (!h) return;
  if (msg.event === 'start') h.onstart?.();
  else if (msg.event === 'word') h.onboundary?.(msg.charIndex, msg.length || 0);
  else if (msg.event === 'end') { pending.delete(msg.id); h.onend?.(); }
  else if (msg.event === 'error') { pending.delete(msg.id); h.onerror?.(msg.error || 'speech error'); }
  else if (msg.event === 'interrupted' || msg.event === 'cancelled') pending.delete(msg.id);
});

const pageSpeechAllowed = () => 'speechSynthesis' in window && (navigator.userActivation?.hasBeenActive ?? true);

function voiceFor(uri) {
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => v.voiceURI === uri) || voices.find((v) => v.default && v.lang.startsWith(document.documentElement.lang || 'en')) || null;
}

/**
 * @param {string} text
 * @param {{voice: string, rate: number, pitch: number, volume: number}} opts
 * @param {{onstart?: Function, onboundary?: (charIndex: number, length: number) => void, onend?: Function, onerror?: (e: string) => void}} handlers
 */
export function speak(text, opts, handlers) {
  cancel();
  if (pageSpeechAllowed()) {
    const u = new SpeechSynthesisUtterance(text);
    const v = voiceFor(opts.voice);
    if (v) u.voice = v;
    u.lang = v?.lang || document.documentElement.lang || 'en';
    Object.assign(u, { rate: opts.rate, pitch: opts.pitch, volume: opts.volume });
    u.onstart = () => handlers.onstart?.();
    u.onboundary = (e) => { if (e.name === 'word') handlers.onboundary?.(e.charIndex, e.charLength || 0); };
    u.onend = () => handlers.onend?.();
    u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') handlers.onerror?.(e.error); };
    speechSynthesis.speak(u);
    return;
  }
  const id = `${Date.now()}-${++seq}`;
  pending.set(id, handlers);
  chrome.runtime.sendMessage({ type: MSG.TTS_SPEAK, id, text, voice: opts.voice, rate: opts.rate, pitch: opts.pitch, volume: opts.volume, lang: document.documentElement.lang || 'en' })
    .then((r) => { if (r && !r.ok) { pending.delete(id); handlers.onerror?.(r.error || 'speech unavailable'); } })
    .catch((e) => { pending.delete(id); handlers.onerror?.(e.message); });
}

export function cancel() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (pending.size) {
    pending.clear();
    chrome.runtime.sendMessage({ type: MSG.TTS_CANCEL }).catch(() => {});
  }
}

export const speechAvailable = () => 'speechSynthesis' in window || !!chrome.runtime?.id;
