// Small shared helpers: escaping, wrapping, hashing, seeded randomness, numbers, dates, colours.
import { createHash } from 'node:crypto';

export const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Compact number for SVG attributes: at most 2 decimals, no trailing zeros. */
export const n2 = (v) => String(Math.round(v * 100) / 100);

/** JetBrains Mono advance width is 600/1000 em for every glyph. */
export const charW = (size) => size * 0.6;
export const textW = (str, size) => [...String(str)].length * charW(size);

/** Greedy word wrap to `max` characters per line; long words are hard-broken. */
export function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (!line) line = word;
    else if (line.length + 1 + word.length <= max) line += ' ' + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.flatMap((l) => (l.length <= max ? [l] : l.match(new RegExp(`.{1,${max}}`, 'g'))));
}

/** Wrap, then cap at `maxLines`, ending the last kept line with an ellipsis if text was cut. */
export function wrapLines(text, max, maxLines) {
  const lines = wrap(text, max);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > max - 3) last = last.slice(0, last.lastIndexOf(' ') > 0 ? last.lastIndexOf(' ') : max - 3);
  kept[maxLines - 1] = last.replace(/[\s,.;:]+$/, '') + '...';
  return kept;
}

export const sha1 = (s) => createHash('sha1').update(String(s)).digest('hex');

/** Deterministic PRNG (mulberry32) seeded from any string, so renders are stable. */
export function rng(seedText) {
  let a = parseInt(sha1(seedText).slice(0, 8), 16) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** 12345 -> "12,345" without depending on the runtime locale. */
export const fmtInt = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (i) => MONTHS[i];

/** "2026-03-04" -> { y, m (0-11), d } */
export const parseDay = (s) => ({ y: +s.slice(0, 4), m: +s.slice(5, 7) - 1, d: +s.slice(8, 10) });
export const fmtDay = (s, withYear = true) => {
  const { y, m, d } = parseDay(s);
  return withYear ? `${MONTHS[m]} ${d}, ${y}` : `${MONTHS[m]} ${d}`;
};
export function fmtRange(a, b) {
  if (!a) return '';
  if (a === b) return fmtDay(a);
  const sameYear = a.slice(0, 4) === b.slice(0, 4);
  return `${fmtDay(a, !sameYear)} - ${fmtDay(b)}`;
}
export const addDays = (s, k) => {
  const t = new Date(s + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + k);
  return t.toISOString().slice(0, 10);
};

// ---------- colour (OKLab interpolation keeps ramps even to the eye) ----------
const hexToRgb = (h) => {
  const x = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255);
};
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbToOklab([r, g, b]) {
  [r, g, b] = [r, g, b].map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function oklabToRgb([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => clamp(toSrgb(c), 0, 1));
}
const rgbToHex = (rgb) =>
  '#' + rgb.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('').toUpperCase();

export function mix(a, b, t) {
  const A = rgbToOklab(hexToRgb(a));
  const B = rgbToOklab(hexToRgb(b));
  return rgbToHex(oklabToRgb(A.map((v, i) => v + (B[i] - v) * t)));
}

/** `count` evenly spaced colours along the piecewise path through `stops`. */
export function ramp(stops, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const p = (i / (count - 1)) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(p));
    out.push(mix(stops[k], stops[k + 1], p - k));
  }
  return out;
}

/** WCAG relative luminance, used to pick readable text on a colour. */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
