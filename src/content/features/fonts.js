/**
 * Loads bundled reading fonts into the page with the FontFace API from an
 * ArrayBuffer. This works on pages whose CSP blocks extension font URLs.
 */
const FILES = {
  opendyslexic: { family: 'RF OpenDyslexic', files: [['fonts/opendyslexic-400.woff2', '400'], ['fonts/opendyslexic-700.woff2', '700']] },
  atkinson: { family: 'RF Atkinson', files: [['fonts/atkinson-400.woff2', '400'], ['fonts/atkinson-700.woff2', '700']] },
  lexend: { family: 'RF Lexend', files: [['fonts/lexend-400.woff2', '400'], ['fonts/lexend-700.woff2', '700']] },
};

const loaded = new Map();

export function ensureFont(key) {
  const spec = FILES[key];
  if (!spec) return Promise.resolve(false);
  if (loaded.has(key)) return loaded.get(key);
  const p = Promise.all(
    spec.files.map(async ([path, weight]) => {
      const res = await fetch(chrome.runtime.getURL(path));
      const buf = await res.arrayBuffer();
      const face = new FontFace(spec.family, buf, { weight, style: 'normal', display: 'swap' });
      await face.load();
      document.fonts.add(face);
    })
  )
    .then(() => true)
    .catch((err) => {
      console.warn('[READFLOW] font load failed', key, err);
      loaded.delete(key);
      return false;
    });
  loaded.set(key, p);
  return p;
}
