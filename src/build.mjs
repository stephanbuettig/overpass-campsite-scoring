#!/usr/bin/env node
// Builds the public maps from src/base.ultra, which holds the rules, the query
// and the texts. This file adds the look, the card and the scoring modes.
//
//   npm run build            writes campsite-scoring.ultra and maps/
//   npm run build -- --check only compares, exit code 1 if a file is out of date
//
// Edit src/, never the built files. Every replacement in the base must match
// exactly once, otherwise the build stops.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as yaml from 'js-yaml';
import { distances, modes, button, BUTTONS } from './graphics.mjs';

const ROOT = path.join(import.meta.dirname, '..');
export const BASE = path.join(ROOT, 'src', 'base.ultra');
export const MAIN = 'campsite-scoring.ultra';
const RAW = 'https://raw.githubusercontent.com/stephanbuettig/overpass-campsite-scoring/main/';
let doc, query, header;
const once = (t, a, b) => { if (t.split(a).length !== 2) throw Error('not found exactly once: ' + a.slice(0, 70)); return t.replace(a, () => b); };

// Scoring modes. Names in the order of LANGS, maxima for san, ver, gas, att.
const P = {
  balanced: { n: ['Ausgewogen', 'Balanced', 'Équilibré', 'Equilibrado', 'Equilibrato'], max: [45, 25, 18, 12], js: 'null' },
  motorhome: { n: ['Wohnmobil', 'Motorhome', 'Camping-car', 'Autocaravana', 'Camper'], max: [50, 25, 17, 8],
    js: '{ max: [50, 25, 17, 8], san: [[0.5, { sanitary_dump_station: 1 }], [0.3, { drinking_water: 1, water_point: 1 }], [0.1, { toilets: 1 }], [0.1, { shower: 1, public_bath: 0.6 }]] }' },
  family: { n: ['Familie', 'Family', 'Famille', 'Familia', 'Famiglia'], max: [38, 22, 12, 28],
    js: '{ max: [38, 22, 12, 28], san: [[0.4, { toilets: 1 }], [0.35, { shower: 1, public_bath: 0.6 }], [0.15, { drinking_water: 1, water_point: 1 }], [0.1, { laundry: 1 }]] }' },
  'no-car': { n: ['Ohne Auto', 'No car', 'Sans voiture', 'Sin coche', 'Senza auto'], max: [35, 45, 15, 5],
    js: '{ max: [35, 45, 15, 5], ver: [[0.55, CAT.ver.slots[0].use], [0.3, { bakery: 1, pastry: 0.5 }], [0.1, CAT.ver.slots[2].use], [0.1, CAT.ver.slots[3].use]] }' },
};
const ids = Object.keys(P);
// Category colours: hues of the Petroff 10 set (arXiv 2107.02270), lightened.
// test/look.test.mjs checks that they stay apart with red, green and blue
// colour vision deficiency. SHADE colours scores, the darker the better.
const CATS = [['san', '#C65247'], ['ver', '#A071CD'], ['gas', '#78BDFD'], ['att', '#EE9C5E']];
// Small icons on white need more contrast: same hues, stronger.
const PINS = [['san', '#C65247'], ['ver', '#9060C0'], ['gas', '#3F90DA'], ['att', '#D9741F']];
const SHADE = [[80, '#2A6675'], [60, '#3C7F8E'], [40, '#86B9C2'], [20, '#A9CED5'], [0, '#C9E0E4']];

// The map being built: language ('auto' follows the browser) and file name.
let cur = { lang: 'auto', self: MAIN };

// Drawing helpers. The text runs in the transform, and here for the legend.
const DRAW = String.raw`
  function spike(cx, cy, r1, r2) {
    var q = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r2 : r1;
      q.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return '<polygon points="' + q.join(' ') + '"';
  }
  function say(x, y, size, fill, s) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="' + size + '" fill="' + fill + '">' + s + '</text>';
  }
  var GOLD = '#FFCF57', INK = '#17262e', PETROL = '#1F5563';
  // Star and pill with the rating, drawn behind the ring.
  function deco(st) {
    return spike(0, 0, 37, 22) + ' fill="' + GOLD + '" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
           '<rect x="-14.5" y="23.5" width="29" height="15.5" rx="7.75" fill="' + GOLD + '" stroke="#fff" stroke-width="2"/>' +
           spike(6, 31.6, 5.2, 2.2) + ' fill="' + PETROL + '"/>' + say(st.length > 1 ? -4 : -5, 35.8, 12.5, PETROL, st);
  }
`;
const deco = new Function(DRAW + 'return deco;')();

// One place gets one score, even if it is mapped several times.
//   1. Area in area: part of the surrounding place, whatever its name.
//   2. Point in area: the same place without a name, with a related name, or if
//      its operator is called like the place.
//   3. Same name within 500 m: the same place, areas are united.
// Foreign names, generic names like "Shelterplads" and entries that differ in
// access stay on their own.
const MERGE = `var before = camps.length;
    var GENERIC = /^(auto|caravan|camp|wohnmobil|stell|zelt|shelter|telt|tent|motor|mobil|parking|parkplatz|rast|raste|plads|platz|site|strand|beach|havn|hafen|harbour|marina|lejr|natur|primitiv|ferie|ferien|familie|family|gast|overnat|area|sosta|campeg|aire|hotel|resort|park|skov|wald|kano|kanu|trailer|stugby|bade|yacht|jugend|gruppen|fri|the|and|und|der|die|das|den|ved|von|vom|zum|zur|nord|west|spejder)/;
    function words(s) {
      return (s || '').toLowerCase().split(/[^\\p{L}\\p{N}]+/u).filter(function (w) { return w.length > 3 && !GENERIC.test(w); });
    }
    function own(s) {                              // more than "Shelterplads"
      return (s || '').toLowerCase().split(/[^\\p{L}]+/u).some(function (w) { return w.length > 1 && !GENERIC.test(w); });
    }
    function related(a, b) {                       // one telling word in common
      var x = words(a), y = words(b);
      return x.some(function (v) {
        return y.some(function (w) { return v === w || v.length > 4 && w.length > 4 && v.slice(0, 5) === w.slice(0, 5); });
      });
    }
    function size(c) {
      var v = polygons(c.geometry).length ? vertices(c.geometry) : [];
      if (!v.length) return 0;
      var xs = v.map(function (q) { return q[0]; }), ys = v.map(function (q) { return q[1]; });
      return (Math.max.apply(null, xs) - Math.min.apply(null, xs)) * (Math.max.apply(null, ys) - Math.min.apply(null, ys));
    }
    function same(main, part) {
      var a = main.properties, b = part.properties, v = vertices(part.geometry);
      // A restricted corner keeps its own marker, its mark would be lost. An
      // open place must not vanish behind a restricted one either.
      if (restricted(a) !== restricted(b)) return false;
      var nA = normalise(a.name), nB = normalise(b.name);
      if (polygons(main.geometry).length) {
        var inside = v.filter(function (q) { return contains(main.geometry, q); }).length;
        if (part.geometry.type !== 'Point') { if (inside >= v.length / 2) return true; }
        else if (inside && (!nA || !nB || nA.indexOf(nB) >= 0 || nB.indexOf(nA) >= 0 || related(a.name, b.name) ||
                 related(a.name, b.operator) || related(b.name, a.operator))) return true;
      }
      if (!nA || nA !== nB || !own(a.name)) return false;
      return v.concat(vertices(main.geometry)).length > 0 && (
        v.some(function (q) { return distance(main.geometry, q) <= 500; }) ||
        vertices(main.geometry).some(function (q) { return distance(part.geometry, q) <= 500; }));
    }
    // Large areas first, then points with more facts. Neighbours come from a
    // grid, otherwise thousands of camps would be compared with each other.
    var order = camps.map(function (c) { return { c: c, s: size(c), n: Object.keys(c.properties).length }; });
    order.sort(function (a, b) { return b.s - a.s || b.n - a.n; });
    var STEP = 0.02, kept = [], tiles = {};
    function span(c, pad, each) {
      var v = vertices(c.geometry), xs = v.map(function (q) { return q[0]; }), ys = v.map(function (q) { return q[1]; });
      for (var x = Math.floor((Math.min.apply(null, xs) - pad) / STEP); x <= Math.floor((Math.max.apply(null, xs) + pad) / STEP); x++)
        for (var y = Math.floor((Math.min.apply(null, ys) - pad) / STEP); y <= Math.floor((Math.max.apply(null, ys) + pad) / STEP); y++) each(x + ':' + y);
    }
    order.forEach(function (o) {
      var c = o.c, found = null;
      span(c, 0.012, function (k) {
        (tiles[k] || []).forEach(function (m) { if (!found && same(m, c)) found = m; });
      });
      if (found) {
        adopt(found.properties, c.properties);
        var mine = polygons(found.geometry), more = polygons(c.geometry);
        var out = more.length && !vertices(c.geometry).some(function (q) { return contains(found.geometry, q); });
        if (mine.length && out) {
          found.geometry = { type: 'MultiPolygon', coordinates: mine.concat(more) };
          span(c, 0, function (k) { (tiles[k] || (tiles[k] = [])).push(found); });
        }
        return;
      }
      kept.push(c);
      span(c, 0, function (k) { (tiles[k] || (tiles[k] = [])).push(c); });
    });
    camps = kept;

    `;

function transform(id) {
  let t = doc.transform;
  t = once(t, '// Language of the info card.', `// Scoring modes. ACTIVE rules the bubbles, the card offers all four.
  var PROFILES = { ${ids.map(k => `'${k}': ${P[k].js}`).join(',\n    ')} };
  var ACTIVE = '${id}', ALL = {};
  Object.keys(PROFILES).forEach(function (id) {
    var P = PROFILES[id], c = {};
    Object.keys(CAT).forEach(function (k, i) {
      c[k] = Object.assign({}, CAT[k]);
      if (P) c[k].max = P.max[i];
      if (P && P[k]) c[k].slots = P[k].map(function (s) { return { share: s[0], use: s[1] }; });
    });
    ALL[id] = c;
  });
  CAT = ALL[ACTIVE];
  var HUE = ${JSON.stringify(Object.fromEntries(CATS)).replace(/"/g, "'")};

${DRAW}
  // The bubble. Centre: the score. Ring: one arc per category, its length is the
  // weight, its filling the points reached.
  function seal(p) {
    var R = 20.5, C = 2 * Math.PI * R, o = 0, s = '', D = p.st ? deco(p.st) : '';
    p.r_sb = D;
    var m = p.st ? 40 : 26;
    Object.keys(CAT).forEach(function (k) {
      var L = C * CAT[k].max / 100, w = L - 2, f = w * Math.min(1, p['score_' + k] / CAT[k].max);
      function arc(c, l) {
        return '<circle r="' + R + '" fill="none" stroke="' + c + '" stroke-width="6" stroke-dasharray="' +
               l.toFixed(1) + ' 130" stroke-dashoffset="' + (-o).toFixed(1) + '"/>';
      }
      s += arc('#E6ECEE', w) + (f > 0.4 ? arc(HUE[k], f) : '');
      o += L;
    });
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + 2 * m + '" height="' + 2 * m +
      '" viewBox="' + -m + ' ' + -m + ' ' + 2 * m + ' ' + 2 * m + '">' + D + '<circle r="25" fill="#fff"/><g transform="rotate(-90)">' + s +
      '</g><circle r="15.5" fill="' + shade(p.score) + '"/><text y="5.8" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="' +
      (p.score > 99 ? 14 : 16.5) + '" fill="' + (p.score < 60 ? INK : '#fff') + '">' + p.score + '</text></svg>');
  }

  function shade(n) { return ${SHADE.slice(0, -1).map(([n, c]) => `n >= ${n} ? '${c}' : `).join('')}'${SHADE.at(-1)[1]}'; }
  // Zoomed out: a small dot in the colour of the score. Few different images,
  // otherwise a whole country gets slow.
  function far(p) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="-26 -26 52 52"><circle r="11" fill="' +
      shade(p.score) + '" stroke="#fff" stroke-width="4"/></svg>');
  }
  // Label of the best places: the score, and a star for starred ones.
  function sign(p) {
    var w = p.st ? 29 : 19;
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + 2 * w + '" height="28" viewBox="' + -w + ' -14 ' + 2 * w + ' 28"><rect x="' + (1.5 - w) +
      '" y="-12.5" width="' + (2 * w - 3) + '" height="25" rx="12.5" fill="' + shade(p.score) + '" stroke="#fff" stroke-width="2.5"/>' +
      say(p.st ? -8 : 0, 5.4, 15, p.score >= 60 ? '#fff' : INK, p.score) + (p.st ? spike(13, 0.6, 7.5, 3.3) + ' fill="' + GOLD + '"/>' : '') + '</svg>');
  }

  // Language of the info card.`);
  t = once(t, '|score(_\\w+)?|[ar]_\\w+)$/', '|score(_\\w+)?|[ardw]_\\w+|s[0-3](_\\w+)?|img|far|top)$/');
  t = once(t, "dry: answer(p.drinking_water) === 'no' });", "dry: answer(p.drinking_water) === 'no', name: p.name });");
  t = once(t, 'var here = {};', 'var closest = {};\n      var here = {};');
  t = once(t, 'if (!f) return;\n', 'if (!f) return;\n        if (!closest[q.k] || d < closest[q.k].d) closest[q.k] = { d: d, name: q.name };\n');
  t = once(t, 'p.score = Math.round(total);', `p.score = Math.round(total);
      Object.keys(ALL).forEach(function (id) {
        var sum = 0, n = Object.keys(ALL).indexOf(id);
        Object.keys(ALL[id]).forEach(function (k) {
          var pts = categoryShare(ALL[id][k], acc[k]) * ALL[id][k].max;
          p['s' + n + '_' + k] = Math.round(pts * 10) / 10;
          sum += pts;
        });
        p['s' + n] = Math.round(sum);
      });
      // The nearest hit per category. d_ in metres, w_ its name.
      Object.keys(ONSITE).forEach(function (k) { if (answer(p[k]) === 'yes') closest.san = { d: 0 }; });
      Object.keys(closest).forEach(function (k) {
        p['d_' + k] = Math.round(closest[k].d);
        if (closest[k].name) p['w_' + k] = closest[k].name;
      });`);
  t = once(t, 'if (z) p.st = z;', 'if (z) p.st = z;\n      p.img = seal(p);\n      p.far = far(p);\n      if (p.score >= (p.st ? 40 : 60)) p.top = sign(p);');
  // MapLibre places the symbol of an area once per tile, several times when zoomed
  // in. So every area gets exactly one point of its own.
  t = once(t, 'data.features = others.concat(camps);', `data.features = camps.slice().sort(function (a, b) { return b.properties.score - a.properties.score; }).filter(function (c) {
      if (c.geometry.type === 'Point') c.properties.pt = 1;
      return c.geometry.type !== 'Point';
    }).map(function (c) {
      var v = polygons(c.geometry).length ? polygons(c.geometry)[0][0] : vertices(c.geometry);
      var xs = v.map(function (q) { return q[0]; }), ys = v.map(function (q) { return q[1]; });
      function mid(a) { return (Math.min.apply(null, a) + Math.max.apply(null, a)) / 2; }
      var m = [mid(xs), mid(ys)];
      if (polygons(c.geometry).length && !contains(c.geometry, m)) m = navPoint(c) || m;
      return { type: 'Feature', id: c.id, geometry: { type: 'Point', coordinates: m }, properties: Object.assign({}, c.properties, { pt: 1 }) };
    }).concat(others, camps);`);
  const from = t.indexOf('var areas = camps.filter('), to = t.indexOf('// Grid over the POI.');
  if (from < 0 || to < from) throw Error('duplicate check not found');
  t = t.slice(0, from) + MERGE + t.slice(to);
  t = once(t, "var UI = 'auto'", `var UI = '${cur.lang}'`);
  if (/[^\x00-\xff]/.test(t)) throw Error('character beyond Latin-1');
  return t;
}

// The main map keeps its old name, so every published link stays valid.
// First line of the text in Ultra's editor view
const TIP = { de: 'Die Pfeile rechts oben blenden diesen Text aus.', en: 'The arrows at the top right hide this text.', fr: 'Les flèches en haut à droite masquent ce texte.', es: 'Las flechas de arriba a la derecha ocultan este texto.', it: 'Le frecce in alto a destra nascondono questo testo.' };
const fileOf = (k, l) => k === 'balanced' && l === 'auto' ? MAIN : `maps/${k}${l === 'auto' ? '' : '-' + l}.ultra`;
const link = (k, view, l) => `https://overpass-ultra.us/#map${view}&query=url:${RAW}${fileOf(k, l)}`;

// Score again: Ultra remembers the view only for its editor (#run without a
// position), where the Run button asks for the visible area. In the map view,
// reloading the page does the same.

// The card. Ultra allows no JavaScript in it, but radio buttons and CSS. So all
// languages and modes are in the card, and the choice decides what is visible.
const LANGS = ['de', 'en', 'fr', 'es', 'it'];
const MORE = {
  here: ['am Platz', 'on site', 'sur place', 'en el lugar', 'sul posto'],
  none: ['nichts in der Nähe', 'nothing nearby', 'rien à proximité', 'nada cerca', 'nulla vicino'],
  whole: ['Ganze Karte neu laden', 'Reload the whole map', 'Recharger la carte', 'Recargar el mapa', 'Ricarica la mappa'],
  keep: ['Immer auf Deutsch', 'Always in English', 'Toujours en français', 'Siempre en español', 'Sempre in italiano'],
  more: ['Klicken zeigt alle Angaben', 'Click for all details', 'Cliquer pour tous les détails', 'Haz clic para ver todo', 'Clicca per tutti i dettagli'],
  open: ['Noch nicht eingetragen', 'Not recorded yet', 'Pas encore renseigné', 'Aún sin datos', 'Non ancora indicato'],
};

function ring(n) {
  const R = 20.5, C = 2 * Math.PI * R; let o = 0;
  const arcs = CATS.map(([k, c], i) => {
    const m = P[ids[n]].max[i], L = C * m / 100, w = L - 2, off = (-o).toFixed(1); o += L;
    return `<circle r="${R}" stroke="#E6ECEE" stroke-dasharray="${w.toFixed(1)} 130" stroke-dashoffset="${off}"/>{% if tags.s${n}_${k} > 0 %}<circle r="${R}" stroke="${c}" stroke-dasharray="{{tags.s${n}_${k} | times: ${(w / m).toFixed(4)} | round: 1}} 130" stroke-dashoffset="${off}"/>{% endif %}`;
  }).join('');
  return `<svg class="only q${n}" viewBox="-40 -40 80 80" width="60" height="60">{{tags.r_sb}}<circle r="25" fill="#fff"/><g transform="rotate(-90)" fill="none" stroke-width="6">${arcs}</g><circle r="15.5" fill="{% if tags.s${n} >= 80 %}${SHADE[0][1]}{% elsif tags.s${n} >= 60 %}${SHADE[1][1]}{% elsif tags.s${n} >= 40 %}${SHADE[2][1]}{% elsif tags.s${n} >= 20 %}${SHADE[3][1]}{% else %}${SHADE[4][1]}{% endif %}"/><text y="5.8" text-anchor="middle" font-weight="700" font-size="{% if tags.s${n} > 99 %}14{% else %}16.5{% endif %}" fill="{% if tags.s${n} < 60 %}#17262e{% else %}#fff{% endif %}">{{tags.s${n}}}</text></svg>`;
}

function score(n, id) {
  const max = P[ids[n]].max;
  return `<div class="only q${n}"><div class="bar">${CATS.map(([k, c], i) => `<div style="flex:${max[i]} 0 0;"><div style="width:{{tags.s${n}_${k} | times: 100 | divided_by: ${max[i]}}}%; background:${c};"></div></div>`).join('')}</div>
    <div class="grid">${CATS.map(([k, c], i) => `<div><div class="g"><i style="background:${c}"></i>{{T_${k}}}<span><b>{{tags.s${n}_${k} | replace: ".", T_dec}}</b>/${max[i]}</span></div><div class="d">{% if tags.d_${k} == 0 %}{{T_here}}{% elsif tags.d_${k} %}{{tags.d_${k}}}&nbsp;m{% else %}{{T_none}}{% endif %}{% if tags.w_${k} %}, {{tags.w_${k} | escape}}{% endif %}</div></div>`).join('')}</div></div>`;
}

const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw Error('section missing: ' + a); return s.slice(i + a.length, j); };

function popup(id) {
  const old = doc.popupTemplate;
  const words = i => Object.entries(MORE).map(([k, a]) => `{%- assign T_${k} = '${a[i]}' -%}`).join('') + ids.map((k, n) => `{%- assign T_p${n} = '${P[k].n[i]}' -%}`).join('');
  const texts = once(old.slice(0, old.indexOf('{%- assign chip = ')), '{%- case tags.lg -%}', '{%- case L -%}') +
    `{%- case L -%}${LANGS.filter(l => l !== 'en').map(l => `{%- when '${l}' -%}${words(LANGS.indexOf(l))}`).join('\n  ')}\n  {%- else -%}${words(1)}{%- endcase -%}`;

  // The chips come from the base, only smaller and with plain signs.
  let chips = between(old, '<div style="margin-top:8px; line-height:2.1;">', '{%- capture offen -%}');
  chips = chips.slice(0, chips.lastIndexOf('</div>'));
  chips = once(chips, '<span style="{{chip}}">{% if tags.tourism == "camp_site" %}{{T_campsite}}{% else %}{{T_pitchsite}}{% endif %}</span>\n', '\n')
    .replace(/<span style="\{\{(chip\w*)\}\}">/g, '<span class="$1">').replaceAll('✅&nbsp;', '✓&nbsp;').replaceAll('⚠️&nbsp;', '✕&nbsp;').replace('⭐&nbsp;', '★&nbsp;');
  const offen = '{%- capture offen -%}' + between(old, '{%- capture offen -%}', '{%- endcapture %}') + '{%- endcapture -%}';
  const adr = between(old, '📍&nbsp;<a href="{{gmaps}}{{tags.nav_lat}},{{tags.nav_lon}}" target="_blank" style="{{link}}{{u}}">', '</a>');
  const g = 'https://www.google.com/maps/search/?api=1&amp;query={{tags.nav_lat}},{{tags.nav_lon}}';
  const pick = `<span class="pick">${LANGS.map(l => `<label for="l-${l}-{{K}}" class="l-${l}">${l.toUpperCase()}</label>`).join('')}</span>`;
  const osm = '<span><a href="https://www.openstreetmap.org/{{type}}/{{id}}"><span class="wide">OpenStreetMap</span><span class="slim">OSM</span></a></span>';
  const route = `<a class="go" href="${g}">🧭&nbsp;{{T_route}}</a>`;

  const poi = `<div class="kind"><i style="background:{% if tags.c == "san" %}${CATS[0][1]}{% elsif tags.c == "ver" %}${CATS[1][1]}{% elsif tags.c == "gas" %}${CATS[2][1]}{% else %}${CATS[3][1]}{% endif %}"></i>{% if tags.c == "san" %}{{T_san}}{% elsif tags.c == "ver" %}{{T_ver}}{% elsif tags.c == "gas" %}{{T_gas}}{% else %}{{T_att}}{% endif %}</div>
    <div class="name">{{tags.n | default: tags.v}}</div>
    <div class="sub"><span>{{tags.v}}</span>${pick}</div>
    <div class="acts">${route}</div><div class="info">{% if tags.acc %}<span style="color:#8c2f17;">✕&nbsp;{% if tags.acc == "customers" %}{{T_customers}}{% else %}{{T_private}}{% endif %}</span>{% endif %}{% if tags.opening_hours %}<span class="open">🕐&nbsp;{{tags.opening_hours}}</span>{% endif %}${osm}</div>`;

  const whole = k => link(k, '&m={{tags.view}}', '{{L}}').replace(/&/g, '&amp;');
  const place = `<div class="head">${ids.map((_, n) => ring(n)).join('')}<div>
      <div class="name">{{tags.name | default: T_place}}</div>
      <div class="sub"><span>{% if tags.kind == "motorhome" %}🚐{% elsif tags.kind == "tent" %}⛺{% elsif tags.kind == "shelter" %}🛖{% elsif tags.kind == "wild" %}🌲{% else %}🏕️{% endif %}{% if tags.tourism == "camp_site" %}<span class="wide">&nbsp;{{T_campsite}}</span>{% else %}&nbsp;{{T_pitchsite}}{% endif %}</span>${pick}</div>
    </div></div>
    <div class="tabs">${ids.map((_, n) => `<label for="p${n}-{{K}}" class="t${n}"><b>{{tags.s${n}}}</b> {{T_p${n}}}</label>`).join('')}</div>
    ${ids.map((_, n) => score(n, id)).join('\n    ')}
    <div class="acts">${route}${ids.map((k, n) => k === id ? '' : `<a class="only q${n} all" href="${whole(k)}">{{T_whole}}<span class="wide">&nbsp;↗</span></a>`).join('')}</div>
    <div class="chips">${chips}</div>
    ${offen}<div class="info">
      <span class="row{% unless tags["addr:street"] or tags["addr:city"] %} co{% endunless %}">📍&nbsp;<a href="${g}">${adr}</a></span>
      {% if tags.opening_hours %}<span class="open">🕐&nbsp;{{tags.opening_hours}}</span>{% endif %}
      {% if tags.phone %}<span>📞&nbsp;<a href="tel:{{tags.phone}}">{{tags.phone}}</a></span>{% endif %}
      {% if tags.website %}<span class="ic"><a href="{{tags.website}}" title="{{T_website}}">🌐<b>&nbsp;{{T_website}}</b></a></span>{% endif %}
      {% if tags.email %}<span class="ic"><a href="mailto:{{tags.email}}" title="{{T_email}}">✉️<b>&nbsp;{{T_email}}</b></a></span>{% endif %}${osm}
      {% if tags.operator %}<span class="by">🏢&nbsp;{{tags.operator}}</span>{% endif %}
      {% if L != tags.lg %}<span class="keep only q${ids.indexOf(id)}"><a href="${whole(id)}">{{T_keep}}&nbsp;↗</a></span>{% endif %}
      {% if offen != "" %}<span class="miss">{{T_open}}: {{offen | remove_first: ", "}}</span>{% endif %}
    </div><div class="hint">{{T_more}}</div>`;

  // Several hits under the cursor: one is open, the others are buttons below.
  // OPEN describes the open one.
  const OPEN = s => `.card:has(>.w:checked)>${s},div:not(:has(.w:checked))>div:first-child>.card>${s}`;
  // The close button lies outside, after the card. z-index:0 keeps every layer of the
  // card, such as the sticky head, below it.
  const css = `:host{display:block;position:relative;z-index:0;margin:-5px -1px -9px}:host::before{content:"";position:absolute;inset:-22px -12px;z-index:-1;pointer-events:auto}
@media(hover:hover){:host::before{inset:-26px -22px}}
div:has(>div>.card){display:flex;flex-wrap:wrap;gap:5px;width:min(366px,calc(66vw - 20px));}div:has(>div>.card){max-height:calc(100dvh - 50px)!important;overflow:hidden auto!important;overscroll-behavior:contain;scrollbar-width:none}div>hr{display:none}div:has(>.card){max-width:100%}
div:has(>.card>.w:checked),div:not(:has(.w:checked))>div:first-child:has(>.card){width:100%;order:-1}
.card{font:12px/1.35 system-ui,sans-serif;color:#17262e}.r{position:absolute;opacity:0;pointer-events:none}.only,.lang{display:none}.body{display:none}${OPEN('.body')}{display:block}
.also{display:block;max-width:175px;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 8px;border-radius:6px;background:#eef1f3;cursor:pointer;font-size:11.5px}.also:hover{background:#d9e0e4}${OPEN('.also')}{display:none}
.card a{color:#0a58a8;text-decoration:underline}
${LANGS.map(l => `.L-${l}:checked~.body .lang.l-${l}{display:block}.L-${l}:checked~.body .pick .l-${l}{background:#dfe5e8;color:#17262e}`).join('')}
${ids.map((_, n) => `.P${n}:checked~.body .q${n}{display:block}.P${n}:checked~.body .all.q${n}{display:block}.P${n}:checked~.body .t${n}{background:${SHADE[0][1]};color:#fff}`).join('')}
.head{display:flex;align-items:center;gap:8px}.head svg{flex:none;margin:0 0 0 -5px}.head>div{flex:1;min-width:0}.name{font-weight:700;font-size:16px;line-height:1.2;padding-right:12px;overflow-wrap:anywhere}.kind{font-weight:600}.kind i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px}
.sub{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:3px;color:#43555f}.pick{flex:none;font-size:10.5px;font-weight:600}.pick label{display:inline-block;padding:2px 4px;border-radius:4px;cursor:pointer;color:#43555f}
.tabs{display:flex;gap:2px;margin:5px 0;border-radius:6px;overflow:hidden;text-align:center;font-size:10.5px;white-space:nowrap}.tabs label{flex:1 1 auto;padding:4px 2px;background:#eef1f3;cursor:pointer}.tabs label:hover,.pick label:hover{background:#d9e0e4}.tabs b{font-size:13px}
.bar{display:flex;gap:2px;height:7px;border-radius:4px;overflow:hidden}.bar>div{background:#E6ECEE}.bar>div>div{height:100%}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;margin:4px 0 5px}.grid>div{min-width:0}.g{display:flex;align-items:center}.g i{width:8px;height:8px;border-radius:2px;margin-right:5px}.g span{margin-left:auto;color:#43555f}.g b{color:#17262e}.d{color:#43555f;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:13px}
.card .all{font-weight:600;text-decoration:none;background:#dcebee;color:#1F5563;padding:4px 10px;border-radius:6px}.card .all:hover{background:#c9dfe4}.chips{display:flex;flex-wrap:wrap;gap:3px;font-size:11px}.chips span{border-radius:5px;padding:1px 6px;background:#eef1f3;white-space:nowrap}.chips .chipJa{background:#e2f1e7;color:#14512f}.chips .chipNein{background:#fbe3dc;color:#8c2f17;font-weight:600}.chips .chipFehlt{background:#fff;color:#7c4a39;box-shadow:inset 0 0 0 1px #dcc8c0}.chips .chipStern{background:#fff0c7;color:#5c4300;font-weight:600}
.info .miss{color:#43555f}.info{margin-top:4px;font-size:11.5px;line-height:17px}.info>span{display:inline-block}.info>span{margin-right:12px}.info>.only{display:none}${ids.map((_, n) => `.P${n}:checked~.body .info>.q${n}`).join()}{display:inline-block}.info>.miss{display:block;margin:0}.chips:not(:has(span)){display:none}.info a{white-space:nowrap}.ic b{font-weight:400}.acts{display:flex;gap:5px;margin:2px 0 6px}.acts>a{flex:1 1 auto;text-align:center;font-size:11.5px;white-space:nowrap}.card .go{background:${SHADE[0][1]};color:#fff;font-weight:600;text-decoration:none;padding:4px 10px;border-radius:6px}.card .go:hover{background:#1F5563}
@media(max-width:580px),(hover:none){div:has(>div>.card){max-height:max(170px,calc(50dvh - 29px))!important}}
@media(max-width:580px){
${LANGS.map(l => `.L-${l}:checked~.body .lang.l-${l}`).join()}{display:flex;flex-direction:column}.chips{order:1}.info{order:2}
.head{position:sticky;top:0;z-index:1;background:#fff;gap:5px;padding-bottom:4px}.head svg{width:42px;height:42px;margin:0 0 0 -3px}.name{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sub{margin:1px 0 0;gap:4px;justify-content:flex-start}.sub>span:first-child{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pick{display:flex}.pick label{padding:2px 5px}
.tabs{font-size:10px;line-height:12px;margin:0 0 4px}.tabs label{padding:2px 0;min-width:0}.tabs b{display:block;line-height:14px}.bar{height:6px}
.grid{grid-template-columns:1fr;gap:0;margin:2px 0 3px;line-height:15px}.grid>div{position:relative}.d{position:absolute;left:99px;right:50px;top:1px;padding:0}
.wide{display:none}div:has(>div>.card>.full) .spot{display:none}.chips{gap:2px;line-height:14px}.chips span{padding:1px 4px}
.acts{margin:0 0 4px}.acts>a{padding:4px 1px;font-size:10.5px;min-width:0;letter-spacing:-.1px}.card .go{flex:1 1 38%}.card .all{flex:1 1 55%}.chips{font-size:10.5px}
.info{display:flex;flex-wrap:wrap;gap:0 9px;margin-top:3px;font-size:11px;line-height:15.5px}.ic b{position:absolute;opacity:0;width:0;overflow:hidden}.ic a{display:block;font-size:13px;padding:0 3px;text-decoration:none}.info>.co{display:none}.info>span{margin:0;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}.info>.row{flex:0 0 100%}.info>.open,.info>.miss{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}.also{max-width:100%}}
@media(max-width:580px) and (max-height:690px){.info>.miss,.info>.by{display:none}.grid{line-height:14px}.acts>a{padding:3px 1px}.info{line-height:15px;margin-top:2px}.info>.open{-webkit-line-clamp:1}}
@media(max-width:380px){.card .acts>a{font-size:10px}.card .go{flex-basis:28%}}
.tap,.hint,.slim{display:none}@media(max-width:580px){.slim{display:inline}}
@media(hover:hover){@keyframes room{from{min-height:300px}}div:has(>div>.card>.full){animation:room 10ms}.hint{color:#5d6e77;font-size:11px;margin-top:5px}
div:has(>div>.card):not(:has(.full:checked)){overflow:visible!important}${['.acts', '.info'].map(s => `div:has(>div>.card):not(:has(.full:checked)) .tabs~${s}`).join()},div:has(>div>.card):not(:has(.full:checked)) .d{display:none}
div:has(>div>.card):not(:has(.full:checked)) .grid{grid-template-columns:repeat(4,auto);justify-content:space-between;gap:0 6px;margin:5px 0 7px}div:has(>div>.card):not(:has(.full:checked)) .g{display:block;white-space:nowrap;font-size:11.5px}div:has(>div>.card):not(:has(.full:checked)) .g i{display:inline-block}div:has(>div>.card):not(:has(.full:checked)) .g span{display:block;margin:0 0 0 13px;font-size:12px}div:has(>div>.card):not(:has(.full:checked)) .g b{font-size:14px}
div:has(>div>.card):not(:has(.full:checked)) :is(.tap,.hint){display:block}.tap{position:absolute;inset:-26px -22px;z-index:2;cursor:pointer}}
.r:focus-visible~.body .tabs,.r:focus-visible~.body .pick{outline:2px solid #1d6fd1}`;
  // Preview and full card. MapLibre places a card once, by its size at that
  // moment. So it starts with the height of the full card (room), shrinks to the
  // preview at once, and still fits when a click opens it. The click lands on
  // the label .tap, which also covers the bubble. Touch has no preview.
  // The cursor also hits the area below the bubble. One card is enough.
  const one = '{% if tags.score %}{% unless tags.pt %}div:has(>.k-{{id}}p)~div:has(>.k-{{id}}){display:none}{% endunless %}{% endif %}';
  return `{%- capture K -%}{{id}}{% if tags.pt %}p{% endif %}{%- endcapture -%}{% if tags.c or tags.score %}<div class="card k-{{K}}"><style>${css}${one}</style>
  <input class="r w" type="radio" name="w" id="w-{{K}}">
  ${LANGS.map(l => `<input class="r L-${l}" type="radio" name="l-{{K}}" id="l-${l}-{{K}}"{% if tags.lg == "${l}" %} checked{% endif %}>`).join('')}
  {% if tags.score %}${ids.map((k, n) => `<input class="r P${n}" type="radio" name="p-{{K}}" id="p${n}-{{K}}"${k === id ? ' checked' : ''}>`).join('')}{% endif %}
  {% if tags.score %}<input class="r full" type="checkbox" id="f-{{K}}">{% endif %}
  <label class="also{% if tags.c %} spot{% endif %}" for="w-{{K}}">{% if tags.score %}<b>{{tags.score}}</b> {{tags.name | default: tags.tourism}}{% else %}{{tags.n | default: tags.v}}{% endif %}</label>
  <div class="body">{% if tags.score %}<label class="tap" for="f-{{K}}"></label>{% endif %}{%- assign LS = "${LANGS.join(',')}" | split: "," -%}{% for L in LS %}<div class="lang l-{{L}}">${texts}
  {% if tags.c %}${poi}{% else %}${place}{% endif %}
  </div>{% endfor %}</div></div>{% endif %}`;
}

// Up to zoom 10 dots and labels, above that the bubbles.
function layers() {
  const L = [], size = (a, b) => ['interpolate', ['linear'], ['get', 'score'], 0, a, 100, b];
  const out = ['interpolate', ['linear'], ['zoom'], 9.8, 1, 10.2, 0];
  const over = { 'icon-overlap': 'always', 'icon-ignore-placement': true };
  for (const l of structuredClone(doc.style.layers)) {
    if (/^camp-(disc|tent|star|dot|stars)$/.test(l.id)) continue;
    if (l.id === 'poi-icon') l.paint['icon-color'] = ['match', ['get', 'c'], ...PINS.flat(), '#9AA5B1'];
    if (l.id === 'camp-area') l.paint['fill-color'] = SHADE[1][1];
    if (l.id === 'camp-outline') l.paint['line-color'] = SHADE[1][1];
    if (l.id === 'camp-hitarea') { l.maxzoom = 10.2; if (Array.isArray(l.paint['icon-opacity'])) l.paint['icon-opacity'] = out; }
    if (l.id === 'camp-hitarea' || l.id === 'camp-label') l.filter = ['all', l.filter, ['has', 'pt']];
    if (l.id === 'camp-label') {
      L.push({ id: 'camp-far', type: 'symbol', maxzoom: 10.2, filter: ['has', 'pt'],
        layout: { 'icon-image': ['get', 'far'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 6, size(0.2, 0.42), 8, size(0.28, 0.58), 10, size(0.42, 0.78)], ...over,
          'symbol-sort-key': ['+', ['get', 'score'], ['case', ['has', 'st'], 100, 0]] }, paint: { 'icon-opacity': out } });
      // Labels push each other away, the best one wins.
      L.push({ id: 'camp-top', type: 'symbol', maxzoom: 10.2, filter: ['all', ['has', 'pt'], ['has', 'top']],
        layout: { 'icon-image': ['get', 'top'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.72, 10, 0.95], 'icon-padding': 3,
          'symbol-sort-key': ['-', 0, ['+', ['get', 'score'], ['case', ['has', 'st'], 15, 0]]] }, paint: { 'icon-opacity': out } });
      L.push({ id: 'camp-seal', type: 'symbol', minzoom: 9.8, filter: ['has', 'pt'],
        layout: { 'icon-image': ['get', 'img'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, size(0.42, 0.78), 12, size(0.52, 0.96), 16, size(0.66, 1.15)], ...over, 'symbol-sort-key': ['get', 'score'] },
        paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], 9.8, 0, 10.2, 1] } });
      l.layout['text-offset'] = ['case', ['has', 'st'], ['literal', [0, 3.3]], ['literal', [0, 2.4]]];
    }
    L.push(l);
  }
  return L;
}

// Panel at the bottom left, where it covers the cards least. It cannot reach
// into the cards, so it has a language choice of its own.
const PANEL = {
  de: ['Bewertungsmodus', 'So liest du die Bubbles', 'Zahl', 'Punkte von 100', 'Ring', 'Lange Bögen zählen viel, volle Bögen sind erfüllt.', 'Mitte', 'Gelber Stern', 'Platz mit Sternen, die Anzahl steht darunter', 'je dunkler, desto mehr Punkte', 'Ausschnitt neu berechnen', 'Alle Angaben stammen aus OpenStreetMap. Was fehlt, kann dort jeder ergänzen.'],
  en: ['Scoring mode', 'How to read the bubbles', 'Number', 'points out of 100', 'Ring', 'Long arcs weigh more, full arcs are fully met.', 'Centre', 'Yellow star', 'starred site, the number is shown below', 'the darker, the more points', 'Score this area again', 'All facts come from OpenStreetMap. Anyone can add what is missing there.'],
  fr: ['Mode de notation', 'Lire les bulles', 'Chiffre', 'points sur 100', 'Anneau', 'Un arc long compte plus, un arc plein est entièrement rempli.', 'Centre', 'Étoile jaune', 'camping étoilé, le nombre est indiqué dessous', 'plus c’est foncé, plus il y a de points', 'Recalculer cette zone', 'Les données viennent d’OpenStreetMap. Chacun peut y compléter ce qui manque.'],
  es: ['Modo de puntuación', 'Cómo leer las burbujas', 'Número', 'puntos de 100', 'Anillo', 'Un arco largo cuenta más, un arco lleno está cumplido.', 'Centro', 'Estrella amarilla', 'camping con estrellas, el número está debajo', 'cuanto más oscuro, más puntos', 'Recalcular esta zona', 'Los datos vienen de OpenStreetMap. Cualquiera puede completar lo que falta.'],
  it: ['Modalità di valutazione', 'Come leggere le bolle', 'Numero', 'punti su 100', 'Anello', 'Un arco lungo conta di più, un arco pieno è soddisfatto.', 'Centro', 'Stella gialla', 'campeggio con stelle, il numero è sotto', 'più è scuro, più punti', 'Ricalcola quest’area', 'I dati vengono da OpenStreetMap. Chiunque può aggiungere ciò che manca.'],
};
// Words that the base has already translated.
const word = (l, w) => doc.popupTemplate.split(l === 'en' ? '{%- else -%}' : `{%- when '${l}' -%}`)[1].match(new RegExp(`T_${w} = '([^']+)'`))[1];

const FAR = {
  de: ['Übersicht', 'Schilder zeigen die besten Plätze'], en: ['Overview', 'labels show the best places'],
  fr: ['Vue large', 'les étiquettes montrent les meilleurs lieux'], es: ['Vista general', 'las etiquetas muestran los mejores lugares'],
  it: ['Panoramica', 'le etichette mostrano i luoghi migliori'],
};

// The panel is plain HTML and cannot know the visible area. Two ways keep it.
// A form without an address sends to the page itself, "#map&m=" included, so
// reloading opens the full map right here. The mode sits in the same address
// behind "query=", a link cannot change one and keep the other. Only the editor
// view restores the area seen last, hence the links to it and the note below them.
const here = file => `https://overpass-ultra.us/#run&amp;query=url:${RAW}${file}`;
// Short word for reloading, the way to another mode, label of the quiet row
const HOW = {
  de: ['Neu berechnen', 'Anderer Modus: Platz antippen, Modus wählen, <b>Ganze Karte neu laden</b>.', 'Mit Skript, im sichtbaren Ausschnitt'],
  en: ['Score again', 'Other mode: tap a place, choose a mode, <b>Reload the whole map</b>.', 'With script view, in the visible area'],
  fr: ['Recalculer', 'Autre mode : touchez un lieu, choisissez un mode, <b>Recharger la carte</b>.', 'Avec le script, dans la zone visible'],
  es: ['Recalcular', 'Otro modo: toca un lugar, elige un modo, <b>Recargar el mapa</b>.', 'Con el script, en la zona visible'],
  it: ['Ricalcola', 'Altra modalità: tocca un luogo, scegli una modalità, <b>Ricarica la mappa</b>.', 'Con lo script, nell’area visibile'],
};

function control(id) {
  const C = 2 * Math.PI * 20.5; let o = 0;
  const arcs = CATS.map(([, c], i) => { const L = C * P[id].max[i] / 100, a = (col, f) => `<circle r="20.5" stroke="${col}" stroke-dasharray="${((L - 2) * f).toFixed(1)} 130" stroke-dashoffset="${(-o).toFixed(1)}"/>`, s = a('#E6ECEE', 1) + a(c, [1, 0.6, 0.8, 0.5][i]); o += L; return s; }).join('');
  const dot = (c, w) => `<span class="n"><i style="background:${c}"></i>${w}</span> `;
  const body = l => { const T = PANEL[l], n = k => P[k].n[LANGS.indexOf(l)]; return `<div class="lang l-${l}"><div class="x t">${HOW[l][1]}</div>
<div class="h">${T[1]}</div><div class="l"><svg viewBox="-40 -40 80 80" width="76" height="76">${deco('4')}<circle r="25" fill="#fff"/><g transform="rotate(-90)" fill="none" stroke-width="6">${arcs}</g><circle r="15.5" fill="${SHADE[1][1]}"/><text y="5.8" text-anchor="middle" font-weight="700" font-size="16.5" fill="#fff">76</text></svg><div>
<b>${T[2]}</b> ${T[3]}<br><b>${T[4]}</b> ${CATS.map(([k, c]) => dot(c, word(l, k))).join('')}<br>${T[5]}<br><b>${T[6]}</b> ${T[9]}<br><span class="n sc">0 ${SHADE.toReversed().map(([, c]) => `<i style="background:${c}"></i>`).join('')} 100</span><br><b>${T[7]}</b> ${T[8]}<br><b>${FAR[l][0]}</b> ${FAR[l][1]}</div></div><div class="x">${T[11]}</div>
<div class="pick">${LANGS.map(x => `<label for="b-${x}" class="l-${x}">${x.toUpperCase()}</label>`).join('')}</div>
<div class="s">${HOW[l][2]}<br>${ids.filter(k => k !== id).map(k => `<a href="${here(fileOf(k, l))}">${n(k)}&nbsp;↗</a>`).join('')}</div></div>`; };
  const html = `<div class="maplibregl-ctrl maplibregl-ctrl-group p">${LANGS.map((l, i) => `<input class="r L-${l}" type="radio" name="b" id="b-${l}"${l === (cur.lang === 'auto' ? 'en' : cur.lang) ? ' checked' : ''}>`).join('')}<details><summary><img src="${LOGO}" width="26" height="26" alt="">${LANGS.map((l, i) => `<span class="lang l-${l}"><span class="w">${PANEL[l][0]}: </span><b>${P[id].n[i]}</b></span>`).join('')}</summary>${LANGS.map(body).join('')}</details>
<form action="" method="get"><button class="re">↻&nbsp;${LANGS.map(l => `<span class="lang l-${l}"><span class="w">${PANEL[l][10]}</span><span class="m">${HOW[l][0]}</span></span>`).join('')}&nbsp;↗</button><span class="f5">(F5)</span></form></div>`;
  const css = `.p{padding:3px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;color:#17262e;max-width:min(390px,calc(100vw - 20px));max-height:calc(100vh - 60px);overflow:auto}.r{position:absolute;opacity:0;pointer-events:none}.lang{display:none}
${LANGS.map(l => `.L-${l}:checked~details .lang.l-${l}{display:block}.L-${l}:checked~details summary .lang.l-${l},.L-${l}:checked~form .lang.l-${l}{display:inline}.L-${l}:checked~details .pick .l-${l}{background:#eef1f3;color:#17262e}`).join('')}
summary{padding:7px 11px;cursor:pointer;font-size:14px;border-radius:9px}summary:hover{background:#eef1f3}summary img{vertical-align:middle;margin:-3px 7px -1px 3px}.s{padding:5px 11px 7px;font-size:11.5px;color:#5d6e77;border-top:1px solid #e6ecee}.s a{display:inline-block;padding:3px 12px 3px 0;color:#43555f}.t{color:#5d6e77;font-size:11.5px}.m{display:none}
.h{font-weight:600;padding:8px 11px 2px}.l{display:flex;gap:12px;padding:2px 11px 6px;font-size:12.5px;line-height:1.65}.l svg{flex:none}.n{white-space:nowrap}.l i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px 0 2px}.l .sc i{width:22px;margin:0;border-radius:0}.p form{margin:0;padding:3px 8px 6px}.p .re{all:unset;box-sizing:border-box;padding:6px 11px;border-radius:8px;background:#dcebee;color:#1F5563;font-weight:600;font-size:13.5px;cursor:pointer;white-space:nowrap}.p .re:hover{background:#c9dfe4}.p .re:focus-visible{outline:2px solid #1d6fd1}@media(hover:none){.f5{display:none}}.f5{color:#43555f;padding:0 6px}.x{padding:2px 11px 8px;font-size:12.5px}.pick{display:flex;gap:1px;padding:2px 5px 6px;font-size:11.5px;font-weight:600}.pick label{padding:4px 8px;border-radius:5px;cursor:pointer;color:#4c5f69}
@media(max-width:640px),(max-height:480px){.p{margin:0 0 18px 6px!important;max-width:calc(100vw - 62px);max-height:calc(100dvh - 44px)}.p:not(:has([open])){display:flex;align-items:center}.p form{padding:3px 5px 3px 2px}.p:not(:has([open])) .re{padding:6px 9px}.p:not(:has([open])) .w{display:none}.p:not(:has([open])) .m{display:inline}summary{padding:7px 5px;white-space:nowrap}summary img{margin-left:0}}`;
  return { type: 'HTMLControl', position: 'bottom-left', options: { html, css } };
}

// The credits. The built-in line starts open and only folds when the map moves.
// This one starts folded, "© OpenStreetMap" stays readable as the licence asks.
function credits() {
  const a = (u, w) => `<a href="${u}">${w}</a>`;
  const html = `<div class="maplibregl-ctrl c"><details><summary aria-label="Credits">© OpenStreetMap <b>i</b></summary><div>${a('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors')} ${a('https://openfreemap.org', 'OpenFreeMap')} ${a('https://www.openmaptiles.org/', '© OpenMapTiles')} ${a('https://maplibre.org/', 'MapLibre')} ${a('https://overpass-ultra.us/', 'Ultra')} ${a(`https://overpass-ultra.us/#query=url:${RAW}${cur.self}`, 'View Query')}</div></details></div>`;
  const css = `.c{margin:0 4px 2px 0!important;position:relative;font:10px/14px system-ui,sans-serif;color:#43555f}summary{list-style:none;cursor:pointer;white-space:nowrap;text-shadow:0 0 2px #fff,0 0 2px #fff,0 0 3px #fff}summary::-webkit-details-marker{display:none}summary b{display:inline-block;width:14px;border-radius:7px;background:#fff;text-align:center;font-family:serif;font-size:11px;text-shadow:none}
.c div{position:absolute;right:0;bottom:18px;width:max-content;max-width:min(280px,calc(100vw - 20px));box-sizing:border-box;padding:7px 10px;border-radius:8px;background:#fff;box-shadow:0 1px 5px #0004;font-size:11.5px;line-height:19px}.c a{color:#0a58a8;margin-right:8px;white-space:nowrap}`;
  return { type: 'HTMLControl', position: 'bottom-right', options: { html, css } };
}

// Ring with tent for the title and the tab, tile with tent for the panel.
const asset = f => 'data:image/svg+xml,' + encodeURIComponent(fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8').trim());
const ICON = asset('favicon.svg'), LOGO = asset('app-icon.svg');

function map(id, lang) {
  cur = { lang, self: fileOf(id, lang) };
  const o = { server: doc.server, popupOnHover: true, title: lang === 'de' ? 'Campingkarte' : 'Campsite Scoring', icon: ICON, options: { hash: 'm', center: [8.2, 56], zoom: 11, bearingSnap: 180, maxPitch: 0, attributionControl: false },
    controls: [control(id), credits(), { type: 'NavigationControl', position: 'bottom-right', options: { showCompass: false } }, { type: 'GeolocateControl', position: 'bottom-right', options: { zoomToUserAccuracy: false } }],
    popupTemplate: popup(id), transform: transform(id), style: { layers: layers() } };
  const text = yaml.dump(o, { lineWidth: -1 });
  if (/^---/m.test(text)) throw Error('--- in the front matter');
  return `---\n# ${TIP[lang] || TIP.en}\n# Built by src/build.mjs from src/base.ultra. Do not edit by hand in the repository.\n# Scoring mode: ${P[id].n[1]}. Language: ${lang === 'auto' ? 'follows the browser' : lang}.\n${cur.self === MAIN ? header : ''}${text}---\n${query}`;
}

// All maps as { file name: text }. `only` limits the build to one file.
export function build(base = fs.readFileSync(BASE, 'utf8'), only) {
  const [, head, q] = base.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  doc = yaml.load(head); query = q;
  header = head.match(/^(?:#.*\n)*/)[0];
  const files = {};
  for (const id of ids) for (const lang of ['auto', ...LANGS]) if (!only || only === fileOf(id, lang)) files[fileOf(id, lang)] = map(id, lang);
  return files;
}

// Pictures of the README that follow the rules
export function pictures(base = fs.readFileSync(BASE, 'utf8')) {
  const colours = Object.fromEntries(CATS);
  const says = { balanced: 'a bit of everything', motorhome: 'dump station and water first', family: 'playgrounds and pools count more', 'no-car': 'groceries and a bakery on foot' };
  return { 'images/distances.svg': distances(base, colours), 'images/modes.svg': modes(P, colours, says),
    ...Object.fromEntries(Object.entries(BUTTONS).map(([k, [text, o]]) => [`assets/buttons/${k}.svg`, button(text, o)])) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check'), files = { ...build(), ...pictures() };
  let stale = 0;
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(ROOT, name);
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) continue;
    stale++;
    if (check) { console.log('out of date: ' + name); continue; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  console.log(`${Object.keys(files).length} files, ${stale} ${check ? 'out of date' : 'written'}`);
  process.exit(check && stale ? 1 : 0);
}
