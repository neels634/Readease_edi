/** Small object helpers shared by every context. */

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Deep-merge `source` into a copy of `base`. Arrays and primitives replace. */
export function deepMerge(base, source) {
  if (!isPlainObject(base)) return source === undefined ? base : source;
  const out = { ...base };
  if (!isPlainObject(source)) return out;
  for (const [key, value] of Object.entries(source)) {
    if (isPlainObject(value) && isPlainObject(base[key])) out[key] = deepMerge(base[key], value);
    else if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Read a dotted path: getPath(obj, 'profiles.adhd.ruler') */
export function getPath(obj, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

/** Immutable set of a dotted path; returns a new object. */
export function setPath(obj, path, value) {
  const keys = path.split('.');
  const clone = Array.isArray(obj) ? [...obj] : { ...obj };
  let cur = clone;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    cur[k] = isPlainObject(cur[k]) ? { ...cur[k] } : {};
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = value;
  return clone;
}

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
