import { BSwitch, BSlider, BSelect, BColor, BSegmented, Card, SectionTitle, Notice, pct, em } from '../../components/ui.jsx';
import { FocusProfileControls, ProfileActiveBanner } from '../../components/blocks.jsx';
import { useSetting } from '../../store/useSettings.js';
import { FONTS, TINTS, LANGUAGES, CONTRAST_SCHEMES } from '../../shared/constants.js';

const fontOptions = Object.entries(FONTS).map(([k, v]) => [k, v.label]);
const tintOptions = Object.entries(TINTS).map(([k, v]) => [k, v ? v.label : 'None']);

export function AdhdSection() {
  return (
    <>
      <SectionTitle title="ADHD Focus" description="Tools that keep your eyes on one place and remove pull-away distractions. These settings are separate from the ADD profile." />
      <ProfileActiveBanner id="adhd" />
      <FocusProfileControls id="adhd" />
    </>
  );
}

export function AddSection() {
  return (
    <>
      <SectionTitle title="ADD Focus" description="A calmer setup: paragraph spotlight, dimmed surroundings and gentle timers. Shares tools with ADHD but keeps its own presets." />
      <ProfileActiveBanner id="add" />
      <FocusProfileControls id="add" />
    </>
  );
}

export function DyslexiaSection() {
  const b = 'profiles.dyslexia';
  const [custom] = useSetting(`${b}.customColors`);
  const [tint] = useSetting(`${b}.tint`);
  const [font] = useSetting(`${b}.font`);
  const [ls] = useSetting(`${b}.letterSpacing`);
  const [ws] = useSetting(`${b}.wordSpacing`);
  const [lh] = useSetting(`${b}.lineHeight`);
  const [fg] = useSetting(`${b}.textColor`);
  const [bg] = useSetting(`${b}.backgroundColor`);
  return (
    <>
      <SectionTitle title="Dyslexia Friendly" description="Fonts and spacing that keep letters and words apart, plus highlighting that guides the eye. The original text is never changed: AI helpers show simpler versions alongside it." />
      <ProfileActiveBanner id="dyslexia" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-bold mb-1">Font and spacing</h3>
          <BSelect path={`${b}.font`} label="Font" options={fontOptions} />
          <BSlider path={`${b}.fontScale`} label="Text size" min={0.8} max={2} step={0.05} format={pct} />
          <BSlider path={`${b}.letterSpacing`} label="Letter spacing" min={0} max={0.3} step={0.01} format={em} />
          <BSlider path={`${b}.wordSpacing`} label="Word spacing" min={0} max={0.8} step={0.02} format={em} />
          <BSlider path={`${b}.lineHeight`} label="Line height" min={1.2} max={3} step={0.05} format={(v) => v.toFixed(2)} />
          <BSlider path={`${b}.paragraphSpacing`} label="Paragraph spacing" min={0.5} max={3} step={0.1} format={em} />
          <BSwitch path={`${b}.leftAlign`} label="Left-align text" description="Removes uneven gaps from justified text." />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Preview</h3>
          <div className="rounded-[12px] border border-line p-4" style={{ fontFamily: FONTS[font]?.css || 'inherit', letterSpacing: `${ls}em`, wordSpacing: `${ws}em`, lineHeight: lh, color: custom ? fg : undefined, background: custom ? bg : undefined }}>
            <p>The quick brown fox jumps over the lazy dog. Reading becomes calmer when letters have room to breathe and each line is easy to follow.</p>
          </div>
          <h3 className="font-bold mt-5 mb-1">Colours</h3>
          <BSwitch path={`${b}.customColors`} label="Custom text and background colours" />
          {custom && <><BColor path={`${b}.textColor`} label="Text colour" /><BColor path={`${b}.backgroundColor`} label="Background colour" /></>}
          <BSelect path={`${b}.tint`} label="Coloured overlay" description="A soft tint over the whole page; some readers find it reduces visual stress." options={tintOptions} />
          {tint !== 'none' && <BSlider path={`${b}.tintOpacity`} label="Overlay strength" min={0.05} max={0.5} step={0.01} format={pct} />}
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Reading guides</h3>
          <BSwitch path={`${b}.sentenceHighlight`} label="Highlight the sentence under the pointer" />
          <BSwitch path={`${b}.syllableHighlight`} label="Syllable colouring" description="Alternating colours for the parts of longer words (an estimate for English)." />
          <BSwitch path={`${b}.paragraphIsolation`} label="Paragraph isolation" description="Dim everything except the paragraph you are reading." />
          <BSwitch path={`${b}.simplifiedView`} label="Simplified page" description="Hide menus, headers and footers around the article." />
          <BSlider path={`${b}.wordStepWpm`} label="Word-by-word speed" description="Start word-by-word reading from the popup or with Alt + Shift + W." min={40} max={400} step={10} format={(v) => `${v} words/min`} />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">AI help with hard text</h3>
          <p className="text-muted text-[0.9rem] leading-relaxed">Select any text and press <strong>Ask ReadEase</strong> to simplify it, explain difficult sentences or words, break a paragraph into short sentences, get relatable examples, bullet points or a diagram. In reader view, long paragraphs get a <strong>Simplify</strong> button that shows a simpler version under the original.</p>
          <p className="text-muted text-[0.9rem] mt-2">Answers are written with short sentences, simple words and clear structure while this profile is on.</p>
        </Card>
      </div>
    </>
  );
}

export function LowVisionSection() {
  const b = 'profiles.lowVision';
  const [contrast] = useSetting(`${b}.contrast`);
  const [mag] = useSetting(`${b}.magnifier`);
  const [cursor] = useSetting(`${b}.largeCursor`);
  const [rw] = useSetting(`${b}.readingWidthEnabled`);
  const [filter] = useSetting(`${b}.colorFilter`);
  return (
    <>
      <SectionTitle title="Low Vision" description="Bigger, bolder, higher-contrast pages. Works together with the browser's own zoom and your screen reader." />
      <ProfileActiveBanner id="lowVision" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-bold mb-1">Contrast and colour</h3>
          <BSelect path={`${b}.contrast`} label="Contrast scheme" options={Object.entries(CONTRAST_SCHEMES).map(([k, v]) => [k, v ? v.label : 'Original colours'])} />
          {contrast === 'custom' && <><BColor path={`${b}.customFg`} label="Text colour" /><BColor path={`${b}.customBg`} label="Background colour" /><BColor path={`${b}.customLink`} label="Link colour" /></>}
          <BSwitch path={`${b}.grayscale`} label="Grayscale" />
          <BSelect path={`${b}.colorFilter`} label="Colour filter" options={Object.entries(TINTS).map(([k, v]) => [k, v ? v.label : 'None'])} />
          {filter !== 'none' && <BSlider path={`${b}.colorFilterOpacity`} label="Filter strength" min={0.05} max={0.6} step={0.01} format={pct} />}
          <BSwitch path={`${b}.reduceMotion`} label="Reduce animation" description="Stops page animations and transitions." />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Size and zoom</h3>
          <BSlider path={`${b}.fontScale`} label="Text size" min={1} max={3} step={0.05} format={pct} />
          <BSlider path={`${b}.pageZoom`} label="Page zoom" description="Zooms the whole page in this tab, like Ctrl +." min={1} max={3} step={0.1} format={pct} />
          <BSwitch path={`${b}.boldText`} label="Bold text" />
          <BSlider path={`${b}.lineHeight`} label="Line spacing" min={1.2} max={3} step={0.05} format={(v) => v.toFixed(2)} />
          <BSlider path={`${b}.paragraphSpacing`} label="Paragraph spacing" min={0.5} max={3} step={0.1} format={em} />
          <BSwitch path={`${b}.readingWidthEnabled`} label="Limit reading width" description="Shorter lines are easier to track at large sizes." />
          {rw && <BSlider path={`${b}.readingWidth`} label="Reading width" min={35} max={120} step={5} format={(v) => `${v} characters`} />}
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Pointer, links and focus</h3>
          <BSwitch path={`${b}.largeCursor`} label="Large cursor" />
          {cursor && <BSlider path={`${b}.cursorSize`} label="Cursor size" min={32} max={128} step={8} format={(v) => `${v}px`} />}
          <BSwitch path={`${b}.magnifier`} label="Hover magnifier" description="Shows the sentence under the pointer in large text. Hold Shift to freeze it." />
          {mag && <BSlider path={`${b}.magnifierScale`} label="Magnification" min={1.5} max={4} step={0.25} format={(v) => `${v}×`} />}
          <BSwitch path={`${b}.highlightLinks`} label="Highlight links" />
          <BSwitch path={`${b}.underlineLinks`} label="Underline links" />
          <BSwitch path={`${b}.strongFocus`} label="Strong keyboard focus outline" />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Images</h3>
          <BSwitch path={`${b}.imageDescriptions`} label="AI image descriptions" description="Hover an image and press Describe, or right-click it. You can add the description as alt text for your screen reader." />
          <Notice>Only the image's web address is sent, and only when you ask for a description.</Notice>
        </Card>
      </div>
    </>
  );
}

export function FatigueSection() {
  const b = 'profiles.fatigue';
  const [breaks] = useSetting(`${b}.breakReminders`);
  return (
    <>
      <SectionTitle title="Reading Fatigue" description="A softer, warmer page, comfortable type and regular rest. Read-aloud is always one click away in the popup." />
      <ProfileActiveBanner id="fatigue" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-bold mb-1">Comfort</h3>
          <BSegmented path={`${b}.readingTheme`} label="Page colours" options={[['off', 'Original'], ['sepia', 'Sepia'], ['warm', 'Warm tint']]} />
          <BSlider path={`${b}.warmth`} label="Warmth" min={0} max={0.5} step={0.01} format={pct} />
          <BSlider path={`${b}.brightness`} label="Brightness" description="Dims the page without changing your screen settings." min={0.6} max={1} step={0.01} format={pct} />
          <BSwitch path={`${b}.paragraphMode`} label="Paragraph by paragraph" description="Only one paragraph is bright; Alt + ↑ / ↓ to move." />
          <BSwitch path={`${b}.progress`} label="Reading progress bar" />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Type</h3>
          <BSelect path={`${b}.font`} label="Font" options={fontOptions} />
          <BSlider path={`${b}.fontScale`} label="Text size" min={0.9} max={2} step={0.05} format={pct} />
          <BSlider path={`${b}.lineHeight`} label="Line height" min={1.2} max={2.6} step={0.05} format={(v) => v.toFixed(2)} />
          <BSlider path={`${b}.wordSpacing`} label="Word spacing" min={0} max={0.5} step={0.02} format={em} />
          <BSlider path={`${b}.letterSpacing`} label="Letter spacing" min={0} max={0.2} step={0.01} format={em} />
          <BSlider path={`${b}.paragraphSpacing`} label="Paragraph spacing" min={0.5} max={3} step={0.1} format={em} />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Breaks</h3>
          <BSwitch path={`${b}.breakReminders`} label="Break reminders" description="A gentle reminder to rest your eyes while this profile is on." />
          {breaks && <BSlider path={`${b}.breakInterval`} label="Remind me every" min={5} max={90} step={5} format={(v) => `${v} min`} />}
        </Card>
      </div>
    </>
  );
}

export function EslSection() {
  const b = 'profiles.esl';
  return (
    <>
      <SectionTitle title="English Learner" description="Understand English pages at your level: simple English, word meanings, pronunciation and translations into your language." />
      <ProfileActiveBanner id="esl" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-bold mb-1">Level and language</h3>
          <BSegmented path={`${b}.level`} label="My English level" options={[['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']]} />
          <BSwitch path={`${b}.simpleEnglish`} label="Simple English answers" description="AI explanations use words for your level." />
          <BSelect path={`${b}.explanationLanguage`} label="Explanations in" options={LANGUAGES} />
          <BSelect path={`${b}.translateTo`} label="Translate into" options={LANGUAGES} />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Vocabulary</h3>
          <BSwitch path={`${b}.markVocabulary`} label="Mark difficult words" description="Words that are less common for your level get a dotted underline. Click one for its meaning. Works offline." />
          <BSwitch path={`${b}.wordCards`} label="Word cards" description="Double-click any word: hear it, then get the meaning, synonyms, an example and a translation." />
          <BSlider path={`${b}.speechRate`} label="Read-aloud speed" min={0.5} max={1.5} step={0.05} format={(v) => `${v.toFixed(2)}×`} />
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Sentence-by-sentence translation</h3>
          <p className="text-muted text-[0.9rem] leading-relaxed">Select text and choose <strong>Translate</strong> in the assistant. Each English sentence appears with its translation underneath, so you can compare them.</p>
        </Card>
      </div>
    </>
  );
}
