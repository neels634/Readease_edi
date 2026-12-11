# ReadEase — Architecture and Technical Plan

ReadEase is a Manifest V3 Chrome extension written in **plain JavaScript (ES modules) and JSX**. There is no TypeScript anywhere in the project.

## 1. High-level architecture

```
┌──────────────────────── Chrome ─────────────────────────┐
│                                                         │
│  Popup (React)   Options/Dashboard (React)  Onboarding  │
│  Side panel (React: AI assistant, notes, reader tools)  │
│        │  read/write settings (Zustand ⇄ chrome.storage) │
│        ▼                                                 │
│  chrome.storage.local  ◀──── single source of truth ───┐ │
│        │ onChanged                                     │ │
│        ▼                                               │ │
│  Content script (vanilla JS, one IIFE per page)        │ │
│   ├─ engine.js  ← computes "effective config" from     │ │
│   │               active profiles + universal tools    │ │
│   ├─ features/* ← reversible page transformations      │ │
│   └─ ui/*       ← Shadow-DOM UI (bubble, AI panel,     │ │
│                    toolbars, toasts)                   │ │
│        │ runtime messages                              │ │
│        ▼                                               │ │
│  Background service worker                             │ │
│   ├─ install → onboarding, context menus, commands     │ │
│   ├─ timers (chrome.alarms): focus/break reminders ────┘ │
│   ├─ page zoom (chrome.tabs.setZoom)                     │
│   └─ AI relay → ReadEase backend (only on user action)   │
└───────────────────────────│─────────────────────────────┘
                            ▼ HTTPS (selected text only)
              ReadEase backend (Node, server/)
               ├─ prompt builder (profile-personalised)
               ├─ provider abstraction (providers/*.js)
               └─ Anthropic provider (API key in env only)
```

### Key technical decisions

| Decision | Choice | Why |
|---|---|---|
| Language | JavaScript + JSX, JSDoc comments | Requested: no TypeScript |
| UI pages | React 18 + Tailwind v4 + own accessible component kit | Native inputs with labels/ARIA; no heavy UI dependency |
| State | Zustand store mirrored to `chrome.storage.local` | One store per page, live-synced through `storage.onChanged` |
| Content script | Vanilla JS, bundled as a single IIFE | Content scripts cannot be ES modules; must stay lightweight (no React on every page) |
| Page styling | `document.adoptedStyleSheets` + root `html` classes/CSS variables | Fully reversible: removing the sheet and classes restores the page |
| Highlights | CSS Custom Highlight API (`CSS.highlights`) | Sentence/word/syllable/vocabulary highlights without touching the DOM |
| Overlays | Fixed, `pointer-events:none` elements inside a closed-off Shadow DOM | Never blocks scrolling or clicks, page CSS cannot leak in |
| Colour filters / brightness | A `backdrop-filter` overlay | Avoids `filter` on `<html>`, which breaks `position:fixed` on some sites |
| Text sizing | Per-element computed size × scale, original value kept in a `WeakMap` | Works on px-based sites; exact restore |
| Article detection | Scored readability-style extractor with fallbacks | DOM differs per site; graceful fallback to `<main>`/`<body>` |
| Dynamic pages | Debounced `MutationObserver` re-applies transforms to new nodes | SPAs, infinite scroll, Wikipedia previews |
| Speech | Web Speech API in the content script, sentence-sized utterances; falls back to `chrome.tts` through the service worker when the page has no user activation (Chrome blocks page speech then) | Reliable sentence highlight; word highlight from `boundary` events; read-aloud from shortcuts, menus and the popup still works |
| Timers | `chrome.alarms` in the service worker | Survive worker suspension and tab changes |
| AI | Backend relay with provider abstraction; Anthropic Claude provider | API key never ships in the extension |
| Fonts | OpenDyslexic, Atkinson Hyperlegible, Lexend bundled; loaded with the `FontFace` API from an `ArrayBuffer` | Works under strict page CSPs |

## 2. Folder structure

```
readease/
├── public/
│   ├── manifest.json            MV3 manifest
│   ├── icons/                   16/32/48/128 PNG icons
│   └── fonts/                   copied woff2 files (build step)
├── src/
│   ├── shared/                  used by every context (no DOM-page code)
│   │   ├── constants.js         profile ids, message types, storage keys
│   │   ├── defaults.js          full default settings schema
│   │   ├── profiles.js          profile metadata, recommendations, presets
│   │   ├── storage.js           chrome.storage wrapper, migrations, reset
│   │   ├── effective.js         merges active profiles → effective config
│   │   └── deep.js              deep merge / get / set helpers
│   ├── store/useSettings.js     Zustand store synced with chrome.storage
│   ├── services/
│   │   ├── messaging.js         typed-by-convention runtime messaging
│   │   └── ai-client.js         UI-side AI calls (through background)
│   ├── hooks/useTheme.js        light/dark/system/sepia + accent
│   ├── components/              accessible UI kit (Switch, Slider, Select…)
│   ├── styles/globals.css       Tailwind + design tokens
│   ├── popup/                   toolbar popup
│   ├── options/                 settings dashboard (14 sections)
│   ├── onboarding/              6-step first-run flow
│   ├── sidepanel/               AI assistant, notes, word lookup
│   ├── background/              service worker
│   ├── content/
│   │   ├── index.js             entry: loads settings, starts engine
│   │   ├── engine.js            applies/removes features from config
│   │   ├── features/            one module per capability (see below)
│   │   └── ui/                  shadow-DOM host, AI panel, toasts, markdown
│   └── utils/                   text segmentation, syllables, dom helpers
├── server/                      AI backend (Node ≥ 18)
│   └── src/{index.js, prompts.js, providers/}
├── scripts/                     build helpers (word list, finalize, package)
├── tests/unit                   node:test unit tests
├── tests/e2e                    Playwright tests against fixture pages
└── docs/                        this file, design spec, testing, privacy
```

## 3. Storage schema (`chrome.storage.local`)

| Key | Shape | Notes |
|---|---|---|
| `rf.settings` | `{ version, enabled, activeProfiles[], profiles{adhd,add,dyslexia,lowVision,fatigue,esl}, universal{}, ruler{}, speech{}, ai{}, appearance{}, shortcuts{}, privacy{} }` | Single object, deep-merged with defaults on read; versioned for migrations |
| `rf.onboarding` | `{ completed, skipped, completedAt }` | |
| `rf.notes` | `[{ id, title, content, sourceTitle, createdAt }]` | Only written when the user presses **Save note**, and only if `privacy.allowSavingNotes` |
| (in `rf.settings`) `privacy.excludedSites[]` | `['example.com', …]` | Per-site off switch, edited from the popup or Privacy settings |

`chrome.storage.session` holds timer state (`rf.timer`). Nothing about browsing history is stored. Full defaults live in `src/shared/defaults.js`.

## 4. Effective configuration

Several profiles can be active together. `effective.js` resolves them:

* **Focus** (ruler, isolation, link blocking, distraction removal, timer) comes from ADHD and/or ADD. Booleans are OR-ed; numeric presets come from the first active profile in the order ADHD → ADD. Each profile keeps its own independent settings.
* **Typography** (font, spacing, alignment) comes from Dyslexia, then Fatigue, then Low Vision, with universal adjustments applied on top.
* **Page colour scheme**: only one can apply. Priority: Low Vision contrast → Dyslexia custom colours → Fatigue sepia/warm → universal page theme. The dashboard explains this.
* **Universal tools** always apply while the extension is on.

## 5. Permissions

| Permission | Why |
|---|---|
| `storage` | Preferences |
| `contextMenus` | "Read aloud", "Ask ReadEase", "Describe image" |
| `sidePanel` | AI assistant panel |
| `alarms` | Focus timer and break reminders |
| `notifications` | Break reminders when no ReadEase page is in front |
| `tts` | Read-aloud started from the popup, a shortcut or a menu, where the page itself is not allowed to speak |
| `content_scripts` on `<all_urls>` | Settings must apply automatically to every page the user reads |
| host `http://localhost:8787/*` | Default local AI backend |
| optional host `https://*/*` | Requested at runtime only if the user enters a remote backend URL |

`tabs` is not requested; `chrome.tabs.setZoom` works on the active tab without it.

## 6. Development phases

| Phase | Deliverable |
|---|---|
| 1 | This document, storage schema, decisions |
| 2 | Design system (`docs/DESIGN.md`, tokens, component kit), onboarding |
| 3 | Manifest, Vite multi-build (UI pages, content IIFE, worker) |
| 4 | Popup + settings dashboard |
| 5 | Profiles + storage + effective config |
| 6 | Focus ruler, isolation, link blocking, distraction removal, timer |
| 7 | Dyslexia typography, sentence/syllable highlight, word stepper |
| 8 | Contrast schemes, filters, cursor, link highlighting, magnifier, zoom, image descriptions |
| 9 | Fatigue tint/brightness, progress, break reminders; ESL vocabulary + word cards |
| 10 | Text-to-speech with sentence + word highlight, autoscroll, reader view |
| 11 | AI assistant (bubble, panel, side panel, backend, consent) |
| 12 | Extraction resilience, MutationObserver, site overrides |
| 13 | Unit + Playwright tests, accessibility checks, security review |
| 14 | Production build + zip packaging |
