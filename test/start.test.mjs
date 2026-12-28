// The start page index.html: every link it can build leads to a map that exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const { MAPS, REGIONS, LANGS, T, MODES } = new Function(page.match(/<script>([\s\S]*?)const \$ =/)[1] + 'return { MAPS, REGIONS, LANGS, T, MODES };')();

test('start page: every mode and language has a map', () => {
  assert.equal(MAPS, 'https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/maps/');
  for (const m of MODES) for (const l of LANGS) assert.ok(fs.existsSync(path.join(ROOT, 'maps', `${m}-${l}.ultra`)), `${m}-${l}`);
});
test('start page: every language is complete', () => {
  const keys = Object.keys(T.en);
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(T[l]), keys, l);
    assert.equal(T[l].modes.length, MODES.length, l);
    assert.ok(keys.every(k => T[l][k].length), l);
  }
  for (const [, k] of page.matchAll(/data-t="(\w+)"/g)) assert.ok(keys.includes(k), k);
  for (const r of REGIONS) { assert.match(r[0], /^[\d.]+\/-?[\d.]+\/-?[\d.]+$/); assert.equal(r.length, 1 + LANGS.length); }
});
test('start page: files exist, nothing is loaded from elsewhere', () => {
  for (const [, f] of page.matchAll(/(?:src|<link[^>]*href)="([^"]+)"|url\(([^)]+)\)/g)) if (f) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  assert.ok(fs.existsSync(path.join(ROOT, page.match(/url\(([^)]+)\)/)[1])));
  assert.ok(!/<script[^>]+src=|<link[^>]+href="https?:|fetch\(/.test(page));
});
