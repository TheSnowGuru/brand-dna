// Color extraction: theme-color meta, CSS custom properties, and frequency.

const NAMED = {
  black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff',
  yellow: '#ffff00', orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', gray: '#808080',
  grey: '#808080', navy: '#000080', teal: '#008080', maroon: '#800000', olive: '#808000',
  lime: '#00ff00', aqua: '#00ffff', cyan: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff',
  silver: '#c0c0c0', gold: '#ffd700', indigo: '#4b0082', crimson: '#dc143c', coral: '#ff7f50',
  tomato: '#ff6347', salmon: '#fa8072', violet: '#ee82ee', tan: '#d2b48c', beige: '#f5f5dc',
};

const COLOR_RE = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\([^)]*\)/gi;
const BRAND_VAR_RE = /(primary|brand|accent|secondary|main|theme|highlight|cta)/i;

const hex2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');

/** Normalize any supported CSS color to lowercase #rrggbb, or null. Transparent → null. */
export function toHex(input) {
  if (!input) return null;
  const s = String(input).trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) {
      if (h.length === 4 && h[3] === '0') return null;
      h = h.slice(0, 3).split('').map((c) => c + c).join('');
    } else if (h.length === 8) {
      if (h.slice(6) === '00') return null;
      h = h.slice(0, 6);
    } else if (h.length !== 6) return null;
    return `#${h}`;
  }
  m = s.match(/^(rgba?|hsla?)\((.*)\)$/);
  if (!m) return null;
  const parts = m[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.some((p) => p.includes('var('))) return null;
  const alpha = parts[3] !== undefined ? parseFloat(parts[3]) / (parts[3].endsWith('%') ? 100 : 1) : 1;
  if (alpha === 0) return null;
  if (m[1].startsWith('rgb')) {
    const [r, g, b] = parts.slice(0, 3).map((p) => (p.endsWith('%') ? parseFloat(p) * 2.55 : parseFloat(p)));
    if ([r, g, b].some(Number.isNaN)) return null;
    return `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  }
  const h = parseFloat(parts[0]);
  const sat = parseFloat(parts[1]) / 100;
  const l = parseFloat(parts[2]) / 100;
  if ([h, sat, l].some(Number.isNaN)) return null;
  const [r, g, b] = hslToRgb(h, sat, l);
  return `#${hex2(r)}${hex2(g)}${hex2(b)}`;
}

function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** HSL saturation (0–1) and lightness (0–1). */
function satLight(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { s, l };
}

/** True for whites, blacks and greys — useful but rarely "the brand color". */
export function isNeutral(hex) {
  const { s, l } = satLight(hex);
  return s < 0.15 || l > 0.95 || l < 0.08;
}

function distance(a, b) {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/**
 * @param {{ themeColor?: string|null, css: string }} input
 */
export function extractColors({ themeColor, css }) {
  const counts = new Map();
  const variables = {};

  // CSS custom properties, e.g. --brand-primary: #ff3366;
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) {
    const hex = toHex(m[2].trim());
    if (hex && !(m[1] in variables)) variables[m[1]] = hex;
  }

  for (const m of css.matchAll(COLOR_RE)) {
    const hex = toHex(m[0]);
    if (hex) counts.set(hex, (counts.get(hex) || 0) + 1);
  }
  for (const m of css.matchAll(/(?:^|[\s:;,{(])(color|background(?:-color)?|border(?:-color)?|fill|stroke)\s*:\s*([a-z]+)\s*[;}!]/gi)) {
    const hex = toHex(m[2]);
    if (hex) counts.set(hex, (counts.get(hex) || 0) + 1);
  }

  const theme = toHex(themeColor);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);

  // Candidate order: theme-color, brand-ish variables, then most frequent saturated colors.
  const brandVars = Object.entries(variables)
    .filter(([name, hex]) => BRAND_VAR_RE.test(name) && !isNeutral(hex))
    .sort(([a], [b]) => varRank(a) - varRank(b))
    .map(([, hex]) => hex);
  const candidates = [theme, ...brandVars, ...ranked.filter((h) => !isNeutral(h)), ...ranked]
    .filter(Boolean);

  const picked = [];
  for (const c of candidates) {
    if (picked.length === 3) break;
    if (picked.every((p) => distance(p, c) > 40)) picked.push(c);
  }

  return {
    primary: picked[0] ?? null,
    secondary: picked[1] ?? null,
    accent: picked[2] ?? null,
    themeColor: theme,
    palette: ranked.slice(0, 10),
    variables: Object.fromEntries(Object.entries(variables).slice(0, 20)),
  };
}

function varRank(name) {
  const order = ['primary', 'brand', 'main', 'theme', 'secondary', 'accent', 'highlight', 'cta'];
  const i = order.findIndex((k) => name.toLowerCase().includes(k));
  return i === -1 ? order.length : i;
}
