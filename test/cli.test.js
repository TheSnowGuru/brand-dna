import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const bin = new URL('../bin/brand-dna.js', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('--version prints package version', () => {
  assert.equal(execFileSync('node', [bin, '--version'], { encoding: 'utf8' }).trim(), pkg.version);
});

test('--help mentions usage and Boomshak', () => {
  const out = execFileSync('node', [bin, '--help'], { encoding: 'utf8' });
  assert.match(out, /Usage/);
  assert.match(out, /--pretty/);
  assert.match(out, /https:\/\/boomshak\.com/);
});

test('unknown flags exit with code 2', () => {
  const r = spawnSync('node', [bin, '--nope'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Unknown option/);
});
