# ReadEase

An AI-powered reading and accessibility companion for Chrome (Manifest V3), for people with ADHD, ADD, dyslexia, low vision, reading fatigue, and for English learners. It changes how any web page looks and reads, follows you from page to page, and adds an optional AI assistant that explains, simplifies or translates text you select.

Written in plain JavaScript and JSX: there is no TypeScript anywhere in the project.

* Architecture, storage schema, permissions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
* Interface design: [docs/DESIGN.md](docs/DESIGN.md)
* Testing: [docs/TESTING.md](docs/TESTING.md)
* Privacy: [docs/PRIVACY.md](docs/PRIVACY.md)

## What it does

| Profile | Main tools |
|---|---|
| ADHD | Focus ruler (mouse-following or fixed, line / multi-line / paragraph, size, opacity, colours), dim surroundings, paragraph spotlight, sentence highlight, ad/sidebar/sticky removal, reversible link blocking (buttons and forms keep working), auto-scroll, focus timer with break reminders |
| ADD | Same toolset as ADHD with fully independent settings |
| Dyslexia | OpenDyslexic, Atkinson Hyperlegible, Lexend and others; size, letter/word/line/paragraph spacing, left alignment, custom colours, sentence and syllable highlighting, word-by-word reading, paragraph isolation, simplified page |
| Low vision | High contrast, black/white, yellow-on-black, white-on-navy, custom; text size, page zoom, magnifier, large cursor, link highlighting, bold text, reading width, grayscale and colour filters, reduced motion, AI image descriptions |
| Reading fatigue | Warm/sepia background, brightness, spacing, paragraph-by-paragraph reading, progress bar, read aloud, break reminders |
| English learner | Difficult-word highlighting by level, word cards (definition, synonyms, example, pronunciation), sentence-by-sentence translation, simple-English explanations, speech speed |

Universal tools (always available): text size, ruler, read aloud (page or selection, pause/resume/stop, sentence and word highlight), auto-scroll, light/dark/sepia page themes, spacing, progress, reader view. Every setting is saved and applies automatically to every page.

The AI assistant appears as a small button when you select text: Explain, Simplify, Summarize, Examples, Key points, Visualize, Vocabulary, Translate, Notes, Break down, plus follow-up questions. Answers are tuned to the active profiles. It asks for consent first and only ever sends the text you selected.

## Requirements

* Chrome 120 or newer (or another Chromium browser with Manifest V3 and the CSS Custom Highlight API)
* Node.js 20 or newer

## Install and build

```bash
cd readease
```

```bash
npm install
```

```bash
npm run build
```

Then load it in Chrome:

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `readease/dist` folder.
4. The onboarding page opens. Choose your profiles, or skip.

While developing, `npm run dev` rebuilds on every change; press the reload icon on the extension card afterwards (and reload open tabs).

## Run the AI backend

The extension never holds an API key. AI requests go to a small Node server that you run yourself, by default on `http://localhost:8787`.

```bash
cd readease/server && npm install
```

```bash
ant auth login   # or set ANTHROPIC_API_KEY
```

```bash
npm start
```

The server uses Claude (`claude-opus-5-5`) through the official Anthropic SDK. It turns on server-side refusal fallbacks (`fallbacks: "default"`), so if the model declines a request it is retried on a fallback model automatically. Answers use `effort: "low"` by default, which keeps short reading-help answers fast.

To use Google Gemini instead of Claude, copy `server/.env.example` to `server/.env` and put your key after `GEMINI_API_KEY=`. The `.env` file is ignored by git, so the key is never committed.

Server settings (environment variables, or lines in `server/.env`):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` / `HOST` | `8787` / `127.0.0.1` | Where the server listens |
| `READEASE_AI_PROVIDER` | `anthropic` | `anthropic` (Claude) or `gemini` |
| `GEMINI_API_KEY` | (none) | Google Gemini API key; if set and no `ANTHROPIC_API_KEY` is set, Gemini is used |
| `READEASE_MODEL` | `claude-opus-5-5` / `gemini-flash-latest` | Model id |
| `READEASE_EFFORT` | `low` | `low`, `medium`, `high`, `xhigh` or `max` |
| `READEASE_ALLOWED_EXTENSION_IDS` | (any) | Comma-separated extension ids allowed to call the server |
| `READEASE_RATE_LIMIT` | `30` | Requests per minute per client |

In ReadEase go to **Settings → AI Assistant**, check the backend URL, press **Test connection**, and give consent. A remote backend must use HTTPS; Chrome asks for permission for that host when you save it.

## Production build and packaging

```bash
npm run build && npm run package
```

This writes `dist/` and `readease-<version>.zip`, ready to upload to the Chrome Web Store. Production builds use a closed shadow root and no source maps.

## Tests

```bash
npm test
```

```bash
npm run test:e2e
```

`npm test` runs the unit tests and the backend tests. `npm run test:e2e` builds a test copy of the extension, loads it in Chromium with Playwright, and checks every module on local test pages. See [docs/TESTING.md](docs/TESTING.md).

## Keyboard shortcuts

| Keys | Action |
|---|---|
| Alt+Shift+R | Turn ReadEase on or off |
| Alt+Shift+F | Focus ruler |
| Alt+Shift+S | Read aloud / pause |
| Alt+Shift+A | AI assistant |
| Alt+Shift+= / Alt+Shift+− | Text size |
| Alt+Shift+V | Reader view |
| Alt+Shift+W | Word by word |
| Alt+Shift+P | Pause / resume reading |
| Alt+Shift+X | Stop reading |
| Alt+Shift+O | Auto-scroll |
| Alt+↑ / Alt+↓ | Previous / next paragraph |
| Esc | Close ReadEase panels |

The first four can be changed at `chrome://extensions/shortcuts`.

## Project layout

```
readease/
  public/          manifest, icons, fonts, word list
  src/
    background/    service worker
    content/       content script (features/, ui/)
    popup/ options/ sidepanel/ onboarding/   React pages
    components/ hooks/ store/ styles/ shared/ utils/
  server/          AI backend
  tests/           unit and end-to-end tests
  scripts/         build helpers
  docs/
```

## Limitations

* Chrome does not let extensions run on `chrome://` pages, the Chrome Web Store or the PDF viewer.
* Speech voices come from the operating system; quality and languages vary.
* Pages that rebuild their whole DOM continuously may briefly show their original styling before ReadEase re-applies.
