/** AI calls from the page. Everything goes through the background worker. */
import { MSG } from '../shared/constants.js';
import { send } from '../services/messaging.js';
import { loadSettings, saveSettings } from '../shared/storage.js';
import { pageTitle } from './features/extractor.js';

let cfg = null;
export function setAiConfig(effective) {
  cfg = effective;
}

export function aiAvailable() {
  return !!cfg?.ai?.enabled;
}

export function hasConsent() {
  return !!cfg?.ai?.consent;
}

export async function grantConsent() {
  const s = await loadSettings();
  s.ai.consent = true;
  await saveSettings(s);
  if (cfg) cfg.ai.consent = true;
}

/**
 * @param {{action: string, text: string, question?: string, history?: Array, targetLanguage?: string}} req
 */
export function askAI(req) {
  const esl = cfg?.esl;
  return send(MSG.AI_REQUEST, {
    request: {
      action: req.action,
      text: req.text,
      question: req.question,
      history: req.history,
      profiles: cfg?.activeProfiles || [],
      options: {
        level: esl?.level || 'intermediate',
        language: esl?.explanationLanguage || 'en',
        targetLanguage: req.targetLanguage || esl?.translateTo || 'es',
        length: cfg?.ai?.responseLength || 'auto',
        simpleEnglish: !!esl?.simpleEnglish,
      },
      pageTitle: cfg?.ai?.includePageTitle ? pageTitle() : undefined,
    },
  });
}

export function describeImage(src, alt) {
  return send(MSG.AI_IMAGE, { request: { imageUrl: src, alt, profiles: cfg?.activeProfiles || [], pageTitle: cfg?.ai?.includePageTitle ? pageTitle() : undefined } });
}
