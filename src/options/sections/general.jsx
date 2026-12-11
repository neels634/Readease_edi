import { useEffect, useState } from 'react';
import { BSwitch, BSlider, BSelect, BColor, BSegmented, Card, SectionTitle, Notice, Button, Switch, Row, pct, em, Icon } from '../../components/ui.jsx';
import { ProfileToggle, RulerControls, RulerPreview } from '../../components/blocks.jsx';
import { useSettings, useSetting } from '../../store/useSettings.js';
import { PROFILE_IDS, MSG, STORAGE_KEYS } from '../../shared/constants.js';
import { DEFAULT_SETTINGS } from '../../shared/defaults.js';
import { send } from '../../services/messaging.js';
import { loadNotes, clearAllData, saveOnboarding } from '../../shared/storage.js';
import { migrate } from '../../shared/storage.js';

export function GeneralSection() {
  const [enabled, setEnabled] = useSetting('enabled');
  return (
    <>
      <SectionTitle title="General" description="Turn READFLOW on, pick the profiles that help you, and set the reading tools every profile can use." />
      <Card className="mb-5">
        <Row label="READFLOW is on" description="Master switch for every page. Shortcut: Alt + Shift + R." labelId="master">
          <Switch checked={enabled} onChange={setEnabled} labelledBy="master" />
        </Row>
      </Card>
      <h3 className="font-bold mb-3">Profiles <span className="text-muted font-normal text-[0.9rem]">— combine as many as you like</span></h3>
      <div className="grid gap-3 md:grid-cols-2 mb-6">
        {PROFILE_IDS.map((id) => <ProfileToggle key={id} id={id} />)}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-bold mb-1">Universal reading tools</h3>
          <BSlider path="universal.fontScale" label="Text size" description="Multiplies any profile's text size. Shortcut: Alt + Shift + = / −." min={0.7} max={3} step={0.05} format={pct} />
          <BSlider path="universal.lineHeight" label="Line spacing" min={0} max={3} step={0.05} format={(v) => (v ? v.toFixed(2) : 'Profile / page default')} />
          <BSlider path="universal.wordSpacing" label="Word spacing" min={0} max={0.8} step={0.02} format={em} />
          <BSlider path="universal.letterSpacing" label="Letter spacing" min={0} max={0.3} step={0.01} format={em} />
          <BSegmented path="universal.pageTheme" label="Page theme" options={[['original', 'Original'], ['light', 'Light'], ['dark', 'Dark'], ['sepia', 'Sepia']]} />
          <p className="text-muted text-[0.82rem] mt-1">Low Vision contrast, Dyslexia colours and Fatigue sepia take priority over the page theme when those profiles are on.</p>
        </Card>
        <Card>
          <h3 className="font-bold mb-1">Always-available tools</h3>
          <BSwitch path="universal.ruler" label="Focus ruler" description="Used when no focus profile has its own ruler on. Configure it in Focus Ruler." />
          <BSwitch path="universal.progress" label="Reading progress bar" />
          <BSwitch path="universal.autoScroll" label="Automatic scrolling" />
          <BSlider path="universal.autoScrollSpeed" label="Auto-scroll speed" min={10} max={150} step={5} format={(v) => `${v} px/s`} />
          <div className="pt-3">
            <Button size="sm" onClick={async () => { await saveOnboarding({ completed: false, skipped: false }); location.href = chrome.runtime.getURL('src/onboarding/index.html'); }}>Run the setup guide again</Button>
          </div>
        </Card>
      </div>
    </>
  );
}

export function RulerSection() {
  return (
    <>
      <SectionTitle title="Focus Ruler" description="The general ruler, available to everyone from the popup or Alt + Shift + F. The ADHD and ADD profiles each have their own ruler settings." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <BSwitch path="universal.ruler" label="Show the general ruler" />
          <RulerControls base="ruler" />
        </Card>
        <Card>
          <h3 className="font-bold mb-2">Preview</h3>
          <RulerPreview base="ruler" />
          <p className="text-muted text-[0.86rem] mt-3">The ruler never blocks clicks or scrolling. In “One line” and “Several lines” modes it snaps to the line under your pointer.</p>
        </Card>
      </div>
    </>
  );
}

export function SpeechSection() {
  const [voices, setVoices] = useState([]);
  const [voice] = useSetting('speech.voice');
  const speech = useSettings((s) => s.settings.speech);
  useEffect(() => {
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  const test = () => {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance('This is how READFLOW will read to you. Each sentence is highlighted as it is spoken.');
    const v = voices.find((x) => x.voiceURI === voice);
    if (v) u.voice = v;
    Object.assign(u, { rate: speech.rate, pitch: speech.pitch, volume: speech.volume });
    speechSynthesis.speak(u);
  };
  const sorted = [...voices].sort((a, b) => (a.lang.startsWith('en') === b.lang.startsWith('en') ? a.name.localeCompare(b.name) : a.lang.startsWith('en') ? -1 : 1));
  return (
    <>
      <SectionTitle title="Speech & Voice" description="Read-aloud uses your browser's voices. Nothing is sent anywhere." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <BSelect path="speech.voice" label="Voice" options={[['', 'Browser default'], ...sorted.map((v) => [v.voiceURI, `${v.name} (${v.lang})${v.localService ? '' : ' · online'}`])]} />
          <BSlider path="speech.rate" label="Speed" description="The English Learner profile uses its own speed." min={0.5} max={2.5} step={0.05} format={(v) => `${v.toFixed(2)}×`} />
          <BSlider path="speech.pitch" label="Pitch" min={0.5} max={2} step={0.05} format={(v) => v.toFixed(2)} />
          <BSlider path="speech.volume" label="Volume" min={0} max={1} step={0.05} format={pct} />
          <div className="pt-3 flex gap-2"><Button onClick={test}><Icon name="speaker" /> Test voice</Button><Button variant="ghost" onClick={() => speechSynthesis.cancel()}>Stop</Button></div>
        </Card>
        <Card>
          <BSwitch path="speech.highlightSentence" label="Highlight the sentence being read" />
          <BSwitch path="speech.highlightWord" label="Highlight the word being read" description="Some online voices do not report word positions; the sentence highlight always works." />
          <BSwitch path="speech.autoScroll" label="Scroll to follow the reading" />
          <BColor path="speech.sentenceColor" label="Sentence highlight colour" />
          <BColor path="speech.wordColor" label="Word highlight colour" />
          <Notice>Shortcuts: Alt + Shift + S start / pause · Alt + Shift + X stop. Right-click a paragraph → “Read aloud from here”.</Notice>
        </Card>
      </div>
    </>
  );
}

export function AiSection() {
  const [url, setUrl] = useSetting('ai.backendUrl');
  const [draft, setDraft] = useState(url);
  const [status, setStatus] = useState(null);
  const [consent, setConsent] = useSetting('ai.consent');
  useEffect(() => setDraft(url), [url]);
  const saveUrl = async () => {
    let u;
    try { u = new URL(draft.trim()); } catch { return setStatus({ tone: 'error', text: 'That is not a valid address.' }); }
    const local = ['localhost', '127.0.0.1'].includes(u.hostname);
    if (u.protocol !== 'https:' && !local) return setStatus({ tone: 'error', text: 'Remote servers must use https:// to protect your text.' });
    if (!local) {
      const granted = await chrome.permissions.request({ origins: [`${u.origin}/*`] }).catch(() => false);
      if (!granted) return setStatus({ tone: 'warn', text: 'Permission to contact that server was not granted.' });
    }
    setUrl(u.origin);
    setStatus({ tone: 'ok', text: 'Saved.' });
  };
  const test = async () => {
    setStatus({ tone: 'info', text: 'Checking…' });
    const res = await send(MSG.AI_HEALTH);
    setStatus(res.ok ? { tone: 'ok', text: `Connected. Provider: ${res.provider}${res.model ? ` (${res.model})` : ''}.` } : { tone: 'error', text: res.error || 'Not reachable.' });
  };
  return (
    <>
      <SectionTitle title="AI Assistant" description="Select text on any page and press Ask READFLOW to explain, simplify, summarise, translate, visualise and more. Answers adapt to your active profiles." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <BSwitch path="ai.enabled" label="AI assistant" />
          <BSwitch path="ai.showSelectionButton" label="Show the button when I select text" description="Off: use right-click or Alt + Shift + A instead." />
          <BSegmented path="ai.responseLength" label="Answer length" options={[['auto', 'Fit my profile'], ['short', 'Short'], ['detailed', 'Detailed']]} />
          <BSwitch path="ai.includePageTitle" label="Include the page title for context" />
          <BSwitch path="ai.keepHistory" label="Allow follow-up questions" description="Keeps the conversation in memory until you close the panel. Never saved." />
          <Row label="Consent to send selected text" description={consent ? 'Granted. READFLOW sends only text you select, only when you ask.' : 'Not granted. You will be asked before anything is sent.'} labelId="consent">
            <Switch checked={consent} onChange={setConsent} labelledBy="consent" />
          </Row>
        </Card>
        <Card>
          <h3 className="font-bold mb-1">AI server</h3>
          <p className="text-muted text-[0.88rem] mb-3">READFLOW never holds an AI key. It talks to a READFLOW server (yours or your organisation's) that keeps the key and calls the AI provider.</p>
          <label htmlFor="ai-url" className="font-semibold block mb-1">Server address</label>
          <div className="flex gap-2">
            <input id="ai-url" className="flex-1 bg-surface border border-line rounded-[10px] px-3 py-2" value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} />
            <Button onClick={saveUrl}>Save</Button>
          </div>
          <div className="flex gap-2 mt-3"><Button variant="primary" onClick={test}>Test connection</Button><Button variant="ghost" onClick={() => setDraft(DEFAULT_SETTINGS.ai.backendUrl)}>Use local default</Button></div>
          {status && <div className="mt-3" role="status"><Notice tone={status.tone}>{status.text}</Notice></div>}
        </Card>
      </div>
    </>
  );
}

const ACCENTS = [['#4f46e5', 'Indigo'], ['#0e7490', 'Teal'], ['#15803d', 'Green'], ['#b45309', 'Amber'], ['#be123c', 'Rose'], ['#7c3aed', 'Violet'], ['#1f2937', 'Graphite']];

export function AppearanceSection() {
  const [accent, setAccent] = useSetting('appearance.accent');
  return (
    <>
      <SectionTitle title="Appearance" description="How READFLOW's own screens look: popup, settings, side panel and the in-page tools." />
      <Card className="max-w-3xl">
        <BSegmented path="appearance.theme" label="Theme" options={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark'], ['sepia', 'Sepia']]} />
        <div className="py-3 border-b border-line">
          <div className="font-semibold mb-2" id="accent-label">Accent colour</div>
          <div className="flex flex-wrap gap-2 items-center" role="radiogroup" aria-labelledby="accent-label">
            {ACCENTS.map(([c, name]) => (
              <button key={c} type="button" role="radio" aria-checked={accent === c} aria-label={name} title={name} onClick={() => setAccent(c)}
                className="w-9 h-9 rounded-full border-2 grid place-items-center cursor-pointer" style={{ background: c, borderColor: accent === c ? 'var(--rf-fg)' : 'transparent' }}>
                {accent === c && <Icon name="check" size={16} className="text-white" />}
              </button>
            ))}
            <label className="inline-flex items-center gap-2 ml-2 text-[0.9rem]">Custom <input type="color" className="rf-color" value={accent} onChange={(e) => setAccent(e.target.value)} /></label>
          </div>
        </div>
        <BSlider path="appearance.uiScale" label="Interface size" min={0.85} max={1.5} step={0.05} format={pct} />
        <BSwitch path="appearance.reduceMotion" label="Reduce motion" description="Also stops animations on web pages." />
      </Card>
    </>
  );
}

export function ShortcutsSection() {
  const [commands, setCommands] = useState([]);
  useEffect(() => { chrome.commands.getAll().then(setCommands); }, []);
  const inPage = [
    ['Alt + Shift + = / −', 'Bigger / smaller text'], ['Alt + Shift + V', 'Open / close reader view'], ['Alt + Shift + W', 'Word-by-word reading'],
    ['Alt + Shift + P', 'Pause / resume reading aloud'], ['Alt + Shift + X', 'Stop reading aloud'], ['Alt + Shift + O', 'Automatic scrolling on / off'],
    ['Alt + ↑ / ↓', 'Previous / next paragraph (spotlight) or move the ruler'], ['Esc', 'Close the assistant, reader view or word-by-word'],
  ];
  return (
    <>
      <SectionTitle title="Keyboard Shortcuts" description="Every READFLOW tool can be used without a mouse." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-bold mb-2">Browser shortcuts</h3>
          <table className="w-full text-[0.92rem]"><caption className="sr-only">Browser-level shortcuts</caption>
            <thead><tr className="text-left text-muted"><th className="py-2 font-semibold">Action</th><th className="py-2 font-semibold">Keys</th></tr></thead>
            <tbody>{commands.filter((c) => c.description).map((c) => (
              <tr key={c.name} className="border-t border-line"><td className="py-2">{c.description}</td><td className="py-2"><kbd className="px-2 py-0.5 rounded-md bg-surface-2 border border-line">{c.shortcut || 'Not set'}</kbd></td></tr>
            ))}</tbody>
          </table>
          <Button className="mt-4" onClick={() => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}>Change browser shortcuts</Button>
        </Card>
        <Card>
          <BSwitch path="shortcuts.inPage" label="On-page shortcuts" description="Turn off if they clash with a website's own shortcuts." />
          <table className="w-full text-[0.92rem] mt-2"><caption className="sr-only">On-page shortcuts</caption>
            <tbody>{inPage.map(([k, d]) => (
              <tr key={k} className="border-t border-line"><td className="py-2 pr-3 whitespace-nowrap"><kbd className="px-2 py-0.5 rounded-md bg-surface-2 border border-line">{k}</kbd></td><td className="py-2">{d}</td></tr>
            ))}</tbody>
          </table>
        </Card>
      </div>
    </>
  );
}

export function PrivacySection() {
  const [consent, setConsent] = useSetting('ai.consent');
  const [excluded, setExcluded] = useSetting('privacy.excludedSites');
  const settings = useSettings((s) => s.settings);
  const replace = useSettings((s) => s.replace);
  const [notes, setNotes] = useState(0);
  const [site, setSite] = useState('');
  const [msg, setMsg] = useState(null);
  useEffect(() => { loadNotes().then((n) => setNotes(n.length)); }, []);
  const addSite = () => {
    const host = site.trim().replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
    if (!host || excluded.includes(host)) return;
    setExcluded([...excluded, host]);
    setSite('');
  };
  const exportSettings = () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'readflow-settings.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importSettings = async (file) => {
    try {
      const parsed = JSON.parse(await file.text());
      await replace(migrate(parsed));
      setMsg({ tone: 'ok', text: 'Settings imported.' });
    } catch {
      setMsg({ tone: 'error', text: 'That file is not a READFLOW settings file.' });
    }
  };
  return (
    <>
      <SectionTitle title="Privacy & Security" description="READFLOW is private by design. Your preferences stay in your browser; page content is only processed on your device unless you ask the AI assistant for help." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h3 className="font-bold mb-2">What READFLOW does with your data</h3>
          <ul className="list-disc pl-5 text-[0.92rem] space-y-1.5 leading-relaxed">
            <li>No browsing history, no analytics, no tracking.</li>
            <li>Settings are stored only in this browser (<code>chrome.storage</code>).</li>
            <li>AI requests contain only the text you selected (and the page title if enabled), and only after you press an action.</li>
            <li>The AI key lives on the READFLOW server, never in the extension.</li>
            <li>Selected text is never stored, except notes you save yourself.</li>
          </ul>
          <Row label="AI consent" description={consent ? 'Granted' : 'Not granted'} labelId="pc">
            <Switch checked={consent} onChange={setConsent} labelledBy="pc" />
          </Row>
          <BSwitch path="privacy.allowSavingNotes" label="Allow saving AI notes" />
          <div className="flex items-center gap-3 pt-3"><span className="text-muted">{notes} saved note{notes === 1 ? '' : 's'}</span>
            <Button size="sm" variant="danger" disabled={!notes} onClick={async () => { await chrome.storage.local.remove(STORAGE_KEYS.notes); setNotes(0); }}>Delete all notes</Button></div>
        </Card>
        <Card>
          <h3 className="font-bold mb-2">Sites where READFLOW stays off</h3>
          <div className="flex gap-2">
            <label htmlFor="ex-site" className="sr-only">Website address</label>
            <input id="ex-site" placeholder="example.com" className="flex-1 bg-surface border border-line rounded-[10px] px-3 py-2" value={site} onChange={(e) => setSite(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSite()} />
            <Button onClick={addSite}>Add</Button>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {excluded.length === 0 && <li className="text-muted py-2 text-[0.9rem]">None.</li>}
            {excluded.map((h) => <li key={h} className="flex justify-between items-center py-2"><span>{h}</span><Button size="sm" variant="ghost" aria-label={`Remove ${h}`} onClick={() => setExcluded(excluded.filter((x) => x !== h))}>Remove</Button></li>)}
          </ul>
          <h3 className="font-bold mt-5 mb-2">Your data</h3>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportSettings}>Export settings</Button>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] border border-line bg-surface hover:bg-surface-2 font-semibold text-[0.92rem] cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent">
              Import settings<input type="file" accept="application/json" className="sr-only" onChange={(e) => e.target.files[0] && importSettings(e.target.files[0])} />
            </label>
            <Button variant="danger" onClick={async () => { if (confirm('Delete all READFLOW data (settings, notes, consent) from this browser?')) { await clearAllData(); location.reload(); } }}>Clear all data</Button>
          </div>
          {msg && <div className="mt-3" role="status"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
        </Card>
      </div>
    </>
  );
}

const RESETS = [['profiles.adhd', 'ADHD'], ['profiles.add', 'ADD'], ['profiles.dyslexia', 'Dyslexia'], ['profiles.lowVision', 'Low Vision'], ['profiles.fatigue', 'Reading Fatigue'], ['profiles.esl', 'English Learner'], ['universal', 'Universal tools'], ['ruler', 'Focus ruler'], ['speech', 'Speech & voice'], ['ai', 'AI assistant'], ['appearance', 'Appearance']];

export function ResetSection() {
  const reset = useSettings((s) => s.reset);
  const [done, setDone] = useState('');
  return (
    <>
      <SectionTitle title="Reset Settings" description="Return any part of READFLOW to its original settings. Active profiles and saved notes are kept unless you reset everything." />
      <Card className="max-w-3xl">
        <ul className="divide-y divide-line">
          {RESETS.map(([path, label]) => (
            <li key={path} className="flex items-center justify-between py-2.5"><span className="font-semibold">{label}</span>
              <Button size="sm" onClick={async () => { await reset(path); setDone(`${label} reset to defaults.`); }}><Icon name="reset" size={16} /> Reset</Button></li>
          ))}
        </ul>
        <div className="mt-5 pt-4 border-t border-line flex items-center gap-3">
          <Button variant="danger" onClick={async () => { if (confirm('Reset every READFLOW setting to its default?')) { await reset(); setDone('All settings reset.'); } }}>Reset everything</Button>
        </div>
        {done && <div className="mt-3" role="status"><Notice tone="ok">{done}</Notice></div>}
      </Card>
    </>
  );
}
