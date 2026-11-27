import { findTags, findElements, stripNoise, textOf, resolveUrl, decodeEntities } from './html.js';
import { extractColors } from './colors.js';
import { extractFonts } from './fonts.js';
import { analyzeTone } from './tone.js';
import { extractSocial } from './social.js';

export { toHex } from './colors.js';

export const GENERATOR = 'brand-dna by Boomshak (https://boomshak.com)';
export const USER_AGENT = 'Mozilla/5.0 (compatible; brand-dna/1.0; +https://github.com/TheSnowGuru/brand-dna)';

const MAX_STYLESHEETS = 8;
const MAX_BYTES = 2_000_000;

/**
 * Fetch a website (plus its linked stylesheets) and extract its brand DNA.
 *
 * @param {string} url  e.g. "https://example.com" or "example.com"
 * @param {object} [options]
 * @param {number} [options.timeout=15000]       per-request timeout in ms
 * @param {number} [options.maxStylesheets=8]    max linked CSS files to fetch
 * @param {typeof fetch} [options.fetch]         custom fetch implementation (handy for tests)
 * @returns {Promise<object>} brand DNA
 */
export async function extractBrandDNA(url, options = {}) {
  const { timeout = 15000, maxStylesheets = MAX_STYLESHEETS, fetch: fetchImpl = globalThis.fetch } = options;
  if (typeof fetchImpl !== 'function') throw new Error('No fetch implementation available (Node 18+ required).');
  const target = normalizeUrl(url);

  const page = await get(fetchImpl, target, timeout);
  if (!page.ok) throw new Error(`Failed to fetch ${target}: HTTP ${page.status}`);

  const base = baseUrl(page.text, page.url);
  const cssUrls = stylesheetLinks(page.text, base).slice(0, maxStylesheets);
  const css = await Promise.all(
    cssUrls.map((href) =>
      get(fetchImpl, href, timeout)
        .then((r) => (r.ok ? r.text : ''))
        .catch(() => ''),
    ),
  );

  return analyzeHtml(page.text, { url: page.url, css });
}

/**
 * Pure, offline analysis of an HTML document (and optional external CSS strings).
 *
 * @param {string} html
 * @param {{ url?: string, css?: string[] }} [options]
 */
export function analyzeHtml(html, { url = 'https://example.com/', css = [] } = {}) {
  const base = baseUrl(html, url);
  const clean = stripNoise(String(html));
  const head = (clean.match(/<head\b[\s\S]*?<\/head>/i) || [clean])[0];
  const metas = findTags(head, 'meta');
  const links = findTags(head, 'link');
  const meta = (...keys) => {
    for (const k of keys) {
      const hit = metas.find((m) => (m.name || m.property || m.itemprop || '').toLowerCase() === k);
      if (hit?.content?.trim()) return hit.content.trim();
    }
    return null;
  };

  const title = textOf(findElements(head, 'title')[0]?.inner ?? '') || null;
  const description = meta('description', 'og:description', 'twitter:description');

  // Name: explicit site name > first segment of <title> > hostname
  const hostname = new URL(base).hostname.replace(/^www\./, '');
  const name =
    meta('og:site_name', 'application-name', 'apple-mobile-web-app-title') ||
    (title ? title.split(/\s+[|\-–—:·•]\s+/)[0].trim() : null) ||
    hostname;

  // CSS: inline <style> blocks + style="" attributes + fetched stylesheets
  const inlineCss = findElements(clean, 'style').map((s) => s.inner);
  const styleAttrs = [...clean.matchAll(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map((m) =>
    `x{${decodeEntities(m[1] ?? m[2])}}`,
  );
  const allCss = [...inlineCss, ...styleAttrs, ...css].join('\n');

  const linkHrefs = links.map((l) => resolveUrl(l.href, base)).filter(Boolean);
  const anchors = findTags(clean, 'a').map((a) => resolveUrl(a.href, base)).filter(Boolean);

  const headings = ['h1', 'h2', 'h3'].flatMap((h) => findElements(clean, h).map((e) => textOf(e.inner)));
  const bodyText = textOf(
    (clean.match(/<body\b[\s\S]*<\/body>/i) || [clean])[0].replace(/<style\b[\s\S]*?<\/style>/gi, ' '),
  ).slice(0, 20000);

  return {
    url: base,
    name,
    title,
    description,
    logo: findLogo(String(html), clean, links, base),
    favicon: findFavicon(links, base),
    image: resolveUrl(meta('og:image', 'og:image:url', 'twitter:image'), base),
    colors: extractColors({ themeColor: meta('theme-color', 'msapplication-tilecolor'), css: allCss }),
    fonts: extractFonts({ css: allCss, linkHrefs }),
    tone: analyzeTone({ headings, title: title ?? '', description: description ?? '', metaKeywords: meta('keywords') ?? '', body: bodyText }),
    social: extractSocial(anchors),
    generator: GENERATOR,
  };
}

function normalizeUrl(input) {
  if (!input || typeof input !== 'string') throw new TypeError('A website URL is required.');
  const withScheme = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  const u = new URL(withScheme);
  return u.href;
}

function baseUrl(html, pageUrl) {
  const baseTag = findTags(String(html), 'base')[0];
  return resolveUrl(baseTag?.href, pageUrl) || new URL(pageUrl).href;
}

function stylesheetLinks(html, base) {
  return findTags(stripNoise(html), 'link')
    .filter((l) => /(^|\s)stylesheet(\s|$)/i.test(l.rel || '') && !/fonts\.googleapis\.com/.test(l.href || ''))
    .map((l) => resolveUrl(l.href, base))
    .filter((u) => u && !u.startsWith('data:'));
}

async function get(fetchImpl, url, timeout) {
  const res = await fetchImpl(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'text/html,text/css,*/*;q=0.8' },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout),
  });
  const text = (await res.text()).slice(0, MAX_BYTES);
  return { ok: res.ok, status: res.status, url: res.url || url, text };
}

function findFavicon(links, base) {
  const rank = (rel) =>
    /(^|\s)icon(\s|$)/.test(rel) ? 0 : /shortcut/.test(rel) ? 1 : /apple-touch-icon/.test(rel) ? 2 : /mask-icon/.test(rel) ? 3 : 9;
  const icons = links
    .map((l) => ({ rel: (l.rel || '').toLowerCase(), href: l.href }))
    .filter((l) => l.href && rank(l.rel) < 9 && !/^data:,?$/i.test(l.href.trim()))
    .sort((a, b) => rank(a.rel) - rank(b.rel));
  return resolveUrl(icons[0]?.href, base) || resolveUrl('/favicon.ico', base);
}

function findLogo(raw, html, links, base) {
  // 1. schema.org JSON-LD "logo"
  for (const s of findElements(raw.replace(/<!--[\s\S]*?-->/g, ''), 'script')) {
    if (!/ld\+json/i.test(s.attrs.type || '')) continue;
    const m = s.inner.match(/"logo"\s*:\s*(?:"([^"]+)"|{[^}]*?"url"\s*:\s*"([^"]+)")/);
    const hit = resolveUrl(m?.[1] ?? m?.[2], base);
    if (hit) return hit;
  }
  // 2. <img> that looks like a logo
  const img = findTags(html, 'img').find((i) =>
    /logo/i.test([i.class, i.id, i.alt, i.src].filter(Boolean).join(' ')),
  );
  const fromImg = resolveUrl(img?.src || img?.['data-src'], base);
  if (fromImg) return fromImg;
  // 3. apple-touch-icon as a reasonable square logo
  const touch = links.find((l) => /apple-touch-icon/i.test(l.rel || ''));
  return resolveUrl(touch?.href, base);
}
