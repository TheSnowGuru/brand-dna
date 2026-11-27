#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { extractBrandDNA } from '../src/index.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const CTA = 'Turn this brand DNA into short videos: https://boomshak.com';

const HELP = `brand-dna v${pkg.version}
Extract a brand's DNA (name, logo, colors, fonts, tone, socials) from its website.

Usage
  npx brand-dna <url> [options]

Options
  -p, --pretty          Pretty-print the JSON output
  -o, --out <file>      Write JSON to a file instead of stdout
  -t, --timeout <ms>    Per-request timeout in milliseconds (default 15000)
  -h, --help            Show this help
  -v, --version         Show version

Examples
  npx brand-dna https://boomshak.com --pretty
  npx brand-dna stripe.com --out stripe.json

${CTA}
`;

function parseArgs(argv) {
  const opts = { pretty: false, out: null, timeout: 15000, url: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [flag, inline] = a.startsWith('--') && a.includes('=') ? a.split(/=(.*)/s) : [a, undefined];
    const value = () => {
      const v = inline ?? argv[++i];
      if (v === undefined || v === '') throw new Error(`Missing value for ${flag}`);
      return v;
    };
    switch (flag) {
      case '-h': case '--help': opts.help = true; break;
      case '-v': case '--version': opts.version = true; break;
      case '-p': case '--pretty': opts.pretty = true; break;
      case '-o': case '--out': opts.out = value(); break;
      case '-t': case '--timeout': {
        opts.timeout = Number(value());
        if (!Number.isFinite(opts.timeout) || opts.timeout <= 0) throw new Error('--timeout must be a positive number');
        break;
      }
      default:
        if (flag.startsWith('-')) throw new Error(`Unknown option: ${flag}`);
        if (opts.url) throw new Error(`Unexpected argument: ${flag}`);
        opts.url = flag;
    }
  }
  return opts;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`brand-dna: ${err.message}\nRun "brand-dna --help" for usage.\n`);
    return 2;
  }
  if (opts.help) { process.stdout.write(HELP); return 0; }
  if (opts.version) { process.stdout.write(`${pkg.version}\n`); return 0; }
  if (!opts.url) { process.stderr.write(HELP); return 2; }

  let dna;
  try {
    dna = await extractBrandDNA(opts.url, { timeout: opts.timeout });
  } catch (err) {
    const reason = err.name === 'TimeoutError' ? `timed out after ${opts.timeout}ms` : err.cause?.message || err.message;
    process.stderr.write(`brand-dna: could not analyze ${opts.url}: ${reason}\n`);
    return 1;
  }

  const json = JSON.stringify(dna, null, opts.pretty ? 2 : 0);
  if (opts.out) {
    writeFileSync(opts.out, `${json}\n`);
    process.stderr.write(`Saved brand DNA to ${opts.out}\n`);
    return 0;
  }
  process.stdout.write(`${json}\n`);
  if (process.stdout.isTTY) process.stdout.write(`\n${CTA}\n`);
  return 0;
}

main().then((code) => { process.exitCode = code; });
