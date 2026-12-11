import { useEffect, useRef, useState } from 'react';
import { useSettings, useSetting } from '../store/useSettings.js';
import { useTheme } from '../hooks/useTheme.js';
import { Logo, Icon, Button, Notice, cx } from '../components/ui.jsx';
import { AI_ACTIONS, LANGUAGES, MSG, STORAGE_KEYS } from '../shared/constants.js';
import { send, sendToActiveTab } from '../services/messaging.js';
import { renderMarkdown, markdownToText } from '../utils/markdown.js';
import { renderDiagram, DIAGRAM_CSS } from '../utils/diagram.js';
import { loadNotes, saveNote, deleteNote } from '../shared/storage.js';

function Markdown({ text, data }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.replaceChildren();
    if (data) el.append(renderDiagram(data));
    el.append(renderMarkdown(text, { headingBase: 3 }));
  }, [text, data]);
  return <div ref={ref} className="rf-md leading-relaxed" />;
}

function speak(text, settings) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = speechSynthesis.getVoices().find((x) => x.voiceURI === settings.speech.voice);
  if (v) u.voice = v;
  u.rate = settings.activeProfiles.includes('esl') ? settings.profiles.esl.speechRate : settings.speech.rate;
  speechSynthesis.speak(u);
}

function Assistant({ settings }) {
  const [text, setText] = useState('');
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [lang, setLang] = useState(settings.profiles.esl.translateTo);
  const [question, setQuestion] = useState('');
  const [consent, setConsent] = useSetting('ai.consent');
  const [saved, setSaved] = useState('');
  const resultRef = useRef(null);

  useEffect(() => {
    const apply = (p) => { if (p?.text) { setText(p.text); setTurns(p.turns || []); setErr(null); } };
    chrome.storage.session.get('rf.sidepanel').then((d) => apply(d['rf.sidepanel']));
    const on = (changes, area) => { if (area === 'session' && changes['rf.sidepanel']) apply(changes['rf.sidepanel'].newValue); };
    chrome.storage.onChanged.addListener(on);
    return () => chrome.storage.onChanged.removeListener(on);
  }, []);

  const useSelection = async () => {
    const r = await sendToActiveTab(MSG.GET_SELECTION);
    if (r.ok && r.text) { setText(r.text); setTurns([]); setErr(null); }
    else setErr(r.error || 'Select some text on the page first.');
  };

  const run = async (action, q) => {
    if (!text.trim()) return setErr('Paste text here or use the page selection first.');
    if (!consent) return setErr('consent');
    setBusy(true); setErr(null); setSaved('');
    const esl = settings.profiles.esl;
    const history = action === 'followup' ? turns.flatMap((t) => [{ role: 'user', content: t.question || t.action }, { role: 'assistant', content: t.content }]) : [];
    const res = await send(MSG.AI_REQUEST, { request: { action, text, question: q, history, profiles: settings.activeProfiles,
      options: { level: esl.level, language: esl.explanationLanguage, targetLanguage: lang, length: settings.ai.responseLength, simpleEnglish: settings.activeProfiles.includes('esl') && esl.simpleEnglish } } });
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    const turn = { action, question: q, content: res.content, data: res.data };
    setTurns(action === 'followup' && settings.ai.keepHistory ? [...turns, turn] : [turn]);
    setTimeout(() => resultRef.current?.focus(), 0);
  };

  const last = turns.at(-1);
  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="sp-text" className="font-semibold">Text</label>
          <Button size="sm" variant="ghost" onClick={useSelection}>Use page selection</Button>
        </div>
        <textarea id="sp-text" rows={5} value={text} onChange={(e) => { setText(e.target.value); setTurns([]); }} maxLength={8000}
          placeholder="Select text on the page, or paste it here." className="w-full bg-surface border border-line rounded-[12px] p-3 text-[0.92rem] leading-relaxed resize-y" />
        <p className="text-muted text-[0.78rem] mt-1">Your original text stays here unchanged. Only this text is sent, and only when you choose an action.</p>
      </div>
      <div role="group" aria-label="Assistant actions" className="flex flex-wrap gap-1.5">
        {AI_ACTIONS.map((a) => (
          <button key={a.id} type="button" title={a.hint} disabled={busy} onClick={() => run(a.id)} aria-pressed={last?.action === a.id}
            className={cx('px-3 py-1.5 rounded-full border text-[0.85rem] font-semibold cursor-pointer disabled:opacity-50', last?.action === a.id ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line hover:border-accent')}>{a.label}</button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-[0.85rem] text-muted">Translate to
        <select value={lang} onChange={(e) => setLang(e.target.value)} className="bg-surface border border-line rounded-[8px] px-2 py-1 text-fg">
          {LANGUAGES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
      </label>
      {err === 'consent' ? (
        <Notice>
          <p className="font-semibold mb-1">Send the text to the AI service?</p>
          <p className="mb-2">READFLOW sends only the text above to your READFLOW AI server. Nothing is stored unless you save a note.</p>
          <div className="flex gap-2"><Button size="sm" variant="primary" onClick={() => { setConsent(true); setErr(null); }}>Allow</Button><Button size="sm" onClick={() => setErr(null)}>Not now</Button></div>
        </Notice>
      ) : err && <div role="alert"><Notice tone="error">{err}</Notice></div>}
      {busy && <div role="status" className="space-y-2" aria-label="Thinking">{[90, 70, 80].map((w) => <div key={w} className="h-3 rounded bg-surface-2 animate-pulse" style={{ width: `${w}%` }} />)}</div>}
      {turns.length > 0 && (
        <section ref={resultRef} tabIndex={-1} aria-label="Answer" aria-live="polite" className="bg-surface border border-line rounded-[14px] p-4 outline-none">
          {turns.map((t, i) => (
            <div key={i} className={cx(i > 0 && 'mt-4 pt-3 border-t border-dashed border-line')}>
              {t.question && <p className="font-semibold mb-1">{t.question}</p>}
              <Markdown text={t.content} data={t.action === 'visualize' ? t.data : null} />
            </div>
          ))}
          <div className="flex flex-wrap gap-2 mt-4">
            <Button size="sm" onClick={() => speak(markdownToText(last.content), settings)}><Icon name="speaker" size={16} /> Read aloud</Button>
            <Button size="sm" onClick={() => navigator.clipboard.writeText(markdownToText(last.content)).then(() => setSaved('Copied.'))}>Copy</Button>
            {settings.privacy.allowSavingNotes && <Button size="sm" onClick={async () => { await saveNote({ title: `${last.action}: ${text.slice(0, 60)}`, content: last.content, original: text }); setSaved('Saved to notes.'); }}><Icon name="note" size={16} /> Save note</Button>}
          </div>
          {saved && <p role="status" className="text-ok text-[0.85rem] mt-2">{saved}</p>}
        </section>
      )}
      {turns.length > 0 && settings.ai.keepHistory && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (question.trim()) { run('followup', question.trim()); setQuestion(''); } }}>
          <label htmlFor="sp-q" className="sr-only">Follow-up question</label>
          <input id="sp-q" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} placeholder="Ask a follow-up question…" className="flex-1 bg-surface border border-line rounded-[10px] px-3 py-2" />
          <Button type="submit" variant="primary" disabled={busy}>Ask</Button>
        </form>
      )}
    </div>
  );
}

function Notes() {
  const [notes, setNotes] = useState([]);
  const [open, setOpen] = useState(null);
  const refresh = () => loadNotes().then(setNotes);
  useEffect(() => {
    refresh();
    const on = (c, a) => { if (a === 'local' && c[STORAGE_KEYS.notes]) refresh(); };
    chrome.storage.onChanged.addListener(on);
    return () => chrome.storage.onChanged.removeListener(on);
  }, []);
  const exportAll = () => {
    const md = notes.map((n) => `## ${n.title}\n\n${n.sourceTitle ? `_${n.sourceTitle}_\n\n` : ''}${n.content}\n`).join('\n---\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = 'readflow-notes.md';
    a.click();
  };
  if (!notes.length) return <p className="text-muted">No notes yet. In the assistant, press <strong>Save note</strong> to keep an answer here. Notes stay in this browser.</p>;
  return (
    <div>
      <div className="flex justify-end mb-2"><Button size="sm" onClick={exportAll}>Export as Markdown</Button></div>
      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className="bg-surface border border-line rounded-[12px]">
            <button type="button" aria-expanded={open === n.id} onClick={() => setOpen(open === n.id ? null : n.id)} className="w-full text-left px-3 py-2.5 cursor-pointer">
              <div className="font-semibold text-[0.92rem] truncate">{n.title}</div>
              <div className="text-muted text-[0.78rem]">{new Date(n.createdAt).toLocaleString()}{n.sourceTitle ? ` · ${n.sourceTitle}` : ''}</div>
            </button>
            {open === n.id && (
              <div className="px-3 pb-3">
                <Markdown text={n.content} />
                <div className="flex gap-2 mt-3">
                  {n.sourceUrl && <Button size="sm" onClick={() => chrome.tabs.create({ url: n.sourceUrl })}>Open page</Button>}
                  <Button size="sm" variant="danger" onClick={() => deleteNote(n.id)}>Delete</Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReadTools({ settings }) {
  const [status, setStatus] = useState('idle');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    sendToActiveTab(MSG.TTS_STATUS).then((r) => r.ok && r.state && setStatus(r.state));
    const on = (m) => { if (m?.type === MSG.TTS_STATUS) setStatus(m.state); };
    chrome.runtime.onMessage.addListener(on);
    return () => chrome.runtime.onMessage.removeListener(on);
  }, []);
  const go = async (type) => { const r = await sendToActiveTab(type); setMsg(r.ok ? '' : r.error || ''); };
  return (
    <div className="space-y-3">
      <p className="text-muted text-[0.88rem]">Controls for the current tab. Status: <strong aria-live="polite">{status}</strong></p>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => go(MSG.TTS_READ_PAGE)}><Icon name="speaker" size={16} /> Read page</Button>
        <Button onClick={() => go(MSG.TTS_READ_SELECTION)}>Read selection</Button>
        <Button onClick={() => go(status === 'paused' ? MSG.TTS_RESUME : MSG.TTS_PAUSE)} disabled={status === 'idle'}>{status === 'paused' ? 'Resume' : 'Pause'}</Button>
        <Button onClick={() => go(MSG.TTS_STOP)} disabled={status === 'idle'}>Stop</Button>
        <Button onClick={() => go(MSG.OPEN_READER)}><Icon name="book" size={16} /> Reader view</Button>
        <Button onClick={() => go(MSG.START_WORD_STEPPER)}>Word by word</Button>
      </div>
      {msg && <Notice tone="warn">{msg}</Notice>}
    </div>
  );
}

export default function SidePanel() {
  const { settings, loaded, init } = useSettings();
  const [tab, setTab] = useState('assistant');
  useEffect(() => { init(); }, []);
  useTheme(settings?.appearance);
  if (!loaded || !settings) return <div className="p-6 text-muted" role="status">Loading…</div>;
  const tabs = [['assistant', 'Assistant'], ['read', 'Read aloud'], ['notes', 'Notes']];
  return (
    <div className="min-h-screen">
      <style>{DIAGRAM_CSS}</style>
      <header className="px-4 pt-4 pb-2 flex items-center justify-between"><Logo size={24} /><button type="button" className="p-1.5 rounded-lg hover:bg-surface-2 cursor-pointer" aria-label="Settings" onClick={() => chrome.runtime.openOptionsPage()}><Icon name="settings" /></button></header>
      <div role="tablist" aria-label="Side panel" className="flex gap-1 px-4 border-b border-line">
        {tabs.map(([id, l]) => (
          <button key={id} role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} tabIndex={tab === id ? 0 : -1} type="button"
            onKeyDown={(e) => { const i = tabs.findIndex(([t]) => t === tab); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length][0]; setTab(n); document.getElementById(`tab-${n}`)?.focus(); } }}
            onClick={() => setTab(id)} className={cx('px-3 py-2 font-semibold text-[0.9rem] border-b-2 -mb-px cursor-pointer', tab === id ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg')}>{l}</button>
        ))}
      </div>
      <main className="p-4" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {!settings.ai.enabled && tab === 'assistant' ? <Notice>The AI assistant is turned off. Turn it on in Settings → AI Assistant.</Notice>
          : tab === 'assistant' ? <Assistant settings={settings} /> : tab === 'notes' ? <Notes /> : <ReadTools settings={settings} />}
      </main>
    </div>
  );
}
