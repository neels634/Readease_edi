/**
 * Zustand store mirrored to chrome.storage.local. Every UI page uses this one
 * store; changes made anywhere (other pages, keyboard commands) flow back in
 * through storage.onChanged.
 */
import { create } from 'zustand';
import { loadSettings, saveSettings, onSettingsChanged, resetSettings } from '../shared/storage.js';
import { setPath } from '../shared/deep.js';

let writeTimer = 0;
let pendingWrite = null;

function scheduleWrite(settings) {
  pendingWrite = settings;
  clearTimeout(writeTimer);
  writeTimer = setTimeout(flushWrite, 120);
}

export async function flushWrite() {
  clearTimeout(writeTimer);
  if (!pendingWrite) return;
  const s = pendingWrite;
  pendingWrite = null;
  await saveSettings(s);
}

addEventListener('pagehide', () => { flushWrite(); });

export const useSettings = create((set, get) => ({
  settings: null,
  loaded: false,
  error: null,

  init: async () => {
    if (get().loaded) return;
    try {
      const settings = await loadSettings();
      set({ settings, loaded: true });
      onSettingsChanged((next) => {
        if (!pendingWrite) set({ settings: next });
      });
    } catch (error) {
      set({ error: error.message, loaded: true });
    }
  },

  /** Update one dotted path, e.g. update('profiles.adhd.ruler', true) */
  update: (path, value) => {
    const settings = setPath(get().settings, path, value);
    set({ settings });
    scheduleWrite(settings);
  },

  toggleProfile: (id, on) => {
    const s = get().settings;
    const active = new Set(s.activeProfiles);
    (on ?? !active.has(id)) ? active.add(id) : active.delete(id);
    const settings = { ...s, activeProfiles: [...active] };
    set({ settings });
    scheduleWrite(settings);
  },

  replace: async (settings) => {
    set({ settings });
    pendingWrite = null;
    await saveSettings(settings);
  },

  reset: async (section) => {
    pendingWrite = null;
    await resetSettings(section);
    set({ settings: await loadSettings() });
  },
}));

/** Convenience hook: value + setter for one path. */
export function useSetting(path) {
  const value = useSettings((st) => path.split('.').reduce((a, k) => a?.[k], st.settings));
  const update = useSettings((st) => st.update);
  return [value, (v) => update(path, v)];
}
