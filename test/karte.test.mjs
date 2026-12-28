// The test page in karte/. It reads maps/*.ultra, so rules and look are tested there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { TEXT, MODES, LANGS } from '../src/karte/text.mjs';
const root = path.join(import.meta.dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const app = read('src/karte/app.mjs');

test('page: built files are up to date', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'karte-'));
  try {
    execFileSync('node', [path.join(root, 'src/karte/build.mjs'), tmp]);
    const list = d => fs.readdirSync(d, { recursive: true }).filter(f => fs.statSync(path.join(d, f)).isFile()).sort();
    assert.deepEqual(list(path.join(root, 'karte')), list(tmp));
    for (const f of list(tmp)) assert.ok(fs.readFileSync(path.join(root, 'karte', f)).equals(fs.readFileSync(path.join(tmp, f))), f);
  } finally { fs.rmSync(tmp, { recursive: true }); }
});
test('page: every mode and language has a map and all texts', () => {
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(TEXT[l]), Object.keys(TEXT.en), l);
    assert.equal(TEXT[l].modes.length, MODES.length, l);
    for (const m of MODES) assert.ok(fs.existsSync(path.join(root, `maps/${m}-${l}.ultra`)), m + l);
  }
});
test('page: only servers that allow websites', () => {
  assert.ok(!/openstreetmap\.fr/.test(app));
  assert.deepEqual([...app.matchAll(/https:\/\/([^/']+)\/api\/interpreter/g)].map(m => m[1]), ['overpass.private.coffee', 'overpass-api.de']);
});
test('page: every icon of the map is in the sprites', () => {
  for (const [, set, icon] of read('campsite-scoring.ultra').matchAll(/\b(maki|temaki):([a-z0-9_-]+)/g))
    for (const r of ['', '@2x']) assert.ok(JSON.parse(read(`karte/sprites/${set}${r}.json`))[icon], `${set}:${icon}${r}`);
});
test('page: text from OpenStreetMap is cleaned before it is shown', () => {
  const set = [...app.matchAll(/innerHTML = (.{0,45})/g)].map(m => m[1]);
  assert.equal(set.filter(s => /^(`<div><div>\$\{)?DOMPurify\.sanitize\(/.test(s)).length, 2);
  // everything else is an icon or a text of the page itself
  for (const s of set) assert.match(s, /^(`<div><div>\$\{)?DOMPurify\.sanitize\(|^icon\(|^\(far \? '' : icon\(/);
});
test('page: the close button is easy to hit and help and language share a chip', () => {
  const page = read('src/karte/index.html');
  assert.match(page, /#shut\{[^}]*width:30px;height:30px\}#shut::after\{content:"";position:absolute;inset:-7px\}/);
  assert.ok(!/data-design|design=/.test(page + app));
  assert.match(page, /<div id="tools"><button id="help"[^>]*><\/button><label id="pick">/);
  // the number of stars hangs at the lower edge of the picture, so it must not reach below the head
  assert.match(app, /\.head svg\{margin:0 0 0 -4px!important\}/);
});
