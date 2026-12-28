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
