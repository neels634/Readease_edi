import { useEffect, useState } from 'react';
import { useSettings } from '../store/useSettings.js';
import { useTheme } from '../hooks/useTheme.js';
import { Logo, Icon, cx } from '../components/ui.jsx';
import { GeneralSection, RulerSection, SpeechSection, AiSection, AppearanceSection, ShortcutsSection, PrivacySection, ResetSection } from './sections/general.jsx';
import { AdhdSection, AddSection, DyslexiaSection, LowVisionSection, FatigueSection, EslSection } from './sections/profiles.jsx';
import { PROFILES } from '../shared/profiles.js';

const SECTIONS = [
  ['general', 'General', 'home', GeneralSection],
  ['adhd', 'ADHD', 'target', AdhdSection],
  ['add', 'ADD', 'focus', AddSection],
  ['dyslexia', 'Dyslexia', 'type', DyslexiaSection],
  ['lowVision', 'Low Vision', 'eye', LowVisionSection],
  ['fatigue', 'Reading Fatigue', 'sun', FatigueSection],
  ['esl', 'English Learner', 'globe', EslSection],
  ['ruler', 'Focus Ruler', 'ruler', RulerSection],
  ['speech', 'Speech & Voice', 'speaker', SpeechSection],
  ['ai', 'AI Assistant', 'sparkles', AiSection],
  ['appearance', 'Appearance', 'palette', AppearanceSection],
  ['shortcuts', 'Keyboard Shortcuts', 'keyboard', ShortcutsSection],
  ['privacy', 'Privacy & Security', 'shield', PrivacySection],
  ['reset', 'Reset Settings', 'reset', ResetSection],
];

const fromHash = () => {
  const h = location.hash.slice(1);
  return SECTIONS.some(([id]) => id === h) ? h : 'general';
};

export default function Options() {
  const { settings, loaded, error, init } = useSettings();
  const [section, setSection] = useState(fromHash);
  useEffect(() => { init(); }, []);
  useEffect(() => {
    const on = () => setSection(fromHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    document.getElementById('main')?.focus({ preventScroll: true });
    scrollTo(0, 0);
  }, [section]);
  useTheme(settings?.appearance);
  if (!loaded) return <div className="p-10 text-muted" role="status">Loading settings…</div>;
  if (error) return <div className="p-10" role="alert">Could not load settings: {error}</div>;
  const [, label, , Comp] = SECTIONS.find(([id]) => id === section);
  return (
    <div className="min-h-screen flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 bg-accent text-accent-fg px-3 py-2 rounded-lg z-10">Skip to settings</a>
      <aside className="w-64 shrink-0 border-r border-line bg-surface sticky top-0 h-screen overflow-y-auto">
        <div className="px-5 py-5"><Logo /></div>
        <nav aria-label="Settings sections" className="px-3 pb-6">
          <ul className="space-y-0.5">
            {SECTIONS.map(([id, l, icon]) => {
              const isProfile = id in PROFILES;
              const active = isProfile && settings.activeProfiles.includes(id);
              return (
                <li key={id}>
                  <a href={`#${id}`} aria-current={section === id ? 'page' : undefined}
                    className={cx('flex items-center gap-3 px-3 py-2 rounded-[10px] font-semibold text-[0.93rem]', section === id ? 'bg-accent-soft text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}>
                    <Icon name={icon} />
                    <span className="flex-1">{l}</span>
                    {active && <span className="w-2 h-2 rounded-full bg-accent" aria-label="active" />}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
      <main id="main" tabIndex={-1} className="flex-1 min-w-0 px-8 py-8 outline-none" aria-label={label}>
        {!settings.enabled && <div className="mb-5 rounded-[12px] border border-amber-500/50 bg-amber-500/10 px-4 py-3" role="status">ReadEase is turned off. Turn it on in General to apply your settings to web pages.</div>}
        <div className="max-w-[1200px]"><Comp /></div>
      </main>
    </div>
  );
}
