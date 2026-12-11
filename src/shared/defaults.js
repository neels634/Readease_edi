/**
 * Default settings for READFLOW. Every key the UI edits lives here, so
 * nothing in the extension relies on hardcoded preferences.
 * Stored under STORAGE_KEYS.settings and deep-merged with these defaults on read.
 */

export const SETTINGS_VERSION = 1;

/** Ruler configuration, reused by the global ruler and each focus profile. */
export function rulerDefaults(overrides = {}) {
  return {
    mode: 'lines', // 'line' | 'lines' | 'paragraph' | 'custom'
    lines: 2, // used in 'lines' mode
    height: 56, // px, used in 'custom' mode
    widthPct: 100, // width of the clear band, % of the viewport
    opacity: 0.55, // dimming of content outside the band
    dimColor: '#0b0d12',
    color: '#fde047', // band tint
    tintOpacity: 0.16,
    follow: 'mouse', // 'mouse' | 'fixed'
    fixedPosition: 40, // % from top when follow = fixed
    guideLine: true, // thin line under the band
    ...overrides,
  };
}

function focusProfileDefaults(overrides = {}) {
  return {
    ruler: true,
    rulerConfig: rulerDefaults(),
    dimSurroundings: false, // dim everything outside the article
    paragraphIsolation: false, // spotlight one paragraph at a time
    removeDistractions: true, // master for the 3 below
    hideAds: true,
    hideSidebars: true,
    simplifiedView: false, // hide header/nav/footer outside the article
    blockLinks: false,
    highlightSentence: true,
    autoScroll: false,
    autoScrollSpeed: 30, // px per second
    timer: { focusMinutes: 25, breakMinutes: 5, sound: false },
    ...overrides,
  };
}

export const DEFAULT_SETTINGS = {
  version: SETTINGS_VERSION,
  enabled: true,
  activeProfiles: [],
  profiles: {
    adhd: focusProfileDefaults(),
    add: focusProfileDefaults({
      ruler: true,
      rulerConfig: rulerDefaults({ mode: 'paragraph', opacity: 0.4, color: '#a5f3fc', tintOpacity: 0.12 }),
      hideSidebars: false,
      highlightSentence: false,
      dimSurroundings: true,
      timer: { focusMinutes: 20, breakMinutes: 5, sound: false },
    }),
    dyslexia: {
      font: 'opendyslexic',
      fontScale: 1.1,
      letterSpacing: 0.05, // em
      wordSpacing: 0.16, // em
      lineHeight: 1.8,
      paragraphSpacing: 1.6, // em
      leftAlign: true,
      customColors: false,
      textColor: '#1c1917',
      backgroundColor: '#fdf6e3',
      tint: 'none',
      tintOpacity: 0.18,
      sentenceHighlight: true,
      syllableHighlight: false,
      paragraphIsolation: false,
      simplifiedView: false,
      wordStepWpm: 120,
    },
    lowVision: {
      contrast: 'off', // off | high | bw | yb | wn | custom
      customFg: '#ffffff',
      customBg: '#000000',
      customLink: '#ffd166',
      fontScale: 1.3,
      pageZoom: 1,
      magnifier: false,
      magnifierScale: 2,
      largeCursor: true,
      cursorSize: 48,
      highlightLinks: true,
      underlineLinks: true,
      boldText: false,
      readingWidthEnabled: false,
      readingWidth: 70, // characters
      lineHeight: 1.7,
      paragraphSpacing: 1.4,
      grayscale: false,
      colorFilter: 'none',
      colorFilterOpacity: 0.2,
      reduceMotion: true,
      strongFocus: true,
      imageDescriptions: true,
    },
    fatigue: {
      readingTheme: 'sepia', // off | sepia | warm
      warmth: 0.15, // warm overlay strength 0..0.5
      brightness: 0.92, // 0.6..1
      font: 'atkinson',
      fontScale: 1.05,
      lineHeight: 1.7,
      wordSpacing: 0.06,
      letterSpacing: 0.01,
      paragraphSpacing: 1.4,
      paragraphMode: false,
      progress: true,
      breakReminders: true,
      breakInterval: 20, // minutes
    },
    esl: {
      level: 'intermediate', // beginner | intermediate | advanced
      simpleEnglish: true,
      markVocabulary: true,
      wordCards: true,
      explanationLanguage: 'en',
      translateTo: 'es',
      speechRate: 0.85,
    },
  },
  universal: {
    fontScale: 1,
    lineHeight: 0, // 0 = keep the page's value
    wordSpacing: 0, // em, 0 = keep
    letterSpacing: 0,
    pageTheme: 'original', // original | light | dark | sepia
    ruler: false,
    progress: false,
    autoScroll: false,
    autoScrollSpeed: 40,
  },
  ruler: rulerDefaults(),
  speech: {
    voice: '', // voiceURI, '' = browser default
    rate: 1,
    pitch: 1,
    volume: 1,
    highlightSentence: true,
    highlightWord: true,
    autoScroll: true,
    sentenceColor: '#fef08a',
    wordColor: '#93c5fd',
  },
  ai: {
    enabled: true,
    consent: false, // must be granted before any text leaves the browser
    backendUrl: 'http://localhost:8787',
    showSelectionButton: true,
    responseLength: 'auto', // auto | short | detailed
    includePageTitle: true,
    keepHistory: true, // keep this tab's conversation in memory only
  },
  appearance: {
    theme: 'system', // system | light | dark | sepia
    accent: '#4f46e5',
    uiScale: 1,
    reduceMotion: false,
  },
  shortcuts: {
    inPage: true,
  },
  privacy: {
    allowSavingNotes: true,
    excludedSites: [], // hostnames where READFLOW stays off
  },
};

export const DEFAULT_ONBOARDING = { completed: false, skipped: false, completedAt: null };
