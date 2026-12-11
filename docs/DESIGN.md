# ReadEase interface design

## Principles

1. **Calm by default.** Neutral surfaces, one accent colour, no motion unless it carries meaning. Reduced motion is honoured everywhere (system setting or ReadEase's own switch).
2. **Every control says what it does.** Each switch has a one-line plain-English description. No jargon, no medical language, no diagnosis.
3. **The original is always one step away.** Every page change is reversible; AI answers always show the original text above the result.
4. **Keyboard first.** Every control is a native element (or has the matching ARIA role), has a visible focus ring, and is reachable with Tab. The dashboard has a skip link.
5. **Readable for its own users.** The extension's interface uses Inter-like system fonts at 15px base, scaled by the *Interface text size* setting, with WCAG AA contrast in every theme.

## Tokens (`src/styles/globals.css`)

| Token | Light | Dark | Sepia |
|---|---|---|---|
| `--rf-bg` | `#f6f7f9` | `#0f1115` | `#f1e7cf` |
| `--rf-surface` | `#ffffff` | `#171a20` | `#f9f2e0` |
| `--rf-fg` | `#16181d` | `#eef0f4` | `#3b2f1e` |
| `--rf-muted` | `#565d6b` | `#a3a9b7` | `#6b5839` |
| `--rf-accent` | `#4f46e5` (user selectable) | same | same |

Accent choices: indigo, teal, orange, rose, green, slate. Text on the accent switches between black and white by measured luminance (`readableOn` in `src/hooks/useTheme.js`).

Spacing follows a 4px grid; cards use 16px radius, buttons and inputs 10px; minimum target size 32×32px (44px in the popup grid).

## Components (`src/components/ui.jsx`)

`Button`, `Card`, `SectionTitle`, `Switch` (`role="switch"`), `Row`, `SwitchRow`, `Slider` (native range with live value), `Select`, `ColorField`, `Segmented` (`radiogroup`), `Notice`, and settings-bound `B*` variants that read and write a dotted settings path. Composite blocks in `blocks.jsx`: ruler controls + live ruler preview, focus-profile controls shared by ADHD and ADD, profile toggle cards, active-profile banner.

## Surfaces

* **Popup (380px).** Logo, master switch, settings button; a notice when the page cannot be changed; six profile cards with switches; a reading-tools grid (read page/pause/stop, read selection, reader view, ruler, word by word, auto-scroll, AI assistant, progress); text size stepper; page theme and ReadEase theme; focus timer; "turn off on this site".
* **Settings dashboard.** Left navigation with 14 sections (General, ADHD, ADD, Dyslexia, Low Vision, Reading Fatigue, English Learner, Focus Ruler, Speech & Voice, AI Assistant, Appearance, Keyboard Shortcuts, Privacy & Security, Reset). Dots mark active profiles. Sections are two-column card grids that fold to one column on narrow windows. Live previews where a setting is visual (ruler).
* **Side panel.** Tabs: Assistant, Read aloud, Notes.
* **In-page UI.** Lives in a shadow root so page CSS cannot touch it: selection bubble, draggable assistant panel (consent card first), word cards, toasts, reading progress bar, speech player bar, image-describe button, reader view. It follows the ReadEase theme and accent.
* **Onboarding.** Six steps (welcome, what makes reading hard, profiles, recommended settings, customise, done) with a progress indicator and *Skip* on every step. Users describe needs, never conditions; profiles are suggested, not assigned.

## Screenshots

`npm run test:e2e` writes current screenshots of every surface to `tests/e2e/screenshots/`.
