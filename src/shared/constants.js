/** Shared constants for every ReadEase context (UI pages, content script, worker). */

export const STORAGE_KEYS = {
  settings: 'rf.settings',
  onboarding: 'rf.onboarding',
  notes: 'rf.notes',
  timer: 'rf.timer', // chrome.storage.session
};

/** Profile ids, in priority order used when settings conflict. */
export const PROFILE_IDS = ['adhd', 'add', 'dyslexia', 'lowVision', 'fatigue', 'esl'];

export const FOCUS_PROFILES = ['adhd', 'add'];

/** Runtime message types. Content <-> background <-> UI. */
export const MSG = {
  // UI/background -> content
  TTS_READ_PAGE: 'rf:tts:readPage',
  TTS_READ_SELECTION: 'rf:tts:readSelection',
  TTS_PAUSE: 'rf:tts:pause',
  TTS_RESUME: 'rf:tts:resume',
  TTS_STOP: 'rf:tts:stop',
  TTS_STATUS: 'rf:tts:status',
  TTS_SPEAK: 'rf:tts:speak', // content -> background (chrome.tts)
  TTS_CANCEL: 'rf:tts:cancel',
  TTS_EVENT: 'rf:tts:event', // background -> content
  OPEN_READER: 'rf:reader:open',
  CLOSE_READER: 'rf:reader:close',
  OPEN_ASSISTANT: 'rf:assistant:open',
  START_WORD_STEPPER: 'rf:words:start',
  TOGGLE_RULER: 'rf:ruler:toggle',
  TOGGLE_AUTOSCROLL: 'rf:autoscroll:toggle',
  GET_SELECTION: 'rf:selection:get',
  GET_PAGE_INFO: 'rf:page:info',
  SHOW_TOAST: 'rf:toast',
  DESCRIBE_IMAGE_IN_PAGE: 'rf:image:describe',
  FONT_STEP: 'rf:font:step',
  // content/UI -> background
  AI_REQUEST: 'rf:ai:request',
  AI_IMAGE: 'rf:ai:image',
  AI_HEALTH: 'rf:ai:health',
  SET_ZOOM: 'rf:zoom:set',
  TIMER_START: 'rf:timer:start',
  TIMER_STOP: 'rf:timer:stop',
  TIMER_GET: 'rf:timer:get',
  OPEN_SIDE_PANEL: 'rf:sidepanel:open',
  OPEN_OPTIONS: 'rf:options:open',
  // background -> side panel
  SIDEPANEL_PAYLOAD: 'rf:sidepanel:payload',
};

/** AI actions offered by the assistant. `id` is sent to the backend. */
export const AI_ACTIONS = [
  { id: 'explain', label: 'Explain', hint: 'Explain what this means' },
  { id: 'simplify', label: 'Simplify', hint: 'Rewrite in simpler words' },
  { id: 'summarize', label: 'Summarize', hint: 'Short summary' },
  { id: 'examples', label: 'Examples', hint: 'Relatable examples' },
  { id: 'keypoints', label: 'Key points', hint: 'Bullet-point key ideas' },
  { id: 'visualize', label: 'Visualize', hint: 'Diagram of the ideas' },
  { id: 'vocabulary', label: 'Vocabulary', hint: 'Explain difficult words' },
  { id: 'translate', label: 'Translate', hint: 'Translate sentence by sentence' },
  { id: 'notes', label: 'Notes', hint: 'Study notes' },
  { id: 'breakdown', label: 'Break down', hint: 'Split into short sentences' },
];

export const LANGUAGES = [
  ['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'],
  ['it', 'Italian'], ['pt', 'Portuguese'], ['hi', 'Hindi'], ['mr', 'Marathi'],
  ['bn', 'Bengali'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ur', 'Urdu'],
  ['ar', 'Arabic'], ['zh', 'Chinese (Simplified)'], ['ja', 'Japanese'],
  ['ko', 'Korean'], ['ru', 'Russian'], ['tr', 'Turkish'], ['vi', 'Vietnamese'],
  ['id', 'Indonesian'], ['pl', 'Polish'], ['nl', 'Dutch'], ['uk', 'Ukrainian'],
];

export const FONTS = {
  original: { label: 'Original page font', css: null },
  opendyslexic: { label: 'OpenDyslexic', css: '"RF OpenDyslexic", "OpenDyslexic", sans-serif', file: 'opendyslexic' },
  atkinson: { label: 'Atkinson Hyperlegible', css: '"RF Atkinson", "Atkinson Hyperlegible", sans-serif', file: 'atkinson' },
  lexend: { label: 'Lexend', css: '"RF Lexend", "Lexend", sans-serif', file: 'lexend' },
  verdana: { label: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
  arial: { label: 'Arial', css: 'Arial, Helvetica, sans-serif' },
  georgia: { label: 'Georgia (serif)', css: 'Georgia, "Times New Roman", serif' },
  comic: { label: 'Comic Sans', css: '"Comic Sans MS", "Comic Neue", cursive' },
};

export const CONTRAST_SCHEMES = {
  off: null,
  high: { label: 'High contrast (dark)', fg: '#ffffff', bg: '#000000', link: '#ffff00', accent: '#00ffff' },
  bw: { label: 'Black on white', fg: '#000000', bg: '#ffffff', link: '#0000cc', accent: '#000000' },
  yb: { label: 'Yellow on black', fg: '#ffff00', bg: '#000000', link: '#00ffff', accent: '#ffffff' },
  wn: { label: 'White on navy', fg: '#ffffff', bg: '#001f5c', link: '#ffd166', accent: '#ffd166' },
  custom: { label: 'Custom colours' },
};

export const PAGE_THEMES = {
  original: null,
  light: { label: 'Light', fg: '#1f2328', bg: '#ffffff', link: '#0b57d0' },
  dark: { label: 'Dark', fg: '#e6e6e6', bg: '#16181d', link: '#8ab4f8' },
  sepia: { label: 'Sepia', fg: '#433422', bg: '#f4ecd8', link: '#8a4b0f' },
};

export const TINTS = {
  none: null,
  yellow: { label: 'Yellow', color: '#ffe066' },
  peach: { label: 'Peach', color: '#ffb38a' },
  rose: { label: 'Rose', color: '#ff9eb5' },
  blue: { label: 'Blue', color: '#8ec5ff' },
  green: { label: 'Green', color: '#9be7a6' },
  grey: { label: 'Grey', color: '#9e9e9e' },
};
