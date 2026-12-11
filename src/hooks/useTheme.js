import { useEffect } from 'react';

/** Applies appearance settings (theme, accent, scale, motion) to this page. */
export function useTheme(appearance) {
  useEffect(() => {
    if (!appearance) return;
    const root = document.documentElement;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = appearance.theme === 'system' ? (mq.matches ? 'dark' : 'light') : appearance.theme;
      root.dataset.theme = t;
      root.style.setProperty('--rf-accent', appearance.accent);
      root.style.setProperty('--rf-accent-fg', readableOn(appearance.accent));
      root.style.setProperty('--rf-scale', String(appearance.uiScale || 1));
      root.toggleAttribute('data-reduce-motion', !!appearance.reduceMotion);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [appearance?.theme, appearance?.accent, appearance?.uiScale, appearance?.reduceMotion]);
}

/** Black or white text, whichever has more contrast on the accent colour. */
export function readableOn(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  if (Number.isNaN(n)) return '#ffffff';
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.36 ? '#111111' : '#ffffff';
}
