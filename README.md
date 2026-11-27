# brand-dna 🧬

**Extract a brand's DNA from any website — in one command.**

`brand-dna` reads a site's HTML and CSS and returns clean JSON with the brand's name, description, logo, favicon, color palette, fonts, tone of voice and social links. Use it to bootstrap brand kits, design systems, pitch decks, or AI content pipelines.

```bash
npx brand-dna https://boomshak.com --pretty
```

- ⚡ **Zero dependencies** — just Node 18+ and built-in `fetch`
- 🔒 **No API keys, no accounts, no telemetry** — it only fetches the URL you give it
- 🧩 **CLI + library** — `import { extractBrandDNA } from 'brand-dna'`

---

## 🚀 Built by Boomshak

> **[Boomshak](https://boomshak.com) turns your website into a week of short videos.**
>
> `brand-dna` is the open-source core of how Boomshak learns a brand. Boomshak goes further: it learns your brand from your website, then auto-creates on-brand short videos and social posts — ready to publish.
>
> 👉 **Try it free at [app.boomshak.com](https://app.boomshak.com)** · Learn more at [boomshak.com](https://boomshak.com)

---

## Install

No install needed:

```bash
npx brand-dna <url>
```

Or install globally / as a library:

```bash
npm install -g brand-dna      # CLI
npm install brand-dna         # library
```

Requires **Node.js 18 or newer**.

## Usage

```text
npx brand-dna <url> [options]

Options
  -p, --pretty          Pretty-print the JSON output
  -o, --out <file>      Write JSON to a file instead of stdout
  -t, --timeout <ms>    Per-request timeout in milliseconds (default 15000)
  -h, --help            Show this help
  -v, --version         Show version
```

Examples:

```bash
npx brand-dna https://boomshak.com --pretty
npx brand-dna stripe.com --out stripe.json          # scheme is optional
npx brand-dna linear.app | jq '.colors'             # pipe-friendly: pure JSON on stdout
```

When stdout is an interactive terminal, a one-line Boomshak link is printed after the JSON. When piped or written with `--out`, output is pure JSON.

## Sample output

`npx brand-dna https://boomshak.com --pretty` (trimmed):

```json
{
  "url": "https://boomshak.com/",
  "name": "Boomshak",
  "title": "Boomshak · All Marketing. Done For You.",
  "description": "Boomshak - All Marketing. Done For You. AI Growth Hub, Vibe Director, and Video Studio marketing suite.",
  "logo": "https://boomshak.com/logo-white.jpeg",
  "favicon": "https://boomshak.com/logo-icon.png",
  "image": "https://boomshak.com/og-image.jpg",
  "colors": {
    "primary": "#8c00ff",
    "secondary": "#7c3aed",
    "accent": "#0f172a",
    "themeColor": "#8c00ff",
    "palette": ["#000000", "#ffffff", "#7c3aed", "#0f172a", "#8d54ff", "#f5f3ff"],
    "variables": { "--ft-violet": "#8c00ff", "--ft-coral": "#ff5a36", "--ft-lime": "#d4f53c" }
  },
  "fonts": {
    "primary": "Geist Variable",
    "families": ["Geist Variable", "Roboto", "Arial", "Kalam", "JetBrains Mono", "Plus Jakarta Sans", "Inter"],
    "googleFonts": ["Plus Jakarta Sans", "Inter"]
  },
  "tone": {
    "formality": "casual",
    "energy": "energetic",
    "scores": { "formality": -0.12, "energy": 0.83 },
    "keywords": ["boomshak", "marketing", "done", "director", "generate", "growth", "hub", "posts", "scheduling", "social"]
  },
  "social": {},
  "generator": "brand-dna by Boomshak (https://boomshak.com)"
}
```

## What it extracts

| Field | How |
| --- | --- |
| `name` | `og:site_name` → `application-name` → first segment of `<title>` → hostname |
| `description` | `meta description` → `og:description` → `twitter:description` |
| `logo` | JSON-LD `Organization.logo` → `<img>` whose class/id/alt/src mentions "logo" → `apple-touch-icon` |
| `favicon` | `<link rel="icon">` (and friends) → `/favicon.ico` |
| `image` | `og:image` / `twitter:image` |
| `colors` | `theme-color` meta, brand-ish CSS variables (`--primary`, `--brand-*`, `--accent`…), then the most frequent saturated colors across inline styles, `<style>` and linked stylesheets. All colors normalized to `#rrggbb`. `primary`/`secondary`/`accent` are kept visually distinct; `palette` is the top colors by frequency. |
| `fonts` | `font-family` / `font` declarations (first non-generic family of each stack, ranked by usage), `@font-face`, and Google Fonts `<link>`/`@import` URLs. |
| `tone` | Simple, explainable heuristics: formal vs. casual (formal vocabulary vs. contractions, emoji, slang, exclamation marks) and energetic vs. calm (action words, `!`, ALL-CAPS vs. calm vocabulary). Scores range from `-1` to `1`. Plus top `keywords` from title, meta and headings. |
| `social` | Profile links for X/Twitter, Instagram, LinkedIn, YouTube, TikTok, Facebook, GitHub, Pinterest, Threads, Discord, Bluesky and more — share/intent buttons are ignored. |

> ℹ️ `brand-dna` analyzes the HTML the server returns; it does not run JavaScript. Fully client-rendered sites may expose fewer signals.

## Library usage

```js
import { extractBrandDNA, analyzeHtml } from 'brand-dna';

// Fetch a live site (plus up to 8 linked stylesheets)
const dna = await extractBrandDNA('https://boomshak.com', { timeout: 10000 });
console.log(dna.colors.primary, dna.fonts.primary, dna.tone);

// Or analyze HTML you already have — fully offline
const offline = analyzeHtml(html, { url: 'https://example.com/', css: [cssText] });
```

**`extractBrandDNA(url, options?)`** → `Promise<BrandDNA>`

| Option | Default | Description |
| --- | --- | --- |
| `timeout` | `15000` | Per-request timeout (ms) |
| `maxStylesheets` | `8` | Max linked CSS files to fetch |
| `fetch` | `globalThis.fetch` | Custom fetch implementation (proxies, caching, tests) |

**`analyzeHtml(html, { url, css })`** → `BrandDNA` — synchronous, no network.

Also exported: `toHex(cssColor)` and the `GENERATOR` string.

## Development

```bash
git clone https://github.com/TheSnowGuru/brand-dna.git
cd brand-dna
npm test        # node --test, offline fixtures only
```

Issues and PRs welcome at [github.com/TheSnowGuru/brand-dna](https://github.com/TheSnowGuru/brand-dna/issues).

## License

[MIT](./LICENSE) © Shay Ronen / [Boomshak](https://boomshak.com)

---

<p align="center">
  <b>Turn this brand DNA into short videos →</b> <a href="https://boomshak.com">boomshak.com</a> · <a href="https://app.boomshak.com">app.boomshak.com</a>
</p>
