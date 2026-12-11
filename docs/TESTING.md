# Testing ReadEase

## Unit tests

```bash
npm test
```

* `tests/unit/effective.test.js` — how active profiles combine into one effective configuration (master switch and excluded sites, independent ADHD/ADD rulers, link blocking, font scale, colour-scheme priority, dyslexia/ESL/fatigue settings, settings migration).
* `tests/unit/syllables.test.js` — syllable splitting used for syllable highlighting.
* `server/test/app.test.js` — backend health, profile-personalised prompts, input validation, visualize data, CORS/extension-id allowlist, rate limiting, HTTPS-only image descriptions and translation prompts, using a stub AI provider.

## End-to-end tests

```bash
npm run test:e2e
```

`tests/e2e/run.js` builds a test copy of the extension (`RF_DEV=1`: open shadow root, source maps), starts a fixture web server and a stub AI backend, launches Chromium with the extension loaded through Playwright, and checks 37 behaviours across all phases on four local test pages:

| Page | Imitates |
|---|---|
| `wiki.html` | A Wikipedia article (MediaWiki markup, infobox, references, many paragraphs) |
| `news.html` | A news site with ads, sidebar, sticky header, a form, a button and in-page links |
| `docs.html` | A documentation site with code blocks and icon fonts |
| `spa.html` | A single-page app that adds content after load |

Covered: master switch and per-site off; onboarding, popup and dashboard rendering; ADHD ruler, dimming, sentence highlight, distraction removal, link blocking with buttons and forms still working; ADD spotlight with independent settings; dyslexia font and spacing, syllables, word stepper; low-vision contrast schemes, text size, zoom, filters, cursor, link highlighting, magnifier, image description; fatigue sepia, brightness and progress; ESL difficult words and word cards; read aloud with player and highlighting; auto-scroll; reader view; AI bubble, consent, all actions and follow-up through the stub backend; side panel; dynamic content re-application; and full restoration when ReadEase is turned off.

Speech in headless Chromium needs `speech-dispatcher` and a voice such as `espeak-ng`; without voices the test still checks the player and the error message.

## Manual checks before a release

1. Load `dist/` unpacked; visit Wikipedia, a large news site, GitHub, Google Docs (read only), and a site with a strict CSP.
2. With each profile on, check the page still scrolls, links and forms work, and turning ReadEase off restores the page exactly.
3. Run the backend with real credentials and try every assistant action once.
4. Keyboard only: Tab through popup, dashboard and assistant panel; check focus rings and Esc.
5. Screen reader (NVDA or VoiceOver): popup and dashboard controls announce their names and states.
