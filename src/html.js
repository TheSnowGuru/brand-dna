// Tiny, dependency-free HTML helpers. Not a full parser — just enough to
// pull brand signals out of real-world markup reliably.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decodeEntities(str = '') {
  return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, code) => {
    const c = code.toLowerCase();
    if (c.startsWith('#x')) return safeCodePoint(parseInt(c.slice(2), 16), m);
    if (c.startsWith('#')) return safeCodePoint(parseInt(c.slice(1), 10), m);
    return ENTITIES[c] ?? m;
  });
}

function safeCodePoint(n, fallback) {
  try { return String.fromCodePoint(n); } catch { return fallback; }
}

/** Remove comments, scripts, templates and noscript blocks. */
export function stripNoise(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ');
}

/** Parse an attribute string like ` href="x" rel=icon disabled` into an object. */
export function parseAttrs(str = '') {
  const attrs = {};
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(str))) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/** Find all opening tags with the given name; returns arrays of attribute objects. */
export function findTags(html, name) {
  const re = new RegExp(`<${name}\\b([^>]*)>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(html))) out.push(parseAttrs(m[1]));
  return out;
}

/** Inner contents of all elements with the given name (non-nested). */
export function findElements(html, name) {
  const re = new RegExp(`<${name}\\b([^>]*)>([\\s\\S]*?)<\\/${name}\\s*>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(html))) out.push({ attrs: parseAttrs(m[1]), inner: m[2] });
  return out;
}

export function textOf(fragment = '') {
  return decodeEntities(fragment.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

export function resolveUrl(href, base) {
  if (!href) return null;
  try {
    const u = new URL(href.trim(), base);
    return /^(https?|data):$/.test(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}
