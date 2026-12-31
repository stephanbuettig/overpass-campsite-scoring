// The look and the merging of duplicates: one place, one bubble. The duplicate
// cases also run against src/base.ultra, which does not solve them.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { load, places } from '../tools/load.mjs';
import { BASE, MAIN, build } from '../src/build.mjs';

const ROOT = path.join(import.meta.dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const map = await load(), base = await load(fs.readFileSync(BASE, 'utf8'));
let id = 0;
const M = 1 / 111320;
const box = (x, y, w, h, tags) => { const X = v => 10 + v * M, Y = v => v * M; id++;
  const geometry = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]].map(([a, b]) => ({ lon: X(a), lat: Y(b) }));
  return { type: 'way', id, nodes: geometry.map((_, i) => id * 100 + (i % 4)), geometry, tags: { tourism: 'camp_site', ...tags } }; };
const dot = (x, y, tags) => ({ type: 'node', id: ++id, lon: 10 + x * M, lat: y * M, tags: { tourism: 'camp_site', ...tags } });
const answer = elements => ({ version: 0.6, elements });
const count = (m, els) => new Set(places(m.score(answer(els))).map(q => q['@type'] + q['@id'])).size;

const same = {
  'area in area with another name (Küstencamp)': [box(0, 0, 300, 300, { name: 'Küstencamp 23' }), box(200, 100, 60, 80, { name: 'Küstencamp Nonnevitz', tourism: 'caravan_site' })],
  'area in area without a name': [box(0, 0, 300, 300, { name: 'Camp Klint' }), box(50, 50, 60, 60, {})],
  'same name, areas side by side': [box(0, 0, 200, 200, { name: 'Dat Stranddörp' }), box(230, 0, 100, 200, { name: 'Dat Stranddörp' })],
  'same name, point next to the area': [box(0, 0, 200, 200, { name: 'Kalvehave Havn' }), dot(220, 100, { name: 'Kalvehave havn' })],
  'point in area with a related name (reception)': [box(0, 0, 200, 200, { name: 'Apelvikens Camping' }), dot(100, 100, { name: 'Destination Apelviken', tourism: 'caravan_site' })],
};
const apart = {
  'foreign name in the area': [box(0, 0, 200, 200, { name: 'Seeblick Camping' }), dot(100, 100, { name: 'Marina Glowe', tourism: 'caravan_site' })],
  'generic name next door': [dot(0, 0, { name: 'Shelterplads' }), dot(200, 0, { name: 'Shelterplads' })],
  'same name, 2 km away': [box(0, 0, 200, 200, { name: 'Als Camping' }), box(2200, 0, 200, 200, { name: 'Als Camping' })],
  'a restricted part keeps its marker': [box(0, 0, 300, 300, { name: 'Camp Klint' }), box(50, 50, 60, 60, { name: 'Camp Klint', access: 'private' })],
  'open place on private ground': [box(0, 0, 300, 300, { name: 'Caravan Club Olofsbo', access: 'private' }), dot(50, 50, { name: 'Olofsbo Camping' })],
};
for (const [n, els] of Object.entries(same)) test(n, () => { assert.equal(count(base, els), 2, 'counter check'); assert.equal(count(map, els), 1); });
for (const [n, els] of Object.entries(apart)) test('apart: ' + n, () => assert.equal(count(map, els), 2));

test('the facts of the part survive, every bubble exists once', () => {
  const p = places(map.score({ version: 0.6, elements: [box(0, 0, 300, 300, { name: 'Küstencamp 23' }), box(200, 100, 60, 80, { name: 'Küstencamp Nonnevitz', tourism: 'caravan_site', website: 'https://example.org', shower: 'yes' })] }));
  assert.equal(p.filter(q => q.pt).length, 1);
  assert.equal(p[0].name, 'Küstencamp 23'); assert.equal(p[0].website, 'https://example.org'); assert.equal(p[0].a_sh, 'yes');
});

// Every pair of categories stays apart (Machado 2009, distance in OKLab times
// 100, a pair is safe from 8).
const colours = [...map.doc.transform.match(/var HUE = \{[^}]*\}/)[0].matchAll(/#\w{6}/g)].map(m => m[0]);
const lin = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const mul = (m, v) => m.map(r => r.reduce((s, x, i) => s + x * v[i], 0));
const oklab = v => mul([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]],
  mul([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], v.map(x => Math.min(1, Math.max(0, x)))).map(Math.cbrt));
const VISION = { normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]] };
test('categories stay apart with every colour vision deficiency', () => {
  const f = colours; assert.equal(f.length, 4);
  const min = c => Math.min(...Object.values(VISION).flatMap(m => c.flatMap((a, i) => c.slice(i + 1).map(b => 100 * Math.hypot(...oklab(mul(m, lin(a))).map((x, k) => x - oklab(mul(m, lin(b)))[k]))))));
  assert.ok(min(['#734a08', '#ac39ac', '#C77400', '#0d7a52']) < 9, 'counter check with the colours of v3.1');
  assert.ok(min(f) >= 12, String(min(f)));
  // The same goes for the petrol centre of the bubble.
  const centre = c => Math.min(...['#2A6675', '#3C7F8E'].flatMap(m => c.map(x => min([x, m]))));
  assert.ok(centre(['#00566A']) < 8, 'counter check with petrol for sanitary');
  assert.ok(centre(f) >= 8, String(centre(f)));
  // Softer than the original set.
  f.forEach((c, i) => assert.ok(oklab(lin(c))[0] > oklab(lin(['#BD1F01', '#832DB6', '#3F90DA', '#E76300'][i]))[0], c));
});
test('the star count lies behind the ring, its text is free, the centre is petrol', () => {
  const p = places(map.score({ version: 0.6, elements: [box(0, 0, 300, 300, { name: 'Sternplatz', stars: '4' })] })).find(q => q.pt);
  const s = decodeURIComponent(p.img), y = +s.match(/y="([\d.]+)"[^>]*font-size="12.5"/)[1];
  assert.ok(s.indexOf('<rect') > 0 && s.indexOf('<rect') < s.indexOf('<circle r="25"'));
  assert.ok(y - 0.73 * 12.5 > 25, 'the digit starts below the ring');
  assert.match(s, /<circle r="15.5" fill="#(2A6675|3C7F8E|86B9C2|A9CED5|C9E0E4)"/);
});

const files = build();
test('the built maps are up to date, run "npm run build"', () => {
  for (const [name, text] of Object.entries(files)) assert.ok(fs.existsSync(path.join(ROOT, name)) && read(name) === text, name);
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'maps')).map(f => 'maps/' + f).sort(), Object.keys(files).filter(f => f !== MAIN).sort());
});
test('every link from map to map leads to a file that exists', () => {
  let n = 0;
  for (const [name, text] of Object.entries(files))
    for (const [, f] of text.matchAll(/overpass-campsite-scoring\/main\/([^"&]+\.ultra)"/g))
      for (const l of f.includes('{{L}}') ? ['de', 'en', 'fr', 'es', 'it'] : ['']) { n++; assert.ok(files[f.replace('{{L}}', l)], `${name}: ${f}`); }
  assert.ok(n > 24);
});
test('no link opens a map view without a place, it would jump to the start area', () => {
  let n = 0;
  for (const [name, text] of Object.entries(files))
    for (const [, hash] of text.matchAll(/overpass-ultra\.us\/#([^"]*?)query=url:/g)) {
      n++;
      assert.ok(!/(^|&(amp;)?)map(&|$)/.test(hash) || /&(amp;)?m=/.test(hash), `${name}: ${hash}`);
    }
  assert.ok(n > 24);
});
test('the link to another mode or language keeps area and zoom', async () => {
  const m = await load(files[MAIN]), view = { type: 'view', id: 1, geometry: { type: 'Point', coordinates: [13.292001234, 54.671] }, tags: { zoom: '12.604' } };
  assert.match(m.query, /make view ::geom=pt\(\{\{lat\}\},\{\{lng\}\}\),zoom="\{\{zoom\}\}";\s*out geom;$/);
  const links = p => [...m.card(p).matchAll(/overpass-ultra\.us\/#map&amp;m=([^&]+)&amp;/g)].map(x => x[1]);
  const withView = m.score(answer([dot(0, 0, { name: 'A' }), view]));
  assert.equal(withView.features.filter(f => f.properties['@type'] === 'view').length, 0, 'the view is not drawn');
  const a = links(places(withView)[0]);
  assert.ok(a.length > 3 && a.every(x => x === '12.6/54.671/13.292'), a.join(' '));
  // an answer without the view falls back to the place
  assert.ok(links(places(m.score(answer([dot(0, 0, { name: 'A' })])))[0]).every(x => x === '13/0/10'));
});
const panelOf = text => text.slice(text.indexOf('type: HTMLControl'), text.indexOf('type: NavigationControl'));
test('reloading sends to the page itself and so keeps the visible area in the full map', () => {
  for (const [name, text] of Object.entries(files)) {
    // an empty action keeps "#map&m=…", any address in it would drop that part
    assert.match(panelOf(text), /<form action="" method="get"><button class="re">/, name);
    assert.ok(!/class="re"[^>]*href/.test(panelOf(text)), name);
  }
});
test('the panel offers the other modes and says that they open the editor view', () => {
  for (const [name, text] of Object.entries(files)) {
    const panel = panelOf(text), own = name.match(/(motorhome|family|no-car)/)?.[1] || 'balanced';
    for (const [l, w] of [['de', 'Mit Skript'], ['en', 'With script view'], ['fr', 'Avec le script'], ['es', 'Con el script'], ['it', 'Con lo script']]) {
      assert.ok(panel.includes(w), `${name}: ${w}`);
      for (const m of ['balanced', 'motorhome', 'family', 'no-car'])
        assert.equal(panel.includes(`href="https://overpass-ultra.us/#run&amp;query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/maps/${m}-${l}.ultra"`), m !== own, `${name}: ${m}-${l}`);
    }
    for (const w of ['Ganze Karte neu laden', 'Reload the whole map', 'Recharger la carte', 'Recargar el mapa', 'Ricarica la mappa'])
      assert.ok(panel.includes(`<b>${w}</b>`) && text.includes(`T_whole = '${w}'`), `${name}: ${w}`);
  }
});
test('on phones nothing in the card wraps or moves with the language', () => {
  for (const [name, text] of Object.entries(files)) {
    const phone = text.slice(text.indexOf('@media(max-width:580px)'));
    // name, languages, contact and buttons stay on one line
    assert.match(phone, /\.pick\{display:flex\}/, name);
    assert.match(phone, /\.info>span\{[^}]*white-space:nowrap/, name);
    assert.match(phone, /\.card \.go\{flex:1 1 38%\}\.card \.all\{flex:1 1 55%\}/, name);
    assert.ok(text.includes('.info a{white-space:nowrap}'), name);
    // a link that only some languages show must come after the route button
    assert.ok(text.indexOf('{{T_keep}}') > text.indexOf('<div class="info">', text.indexOf('class="tabs"')), name);
  }
});
test('pointing shows a preview, a click the full card, touch the full card at once', () => {
  for (const [name, text] of Object.entries(files)) {
    // everything about the preview is limited to devices that can hover
    const i = text.indexOf('@media(hover:hover){@keyframes room'), hover = text.slice(i, text.indexOf('\n.r:focus-visible', i));
    assert.ok(i > 0, name);
    for (const s of ['.acts', '.info', '.grid', '.chips']) assert.equal(hover.includes(`:not(:has(.full:checked)) .tabs~${s}`), s === '.acts' || s === '.info', `${name}: ${s}`);
    // points per category side by side, the nearest hit only after the click
    assert.match(hover, /\.grid\{grid-template-columns:repeat\(4,auto\)/, name);
    assert.ok(hover.includes(':not(:has(.full:checked)) .d{display:none}'), name);
    // MapLibre measures once, so the full height is reserved when the card opens
    assert.ok(hover.includes('from{min-height:300px}') && hover.includes('animation:room'), name);
    assert.ok(text.includes('class="r full" type="checkbox" id="f-{{K}}"') && text.includes('class="tap" for="f-{{K}}"'), name);
  }
});
test('card, panel and buttons leave room for each other', () => {
  for (const [name, text] of Object.entries(files)) {
    // MapLibre puts the card beside a point: up to 1.5 times its width is needed
    assert.ok(text.includes('width:min(366px,calc(66vw - 20px))'), name);
    // ... and below a point as deep as its own height
    assert.ok(text.includes('max-height:max(170px,calc(50dvh - 29px))!important'), name);
    assert.ok(!text.includes('position: top-right') && text.split('position: bottom-right').length === 4, name);
  }
});
test('the credits start folded, OpenStreetMap stays readable, nothing is lost', () => {
  for (const [name, text] of Object.entries(files)) {
    assert.ok(text.includes('attributionControl: false'), `${name}: the built-in line starts open`);
    const c = text.match(/<div class="maplibregl-ctrl c">.*?<\/details>/s)?.[0] || '';
    assert.match(c, /<details><summary[^>]*>© OpenStreetMap /, name);
    for (const w of ['openstreetmap.org/copyright', 'openfreemap.org', 'openmaptiles.org', 'maplibre.org', `#query=url:https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/${name}"`]) assert.ok(c.includes(w), `${name}: ${w}`);
  }
});
test('nothing in the card lies above the close button', () => {
  // without a stacking context of its own, a z-index in the card beats the button
  for (const [name, text] of Object.entries(files)) assert.match(text, /:host\{[^}]*position:relative;z-index:0;/, name);
});
test('the star badge ends above the modes and the card shows no scroll bar', () => {
  for (const [name, text] of Object.entries(files)) {
    // the badge reaches the lower edge of its drawing, a negative margin would push it into the row below
    const m = [...text.matchAll(/\.head svg\{[^}]*margin:([^}]*)\}/g)].map(x => x[1].split(' '));
    assert.ok(m.length === 2 && m.every(x => x.length === 4 && x[2] === '0'), name);
    assert.ok(text.includes('scrollbar-width:none') && !text.includes('scrollbar-width:thin'), name);
  }
});
test('every map loads, a fixed language wins over the browser, the mode rules the bubble', async () => {
  const scene = () => answer([dot(0, 0, { name: 'A' }), { type: 'node', id: 900001, lon: 10, lat: 0, tags: { leisure: 'playground' } }]);
  const maxima = { balanced: 45, motorhome: 50, family: 38, 'no-car': 35 }, seen = new Set();
  for (const [name, text] of Object.entries(files)) {
    const m = await load(text), p = places(m.score(scene()))[0], [, mode, lang] = name.match(/^maps\/(balanced|motorhome|family|no-car)(?:-(\w\w))?\.ultra$/) || [, 'balanced'];
    if (lang) assert.equal(p.lg, lang, name);
    assert.equal(p.score, p['s' + Object.keys(maxima).indexOf(mode)], name);
    assert.ok(m.card(p).includes('</b>/' + maxima[mode]), name);
    seen.add(p.score);
  }
  assert.ok(seen.size > 1);
});
