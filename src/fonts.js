// Font extraction: font-family declarations and Google Fonts links/imports.

const GENERIC = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif',
  'ui-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', 'inherit', 'initial',
  'unset', 'revert', '-apple-system', 'blinkmacsystemfont', 'apple color emoji',
  'segoe ui emoji', 'segoe ui symbol', 'noto color emoji',
  // OS/system fallbacks — present in nearly every stack, rarely a brand choice
  'segoe ui', 'sfmono-regular', 'sf mono', 'sf pro text', 'sf pro display', 'menlo', 'monaco',
  'consolas', 'liberation mono', 'courier new', 'helvetica neue', 'roboto mono',
]);

/** First non-generic family in a font stack, unwrapping var(--x, fallback). */
function firstFamily(stack) {
  return stack
    .replace(/var\(\s*--[\w-]+\s*,?/g, '')
    .replace(/[()]/g, '')
    .split(',')
    .map(cleanFamily)
    .find(Boolean);
}

function cleanFamily(raw) {
  const name = raw.replace(/!\s*important/i, '').trim().replace(/^["']|["']$/g, '').trim();
  if (!name || name.includes('var(') || GENERIC.has(name.toLowerCase())) return null;
  return name;
}

export function googleFontFamilies(url) {
  try {
    const u = new URL(url, 'https://fonts.googleapis.com');
    if (!/fonts\.googleapis\.com$/.test(u.hostname)) return [];
    return u.searchParams
      .getAll('family')
      .flatMap((f) => f.split('|'))
      .map((f) => f.split(':')[0].replace(/\+/g, ' ').trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * @param {{ css: string, linkHrefs: string[] }} input
 */
export function extractFonts({ css, linkHrefs }) {
  const counts = new Map();
  const declared = new Set();

  for (const m of css.matchAll(/@font-face\s*{[^}]*?font-family\s*:\s*([^;}]+)/gi)) {
    const name = cleanFamily(m[1]);
    if (name) declared.add(name);
  }
  for (const m of css.matchAll(/font-family\s*:\s*([^;}]+)/gi)) {
    if (/@font-face\s*{[^}]*$/i.test(css.slice(Math.max(0, m.index - 300), m.index))) continue;
    // Only the first non-generic family in a stack is the "intended" font.
    const name = firstFamily(m[1]);
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  for (const m of css.matchAll(/(?:^|[;{\s])font\s*:[^;}]*?(?:\d(?:px|rem|em|%|pt)?|\))\s+((?:["'][^"']+["']|[a-z][\w -]*)(?:\s*,\s*[^;}]+)?)\s*[;}]/gi)) {
    const name = firstFamily(m[1]);
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }

  const imports = [...css.matchAll(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)/gi)].map((m) => m[1]);
  const googleFonts = [...new Set([...linkHrefs, ...imports].flatMap(googleFontFamilies))];

  const families = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
  for (const f of [...googleFonts, ...declared]) if (!families.includes(f)) families.push(f);

  return {
    primary: families[0] ?? null,
    families: families.slice(0, 10),
    googleFonts,
  };
}
