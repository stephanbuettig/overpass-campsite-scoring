// The start page index.html: every link it can build leads to a map that exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pictures } from '../src/build.mjs';
import { rules } from '../src/graphics.mjs';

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

const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'), base = fs.readFileSync(path.join(ROOT, 'src', 'base.ultra'), 'utf8');
test('README: pictures are up to date and follow the rules', () => {
  for (const [f, text] of Object.entries(pictures(base))) assert.equal(fs.readFileSync(path.join(ROOT, f), 'utf8'), text, f + ', run "npm run build"');
  const other = pictures(base.replace('ver: { max: 25, rings: [[150', 'ver: { max: 25, rings: [[175'))['images/distances.svg'];
  assert.ok(other.includes('>175 m<') && !pictures(base)['images/distances.svg'].includes('>175 m<'));
});
test('README: the table names the same numbers as the rules', () => {
  const rows = readme.split('\n').filter(l => /^\| (Sanitary|Food supply|Eating out|Attractions) /.test(l));
  assert.equal(rows.length, 4);
  rules(base).forEach((r, i) => assert.ok(rows[i].includes(`| ${r.max} | ${r.rings.map(x => x[0] + ' m').join(' | ')} |`), rows[i]));
});
test('README: every language button leads to the start page in that language', () => {
  const l = [...readme.matchAll(/github\.io\/overpass-campsite-scoring\/\?lang=(\w\w)"/g)].map(x => x[1]);
  assert.deepEqual([...new Set(l)].sort(), [...LANGS].sort());
  for (const [, f] of readme.matchAll(/(?:src="|\]\()((?:images|assets)\/[^")]+)/g)) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});
