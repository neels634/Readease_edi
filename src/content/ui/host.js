/**
 * The single shadow-DOM host for everything READFLOW draws on a page.
 * Page CSS cannot reach inside; our CSS cannot leak out. The host is
 * attached to <html> (not <body>) so page body styles never affect it.
 */
import { UI_CSS } from './styles.js';
import { DIAGRAM_CSS } from '../../utils/diagram.js';

let host = null;
let root = null;
const layers = {};

export function getRoot() {
  if (root && host.isConnected) return root;
  host = document.createElement('readflow-root');
  host.setAttribute('data-rf-ui', '');
  host.style.cssText = 'all:initial;position:fixed;inset:0;width:0;height:0;z-index:2147483646;pointer-events:none;';
  root = host.attachShadow({ mode: __RF_DEV__ ? 'open' : 'closed' });
  const style = new CSSStyleSheet();
  style.replaceSync(UI_CSS + DIAGRAM_CSS);
  root.adoptedStyleSheets = [style];
  for (const name of ['filter', 'dim', 'ruler', 'chrome', 'float']) {
    const div = document.createElement('div');
    div.className = `rf-layer rf-layer-${name}`;
    root.append(div);
    layers[name] = div;
  }
  document.documentElement.append(host);
  return root;
}

export function layer(name) {
  getRoot();
  return layers[name];
}

/** Theme for in-page UI: light/dark/sepia + accent + scale. */
export function setUiTheme(appearance) {
  getRoot();
  let theme = appearance.theme;
  if (theme === 'system') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  host.setAttribute('data-theme', theme);
  host.style.setProperty('--rf-accent', appearance.accent);
  host.style.setProperty('--rf-ui-scale', String(appearance.uiScale || 1));
  host.toggleAttribute('data-reduce-motion', !!appearance.reduceMotion);
}

export function removeHost() {
  host?.remove();
  host = null;
  root = null;
}

/** Keep our host last in <html> so it stays above late-added page overlays. */
export function ensureOnTop() {
  if (host && host.isConnected && host.nextSibling) document.documentElement.append(host);
}
