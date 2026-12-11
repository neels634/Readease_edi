import { useEffect, useState } from 'react';
import { useSettings, useSetting, flushWrite } from '../store/useSettings.js';
import { useTheme } from '../hooks/useTheme.js';
import { Logo, Icon, Switch, Button, cx } from '../components/ui.jsx';
import { ProfileToggle } from '../components/blocks.jsx';
import { PROFILE_IDS, MSG } from '../shared/constants.js';
import { send, sendToActiveTab } from '../services/messaging.js';

function Tool({ icon, label, onClick, pressed, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={pressed}
      className={cx('flex flex-col items-center justify-center gap-1 rounded-[12px] border px-1 py-2.5 text-[0.78rem] font-semibold leading-tight cursor-pointer disabled:opacity-50',
        pressed ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-surface-2')}>
      <Icon name={icon} size={19} />
      <span>{label}</span>
    </button>
  );
}

function useTimer() {
  const [timer, setTimer] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    send(MSG.TIMER_GET).then((r) => setTimer(r.timer || null));
    const t = setInterval(() => setNow(Date.now()), 1000);
    const on = (changes, area) => { if (area === 'session' && changes['rf.timer']) setTimer(changes['rf.timer'].newValue || null); };
    chrome.storage.onChanged.addListener(on);
    return () => { clearInterval(t); chrome.storage.onChanged.removeListener(on); };
  }, []);
  const left = timer ? Math.max(0, timer.endsAt - now) : 0;
  return [timer, left];
}

export default function Popup() {
  const { settings, loaded, init, update } = useSettings();
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [speech, setSpeech] = useState('idle');
  const [timer, left] = useTimer();
  const [windowId, setWindowId] = useState(undefined);
  useEffect(() => { init(); chrome.windows.getCurrent().then((w) => setWindowId(w.id)); }, []);
  useEffect(() => {
    sendToActiveTab(MSG.GET_PAGE_INFO).then((r) => { if (r.ok) { setPage(r); setSpeech(r.speech?.state || 'idle'); } else setError(r.error); });
    const on = (msg) => { if (msg?.type === MSG.TTS_STATUS) setSpeech(msg.state); };
    chrome.runtime.onMessage.addListener(on);
    return () => chrome.runtime.onMessage.removeListener(on);
  }, []);
  useTheme(settings?.appearance);
  const [pageTheme, setPageTheme] = useSetting('universal.pageTheme');
  if (!loaded || !settings) return <div className="w-[380px] p-6 text-muted" role="status">Loading…</div>;

  const act = async (type, extra) => {
    await flushWrite();
    const r = await sendToActiveTab(type, extra);
    if (!r.ok && r.error) setError(r.error);
    return r;
  };
  const focusProfile = ['adhd', 'add'].find((p) => settings.activeProfiles.includes(p));
  const rulerOn = focusProfile ? settings.profiles[focusProfile].ruler : settings.universal.ruler;
  const toggleRuler = () => update(focusProfile ? `profiles.${focusProfile}.ruler` : 'universal.ruler', !rulerOn);
  const host = page?.host;
  const excluded = host && settings.privacy.excludedSites.includes(host);
  const toggleSite = () => update('privacy.excludedSites', excluded ? settings.privacy.excludedSites.filter((h) => h !== host) : [...settings.privacy.excludedSites, host]);
  const timerCfg = settings.profiles[focusProfile || 'adhd'].timer;
  const fmt = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
  const openPanel = () => {
    // open first: sidePanel.open must run inside the click's user gesture
    const opening = chrome.sidePanel.open({ windowId: page?.windowId ?? windowId });
    sendToActiveTab(MSG.GET_SELECTION).then(async (sel) => {
      await chrome.storage.session.set({ 'rf.sidepanel': { text: sel.text || '', turns: [], at: Date.now() } });
      await opening.catch((e) => setError(e.message));
      window.close();
    });
  };
  const fontScale = settings.universal.fontScale;
  const off = !settings.enabled || excluded;

  return (
    <div className="w-[380px] max-h-[600px] overflow-y-auto">
      <header className="flex items-center justify-between px-4 py-3 border-b border-line bg-surface sticky top-0 z-10">
        <Logo size={26} />
        <div className="flex items-center gap-2">
          <span id="master-label" className="text-[0.8rem] font-semibold text-muted">{settings.enabled ? 'On' : 'Off'}</span>
          <Switch checked={settings.enabled} onChange={(v) => update('enabled', v)} label="ReadEase on or off" />
          <button type="button" className="p-1.5 rounded-lg hover:bg-surface-2 cursor-pointer" aria-label="Open settings" title="Settings" onClick={() => chrome.runtime.openOptionsPage()}><Icon name="settings" /></button>
        </div>
      </header>

      <div className="p-4 space-y-4">
        {host && (
          <div className="flex items-center justify-between gap-2 text-[0.85rem]">
            <span className="truncate text-muted" title={page.title}>{page.isArticle ? `Article · ${Math.max(1, Math.round(page.words / 220))} min read` : host}</span>
            <button type="button" className="text-accent font-semibold hover:underline cursor-pointer shrink-0" onClick={toggleSite}>{excluded ? `Turn on for ${host}` : `Turn off for this site`}</button>
          </div>
        )}
        {error && <div role="alert" className="text-[0.82rem] rounded-[10px] border border-amber-500/50 bg-amber-500/10 px-3 py-2">{error}</div>}

        <section aria-labelledby="pp-h">
          <h2 id="pp-h" className="text-[0.78rem] font-bold uppercase tracking-wide text-muted mb-2">Profiles</h2>
          <div className="grid grid-cols-2 gap-2">{PROFILE_IDS.map((id) => <ProfileToggle key={id} id={id} compact />)}</div>
        </section>

        <section aria-labelledby="qt-h">
          <h2 id="qt-h" className="text-[0.78rem] font-bold uppercase tracking-wide text-muted mb-2">Reading tools</h2>
          <div className="grid grid-cols-4 gap-2">
            {speech === 'idle'
              ? <Tool icon="speaker" label="Read page" disabled={off} onClick={() => act(MSG.TTS_READ_PAGE).then(() => setSpeech('playing'))} />
              : <Tool icon="speaker" label={speech === 'paused' ? 'Resume' : 'Pause'} pressed onClick={() => act(speech === 'paused' ? MSG.TTS_RESUME : MSG.TTS_PAUSE).then(() => setSpeech(speech === 'paused' ? 'playing' : 'paused'))} />}
            {speech === 'idle'
              ? <Tool icon="words" label="Read selection" disabled={off} onClick={() => act(MSG.TTS_READ_SELECTION)} />
              : <Tool icon="minus" label="Stop" onClick={() => act(MSG.TTS_STOP).then(() => setSpeech('idle'))} />}
            <Tool icon="book" label="Reader view" disabled={off} onClick={() => act(MSG.OPEN_READER).then((r) => r.ok && window.close())} />
            <Tool icon="ruler" label="Ruler" pressed={rulerOn} disabled={off} onClick={toggleRuler} />
            <Tool icon="words" label="Word by word" disabled={off} onClick={() => act(MSG.START_WORD_STEPPER).then((r) => r.ok && window.close())} />
            <Tool icon="scroll" label="Auto-scroll" disabled={off} onClick={() => act(MSG.TOGGLE_AUTOSCROLL)} />
            <Tool icon="sparkles" label="AI assistant" disabled={!settings.ai.enabled} onClick={openPanel} />
            <Tool icon="panel" label="Progress" pressed={settings.universal.progress} disabled={off} onClick={() => update('universal.progress', !settings.universal.progress)} />
          </div>
          <div className="flex items-center justify-between mt-3 rounded-[12px] border border-line px-3 py-2">
            <span className="font-semibold text-[0.88rem]" id="ts">Text size</span>
            <div className="flex items-center gap-2" role="group" aria-labelledby="ts">
              <Button size="sm" aria-label="Smaller text" onClick={() => update('universal.fontScale', Math.max(0.7, Math.round((fontScale - 0.1) * 100) / 100))}><Icon name="minus" size={16} /></Button>
              <output className="w-12 text-center tabular-nums font-semibold" aria-live="polite">{Math.round(fontScale * 100)}%</output>
              <Button size="sm" aria-label="Larger text" onClick={() => update('universal.fontScale', Math.min(3, Math.round((fontScale + 0.1) * 100) / 100))}><Icon name="plus" size={16} /></Button>
            </div>
          </div>
        </section>

        <section aria-labelledby="th-h" className="grid grid-cols-2 gap-2">
          <h2 id="th-h" className="sr-only">Themes</h2>
          <label className="text-[0.8rem] font-semibold text-muted">Page theme
            <select className="mt-1 w-full bg-surface border border-line rounded-[10px] px-2 py-1.5 text-fg" value={pageTheme} onChange={(e) => setPageTheme(e.target.value)}>
              <option value="original">Original</option><option value="light">Light</option><option value="dark">Dark</option><option value="sepia">Sepia</option>
            </select>
          </label>
          <label className="text-[0.8rem] font-semibold text-muted">ReadEase theme
            <select className="mt-1 w-full bg-surface border border-line rounded-[10px] px-2 py-1.5 text-fg" value={settings.appearance.theme} onChange={(e) => update('appearance.theme', e.target.value)}>
              <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option><option value="sepia">Sepia</option>
            </select>
          </label>
        </section>

        <section aria-labelledby="tm-h" className="rounded-[12px] border border-line px-3 py-2.5 flex items-center justify-between gap-2">
          <div>
            <h2 id="tm-h" className="font-semibold text-[0.88rem] flex items-center gap-1.5"><Icon name="timer" size={16} /> Focus timer</h2>
            <p className="text-muted text-[0.8rem]" aria-live="polite">{timer ? `${timer.mode === 'focus' ? 'Focus' : 'Break'} · ${fmt(left)} left` : `${timerCfg.focusMinutes} min focus · ${timerCfg.breakMinutes} min break`}</p>
          </div>
          {timer
            ? <Button size="sm" onClick={() => send(MSG.TIMER_STOP)}>Stop</Button>
            : <Button size="sm" variant="primary" onClick={() => send(MSG.TIMER_START, timerCfg)}>Start</Button>}
        </section>
      </div>
    </div>
  );
}
