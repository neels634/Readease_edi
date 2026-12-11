/**
 * ReadEase accessible component kit. Native elements first, explicit labels,
 * visible focus, ARIA only where native semantics are missing.
 */
import { useId } from 'react';
import { useSetting } from '../store/useSettings.js';

export function cx(...c) {
  return c.filter(Boolean).join(' ');
}

/* ---------------- brand ---------------- */
export function Logo({ size = 28, withText = true }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true">
        <rect x="4" y="4" width="120" height="120" rx="30" fill="var(--rf-accent)" />
        <rect x="22" y="50" width="84" height="28" rx="8" fill="#fde047" />
        <path d="M34 30 h40 M34 98 h56" stroke="rgba(255,255,255,.65)" strokeWidth="8" strokeLinecap="round" />
        <path d="M34 64 h60" stroke="#1e1b4b" strokeWidth="9" strokeLinecap="round" />
      </svg>
      {withText && <span className="font-extrabold tracking-tight text-[1.05rem]">ReadEase</span>}
    </span>
  );
}

const PATHS = {
  target: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  focus: 'M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10',
  type: 'M4 7V5h16v2M9 19h6M12 5v14',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  sun: 'M12 4V2M12 22v-2M4.9 4.9 3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-8 10h16M12 2c2.5 2.7 4 6.2 4 10s-1.5 7.3-4 10c-2.5-2.7-4-6.2-4-10s1.5-7.3 4-10Z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.2-1.3L14.4 3h-4l-.3 2.4a7.6 7.6 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.2 1.3l.3 2.4h4l.3-2.4a7.6 7.6 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z',
  sparkles: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3ZM19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z',
  speaker: 'M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Zm-2.5-8.8v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z',
  book: 'M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4V4Zm16 0h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7V4Z',
  ruler: 'M3 9h18v6H3zM7 9v3M11 9v3M15 9v3M19 9v3',
  scroll: 'M12 4v16M6 14l6 6 6-6',
  words: 'M4 6h16M4 12h10M4 18h7',
  panel: 'M3 4h18v16H3zM15 4v16',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12l5 5L20 7',
  timer: 'M12 8v5l3 2M9 2h6M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z',
  shield: 'M12 2 4 5v6c0 5 3.4 9.5 8 11 4.6-1.5 8-6 8-11V5l-8-3Z',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  palette: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1-.8-1.3-.8-2.2 0-.8.7-1.3 1.5-1.3H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Zm-5 9h.01M9 7.5h.01M15 7.5h.01',
  reset: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  power: 'M12 2v10M5.6 6.4a8 8 0 1 0 12.8 0',
  home: 'M3 11l9-8 9 8v10H3z',
  note: 'M5 3h10l4 4v14H5zM14 3v5h5M8 13h8M8 17h6',
};

export function Icon({ name, size = 18, className, strokeWidth = 1.9 }) {
  const fillish = name === 'target';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}
      fill={fillish ? 'currentColor' : 'none'} fillRule="evenodd" stroke={fillish ? 'none' : 'currentColor'}
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] || ''} />
    </svg>
  );
}

/* ---------------- primitives ---------------- */
export function Button({ variant = 'default', size = 'md', className, ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const sizes = { sm: 'px-2.5 py-1 text-[0.85rem] min-h-8', md: 'px-3.5 py-2 text-[0.92rem] min-h-10', lg: 'px-5 py-2.5 text-base min-h-11' };
  const variants = {
    default: 'bg-surface border border-line hover:bg-surface-2 text-fg',
    primary: 'bg-accent text-accent-fg border border-transparent hover:brightness-110',
    ghost: 'bg-transparent hover:bg-surface-2 text-fg border border-transparent',
    danger: 'bg-surface border border-danger text-danger hover:bg-[color-mix(in_srgb,var(--rf-danger)_10%,transparent)]',
  };
  return <button type="button" className={cx(base, sizes[size], variants[variant], className)} {...props} />;
}

export function Card({ className, children, as: As = 'section', ...rest }) {
  return <As className={cx('bg-surface border border-line rounded-[16px] p-5', className)} {...rest}>{children}</As>;
}

export function SectionTitle({ title, description, id }) {
  return (
    <header className="mb-4">
      <h2 id={id} className="text-[1.15rem] font-bold">{title}</h2>
      {description && <p className="text-muted mt-1 text-[0.92rem] leading-relaxed max-w-[65ch]">{description}</p>}
    </header>
  );
}

export function Switch({ checked, onChange, label, labelledBy, disabled, size = 'md' }) {
  const dims = size === 'sm' ? 'w-9 h-5' : 'w-11 h-6';
  const knob = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const shift = size === 'sm' ? 'translate-x-4' : 'translate-x-5';
  return (
    <button type="button" role="switch" aria-checked={!!checked} aria-label={label} aria-labelledby={labelledBy} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx('relative shrink-0 rounded-full transition-colors cursor-pointer border border-transparent disabled:opacity-50', dims, checked ? 'bg-accent' : 'bg-line')}>
      <span className={cx('absolute top-[1px] left-[1px] rounded-full bg-white shadow transition-transform', knob, checked && shift)} />
    </button>
  );
}

export function Row({ label, description, children, htmlFor, labelId }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-line last:border-b-0">
      <div className="min-w-0">
        {htmlFor ? <label htmlFor={htmlFor} id={labelId} className="font-semibold block">{label}</label> : <div id={labelId} className="font-semibold">{label}</div>}
        {description && <p className="text-muted text-[0.86rem] mt-0.5 leading-snug">{description}</p>}
      </div>
      <div className="shrink-0 flex items-center gap-2">{children}</div>
    </div>
  );
}

export function SwitchRow({ label, description, checked, onChange, disabled }) {
  const id = useId();
  return (
    <Row label={label} description={description} labelId={id}>
      <Switch checked={checked} onChange={onChange} labelledBy={id} disabled={disabled} />
    </Row>
  );
}

export function Slider({ label, description, value, onChange, min, max, step, format = (v) => v, disabled }) {
  const id = useId();
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <div className="py-3 border-b border-line last:border-b-0">
      <div className="flex justify-between items-baseline gap-4">
        <label htmlFor={id} className="font-semibold">{label}</label>
        <output htmlFor={id} className="text-muted tabular-nums text-[0.9rem]">{format(value)}</output>
      </div>
      {description && <p className="text-muted text-[0.86rem] mt-0.5">{description}</p>}
      <input id={id} type="range" className="rf-range mt-2.5" min={min} max={max} step={step} value={value} disabled={disabled}
        style={{ '--fill': fill }} aria-valuetext={String(format(value))}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Select({ label, description, value, onChange, options, disabled }) {
  const id = useId();
  return (
    <Row label={label} description={description} htmlFor={id}>
      <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
        className="bg-surface border border-line rounded-[10px] px-3 py-2 min-w-[11rem] max-w-[16rem]">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Row>
  );
}

export function ColorField({ label, description, value, onChange }) {
  const id = useId();
  return (
    <Row label={label} description={description} htmlFor={id}>
      <span className="text-muted text-[0.85rem] tabular-nums uppercase">{value}</span>
      <input id={id} type="color" className="rf-color" value={value} onChange={(e) => onChange(e.target.value)} />
    </Row>
  );
}

/** Radio-group styled as a segmented control. */
export function Segmented({ label, value, onChange, options, hideLabel }) {
  const id = useId();
  return (
    <div className="py-3 border-b border-line last:border-b-0" role="radiogroup" aria-labelledby={id}>
      <div id={id} className={cx('font-semibold mb-2', hideLabel && 'sr-only')}>{label}</div>
      <div className="inline-flex flex-wrap gap-1 p-1 rounded-[12px] bg-surface-2 border border-line">
        {options.map(([v, l]) => (
          <label key={v} className={cx('px-3 py-1.5 rounded-[9px] cursor-pointer text-[0.9rem] font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent',
            value === v ? 'bg-surface shadow-sm text-fg' : 'text-muted hover:text-fg')}>
            <input type="radio" className="sr-only" name={id} value={v} checked={value === v} onChange={() => onChange(v)} />
            {l}
          </label>
        ))}
      </div>
    </div>
  );
}

export function Notice({ tone = 'info', children, role }) {
  const tones = {
    info: 'border-line bg-surface-2',
    warn: 'border-amber-500/50 bg-amber-500/10',
    error: 'border-danger/50 bg-danger/10',
    ok: 'border-ok/50 bg-ok/10',
  };
  return <div role={role} className={cx('border rounded-[12px] px-4 py-3 text-[0.9rem] leading-relaxed', tones[tone])}>{children}</div>;
}

/* ---------------- settings-bound variants ---------------- */
export function BSwitch({ path, ...p }) {
  const [v, set] = useSetting(path);
  return <SwitchRow checked={!!v} onChange={set} {...p} />;
}
export function BSlider({ path, ...p }) {
  const [v, set] = useSetting(path);
  return <Slider value={v ?? 0} onChange={set} {...p} />;
}
export function BSelect({ path, ...p }) {
  const [v, set] = useSetting(path);
  return <Select value={v} onChange={set} {...p} />;
}
export function BColor({ path, ...p }) {
  const [v, set] = useSetting(path);
  return <ColorField value={v} onChange={set} {...p} />;
}
export function BSegmented({ path, ...p }) {
  const [v, set] = useSetting(path);
  return <Segmented value={v} onChange={set} {...p} />;
}

export const pct = (v) => `${Math.round(v * 100)}%`;
export const em = (v) => (v ? `${v.toFixed(2)} em` : 'Page default');
