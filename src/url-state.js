import { DEFAULTS } from './geometry.js';

// The whole app state lives in the URL hash, so any view can be bookmarked.
// Every setting is written, not just the ones that differ from the defaults,
// so a bookmark keeps meaning the same thing when the defaults change.

const isColorKey = (key) => /(Color|Fill)$/.test(key);

export function toHash(settings, pageIndex = 0) {
  const p = new URLSearchParams();
  for (const key of Object.keys(DEFAULTS)) {
    let v = settings[key];
    // Drop the '#' from colours: it would be escaped to %23 and hurt readability.
    if (isColorKey(key) && typeof v === 'string' && v.startsWith('#')) v = v.slice(1);
    p.set(key, String(v));
  }
  if (pageIndex > 0) p.set('page', String(pageIndex + 1));
  return `#${p.toString()}`;
}

// Parses a hash written by toHash. Unknown keys are ignored and values are
// coerced to the type of the matching default, so hand-edited or older
// links can't inject junk.
export function fromHash(hash) {
  if (!hash || hash.length < 2) return null;
  const p = new URLSearchParams(hash.slice(1));
  const settings = {};
  for (const [key, def] of Object.entries(DEFAULTS)) {
    if (!p.has(key)) continue;
    const raw = p.get(key);
    if (typeof def === 'number') {
      const n = parseFloat(raw);
      if (!Number.isNaN(n)) settings[key] = n;
    } else if (typeof def === 'boolean') {
      settings[key] = raw === 'true' || raw === '1';
    } else if (isColorKey(key) && /^[0-9a-f]{6}$/i.test(raw)) {
      settings[key] = `#${raw.toLowerCase()}`;
    } else {
      settings[key] = raw;
    }
  }
  if (!Object.keys(settings).length) return null;
  const page = parseInt(p.get('page'), 10);
  return { settings, pageIndex: Number.isNaN(page) ? 0 : page - 1 };
}
