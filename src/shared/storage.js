/**
 * chrome.storage wrapper. All persistence goes through here so that defaults,
 * migrations and reset behave the same in every context.
 */
import { STORAGE_KEYS } from './constants.js';
import { DEFAULT_SETTINGS, DEFAULT_ONBOARDING, SETTINGS_VERSION } from './defaults.js';
import { deepMerge } from './deep.js';

const area = () => chrome.storage.local;

/** Bring stored settings up to the current schema. */
export function migrate(stored) {
  if (!stored || typeof stored !== 'object') return structuredClone(DEFAULT_SETTINGS);
  const merged = deepMerge(DEFAULT_SETTINGS, stored);
  merged.activeProfiles = Array.isArray(stored.activeProfiles)
    ? stored.activeProfiles.filter((p) => p in DEFAULT_SETTINGS.profiles)
    : [];
  merged.version = SETTINGS_VERSION;
  return merged;
}

export async function loadSettings() {
  const data = await area().get(STORAGE_KEYS.settings);
  return migrate(data[STORAGE_KEYS.settings]);
}

export async function saveSettings(settings) {
  await area().set({ [STORAGE_KEYS.settings]: migrate(settings) });
}

export async function loadOnboarding() {
  const data = await area().get(STORAGE_KEYS.onboarding);
  return { ...DEFAULT_ONBOARDING, ...(data[STORAGE_KEYS.onboarding] || {}) };
}

export async function saveOnboarding(value) {
  await area().set({ [STORAGE_KEYS.onboarding]: { ...DEFAULT_ONBOARDING, ...value } });
}

/** Subscribe to settings changes from any context. Returns an unsubscribe fn. */
export function onSettingsChanged(callback) {
  const listener = (changes, areaName) => {
    if (areaName !== 'local' || !changes[STORAGE_KEYS.settings]) return;
    callback(migrate(changes[STORAGE_KEYS.settings].newValue));
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

/** Reset one section (e.g. 'profiles.adhd'), or everything when no path. */
export async function resetSettings(section) {
  if (!section) return saveSettings(structuredClone(DEFAULT_SETTINGS));
  const current = await loadSettings();
  const keys = section.split('.');
  let def = DEFAULT_SETTINGS;
  for (const k of keys) def = def[k];
  let target = current;
  for (let i = 0; i < keys.length - 1; i++) target = target[keys[i]];
  target[keys[keys.length - 1]] = structuredClone(def);
  return saveSettings(current);
}

/* ---------- notes (only written on explicit "Save note") ---------- */
export async function loadNotes() {
  const data = await area().get(STORAGE_KEYS.notes);
  return Array.isArray(data[STORAGE_KEYS.notes]) ? data[STORAGE_KEYS.notes] : [];
}

export async function saveNote(note) {
  const notes = await loadNotes();
  const entry = { id: crypto.randomUUID(), createdAt: Date.now(), ...note };
  await area().set({ [STORAGE_KEYS.notes]: [entry, ...notes].slice(0, 500) });
  return entry;
}

export async function deleteNote(id) {
  const notes = await loadNotes();
  await area().set({ [STORAGE_KEYS.notes]: notes.filter((n) => n.id !== id) });
}

/** Privacy: wipe everything READFLOW stored. */
export async function clearAllData() {
  await chrome.storage.local.clear();
  if (chrome.storage.session) await chrome.storage.session.clear();
}
