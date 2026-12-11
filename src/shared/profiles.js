/**
 * Profile metadata. Profiles describe reading needs, not diagnoses: the
 * onboarding asks what helps, never what a person "has".
 */
export const PROFILES = {
  adhd: {
    id: 'adhd',
    name: 'ADHD Focus',
    short: 'ADHD',
    need: 'I lose my place or get pulled away by things on the page',
    description: 'Focus ruler, dimmed surroundings, fewer distractions, optional link blocking and focus timer.',
    icon: 'target',
    color: '#f59e0b',
  },
  add: {
    id: 'add',
    name: 'ADD Focus',
    short: 'ADD',
    need: 'My attention drifts quietly and I need a calm, simple page',
    description: 'Calmer paragraph spotlight, reading isolation and a gentle focus timer, with its own presets.',
    icon: 'focus',
    color: '#06b6d4',
  },
  dyslexia: {
    id: 'dyslexia',
    name: 'Dyslexia Friendly',
    short: 'Dyslexia',
    need: 'Letters and words feel crowded or move around',
    description: 'Readable fonts, generous spacing, left-aligned text, sentence and syllable highlighting.',
    icon: 'type',
    color: '#8b5cf6',
  },
  lowVision: {
    id: 'lowVision',
    name: 'Low Vision',
    short: 'Low Vision',
    need: 'Text is too small, faint or low in contrast',
    description: 'High-contrast schemes, larger text and cursor, magnifier, link highlighting, image descriptions.',
    icon: 'eye',
    color: '#10b981',
  },
  fatigue: {
    id: 'fatigue',
    name: 'Reading Fatigue',
    short: 'Fatigue',
    need: 'My eyes or head get tired when I read for a while',
    description: 'Warm, softer page, comfortable type, progress indicator, read-aloud and break reminders.',
    icon: 'sun',
    color: '#ef4444',
  },
  esl: {
    id: 'esl',
    name: 'English Learner',
    short: 'ESL',
    need: 'English is not my first language',
    description: 'Simple English, difficult-word marking, word cards with definitions, pronunciation and translation.',
    icon: 'globe',
    color: '#3b82f6',
  },
};

/**
 * Onboarding recommendations: a readable summary plus the settings patch it
 * applies. Patches are dotted paths so the onboarding can show and edit them.
 */
export const RECOMMENDATIONS = {
  adhd: [
    ['profiles.adhd.ruler', true, 'Focus ruler that follows your mouse'],
    ['profiles.adhd.removeDistractions', true, 'Hide ads and sidebars'],
    ['profiles.adhd.highlightSentence', true, 'Highlight the sentence you are reading'],
    ['profiles.adhd.blockLinks', false, 'Block links while reading (off by default)'],
  ],
  add: [
    ['profiles.add.ruler', true, 'Calm paragraph spotlight'],
    ['profiles.add.dimSurroundings', true, 'Dim everything outside the article'],
    ['profiles.add.removeDistractions', true, 'Hide ads'],
  ],
  dyslexia: [
    ['profiles.dyslexia.font', 'opendyslexic', 'OpenDyslexic font'],
    ['profiles.dyslexia.letterSpacing', 0.05, 'Wider letter spacing'],
    ['profiles.dyslexia.lineHeight', 1.8, 'More space between lines'],
    ['profiles.dyslexia.sentenceHighlight', true, 'Highlight the sentence under your pointer'],
  ],
  lowVision: [
    ['profiles.lowVision.fontScale', 1.3, 'Text 30% larger'],
    ['profiles.lowVision.highlightLinks', true, 'Highlighted, underlined links'],
    ['profiles.lowVision.largeCursor', true, 'Large cursor'],
    ['profiles.lowVision.contrast', 'off', 'High contrast (choose a scheme below)'],
  ],
  fatigue: [
    ['profiles.fatigue.readingTheme', 'sepia', 'Sepia reading colours'],
    ['profiles.fatigue.brightness', 0.92, 'Slightly reduced brightness'],
    ['profiles.fatigue.breakReminders', true, 'Break reminder every 20 minutes'],
    ['profiles.fatigue.progress', true, 'Reading progress bar'],
  ],
  esl: [
    ['profiles.esl.markVocabulary', true, 'Mark difficult words'],
    ['profiles.esl.wordCards', true, 'Double-click a word for its meaning'],
    ['profiles.esl.level', 'intermediate', 'Intermediate level'],
    ['profiles.esl.speechRate', 0.85, 'Slower read-aloud'],
  ],
};
