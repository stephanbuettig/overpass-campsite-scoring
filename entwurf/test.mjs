// Dubletten: ein Platz, eine Bewertung. Aufruf: node --test entwurf/test.mjs
// Jeder Fall laeuft auch gegen die oeffentliche Karte, die ihn noch nicht loest.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, places } from '../tools/load.mjs';

const neu = await load(fs.readFileSync(new URL('karte-ausgewogen.ultra', import.meta.url), 'utf8'));
const alt = await load();
let id = 0;
const M = 1 / 111320;
const box = (x, y, w, h, tags) => { const X = v => 10 + v * M, Y = v => v * M; id++;
  const geometry = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]].map(([a, b]) => ({ lon: X(a), lat: Y(b) }));
  return { type: 'way', id, nodes: geometry.map((_, i) => id * 100 + (i % 4)), geometry, tags: { tourism: 'camp_site', ...tags } }; };
const dot = (x, y, tags) => ({ type: 'node', id: ++id, lon: 10 + x * M, lat: y * M, tags: { tourism: 'camp_site', ...tags } });
const count = (map, els) => { const p = places(map.score({ version: 0.6, elements: els })); return new Set(p.map(q => q['@type'] + q['@id'])).size; };

const same = {
  'Flaeche in Flaeche mit anderem Namen (Kuestencamp)': [box(0, 0, 300, 300, { name: 'Küstencamp 23' }), box(200, 100, 60, 80, { name: 'Küstencamp Nonnevitz', tourism: 'caravan_site' })],
  'Flaeche in Flaeche ohne Namen': [box(0, 0, 300, 300, { name: 'Camp Klint' }), box(50, 50, 60, 60, {})],
  'gleicher Name, Flaechen nebeneinander': [box(0, 0, 200, 200, { name: 'Dat Stranddörp' }), box(230, 0, 100, 200, { name: 'Dat Stranddörp' })],
  'gleicher Name, Punkt neben der Flaeche': [box(0, 0, 200, 200, { name: 'Kalvehave Havn' }), dot(220, 100, { name: 'Kalvehave havn' })],
  'Punkt in Flaeche mit verwandtem Namen (Rezeption)': [box(0, 0, 200, 200, { name: 'Apelvikens Camping' }), dot(100, 100, { name: 'Destination Apelviken', tourism: 'caravan_site' })],
};
const apart = {
  'fremder Name in der Flaeche': [box(0, 0, 200, 200, { name: 'Seeblick Camping' }), dot(100, 100, { name: 'Marina Glowe', tourism: 'caravan_site' })],
  'Gattungsname nebenan': [dot(0, 0, { name: 'Shelterplads' }), dot(200, 0, { name: 'Shelterplads' })],
  'gleicher Name, 2 km entfernt': [box(0, 0, 200, 200, { name: 'Als Camping' }), box(2200, 0, 200, 200, { name: 'Als Camping' })],
  'gesperrter Teil behaelt sein Zeichen': [box(0, 0, 300, 300, { name: 'Camp Klint' }), box(50, 50, 60, 60, { name: 'Camp Klint', access: 'private' })],
  'offener Platz im privaten Gelaende': [box(0, 0, 300, 300, { name: 'Caravan Club Olofsbo', access: 'private' }), dot(50, 50, { name: 'Olofsbo Camping' })],
};
for (const [n, els] of Object.entries(same)) test(n, () => { assert.equal(count(alt, els), 2, 'Gegenprobe'); assert.equal(count(neu, els), 1); });
for (const [n, els] of Object.entries(apart)) test('getrennt: ' + n, () => assert.equal(count(neu, els), 2));

test('Angaben des Teils bleiben erhalten, jede Bubble gibt es einmal', () => {
  const p = places(neu.score({ version: 0.6, elements: [box(0, 0, 300, 300, { name: 'Küstencamp 23' }), box(200, 100, 60, 80, { name: 'Küstencamp Nonnevitz', tourism: 'caravan_site', website: 'https://example.org', shower: 'yes' })] }));
  assert.equal(p.filter(q => q.pt).length, 1);
  assert.equal(p[0].name, 'Küstencamp 23'); assert.equal(p[0].website, 'https://example.org'); assert.equal(p[0].a_sh, 'yes');
});

// Farben: jedes Paar der vier Kategorien bleibt unterscheidbar (Machado 2009,
// Abstand in OKLab mal 100, ab 8 gilt ein Paar als sicher getrennt).
const farben = map => [...fs.readFileSync(map, 'utf8').match(/var HUE = \{[^}]*\}/)[0].matchAll(/#\w{6}/g)].map(m => m[0]);
const lin = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const mul = (m, v) => m.map(r => r.reduce((s, x, i) => s + x * v[i], 0));
const oklab = v => mul([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]],
  mul([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], v.map(x => Math.min(1, Math.max(0, x)))).map(Math.cbrt));
const sehen = { normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]] };
test('Kategorien bleiben bei jeder Farbschwaeche unterscheidbar', () => {
  const f = farben(new URL('karte-ausgewogen.ultra', import.meta.url)); assert.equal(f.length, 4);
  const min = c => Math.min(...Object.values(sehen).flatMap(m => c.flatMap((a, i) => c.slice(i + 1).map(b => 100 * Math.hypot(...oklab(mul(m, lin(a))).map((x, k) => x - oklab(mul(m, lin(b)))[k]))))));
  assert.ok(min(['#734a08', '#ac39ac', '#C77400', '#0d7a52']) < 9, 'Gegenprobe mit den alten Farben');
  assert.ok(min(f) >= 12, String(min(f)));
  // Auch zur Mitte der Bubble (Petrol) muss jede Kategorie Abstand halten.
  const mitte = c => Math.min(...['#2A6675', '#3C7F8E'].flatMap(m => c.map(x => min([x, m]))));
  assert.ok(mitte(['#00566A']) < 8, 'Gegenprobe mit Petrol fuer Sanitaer');
  assert.ok(mitte(f) >= 8, String(mitte(f)));
  // Dezent: heller als das Ausgangsset.
  f.forEach((c, i) => assert.ok(oklab(lin(c))[0] > oklab(lin(['#BD1F01', '#832DB6', '#3F90DA', '#E76300'][i]))[0], c));
});
test('Sterneschild liegt hinter dem Ring, Schrift frei darunter, Mitte in Petrol', () => {
  const p = places(neu.score({ version: 0.6, elements: [box(0, 0, 300, 300, { name: 'Sternplatz', stars: '4' })] })).find(q => q.pt);
  const s = decodeURIComponent(p.img), y = +s.match(/y="([\d.]+)"[^>]*font-size="12.5"/)[1];
  assert.ok(s.indexOf('<rect') > 0 && s.indexOf('<rect') < s.indexOf('<circle r="25"'));
  assert.ok(y - 0.73 * 12.5 > 25, 'Ziffer beginnt unter dem Ring');
  assert.match(s, /<circle r="15.5" fill="#(2A6675|3C7F8E|86B9C2|A9CED5|C9E0E4)"/);
});
