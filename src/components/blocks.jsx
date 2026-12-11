/**
 * Composite settings blocks reused by the dashboard, onboarding and popup.
 * ADHD and ADD use the same blocks with different storage paths, so they
 * share components but keep fully independent settings.
 */
import { useSettings, useSetting } from '../store/useSettings.js';
import { BSwitch, BSlider, BSelect, BColor, BSegmented, Card, Icon, Switch, cx, pct } from './ui.jsx';
import { PROFILES } from '../shared/profiles.js';

export function RulerControls({ base }) {
  const [mode] = useSetting(`${base}.mode`);
  const [follow] = useSetting(`${base}.follow`);
  return (
    <>
      <BSegmented path={`${base}.mode`} label="Reading mode" options={[['line', 'One line'], ['lines', 'Several lines'], ['paragraph', 'Paragraph'], ['custom', 'Custom height']]} />
      {mode === 'lines' && <BSlider path={`${base}.lines`} label="Lines visible" min={2} max={6} step={1} format={(v) => `${v} lines`} />}
      {mode === 'custom' && <BSlider path={`${base}.height`} label="Ruler height" min={20} max={300} step={4} format={(v) => `${v}px`} />}
      <BSlider path={`${base}.widthPct`} label="Ruler width" min={30} max={100} step={5} format={(v) => `${v}% of screen`} />
      <BSlider path={`${base}.opacity`} label="Dim outside the ruler" min={0} max={0.9} step={0.05} format={pct} />
      <BColor path={`${base}.color`} label="Ruler colour" />
      <BSlider path={`${base}.tintOpacity`} label="Ruler colour strength" min={0} max={0.5} step={0.02} format={pct} />
      <BColor path={`${base}.dimColor`} label="Dimming colour" />
      <BSegmented path={`${base}.follow`} label="Position" options={[['mouse', 'Follows mouse'], ['fixed', 'Fixed on screen']]} />
      {follow === 'fixed' && <BSlider path={`${base}.fixedPosition`} label="Fixed position" description="Move it with Alt + ↑ / ↓ while reading." min={10} max={90} step={1} format={(v) => `${v}% from top`} />}
      <BSwitch path={`${base}.guideLine`} label="Guide line" description="Thin accent line under the ruler." />
    </>
  );
}

export function RulerPreview({ base }) {
  const [cfg] = useSetting(base);
  if (!cfg) return null;
  const lines = ['Reading is easier when the eye has one clear place to rest.', 'The ruler keeps the current line bright and calm,', 'while lines above and below fade gently away.', 'Move your mouse, or fix the ruler and scroll the page.', 'Every colour and size can be changed on the left.'];
  const hex = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const bandLines = cfg.mode === 'line' ? 1 : cfg.mode === 'lines' ? cfg.lines : cfg.mode === 'paragraph' ? 5 : Math.max(1, Math.round(cfg.height / 28));
  return (
    <div className="rounded-[12px] border border-line overflow-hidden bg-white text-[#1a1a1a]" aria-label="Ruler preview" role="img">
      {lines.map((l, i) => {
        const inBand = i >= 1 && i < 1 + bandLines;
        return (
          <div key={i} className="px-4 leading-[28px] text-[15px] relative" style={{ background: inBand ? hex(cfg.color, cfg.tintOpacity) : hex(cfg.dimColor, cfg.opacity) }}>
            <span style={{ opacity: inBand ? 1 : 1 - cfg.opacity * 0.6 }}>{l}</span>
          </div>
        );
      })}
    </div>
  );
}

export function FocusProfileControls({ id }) {
  const base = `profiles.${id}`;
  const [ruler] = useSetting(`${base}.ruler`);
  const [remove] = useSetting(`${base}.removeDistractions`);
  const [auto] = useSetting(`${base}.autoScroll`);
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <h3 className="font-bold mb-1">Focus and isolation</h3>
        <BSwitch path={`${base}.ruler`} label="Focus ruler" description="A bright reading band with the rest of the page dimmed." />
        <BSwitch path={`${base}.highlightSentence`} label="Highlight current sentence" description="The sentence under the ruler or pointer is highlighted." />
        <BSwitch path={`${base}.paragraphIsolation`} label="Paragraph spotlight" description="Only the paragraph you are reading stays bright. Alt + ↑ / ↓ moves between paragraphs." />
        <BSwitch path={`${base}.dimSurroundings`} label="Dim everything outside the article" />
        <BSwitch path={`${base}.blockLinks`} label="Block links while reading" description="Stops accidental clicks that take you away. Buttons and forms keep working; a pop-up lets you open a link on purpose." />
      </Card>
      <Card>
        <h3 className="font-bold mb-1">Distractions</h3>
        <BSwitch path={`${base}.removeDistractions`} label="Reduce distractions" />
        <BSwitch path={`${base}.hideAds`} label="Hide advertisements" disabled={!remove} />
        <BSwitch path={`${base}.hideSidebars`} label="Hide sidebars and related links" disabled={!remove} />
        <BSwitch path={`${base}.simplifiedView`} label="Simplified page" description="Hide headers, menus and footers around the article." disabled={!remove} />
        <BSwitch path={`${base}.autoScroll`} label="Automatic scrolling" description="Scroll, tap or press a key to pause; it resumes after a moment." />
        {auto && <BSlider path={`${base}.autoScrollSpeed`} label="Scroll speed" min={10} max={150} step={5} format={(v) => `${v} px/s`} />}
      </Card>
      <Card>
        <h3 className="font-bold mb-1">Focus timer</h3>
        <p className="text-muted text-[0.88rem]">Start a session from the toolbar popup. A reminder appears when it is time for a break.</p>
        <BSlider path={`${base}.timer.focusMinutes`} label="Focus length" min={5} max={90} step={5} format={(v) => `${v} min`} />
        <BSlider path={`${base}.timer.breakMinutes`} label="Break length" min={1} max={30} step={1} format={(v) => `${v} min`} />
      </Card>
      <Card className={cx(!ruler && 'opacity-70')}>
        <h3 className="font-bold mb-1">This profile's ruler</h3>
        <p className="text-muted text-[0.88rem] mb-2">Independent from the other focus profile and from the general ruler.</p>
        <RulerPreview base={`${base}.rulerConfig`} />
        <RulerControls base={`${base}.rulerConfig`} />
      </Card>
    </div>
  );
}

/** Big toggle card for one profile. */
export function ProfileToggle({ id, compact }) {
  const p = PROFILES[id];
  const active = useSettings((s) => s.settings.activeProfiles.includes(id));
  const toggle = useSettings((s) => s.toggleProfile);
  const labelId = `pt-${id}`;
  return (
    <div className={cx('flex items-center gap-3 rounded-[14px] border transition-colors', compact ? 'p-2.5' : 'p-4', active ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}>
      <span className="grid place-items-center rounded-[10px] shrink-0" style={{ background: `${p.color}22`, color: p.color, width: compact ? 32 : 40, height: compact ? 32 : 40 }}>
        <Icon name={p.icon} size={compact ? 18 : 20} />
      </span>
      <div className="min-w-0 flex-1">
        <div id={labelId} className="font-bold leading-tight">{compact ? p.short : p.name}</div>
        {!compact && <p className="text-muted text-[0.85rem] leading-snug mt-0.5">{p.description}</p>}
      </div>
      <Switch checked={active} onChange={(v) => toggle(id, v)} labelledBy={labelId} size={compact ? 'sm' : 'md'} />
    </div>
  );
}

export function ProfileActiveBanner({ id }) {
  const active = useSettings((s) => s.settings.activeProfiles.includes(id));
  const toggle = useSettings((s) => s.toggleProfile);
  const labelId = `pab-${id}`;
  return (
    <div className={cx('flex items-center justify-between gap-4 rounded-[14px] border px-4 py-3 mb-5', active ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}>
      <div>
        <div id={labelId} className="font-bold">{active ? 'This profile is active' : 'This profile is off'}</div>
        <p className="text-muted text-[0.86rem]">{active ? 'Its settings apply to every page you read.' : 'Turn it on to apply these settings. You can combine profiles.'}</p>
      </div>
      <Switch checked={active} onChange={(v) => toggle(id, v)} labelledBy={labelId} />
    </div>
  );
}
