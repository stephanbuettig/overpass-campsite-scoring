// Behaviour of the map, one block per rule. The numbers in the titles are the
// findings of v3.1, see CHANGELOG.md. test/mutations.mjs takes each fix out
// again and checks that its block notices.
//
// ULTRA_FILE points the tests at another file, mutations.mjs uses that. Running
// them against v3.0 proves little: its transform expects the answer of its own
// query and recognises no surroundings here.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { load, places, key, MAP } from '../tools/load.mjs';

const map = await load(fs.readFileSync(process.env.ULTRA_FILE || MAP, 'utf8'));
const fixture = n => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures', n + '.json'), 'utf8'));
const placesOf = r => new Map(places(map.score(r)).map(p => [key(p), p]));
const only = r => { const a = [...placesOf(r).values()]; assert.equal(a.length, 1); return a[0]; };
// The card holds all five languages, only the section of p.lg is visible
const section = p => map.card(p).split(`class="lang l-${p.lg}"`)[1].split('class="lang l-')[0];
const text = p => section(p).replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, '|').replace(/[|\s]*\|[|\s]*/g, '|');

// Constructed answers, for the cases that need exact metres. 0.001 degrees of
// latitude are 111.2 m, the whole scene sits on the equator so both axes agree.
const M = 1 / 111195.08;
let nextId = 1;
const poi = (east, north, tags, type = 'node', id = nextId++) => type === 'node'
  ? { type, id, lat: north * M, lon: east * M, tags }
  : { type, id, center: { lat: north * M, lon: east * M }, tags };
const ring = (...c) => c.map(([e, n]) => ({ lat: n * M, lon: e * M }));
const square = (tags, w = 100, h = 100, id = nextId++) => ({ type: 'way', id, nodes: [1, 2, 3, 4, 1],
  geometry: ring([0, 0], [w, 0], [w, h], [0, h], [0, 0]), tags: { tourism: 'camp_site', ...tags } });
const point = tags => ({ type: 'node', id: nextId++, lat: 0, lon: 0, tags: { tourism: 'camp_site', ...tags } });
const r = (...elements) => ({ version: 0.6, elements });

test('1 only the places are limited to the view, the surroundings are not', () => {
  const q = map.query;
  const [settings, ...rest] = q.split(';');
  assert.ok(!/bbox/.test(settings), 'no global bbox');
  const withView = q.match(/nwr[^;]*\(\{\{bbox\}\}\)/g) || [];
  assert.deepEqual(withView.map(s => s.match(/"tourism"="(\w+)"/)?.[1]), ['camp_site', 'caravan_site']);
  assert.equal(rest.join(';').match(/\{\{bbox\}\}/g).length, 2);
  assert.match(q, /\(around\.camps:1000\)/);
  // whole geometry for places, tags and centre for the rest
  assert.match(q, /\.camps out geom;\s*\.poi out tags center;\s*make view [^;]*;\s*out geom;$/);
  // a campsite beyond the view that is also a restaurant must not come back as a place
  assert.match(q, /nwr\.near\["tourism"~"\^\(camp_site\|caravan_site\)\$"\]->\.other;\s*\(\.near; - \.other;\)->\.poi;/);
});

test('1 why it matters: what lies beyond the edge of a real view changes the score', () => {
  const full = fixture('view-edge'), [s, w, n, e] = full.view;
  const inView = o => { const c = o.center || o; return !('lat' in c) || (c.lat >= s && c.lat <= n && c.lon >= w && c.lon <= e); };
  const cut = { ...full, elements: full.elements.filter(inView) };
  assert.ok(cut.elements.length < full.elements.length, 'the answer reaches beyond the view');
  const a = placesOf(full).get('way/94450115'), b = placesOf(cut).get('way/94450115');
  assert.ok(a.score > b.score + 10, `${a.score} complete, ${b.score} cut off at the edge`);
});

test('2 distance is zero inside and measured to the edge outside', () => {
  // 2000 m long fence, bakery 100 m from its middle: 1005 m to the next corner
  assert.equal(only(r(square({}, 2000, 400), poi(1000, -100, { shop: 'bakery' }))).score_ver, 6.3);
  // in the middle of a 1000 m site, 707 m from every corner
  assert.equal(only(r(square({}, 1000, 1000), poi(500, 500, { amenity: 'toilets' }))).score_san, 15);
  // rings keep their limits: 151 m from the edge is the second ring
  assert.equal(only(r(square({}, 2000, 400), poi(1000, -149, { amenity: 'toilets' }))).score_san, 15);
  assert.equal(only(r(square({}, 2000, 400), poi(1000, -151, { amenity: 'toilets' }))).score_san, 9);
});

test('2 a hole is outside, a point place still works', () => {
  const g = (role, ...c) => ({ type: 'way', ref: nextId++, role, geometry: ring(...c) });
  const donut = { type: 'relation', id: nextId++, tags: { type: 'multipolygon', tourism: 'camp_site' }, members: [
    g('outer', [0, 0], [1000, 0], [1000, 1000], [0, 1000], [0, 0]),
    g('inner', [100, 100], [900, 100], [900, 900], [100, 900], [100, 100])] };
  assert.equal(only(r(donut, poi(500, 500, { amenity: 'toilets' }))).score_san, 4.5);   // 400 m to the inner edge
  assert.equal(only(r(point(), poi(0, 200, { amenity: 'toilets' }))).score_san, 9);
});

test('2 inside is zero, whatever the shape', () => {
  // U shaped site, 1000 m wide: the toilet stands in the left arm, 200 m from every edge
  const u = { type: 'way', id: nextId++, nodes: [1, 2, 3, 1], tags: { tourism: 'camp_site' },
    geometry: ring([0, 0], [1000, 0], [1000, 1000], [600, 1000], [600, 400], [400, 400], [400, 1000], [0, 1000], [0, 0]) };
  assert.equal(only(r(u, poi(200, 600, { amenity: 'toilets' }))).score_san, 15);
  assert.equal(only(r(u, poi(500, 700, { amenity: 'toilets' }))).score_san, 15);   // in the gap, 100 m to the edge
  assert.equal(only(r(u, poi(500, 700, { amenity: 'toilets', access: 'customers' }))).score_san, 0);
});

test('2 real case: Dat Stranddoerp, sanitary block inside, 206 m from the next corner', () => {
  const full = fixture('view-edge');
  const keep = new Set(['way/94450115', 'node/1988407239']);
  const p = only({ ...full, elements: full.elements.filter(e => keep.has(`${e.type}/${e.id}`)).map(e =>
    e.type === 'way' ? { ...e, tags: { tourism: 'camp_site' } } : e) });
  assert.equal(p.score_san, 15);
});

test('3 rings, usefulness and the total', () => {
  const at = (k, v, n) => only(r(square(), poi(50, -n, { [k]: v })));
  assert.deepEqual([140, 340, 590, 610].map(n => at('amenity', 'toilets', n).score_san), [15, 9, 4.5, 0]);
  assert.deepEqual([140, 390, 990, 1010].map(n => at('shop', 'supermarket', n).score_ver), [15, 9, 4.5, 0]);
  assert.equal(at('amenity', 'public_bath', 10).score_san, 9);
  assert.equal(at('shop', 'laundry', 10).score_san, 4.5);
  assert.equal(at('shop', 'convenience', 10).score_ver, 12);
  const p = only(r(square({ toilets: 'yes' }), poi(50, 50, { shop: 'supermarket' }), poi(50, 50, { amenity: 'cafe' }), poi(50, 50, { leisure: 'sauna' })));
  assert.equal(p.score, 15 + 15 + 6 + 4);
});

test('3 three taps are one tap', () => {
  const tap = n => poi(50, n, { amenity: 'drinking_water' });
  assert.equal(only(r(square(), tap(10))).score_san, 15);
  assert.equal(only(r(square(), tap(10), tap(20), tap(30))).score_san, 15);
});

test('3 toilet, shower and water or disposal are separate needs', () => {
  const at = v => poi(50, 50, { amenity: v });
  assert.equal(only(r(square(), at('toilets'), at('shower'))).score_san, 30);
  assert.equal(only(r(square(), at('drinking_water'), at('sanitary_dump_station'))).score_san, 15);
  assert.equal(only(r(square(), at('toilets'), at('shower'), at('drinking_water'))).score_san, 45);
  assert.equal(only(r(square({ toilets: 'yes', shower: 'hot', drinking_water: 'yes' }))).score_san, 45);
  // one building, two services
  assert.equal(only(r(square(), poi(50, 50, { amenity: 'toilets', shower: 'yes' }))).score_san, 30);
  assert.equal(only(r(square(), at('toilets'), at('shower'), at('drinking_water'), poi(50, 50, { shop: 'laundry' }))).score_san, 45);
});

test('3 food supply is graded by usefulness', () => {
  const v = (...s) => only(r(square(), ...s.map(x => poi(50, 50, { shop: x })))).score_ver;
  assert.ok(v('supermarket') > v('convenience') && v('convenience') > v('bakery') && v('bakery') > v('kiosk'));
  assert.equal(v('kiosk', 'kiosk', 'kiosk'), v('kiosk'));
  assert.equal(v('supermarket', 'bakery', 'butcher'), 25);
});

test('3 attractions count once per kind, restaurants add up', () => {
  const s = (...a) => only(r(square(), ...a.map(([k, v]) => poi(50, 50, { [k]: v }))));
  const pg = ['leisure', 'playground'], rs = ['amenity', 'restaurant'];
  assert.equal(s(pg, pg, pg).score_att, 4);
  assert.equal(s(pg, ['leisure', 'sauna'], ['tourism', 'zoo']).score_att, 12);
  assert.equal(s(rs, rs, rs).score_gas, 18);
});

test('3 adult_gaming_centre is gone', () => {
  assert.ok(!map.query.includes('adult_gaming_centre'));
  assert.ok(!map.doc.transform.includes('adult_gaming_centre'));
  assert.equal(only(r(square(), poi(50, 50, { leisure: 'adult_gaming_centre' }))).score_att, 0);
});

test('4 a facility tagged no is shown as missing, not as present', () => {
  const p = placesOf(fixture('marks')).get('node/11091857993');     // toilets, shower, power, dump station: no
  const t = text(p);
  for (const label of ['Toilets', 'Shower', 'Dump station', 'Power']) {
    assert.ok(t.includes(`✕ ${label}`), label);
    assert.ok(!t.includes(`|${label}|`), label);
  }
  assert.equal(p.score_san, 0);
  const some = text(only(r(square({ toilets: 'yes', internet_access: 'no' }))));
  assert.ok(some.includes('|Toilets|') && some.includes('✕ Internet'));
});

test('5 contact:website, contact:phone and contact:email reach the card', () => {
  const c = map.card(only(r(square({ 'contact:website': 'https://example.org/a', 'contact:phone': '+49 30 000', 'contact:email': 'a@example.org' }))));
  assert.ok(c.includes('href="https://example.org/a"') && c.includes('href="tel:+49 30 000"') && c.includes('href="mailto:a@example.org"'));
  const both = map.card(only(r(square({ website: 'https://example.org/main', 'contact:website': 'https://example.org/other' }))));
  assert.ok(both.includes('example.org/main') && !both.includes('example.org/other'));
});

test('5 the area keeps its own contact, whichever spelling it uses', () => {
  const p = only(r(square({ name: 'A', 'contact:phone': '1' }), { ...point({ name: 'A', phone: '2' }), lat: 50 * M, lon: 50 * M }));
  assert.equal(p.phone, '1');
});

test('6 type and id of the original object survive, equal ids do not collide', () => {
  assert.ok(!/convert/.test(map.query));
  const out = map.score(r(square(), poi(50, 10, { amenity: 'toilets' }, 'node', 77),
    poi(50, 20, { amenity: 'shower' }, 'way', 77), poi(50, 30, { amenity: 'drinking_water' }, 'relation', 77)));
  const ps = out.features.map(f => f.properties).filter(p => p.c);
  assert.deepEqual(ps.map(key).sort(), ['node/77', 'relation/77', 'way/77']);
  assert.ok(map.card(ps.find(p => p.v === 'shower')).includes('openstreetmap.org/way/77"'));
  assert.equal(places(out)[0].score_san, 45);
});

test('6 every object of a real answer keeps its own link', () => {
  const full = fixture('view-edge');
  const out = map.score(full);
  const ids = new Set(full.elements.map(e => `${e.type}/${e.id}`));
  for (const f of out.features) assert.ok(ids.has(key(f.properties)));
  assert.equal(out.features.length, full.elements.length);
  assert.ok(out.features.some(f => f.properties.c && f.properties['@type'] === 'way'));
});

test('7 sanitary for guests counts on its own site only', () => {
  const wc = (n, access) => poi(50, n, { amenity: 'toilets', access });
  assert.equal(only(r(square(), wc(50, 'customers'))).score_san, 15);
  assert.equal(only(r(square(), wc(-20, 'customers'))).score_san, 0);
  assert.equal(only(r(square(), wc(-20, 'yes'))).score_san, 15);
  assert.equal(only(r(point(), poi(0, 0, { amenity: 'toilets', access: 'customers' }))).score_san, 0);   // no area, not provable
});

test('7 private and no never count, in any category', () => {
  for (const access of ['private', 'no']) {
    const p = only(r(square(), poi(50, 50, { amenity: 'toilets', access }), poi(50, 50, { leisure: 'sauna', access })));
    assert.deepEqual([p.score_san, p.score_att], [0, 0]);
    assert.equal(p.a_wc, undefined);
  }
});

test('7 real case: Nissum Fjord Camping, taps, showers and toilets for guests', () => {
  const full = fixture('access');
  const camp = full.elements.find(e => e.id === 197497891);
  const guests = full.elements.filter(e => e.tags.access === 'customers');
  const dump = full.elements.filter(e => e.tags.access === 'private');
  assert.ok(guests.length >= 5 && dump.length === 1);
  const san = (site, ...pois) => placesOf({ ...full, elements: [site, ...pois.flat()] }).get(`${site.type}/${site.id}`).score_san;
  const bare = { ...camp, tags: { tourism: 'camp_site' } };
  assert.equal(san(bare, guests), 45);
  assert.equal(san(bare, dump), 0);
  // the neighbour just outside the fence gets nothing from them
  const { minlat, maxlon } = camp.bounds;
  assert.equal(san({ type: 'node', id: 1, lat: minlat, lon: maxlon, tags: { tourism: 'camp_site' } }, guests), 0);
});

test('8 restricted places are marked and stay on the map', () => {
  const src = fixture('marks'), m = placesOf(src);
  assert.equal(m.size, src.elements.length);
  const has = (k, label) => assert.ok(text(m.get(k)).includes(label), `${k} ${label}`);
  has('way/677525429', '✕ Private');
  has('way/117892357', '✕ Members only');
  has('way/183392784', '✕ Groups only');
  has('way/51885533', '✕ Permanent pitches only');
  has('node/6497072428', 'Lean-to shelter');
  assert.ok(!/✕ (Private|Members|Groups|Permanent)/.test(text(m.get('way/98286353'))));
});

test('8 motorhome is evaluated', () => {
  const m = placesOf(fixture('marks'));
  assert.equal(m.get('way/98286353').kind, 'motorhome');
  assert.ok(text(m.get('way/98286353')).includes('✓ Motorhomes'));
  assert.ok(text(m.get('node/8347705235')).includes('✕ No motorhomes'));
  assert.equal(only(r(point({ motorhome: 'designated', tents: 'yes' }))).kind, 'motorhome');
  assert.equal(only(r(point({ tourism: 'caravan_site', motorhome: 'no', tents: 'yes' }))).kind, 'tent');
});

test('8 a duplicate hands its tags to the area', () => {
  const m = placesOf(fixture('duplicates'));
  assert.deepEqual([...m.keys()].filter(k => k.startsWith('node')), []);
  const a = m.get('way/288764392');                                  // nameless area, named point
  assert.equal(a.name, 'Stenderup Nørreskov Teltplads');
  assert.equal(a.camp_site, 'basic');                                // its own tags win
  assert.deepEqual([a.a_wc, a.a_dw, a.score_san], ['yes', 'yes', 30]);
});

test('8 a point for one corner does not restrict the whole site', () => {
  const m = placesOf(fixture('duplicates'));
  assert.equal(m.get('way/115195383').tents, 'yes');
  assert.equal(m.get('way/115195383').capacity, undefined);          // ten motorhome pitches, not the campsite
  assert.equal(m.get('way/115195383').a_net, 'yes');
  const p = only(r(square({ name: 'Camp' }), { ...point({ capacity: '3', toilets: 'no', shower: 'yes' }), lat: 50 * M, lon: 50 * M }));
  assert.deepEqual([p.capacity, p.a_wc, p.a_sh], [undefined, undefined, 'yes']);
});

test('8 every spelling of a restriction', () => {
  assert.equal(only(r(square({ access: 'no' }))).r_acc, 'private');
  assert.equal(only(r(square({ access: 'customers' }))).r_acc, undefined);
  assert.equal(only(r(square({ group_only: 'only' }))).r_grp, 'yes');
  assert.equal(only(r(square({ group_only: 'no', permanent_camping: 'yes' }))).r_perm, undefined);
  assert.deepEqual(['private', 'discouraged', 'unknown'].map(motorhome => only(r(square({ motorhome }))).a_mh), ['no', 'no', undefined]);
});

test('8 a place with its own name inside another one stays', () => {
  const p = { ...point({ name: 'Harbour pitch' }), lat: 50 * M, lon: 50 * M };
  assert.equal(placesOf(r(square({ name: 'Camp' }), p)).size, 2);
});

test('8 a restricted corner keeps its own marker', () => {
  const inside = tags => ({ ...point(tags), lat: 50 * M, lon: 50 * M });
  const m = [...placesOf(r(square({ name: 'Camp' }), inside({ access: 'private' }))).values()];
  assert.deepEqual(m.map(p => p.r_acc).sort(), ['private', undefined]);
  assert.equal(placesOf(r(square({ name: 'Camp' }), inside({ name: 'Camp', access: 'private' }))).size, 2);
});

test('8 names in other scripts are compared, unknown is a gap to fill', () => {
  const inside = tags => ({ ...point(tags), lat: 50 * M, lon: 50 * M });
  assert.equal(placesOf(r(square({ name: '\u041f\u0430\u0440\u0443\u0441' }), inside({ name: '\u0412\u043e\u043b\u043d\u0430' }))).size, 2);
  assert.equal(only(r(square({ name: 'A', toilets: 'unknown' }), inside({ name: 'A', toilets: 'yes' }))).a_wc, 'yes');
});

test('7 guests only concerns sanitary, and the card of the object says so', () => {
  const play = map.score(r(square(), poi(50, -20, { leisure: 'playground', access: 'customers' })));
  assert.equal(places(play)[0].score_att, 4);
  const card = access => text(map.score(r(square(), poi(50, 50, { amenity: 'toilets', access }))).features.map(f => f.properties).find(p => p.c));
  assert.ok(card('customers').includes('Guests only') && card('private').includes('Private'));
  assert.ok(!/Guests|Private/.test(card('yes')));
});

test('7 lists of access values', () => {
  const san = access => only(r(square(), poi(50, -20, { amenity: 'toilets', access }))).score_san;
  assert.deepEqual(['private;customers', 'private;no', 'yes;customers'].map(san), [0, 0, 15]);
  assert.equal(only(r(square({ access: 'members;customers' }))).r_acc, 'members');
});

test('4 the same goes for tents, caravans and dogs, and for unusable facilities', () => {
  const t = text(only(r(square({ tents: 'unknown', caravans: 'none', dog: 'No', toilets: 'closed', drinking_water: 'not_potable' }))));
  assert.ok(!t.includes('Tents') && !t.includes('\u2713') && t.includes('No caravans') && t.includes('No dogs'));
  assert.ok(t.includes('\u2715 Toilets') && t.includes('\u2715 Drinking water'));
});

test('an OSM tag cannot pass for a computed value', () => {
  const p = only(r(square({ c: 'x', st: '99', a_wc: 'yes', r_acc: 'private' })));
  assert.deepEqual([p.c, p.st, p.a_wc, p.r_acc], [undefined, undefined, undefined, undefined]);
});

test('9 missing and no are different, the card says what is known', () => {
  const p = only(r(square({ toilets: 'yes', shower: 'no', drinking_water: 'unknown' })));
  assert.deepEqual([p.a_wc, p.a_sh, p.a_dw, p.dk, p.dn], ['yes', 'no', undefined, 2, 6]);
  assert.ok(text(p).includes('Not recorded yet: Drinking water, Dump station, Power, Internet|'));
  const all = only(r(square({ toilets: 'yes', shower: 'no', drinking_water: 'no', sanitary_dump_station: 'no', power_supply: 'no', internet_access: 'no' })));
  assert.ok(!text(all).includes('Not recorded'));
  assert.equal(only(r(square({ drinking_water: 'boil' }))).a_dw, 'no');
  assert.equal(only(r(square(), poi(50, 50, { amenity: 'water_point' }))).a_dw, 'yes');
  assert.equal(only(r(square(), poi(50, 50, { amenity: 'water_point', drinking_water: 'no' }))).a_dw, undefined);
  // a toilet block drawn on the site is knowledge too
  assert.equal(only(r(square(), poi(50, 50, { amenity: 'toilets' }))).a_wc, 'yes');
});

test('9 the line of missing facts exists in all five languages', () => {
  const p = only(r(square({ toilets: 'yes' })));
  const lines = ['de', 'fr', 'es', 'it', 'en'].map(lg => text({ ...p, lg }).match(/[^|]+: [^|,]+(, [^|,]+){4}(?=\|)/)[0]);
  assert.equal(new Set(lines).size, 5);
});

test('10 the server address reaches the interpreter without a double slash', () => {
  const server = fs.readFileSync(process.env.ULTRA_FILE || MAP, 'utf8').match(/^server: (\S+)$/m)?.[1];
  // Ultra appends "/interpreter" unless it is there, a trailing slash gives "//".
  const endpoint = new URL(server).pathname.endsWith('/interpreter') ? server : server + '/interpreter';
  assert.doesNotMatch(new URL(endpoint).pathname, /\/\//);
});

test('a multipolygon campsite with a label node does not blank the map', () => {
  assert.equal(only(fixture('multipolygon')).name, 'Campingplatz Zum Hexenwäldchen');
});
