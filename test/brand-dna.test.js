import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyzeHtml, extractBrandDNA, toHex, GENERATOR } from '../src/index.js';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

/** Offline fetch stub serving local fixtures. */
function fakeFetch(routes) {
  return async (url) => {
    const body = routes[url];
    return {
      ok: body !== undefined,
      status: body !== undefined ? 200 : 404,
      url,
      text: async () => body ?? '',
    };
  };
}

test('toHex normalizes common CSS color formats', () => {
  assert.equal(toHex('#FFF'), '#ffffff');
  assert.equal(toHex('#ff336680'), '#ff3366');
  assert.equal(toHex('rgb(20, 40, 200)'), '#1428c8');
  assert.equal(toHex('rgba(20 40 200 / 50%)'), '#1428c8');
  assert.equal(toHex('hsl(0, 100%, 50%)'), '#ff0000');
  assert.equal(toHex('navy'), '#000080');
  assert.equal(toHex('transparent'), null);
  assert.equal(toHex('rgba(0,0,0,0)'), null);
});

test('extractBrandDNA fetches page + linked CSS and extracts everything', async () => {
  const fetch = fakeFetch({
    'https://rocketly.io/': fixture('energetic.html'),
    'https://rocketly.io/css/main.css': fixture('main.css'),
  });
  const dna = await extractBrandDNA('rocketly.io', { fetch });

  assert.equal(dna.name, 'Rocketly');
  assert.equal(dna.title, 'Rocketly — Launch faster, grow now!');
  assert.match(dna.description, /^Supercharge your launch/);
  assert.equal(dna.logo, 'https://cdn.rocketly.io/logo.png');
  assert.equal(dna.favicon, 'https://rocketly.io/favicon.svg');
  assert.equal(dna.image, 'https://rocketly.io/img/og.png');
  assert.equal(dna.generator, GENERATOR);

  // Colors: theme-color first, then brand variables / frequent CSS colors
  assert.equal(dna.colors.primary, '#ff3366');
  assert.equal(dna.colors.secondary, '#1428c8');
  assert.equal(dna.colors.accent, '#ffcc00');
  assert.equal(dna.colors.variables['--brand-primary'], '#ff3366');
  assert.ok(dna.colors.palette.includes('#ffcc00'), 'external CSS colors are counted');

  // Fonts
  assert.equal(dna.fonts.primary, 'Poppins');
  assert.deepEqual(dna.fonts.googleFonts, ['Poppins', 'Space Grotesk']);
  assert.ok(dna.fonts.families.includes('Space Grotesk'));
  assert.ok(dna.fonts.families.includes('RocketIcons'));
  assert.ok(dna.fonts.families.includes('JetBrains Mono'), 'var() fallbacks are unwrapped');
  assert.ok(dna.fonts.families.every((f) => !/[()!]/.test(f)));

  // Tone
  assert.equal(dna.tone.energy, 'energetic');
  assert.equal(dna.tone.formality, 'casual');
  assert.ok(dna.tone.keywords.includes('launch'));

  // Social: profiles kept, share links dropped
  assert.deepEqual(dna.social, {
    twitter: 'https://twitter.com/rocketly',
    instagram: 'https://www.instagram.com/rocketly/',
    linkedin: 'https://www.linkedin.com/company/rocketly',
    youtube: 'https://www.youtube.com/@rocketly',
  });
});

test('formal site: title-derived name, hsl colors, font shorthand, formal tone', () => {
  const dna = analyzeHtml(fixture('formal.html'), { url: 'https://harborstone.com/about/' });
  assert.equal(dna.name, 'Harbor & Stone Advisory');
  assert.equal(dna.favicon, 'https://harborstone.com/about/favicon.ico');
  assert.equal(dna.logo, null);
  assert.equal(dna.colors.primary, '#1a4066');
  assert.equal(dna.colors.secondary, '#b08d57');
  assert.equal(dna.fonts.primary, 'Georgia');
  assert.equal(dna.tone.formality, 'formal');
  assert.ok(dna.tone.keywords.includes('strategic'));
  assert.deepEqual(Object.keys(dna.social), ['linkedin']);
});

test('minimal calm page falls back gracefully', () => {
  const dna = analyzeHtml(fixture('calm.html'), { url: 'https://willow.tea/' });
  assert.equal(dna.name, 'Willow Tea');
  assert.equal(dna.favicon, 'https://willow.tea/favicon.ico');
  assert.equal(dna.colors.primary, null);
  assert.deepEqual(dna.colors.palette, []);
  assert.equal(dna.fonts.primary, null);
  assert.equal(dna.tone.energy, 'calm');
  assert.deepEqual(dna.social, {});
});

test('extractBrandDNA rejects on HTTP errors', async () => {
  await assert.rejects(extractBrandDNA('https://missing.test/', { fetch: fakeFetch({}) }), /HTTP 404/);
});
