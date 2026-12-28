#!/usr/bin/env node
// Structural checks for campsite-scoring.ultra. The maps in maps/ come from the
// same build, test/look.test.mjs compares them.
//
//   npm install
//   npm run verify
//   node tools/verify.mjs [path/to/some-overpass-response.json ...]
//
// Without arguments the transform runs against the answers in test/fixtures.
// Every check that fails is marked FAIL and makes the exit code 1.

import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import * as spec from '@maplibre/maplibre-gl-style-spec';
import { Liquid } from 'liquidjs';

let failures = 0;
const must = (ok, what) => { if (!ok) { failures++; console.log('   FAIL: ' + what); } };
const file = path.join(import.meta.dirname, '..', 'campsite-scoring.ultra');
const raw = fs.readFileSync(file, 'utf8');
const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
if(!m){ console.log('FAIL: front matter not recognised'); process.exit(1); }
const [_, head, ql] = m;
const doc = yaml.load(head);
console.log('YAML keys:', Object.keys(doc).join(', '));
const t = doc.transform, st = doc.style, pt = doc.popupTemplate;
console.log('transform %d chars, popupTemplate %d, layers %d', t.length, pt.length, st.layers.length);

// 1. Latin1 fuer btoa
const bad = [...t].filter(c=>c.charCodeAt(0)>255);
console.log('1. btoa      chars beyond Latin-1 in transform:', bad.length, bad.length?JSON.stringify(bad.slice(0,5)):'ok');
must(!bad.length, 'btoa will throw');
// 2. keine --- Folge
console.log('2. delimiter runs of 3+ hyphens in transform:', (t.match(/-{3,}/g)||[]).length);
must(!/-{3,}/.test(t), 'the front matter will be cut');
// 3. Style
const full={version:8, sources:{ultra:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},
 glyphs:'x/{fontstack}/{range}.pbf', sprite:'y', layers:st.layers.map(l=>({...l,source:'ultra'}))};
const errs = spec.validateStyleMin(full);
console.log('3. style     errors:', errs.length); errs.forEach(e=>console.log('     ', e.message));
must(!errs.length, 'invalid style');
// 4. Abfragelaenge
console.log('4. query     %d chars raw, %d URL encoded (GET limit is around 8000)', ql.trim().length, encodeURIComponent(ql.trim()).length);
must(encodeURIComponent(ql.trim()).length < 7000, 'query too long');
// 5. Transform ausfuehrbar, genau wie Ultra es laedt
const b64 = Buffer.from(t,'latin1').toString('base64');
const mod = await import('data:text/javascript;base64,'+b64);
console.log('5. module    default export is a function:', typeof mod.default === 'function');
must(typeof mod.default === 'function', 'no transform');
// 6. Against real data, if any Overpass JSON responses were given
const fixtures = path.join(import.meta.dirname, '..', 'test', 'fixtures');
const dateien = process.argv.length > 2 ? process.argv.slice(2)
  : fs.readdirSync(fixtures).filter(f => f.endsWith('.json')).map(f => path.join(fixtures, f));
{
  const o2g = (await import('osm2geojson-ultra'));
  const conv = o2g.default || o2g;
  let features = 0, camps = 0, ohneIcon = 0, fehlend = 0;
  for (const f of dateien) {
    const gj = conv(JSON.parse(fs.readFileSync(f, 'utf8')));
    const out = mod.default(gj);
    const c = out.features.filter(x => x.properties && x.properties.score != null);
    features += out.features.length;
    camps += c.length;
    ohneIcon += out.features.filter(x => x.properties && x.properties.c && !x.properties.ic).length;
    fehlend += c.filter(x => !(x.properties.col && x.properties.zk != null && x.properties.nav_lat != null)).length;
  }
  console.log('6. data      %d features, %d places, POI without icon %d, places missing a field %d',
    features, camps, ohneIcon, fehlend);
  // Every value the query asks for has a sprite, and Ultra serves only two sets
  const wanted = ql.match(/leisure\|tourism\)\$"~"\^\(([^)]*)\)/)[1].split('|');
  const icons = Object.fromEntries([...t.match(/var ICON = \{([\s\S]*?)\};/)[1].matchAll(/(\w+):\s*'([^']*)'/g)].map(x => [x[1], x[2]]));
  must(wanted.every(v => /^(maki|temaki):[\w-]+$/.test(icons[v] || '')), 'value without icon: ' + wanted.filter(v => !icons[v]));
  must(camps > 0 && !ohneIcon && !fehlend, 'incomplete features');

  // 7. Which feature reaches which layer
  const gj = conv(JSON.parse(fs.readFileSync(dateien[0], 'utf8')));
  mod.default(gj);
  new Liquid().parse(pt);          // throws on a broken card template
  const empty = [];
  console.log('7. layers    feature counts for %s', path.basename(dateien[0]));
  for (const l of st.layers) {
    if (!l.filter) { console.log('     %s (no filter)', l.id.padEnd(14)); continue; }
    const fil = spec.featureFilter(l.filter, 'layers[0].filter');
    const n = gj.features.filter(x => fil.filter({zoom:14}, {
      type: x.geometry.type === 'Point' ? 1 : (x.geometry.type.includes('Polygon') ? 3 : 2),
      properties: x.properties
    })).length;
    if (!n) empty.push(l.id);
    console.log('     %s %d', l.id.padEnd(14), n);
  }
  // the places of the fixtures carry no stars, everything else must be reached
  must(empty.every(id => /^camp-stars?$/.test(id)), 'layers without a feature: ' + empty);
}

// 8. The links in the README load this file from the main branch
const readme = fs.readFileSync(path.join(import.meta.dirname, '..', 'README.md'), 'utf8');
const FILE = 'https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/campsite-scoring.ultra';
const links = [...readme.matchAll(/https:\/\/overpass-ultra\.us\/#[^)\s"]+/g)].map(m => new URLSearchParams(m[0].split('#')[1].replaceAll('&amp;', '&')));
const wrong = links.filter(l => !l.has('run') || l.get('query') !== 'url:' + FILE || !/^\d+(\.\d+)?\/-?\d+(\.\d+)?\/-?\d+(\.\d+)?$/.test(l.get('m'))).length;
console.log('8. links     %d in README.md, %d wrong', links.length, wrong);
must(links.some(l => l.has('map')) && links.some(l => !l.has('map')) && !wrong, 'README links must load the file from main, see tools/make-link.mjs');

console.log(failures ? failures + ' check(s) failed' : 'all checks passed');
process.exit(failures ? 1 : 0);
