import { useEffect, useRef, useState } from 'react';
import { useSettings } from '../store/useSettings.js';
import { useTheme } from '../hooks/useTheme.js';
import { Logo, Icon, Button, Card, Slider, Select, Segmented, SwitchRow, cx } from '../components/ui.jsx';
import { PROFILES, RECOMMENDATIONS } from '../shared/profiles.js';
import { PROFILE_IDS, FONTS } from '../shared/constants.js';
import { setPath, getPath } from '../shared/deep.js';
import { saveOnboarding } from '../shared/storage.js';

const STEPS = ['Welcome', 'What helps you', 'Profiles', 'Recommended setup', 'Customise', 'Done'];

export default function Onboarding() {
  const { settings, loaded, init, replace } = useSettings();
  const [step, setStep] = useState(0);
  const [needs, setNeeds] = useState(new Set());
  const [profiles, setProfiles] = useState(new Set());
  const [picked, setPicked] = useState({}); // path -> bool (apply this recommendation)
  const [draft, setDraft] = useState(null);
  const headingRef = useRef(null);
  useEffect(() => { init(); }, []);
  useEffect(() => { if (settings && !draft) setDraft(structuredClone(settings)); }, [settings]);
  useEffect(() => { headingRef.current?.focus(); }, [step]);
  useTheme(draft?.appearance || settings?.appearance);
  if (!loaded || !draft) return <div className="p-10 text-muted" role="status">Loading…</div>;

  const set = (path, v) => setDraft((d) => setPath(d, path, v));
  const get = (path) => getPath(draft, path);

  const toggleNeed = (id) => {
    const n = new Set(needs);
    n.has(id) ? n.delete(id) : n.add(id);
    setNeeds(n);
  };
  const goProfiles = () => { setProfiles(new Set(needs)); setStep(2); };
  const goRecommend = () => {
    const p = {};
    for (const id of profiles) for (const [path] of RECOMMENDATIONS[id]) p[path] = true;
    setPicked(p);
    setStep(3);
  };
  const applyRecommendations = () => {
    let d = { ...draft, activeProfiles: PROFILE_IDS.filter((id) => profiles.has(id)) };
    for (const id of profiles) for (const [path, value] of RECOMMENDATIONS[id]) if (picked[path]) d = setPath(d, path, value);
    setDraft(d);
    setStep(4);
  };
  const finish = async (openDashboard = true) => {
    await replace(draft);
    await saveOnboarding({ completed: true, completedAt: Date.now() });
    if (openDashboard) location.href = chrome.runtime.getURL('src/options/index.html#general');
  };
  const skip = async () => {
    await saveOnboarding({ skipped: true, completedAt: Date.now() });
    location.href = chrome.runtime.getURL('src/options/index.html#general');
  };

  const Heading = ({ children, sub }) => (
    <header className="mb-6">
      <h1 ref={headingRef} tabIndex={-1} className="text-[1.7rem] font-extrabold tracking-tight outline-none">{children}</h1>
      {sub && <p className="text-muted mt-2 text-[1.02rem] leading-relaxed max-w-[60ch]">{sub}</p>}
    </header>
  );

  const font = draft.activeProfiles.includes('dyslexia') ? 'profiles.dyslexia.font' : draft.activeProfiles.includes('fatigue') ? 'profiles.fatigue.font' : null;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between px-8 py-5">
        <Logo />
        {step < 5 && <Button variant="ghost" onClick={skip}>Skip setup</Button>}
      </header>
      <nav aria-label="Setup progress" className="px-8">
        <ol className="flex gap-2 max-w-3xl mx-auto">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1" aria-current={i === step ? 'step' : undefined}>
              <div className={cx('h-1.5 rounded-full', i <= step ? 'bg-accent' : 'bg-line')} />
              <span className={cx('block text-[0.75rem] mt-1.5 font-semibold', i === step ? 'text-fg' : 'text-muted')}>{s}</span>
            </li>
          ))}
        </ol>
      </nav>
      <main className="flex-1 px-8 py-10">
        <div className="max-w-3xl mx-auto">
          {step === 0 && (
            <>
              <Heading sub="READFLOW makes any website calmer and easier to read: a focus ruler, readable fonts, high contrast, read-aloud and an AI helper that explains hard text. It takes about a minute to set up, and you can change everything later.">Welcome to READFLOW</Heading>
              <div className="grid sm:grid-cols-3 gap-3 mb-8">
                {[['ruler', 'Stay focused', 'Ruler, spotlight and fewer distractions'], ['type', 'Read comfortably', 'Fonts, spacing, colours and contrast'], ['sparkles', 'Understand more', 'Simplify, explain, translate, visualise']].map(([i, t, d]) => (
                  <Card key={t} className="p-4"><Icon name={i} size={22} className="text-accent" /><div className="font-bold mt-2">{t}</div><p className="text-muted text-[0.88rem]">{d}</p></Card>
                ))}
              </div>
              <p className="text-muted text-[0.9rem] mb-6">You will not be asked about any diagnosis. Just tell us what makes reading harder, and READFLOW suggests tools that may help.</p>
              <Button variant="primary" size="lg" onClick={() => setStep(1)}>Get started</Button>
            </>
          )}

          {step === 1 && (
            <>
              <Heading sub="Choose all that apply. This only picks starting settings.">What would make reading easier for you?</Heading>
              <fieldset>
                <legend className="sr-only">Reading needs</legend>
                <div className="grid gap-2.5">
                  {PROFILE_IDS.map((id) => (
                    <label key={id} className={cx('flex items-center gap-3 rounded-[14px] border p-4 cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent', needs.has(id) ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-surface-2')}>
                      <input type="checkbox" className="w-5 h-5 accent-[var(--rf-accent)]" checked={needs.has(id)} onChange={() => toggleNeed(id)} />
                      <span className="font-semibold">{PROFILES[id].need}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex gap-3 mt-8"><Button onClick={() => setStep(0)}>Back</Button><Button variant="primary" onClick={goProfiles}>{needs.size ? 'Continue' : 'Continue without choosing'}</Button></div>
            </>
          )}

          {step === 2 && (
            <>
              <Heading sub="These profiles match your answers. Turn on as many as you like; they work together.">Your reading profiles</Heading>
              <div className="grid gap-2.5">
                {PROFILE_IDS.map((id) => {
                  const p = PROFILES[id];
                  const on = profiles.has(id);
                  return (
                    <label key={id} className={cx('flex items-start gap-3 rounded-[14px] border p-4 cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-surface-2')}>
                      <input type="checkbox" className="w-5 h-5 mt-0.5 accent-[var(--rf-accent)]" checked={on} onChange={() => { const n = new Set(profiles); on ? n.delete(id) : n.add(id); setProfiles(n); }} />
                      <span className="grid place-items-center w-9 h-9 rounded-[10px] shrink-0" style={{ background: `${p.color}22`, color: p.color }}><Icon name={p.icon} /></span>
                      <span><span className="font-bold block">{p.name}</span><span className="text-muted text-[0.9rem]">{p.description}</span></span>
                    </label>
                  );
                })}
              </div>
              <div className="flex gap-3 mt-8"><Button onClick={() => setStep(1)}>Back</Button><Button variant="primary" onClick={goRecommend}>Continue</Button></div>
            </>
          )}

          {step === 3 && (
            <>
              <Heading sub={profiles.size ? 'We suggest these settings to start. Untick anything you do not want.' : 'No profile selected. You can still use every reading tool from the toolbar button.'}>Recommended setup</Heading>
              <div className="grid gap-4">
                {[...profiles].map((id) => (
                  <Card key={id}>
                    <h2 className="font-bold mb-2">{PROFILES[id].name}</h2>
                    <ul className="space-y-1.5">
                      {RECOMMENDATIONS[id].map(([path, , label]) => (
                        <li key={path}><label className="flex items-center gap-3 cursor-pointer">
                          <input type="checkbox" className="w-4.5 h-4.5 accent-[var(--rf-accent)]" checked={!!picked[path]} onChange={() => setPicked({ ...picked, [path]: !picked[path] })} />
                          <span>{label}</span></label></li>
                      ))}
                    </ul>
                  </Card>
                ))}
              </div>
              <div className="flex gap-3 mt-8"><Button onClick={() => setStep(2)}>Back</Button><Button variant="primary" onClick={applyRecommendations}>Apply and continue</Button></div>
            </>
          )}

          {step === 4 && (
            <>
              <Heading sub="Fine-tune the basics now, or later in Settings.">Make it yours</Heading>
              <Card className="mb-4">
                <Slider label="Text size" value={get('universal.fontScale')} onChange={(v) => set('universal.fontScale', v)} min={0.8} max={2.5} step={0.05} format={(v) => `${Math.round(v * 100)}%`} />
                {font && <Select label="Reading font" value={get(font)} onChange={(v) => set(font, v)} options={Object.entries(FONTS).map(([k, v]) => [k, v.label])} />}
                <Segmented label="Page theme" value={get('universal.pageTheme')} onChange={(v) => set('universal.pageTheme', v)} options={[['original', 'Original'], ['light', 'Light'], ['dark', 'Dark'], ['sepia', 'Sepia']]} />
                <Segmented label="READFLOW appearance" value={get('appearance.theme')} onChange={(v) => set('appearance.theme', v)} options={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark'], ['sepia', 'Sepia']]} />
                <SwitchRow label="Focus ruler for every page" description="Also available any time with Alt + Shift + F." checked={get('universal.ruler')} onChange={(v) => set('universal.ruler', v)} />
                <SwitchRow label="AI reading assistant" description="Appears when you select text. Nothing is sent until you choose an action and agree." checked={get('ai.enabled')} onChange={(v) => set('ai.enabled', v)} />
              </Card>
              <div className="flex gap-3 mt-8"><Button onClick={() => setStep(3)}>Back</Button><Button variant="primary" onClick={() => setStep(5)}>Continue</Button></div>
            </>
          )}

          {step === 5 && (
            <>
              <Heading sub="Your settings are ready and apply to every website you open.">You're all set</Heading>
              <Card className="mb-6">
                <h2 className="font-bold mb-2">Active profiles</h2>
                <p className="mb-4">{draft.activeProfiles.length ? draft.activeProfiles.map((p) => PROFILES[p].name).join(', ') : 'None yet: reading tools are still available.'}</p>
                <h2 className="font-bold mb-2">Try this</h2>
                <ul className="list-disc pl-5 space-y-1 text-[0.95rem]">
                  <li>Click the READFLOW icon in the toolbar (pin it from the puzzle-piece menu).</li>
                  <li>Select text on any article and press <strong>Ask READFLOW</strong>.</li>
                  <li>Press <kbd className="px-1.5 rounded bg-surface-2 border border-line">Alt + Shift + S</kbd> to hear a page read aloud.</li>
                </ul>
              </Card>
              <div className="flex flex-wrap gap-3">
                <Button variant="primary" size="lg" onClick={() => finish(true)}>Open my dashboard</Button>
                <Button size="lg" onClick={async () => { await finish(false); window.close(); }}>Start reading</Button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
