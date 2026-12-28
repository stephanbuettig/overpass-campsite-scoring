// Baut die Testkarten aus campsite-scoring.ultra: alte Karte und Ringe verschmolzen.
//   node entwurf/bauen.mjs <Zielordner> <Adresse, unter der die Dateien liegen, mit / am Ende>
// Die öffentliche Karte wird nur gelesen. Trifft eine Ersetzung nicht genau
// einmal, bricht der Bau ab.
import fs from 'node:fs';
import * as yaml from 'js-yaml';

const [out, base] = process.argv.slice(2);
const src = fs.readFileSync(new URL('../campsite-scoring.ultra', import.meta.url), 'utf8');
const [, head, query] = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
const doc = yaml.load(head);
const once = (t, a, b) => { if (t.split(a).length !== 2) throw Error('Stelle nicht eindeutig: ' + a.slice(0, 70)); return t.replace(a, () => b); };

const P = {
  ausgewogen: { n: ['Ausgewogen', 'Balanced', 'Équilibré', 'Equilibrado', 'Equilibrato'], max: [45, 25, 18, 12], js: 'null' },
  wohnmobil: { n: ['Wohnmobil', 'Motorhome', 'Camping-car', 'Autocaravana', 'Camper'], max: [50, 25, 17, 8],
    js: '{ max: [50, 25, 17, 8], san: [[0.5, { sanitary_dump_station: 1 }], [0.3, { drinking_water: 1, water_point: 1 }], [0.1, { toilets: 1 }], [0.1, { shower: 1, public_bath: 0.6 }]] }' },
  familie: { n: ['Familie', 'Family', 'Famille', 'Familia', 'Famiglia'], max: [38, 22, 12, 28],
    js: '{ max: [38, 22, 12, 28], san: [[0.4, { toilets: 1 }], [0.35, { shower: 1, public_bath: 0.6 }], [0.15, { drinking_water: 1, water_point: 1 }], [0.1, { laundry: 1 }]] }' },
  'ohne-auto': { n: ['Ohne Auto', 'No car', 'Sans voiture', 'Sin coche', 'Senza auto'], max: [35, 45, 15, 5],
    js: '{ max: [35, 45, 15, 5], ver: [[0.55, CAT.ver.slots[0].use], [0.3, { bakery: 1, pastry: 0.5 }], [0.1, CAT.ver.slots[2].use], [0.1, CAT.ver.slots[3].use]] }' },
};
const ids = Object.keys(P);
// Vier Farben aus dem Set "Petroff 10" (arXiv 2107.02270, auch in Matplotlib), aufgehellt, die auch bei Rot-Gruen- und Blau-Gelb-Schwaeche auseinanderzuhalten
// sind. test.mjs rechnet das nach. SHADE faerbt Punktzahlen, je dunkler desto besser.
const CATS = [['san', '#C65247'], ['ver', '#A071CD'], ['gas', '#78BDFD'], ['att', '#EE9C5E']];
// Kleine Kartensymbole auf Weiss brauchen mehr Kontrast: gleiche Toene, kraeftiger.
const PINS = [['san', '#C65247'], ['ver', '#9060C0'], ['gas', '#3F90DA'], ['att', '#D9741F']];
const SHADE = [[80, '#2A6675'], [60, '#3C7F8E'], [40, '#86B9C2'], [20, '#A9CED5'], [0, '#C9E0E4']];

// Einstellungen einer Karte. chip: Darstellung der Sterne an der Bubble,
// fern: Darstellung weit herausgezoomt, lang: feste Sprache oder 'auto'.
const STIL = { chip: 1, fern: 4 };
let cur = { ...STIL, lang: 'auto', self: '' };

// Zeichenhilfen. Der Text laeuft im transform und hier fuer die Legende.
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
  // Sterne an der Bubble: [hinter dem Ring, davor]
  function deco(st, chip) {
    var n = Math.min(5, parseInt(st, 10) || 1), i, s = '';
    function sign(bg, fg, star) {
      return '<rect x="-14.5" y="23.5" width="29" height="15.5" rx="7.75" fill="' + bg + '" stroke="#fff" stroke-width="2"/>' +
             spike(6, 31.6, 5.2, 2.2) + ' fill="' + star + '"/>' + say(st.length > 1 ? -4 : -5, 35.8, 12.5, fg, st);
    }
    if (chip === 1) return [spike(0, 0, 37, 22) + ' fill="' + GOLD + '" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' + sign(GOLD, PETROL, PETROL), ''];
    if (chip === 2) {
      for (i = 0; i < n; i++) s += spike((i - (n - 1) / 2) * 10, 31, 5, 2.2) + ' fill="' + GOLD + '"/>';
      return ['', '<rect x="' + (-5 * n - 4) + '" y="23" width="' + (10 * n + 8) + '" height="15" rx="7.5" fill="' + INK + '" stroke="#fff" stroke-width="2"/>' + s];
    }
    if (chip === 3) return [sign(INK, '#fff', GOLD), ''];
    if (chip === 4) {
      for (i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.44;
        s += spike(30 * Math.cos(a), 30 * Math.sin(a), 7.4, 3.3) + ' fill="' + GOLD + '" stroke="' + INK + '" stroke-width="1" stroke-linejoin="round"/>';
      }
      return ['', s];
    }
    return ['<circle r="31" fill="#fff"/><circle r="29" fill="' + GOLD + '"/>' + sign(GOLD, PETROL, PETROL), ''];
  }
`;
const { deco, spike } = new Function(DRAW + 'return { deco: deco, spike: spike };')();

// Ein Platz bekommt eine Bewertung, auch wenn er mehrfach eingetragen ist.
//   1. Flaeche in Flaeche: Teil des umgebenden Platzes, gleich wie sie heisst.
//   2. Punkt in Flaeche: derselbe Platz ohne Namen, mit verwandtem Namen oder
//      wenn der Betreiber so heisst wie der Platz.
//   3. Gleicher Name bis 500 m entfernt: derselbe Platz, Flaechen werden vereint.
// Eigenstaendig bleiben fremde Namen, Gattungsnamen wie "Shelterplads" und
// Eintraege, die sich in der Zugaenglichkeit unterscheiden.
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
  t = once(t, '// Language of the info card.', `// TEST: vier Massstaebe, ACTIVE steuert die Bubbles.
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

  var CHIP = ${cur.chip}, FERN = ${cur.fern};
${DRAW}
  // Bubble. Mitte: Farbe der Klasse und Punktzahl. Ring: ein Bogen je Gruppe,
  // Laenge = Gewicht, Fuellung = erreichte Punkte. Zacken und Marke: Sterne.
  function seal(p) {
    var R = 20.5, C = 2 * Math.PI * R, o = 0, s = '', D = p.st ? deco(p.st, CHIP) : ['', ''];
    p.r_sb = D[0]; p.r_sf = D[1];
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
      '" viewBox="' + -m + ' ' + -m + ' ' + 2 * m + ' ' + 2 * m + '">' + D[0] + '<circle r="25" fill="#fff"/><g transform="rotate(-90)">' + s +
      '</g><circle r="15.5" fill="' + shade(p.score) + '"/><text y="5.8" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="' +
      (p.score > 99 ? 14 : 16.5) + '" fill="' + (p.score < 60 ? INK : '#fff') + '">' + p.score + '</text>' +
      D[1] + '</svg>');
  }

  // Weit herausgezoomt. Wenige verschiedene Bilder, sonst wird Daenemark langsam.
  function pack(m, s) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + 2 * m + '" height="' + 2 * m +
      '" viewBox="' + -m + ' ' + -m + ' ' + 2 * m + ' ' + 2 * m + '">' + s + '</svg>');
  }
  function shade(n) { return ${SHADE.slice(0, -1).map(([n, c]) => `n >= ${n} ? '${c}' : `).join('')}'${SHADE.at(-1)[1]}'; }
  function far(p) {
    var back = p.st ? spike(0, 0, 37, 20) + ' fill="' + GOLD + '" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' : '';
    if (FERN === 1) {
      var C = 2 * Math.PI * 18, o = 0, s = '';
      Object.keys(CAT).forEach(function (k) {
        var L = C * CAT[k].max / 100, w = L - 3, q = Math.round(2 * Math.min(1, p['score_' + k] / CAT[k].max)) / 2;
        function arc(c, l) { return '<circle r="18" stroke="' + c + '" stroke-dasharray="' + l.toFixed(1) + ' 130" stroke-dashoffset="' + (-o).toFixed(1) + '"/>'; }
        s += arc('#E6ECEE', w) + (q ? arc(HUE[k], w * q) : '');
        o += L;
      });
      return pack(39, back + '<circle r="25" fill="#fff"/><g transform="rotate(-90)" fill="none" stroke-width="9">' + s + '</g><circle r="10" fill="' + p.col + '"/>');
    }
    if (FERN === 2) return pack(39, back + '<circle r="20" fill="' + shade(p.score) + '" stroke="#fff" stroke-width="4"/>');
    if (FERN === 3) return pack(26, '<circle r="24" fill="#fff"/><circle r="16" fill="' + (p.st ? GOLD : '#fff') + '" stroke="' + (p.qr > 5 ? '#5B6B75' : p.col) + '" stroke-width="9"/>');
    if (FERN === 4) return pack(26, '<circle r="11" fill="' + shade(p.score) + '" stroke="#fff" stroke-width="4"/>');
    return pack(26, p.st ? spike(0, 0, 24, 11) + ' fill="' + GOLD + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' : '<circle r="8" fill="#fff" stroke="#0B4453" stroke-width="4"/>');
  }
  // Schild der besten Plaetze: Punktzahl, dazu ein Stern bei Plaetzen mit Sternen.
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
      // Das naechste Ziel je Gruppe. d_ in Metern, w_ sein Name.
      Object.keys(ONSITE).forEach(function (k) { if (answer(p[k]) === 'yes') closest.san = { d: 0 }; });
      Object.keys(closest).forEach(function (k) {
        p['d_' + k] = Math.round(closest[k].d);
        if (closest[k].name) p['w_' + k] = closest[k].name;
      });`);
  t = once(t, 'if (z) p.st = z;', 'if (z) p.st = z;\n      p.img = seal(p);\n      p.far = far(p);\n      if (FERN === 4 && p.score >= (p.st ? 40 : 60)) p.top = sign(p);');
  // Zeichen an einer Flaeche setzt MapLibre je Kachel einmal, nah herangezoomt also
  // mehrfach. Darum bekommt jede Flaeche genau einen eigenen Punkt.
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
  // Dubletten: ein Platz, mehrere Eintraege in OpenStreetMap.
  const from = t.indexOf('var areas = camps.filter('), to = t.indexOf('// Grid over the POI.');
  if (from < 0 || to < from) throw Error('Dublettenpruefung nicht gefunden');
  t = t.slice(0, from) + MERGE + t.slice(to);
  t = once(t, "var UI = 'auto'", `var UI = '${cur.lang}'`);
  if (/[^\x00-\xff]/.test(t)) throw Error('Zeichen jenseits von Latin-1');
  return t;
}

const link = (k, view = '', l = cur.lang) => `https://overpass-ultra.us/#map${view}&query=url:${base}karte-${k}${l === 'auto' ? '' : '-' + l}.ultra`;

// Neu berechnen: Ultra merkt sich den Ausschnitt nur fuer seine Editor-Ansicht
// (#run ohne Position). Dort rechnet der Knopf Run den sichtbaren Ausschnitt neu.
// Im Kartenmodus leistet das Neuladen der Seite dasselbe im selben Tab.

// Das Fenster. Ultra erlaubt darin kein JavaScript, wohl aber Auswahlknoepfe und
// CSS. Sprache und Massstab stehen deshalb alle im Fenster, sichtbar ist die Wahl.
const LANGS = ['de', 'en', 'fr', 'es', 'it'];
const MORE = {
  here: ['am Platz', 'on site', 'sur place', 'en el lugar', 'sul posto'],
  none: ['nichts in der Nähe', 'nothing nearby', 'rien à proximité', 'nada cerca', 'nulla vicino'],
  whole: ['Für alle Plätze', 'For all places', 'Pour tous', 'Para todos', 'Per tutti'],
  keep: ['Immer auf Deutsch', 'Always in English', 'Toujours en français', 'Siempre en español', 'Sempre in italiano'],
  open: ['Noch nicht eingetragen', 'Not recorded yet', 'Pas encore renseigné', 'Aún sin datos', 'Non ancora indicato'],
};

function ring(n) {
  const R = 20.5, C = 2 * Math.PI * R; let o = 0;
  const arcs = CATS.map(([k, c], i) => {
    const m = P[ids[n]].max[i], L = C * m / 100, w = L - 2, off = (-o).toFixed(1); o += L;
    return `<circle r="${R}" stroke="#E6ECEE" stroke-dasharray="${w.toFixed(1)} 130" stroke-dashoffset="${off}"/>{% if tags.s${n}_${k} > 0 %}<circle r="${R}" stroke="${c}" stroke-dasharray="{{tags.s${n}_${k} | times: ${(w / m).toFixed(4)} | round: 1}} 130" stroke-dashoffset="${off}"/>{% endif %}`;
  }).join('');
  return `<svg class="only q${n}" viewBox="-40 -40 80 80" width="60" height="60">{{tags.r_sb}}<circle r="25" fill="#fff"/><g transform="rotate(-90)" fill="none" stroke-width="6">${arcs}</g><circle r="15.5" fill="{% if tags.s${n} >= 80 %}${SHADE[0][1]}{% elsif tags.s${n} >= 60 %}${SHADE[1][1]}{% elsif tags.s${n} >= 40 %}${SHADE[2][1]}{% elsif tags.s${n} >= 20 %}${SHADE[3][1]}{% else %}${SHADE[4][1]}{% endif %}"/><text y="5.8" text-anchor="middle" font-weight="700" font-size="{% if tags.s${n} > 99 %}14{% else %}16.5{% endif %}" fill="{% if tags.s${n} < 60 %}#17262e{% else %}#fff{% endif %}">{{tags.s${n}}}</text>{{tags.r_sf}}</svg>`;
}

function score(n, id) {
  const max = P[ids[n]].max;
  return `<div class="only q${n}"><div class="bar">${CATS.map(([k, c], i) => `<div style="flex:${max[i]} 0 0;"><div style="width:{{tags.s${n}_${k} | times: 100 | divided_by: ${max[i]}}}%; background:${c};"></div></div>`).join('')}</div>
    <div class="grid">${CATS.map(([k, c], i) => `<div><div class="g"><i style="background:${c}"></i>{{T_${k}}}<span><b>{{tags.s${n}_${k} | replace: ".", T_dec}}</b>/${max[i]}</span></div><div class="d">{% if tags.d_${k} == 0 %}{{T_here}}{% elsif tags.d_${k} %}{{tags.d_${k}}}&nbsp;m{% else %}{{T_none}}{% endif %}{% if tags.w_${k} %}, {{tags.w_${k} | escape}}{% endif %}</div></div>`).join('')}</div></div>`;
}

const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw Error('Abschnitt fehlt: ' + a); return s.slice(i + a.length, j); };

function popup(id) {
  const old = doc.popupTemplate;
  const words = i => Object.entries(MORE).map(([k, a]) => `{%- assign T_${k} = '${a[i]}' -%}`).join('') + ids.map((k, n) => `{%- assign T_p${n} = '${P[k].n[i]}' -%}`).join('');
  const texts = once(old.slice(0, old.indexOf('{%- assign chip = ')), '{%- case tags.lg -%}', '{%- case L -%}') +
    `{%- case L -%}${LANGS.filter(l => l !== 'en').map(l => `{%- when '${l}' -%}${words(LANGS.indexOf(l))}`).join('\n  ')}\n  {%- else -%}${words(1)}{%- endcase -%}`;

  // Die Chips kommen unveraendert aus der oeffentlichen Karte, nur kleiner und
  // mit einheitlichen Zeichen. Die Art des Platzes steht im Kopf.
  let chips = between(old, '<div style="margin-top:8px; line-height:2.1;">', '{%- capture offen -%}');
  chips = chips.slice(0, chips.lastIndexOf('</div>'));
  chips = once(chips, '<span style="{{chip}}">{% if tags.tourism == "camp_site" %}{{T_campsite}}{% else %}{{T_pitchsite}}{% endif %}</span>\n', '\n')
    .replace(/<span style="\{\{(chip\w*)\}\}">/g, '<span class="$1">').replaceAll('✅&nbsp;', '✓&nbsp;').replaceAll('⚠️&nbsp;', '✕&nbsp;').replace('⭐&nbsp;', '★&nbsp;');
  const offen = '{%- capture offen -%}' + between(old, '{%- capture offen -%}', '{%- endcapture %}') + '{%- endcapture -%}';
  const adr = between(old, '📍&nbsp;<a href="{{gmaps}}{{tags.nav_lat}},{{tags.nav_lon}}" target="_blank" style="{{link}}{{u}}">', '</a>');
  const g = 'https://www.google.com/maps/search/?api=1&amp;query={{tags.nav_lat}},{{tags.nav_lon}}';
  const pick = `<span class="pick">${LANGS.map(l => `<label for="l-${l}-{{K}}" class="l-${l}">${l.toUpperCase()}</label>`).join('')}</span>`;
  const osm = '<span><a href="https://www.openstreetmap.org/{{type}}/{{id}}">OpenStreetMap</a></span>';
  const route = `<a class="go" href="${g}">🧭&nbsp;{{T_route}}</a>`;

  const poi = `<div class="kind"><i style="background:{% if tags.c == "san" %}${CATS[0][1]}{% elsif tags.c == "ver" %}${CATS[1][1]}{% elsif tags.c == "gas" %}${CATS[2][1]}{% else %}${CATS[3][1]}{% endif %}"></i>{% if tags.c == "san" %}{{T_san}}{% elsif tags.c == "ver" %}{{T_ver}}{% elsif tags.c == "gas" %}{{T_gas}}{% else %}{{T_att}}{% endif %}</div>
    <div class="name">{{tags.n | default: tags.v}}</div>
    <div class="sub"><span>{{tags.v}}</span>${pick}</div>
    <div class="info">${route}{% if tags.acc %}<span style="color:#8c2f17;">✕&nbsp;{% if tags.acc == "customers" %}{{T_customers}}{% else %}{{T_private}}{% endif %}</span>{% endif %}{% if tags.opening_hours %}<span>🕐&nbsp;{{tags.opening_hours}}</span>{% endif %}${osm}</div>`;

  const place = `<div class="head">${ids.map((_, n) => ring(n)).join('')}<div>
      <div class="name">{{tags.name | default: T_place}}</div>
      <div class="sub"><span>{% if tags.kind == "motorhome" %}🚐{% elsif tags.kind == "tent" %}⛺{% elsif tags.kind == "shelter" %}🛖{% elsif tags.kind == "wild" %}🌲{% else %}🏕️{% endif %}&nbsp;{% if tags.tourism == "camp_site" %}{{T_campsite}}{% else %}{{T_pitchsite}}{% endif %}</span>${pick}</div>
    </div></div>
    <div class="tabs">${ids.map((_, n) => `<label for="p${n}-{{K}}" class="t${n}"><b>{{tags.s${n}}}</b> {{T_p${n}}}</label>`).join('')}</div>
    ${ids.map((_, n) => score(n, id)).join('\n    ')}
    <div class="chips">${chips}</div>
    ${offen}<div class="info">${route}
      <span>📍&nbsp;<a href="${g}">${adr}</a></span>${osm}
      {% if tags.opening_hours %}<span>🕐&nbsp;{{tags.opening_hours}}</span>{% endif %}
      {% if tags.operator %}<span>🏢&nbsp;{{tags.operator}}</span>{% endif %}
      {% if tags.website %}<span>🌐&nbsp;<a href="{{tags.website}}">{{T_website}}</a></span>{% endif %}
      {% if tags.phone %}<span>📞&nbsp;<a href="tel:{{tags.phone}}">{{tags.phone}}</a></span>{% endif %}
      {% if tags.email %}<span>✉️&nbsp;<a href="mailto:{{tags.email}}">{{T_email}}</a></span>{% endif %}
      ${ids.map((k, n) => { const a = `<a class="only q${n} all" href="${link(k, '&m=13/{{tags.nav_lat}}/{{tags.nav_lon}}', '{{L}}').replace(/&/g, '&amp;')}">`; return k === id ? `{% if L != tags.lg %}${a}{{T_keep}}&nbsp;↗</a>{% endif %}` : `${a}{{T_whole}}&nbsp;↗</a>`; }).join('')}
      {% if offen != "" %}<span class="miss">{{T_open}}: {{offen | remove_first: ", "}}</span>{% endif %}
    </div>`;

  // Liegen mehrere Treffer unter der Maus, ist einer offen, die uebrigen stehen
  // als Knopf darunter. OPEN beschreibt die offene Karte.
  const OPEN = s => `.card:has(>.w:checked)>${s},div:not(:has(.w:checked))>div:first-child>.card>${s}`;
  const css = `:host{display:block;position:relative;margin:-5px -1px -9px}:host::before{content:"";position:absolute;inset:-22px -12px;z-index:-1;pointer-events:auto}
div:has(>div>.card){display:flex;flex-wrap:wrap;gap:5px;width:min(366px,calc(100vw - 80px));overflow:visible!important}div>hr{display:none}div:has(>.card){max-width:100%}
div:has(>.card>.w:checked),div:not(:has(.w:checked))>div:first-child:has(>.card){width:100%;order:-1}
.card{font:12px/1.35 system-ui,sans-serif;color:#17262e}.r{position:absolute;opacity:0;pointer-events:none}.only,.lang{display:none}.body{display:none}${OPEN('.body')}{display:block}
.also{display:block;max-width:175px;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 8px;border-radius:6px;background:#eef1f3;cursor:pointer;font-size:11.5px}.also:hover{background:#d9e0e4}${OPEN('.also')}{display:none}
.card a{color:#0a58a8;text-decoration:underline}
${LANGS.map(l => `.L-${l}:checked~.body .lang.l-${l}{display:block}.L-${l}:checked~.body .pick .l-${l}{background:#dfe5e8;color:#17262e}`).join('')}
${ids.map((_, n) => `.P${n}:checked~.body .q${n}{display:block}.P${n}:checked~.body .all.q${n}{display:inline-block}.P${n}:checked~.body .t${n}{background:${SHADE[0][1]};color:#fff}`).join('')}
.head{display:flex;align-items:center;gap:8px}.head svg{flex:none;margin:-5px 0 -5px -6px}.head>div{flex:1;min-width:0}.name{font-weight:700;font-size:16px;line-height:1.2;padding-right:12px;overflow-wrap:anywhere}.kind{font-weight:600}.kind i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px}
.sub{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:3px;color:#43555f}.pick{flex:none;font-size:10.5px;font-weight:600}.pick label{display:inline-block;padding:2px 4px;border-radius:4px;cursor:pointer;color:#43555f}
.tabs{display:flex;gap:2px;margin:5px 0;border-radius:6px;overflow:hidden;text-align:center;font-size:10.5px;white-space:nowrap}.tabs label{flex:1 1 auto;padding:4px 2px;background:#eef1f3;cursor:pointer}.tabs label:hover,.pick label:hover{background:#d9e0e4}.tabs b{font-size:13px}
.bar{display:flex;gap:2px;height:7px;border-radius:4px;overflow:hidden}.bar>div{background:#E6ECEE}.bar>div>div{height:100%}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;margin:4px 0 5px}.grid>div{min-width:0}.g{display:flex;align-items:center}.g i{width:8px;height:8px;border-radius:2px;margin-right:5px}.g span{margin-left:auto;color:#43555f}.g b{color:#17262e}.d{color:#43555f;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:13px}
.all{font-weight:600}.chips{display:flex;flex-wrap:wrap;gap:3px;font-size:11px}.chips span{border-radius:5px;padding:1px 6px;background:#eef1f3;white-space:nowrap}.chips .chipJa{background:#e2f1e7;color:#14512f}.chips .chipNein{background:#fbe3dc;color:#8c2f17;font-weight:600}.chips .chipFehlt{background:#fff;color:#7c4a39;box-shadow:inset 0 0 0 1px #dcc8c0}.chips .chipStern{background:#fff0c7;color:#5c4300;font-weight:600}
.info .miss{color:#43555f}.info{display:flow-root;margin-top:4px;font-size:11.5px;line-height:17px}.info>span{display:inline-block}.info>span,.info>.all{margin-right:12px}.info>.miss{display:block;margin:0}.chips:not(:has(span)){display:none}.info span{overflow-wrap:anywhere}.card .go{float:right;margin-left:8px;background:${SHADE[0][1]};color:#fff;font-weight:600;text-decoration:none;padding:3px 11px;border-radius:6px;white-space:nowrap}.card .go:hover{background:#1F5563}
@media(max-width:420px){.tabs b{display:block;line-height:1.1}.pick label{padding:2px 3px}.sub{flex-wrap:wrap;gap:2px 8px}}
.r:focus-visible~.body .tabs,.r:focus-visible~.body .pick{outline:2px solid #1d6fd1}`;
  // Die Maus trifft auch die Flaeche unter der Bubble. Dann nur eine Karte.
  const one = '{% if tags.score %}{% unless tags.pt %}div:has(>.k-{{id}}p)~div:has(>.k-{{id}}){display:none}{% endunless %}{% endif %}';
  return `{%- capture K -%}{{id}}{% if tags.pt %}p{% endif %}{%- endcapture -%}{% if tags.c or tags.score %}<div class="card k-{{K}}"><style>${css}${one}</style>
  <input class="r w" type="radio" name="w" id="w-{{K}}">
  ${LANGS.map(l => `<input class="r L-${l}" type="radio" name="l-{{K}}" id="l-${l}-{{K}}"{% if tags.lg == "${l}" %} checked{% endif %}>`).join('')}
  {% if tags.score %}${ids.map((k, n) => `<input class="r P${n}" type="radio" name="p-{{K}}" id="p${n}-{{K}}"${k === id ? ' checked' : ''}>`).join('')}{% endif %}
  <label class="also" for="w-{{K}}">{% if tags.score %}<b>{{tags.score}}</b> {{tags.name | default: tags.tourism}}{% else %}{{tags.n | default: tags.v}}{% endif %}</label>
  <div class="body">{%- assign LS = "${LANGS.join(',')}" | split: "," -%}{% for L in LS %}<div class="lang l-{{L}}">${texts}
  {% if tags.c %}${poi}{% else %}${place}{% endif %}
  </div>{% endfor %}</div></div>{% endif %}`;
}

// Bis Zoom 10 die Fernsicht, darueber die Bubbles. Die Groessen schliessen an.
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
      if (cur.fern === 5) L.push({ id: 'camp-heat', type: 'heatmap', maxzoom: 10.2, filter: ['has', 'pt'], paint: {
        'heatmap-weight': ['interpolate', ['linear'], ['get', 'score'], 0, 0.02, 100, 1],
        'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 1.3], 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 5, 12, 10, 58],
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(255,214,102,0)', 0.15, 'rgba(255,214,102,0.45)', 0.45, 'rgba(247,148,60,0.65)', 0.75, 'rgba(214,72,60,0.75)', 1, 'rgba(140,28,72,0.85)'],
        'heatmap-opacity': out } });
      L.push({ id: 'camp-far', type: 'symbol', maxzoom: 10.2, filter: ['has', 'pt'],
        layout: { 'icon-image': ['get', 'far'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 6, size(0.2, 0.42), 8, size(0.28, 0.58), 10, size(0.42, 0.78)], ...over,
          'symbol-sort-key': ['+', ['get', 'score'], ['case', ['has', 'st'], 100, 0]] }, paint: { 'icon-opacity': out } });
      // Schilder verdraengen einander, das beste gewinnt.
      if (cur.fern === 4) L.push({ id: 'camp-top', type: 'symbol', maxzoom: 10.2, filter: ['all', ['has', 'pt'], ['has', 'top']],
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

// Bedienfeld unten links, dort verdeckt es die Fenster am wenigsten. Es ist von
// ihnen technisch getrennt und hat deshalb eine eigene Sprachwahl.
const PANEL = {
  de: ['Bewertungsmodus', 'So liest du die Bubbles', 'Zahl', 'Punkte von 100', 'Ring', 'Lange Bögen zählen viel, volle Bögen sind erfüllt.', 'Mitte', 'Gelber Stern', 'Platz mit Sternen, die Anzahl steht darunter', 'je dunkler, desto mehr Punkte', 'Ausschnitt neu berechnen', 'Alle Angaben stammen aus OpenStreetMap. Was fehlt, kann dort jeder ergänzen.'],
  en: ['Scoring mode', 'How to read the bubbles', 'Number', 'points out of 100', 'Ring', 'Long arcs weigh more, full arcs are fully met.', 'Centre', 'Yellow star', 'starred site, the number is shown below', 'the darker, the more points', 'Score this area again', 'All facts come from OpenStreetMap. Anyone can add what is missing there.'],
  fr: ['Mode de notation', 'Lire les bulles', 'Chiffre', 'points sur 100', 'Anneau', 'Un arc long compte plus, un arc plein est entièrement rempli.', 'Centre', 'Étoile jaune', 'camping étoilé, le nombre est indiqué dessous', 'plus c’est foncé, plus il y a de points', 'Recalculer cette zone', 'Les données viennent d’OpenStreetMap. Chacun peut y compléter ce qui manque.'],
  es: ['Modo de puntuación', 'Cómo leer las burbujas', 'Número', 'puntos de 100', 'Anillo', 'Un arco largo cuenta más, un arco lleno está cumplido.', 'Centro', 'Estrella amarilla', 'camping con estrellas, el número está debajo', 'cuanto más oscuro, más puntos', 'Recalcular esta zona', 'Los datos vienen de OpenStreetMap. Cualquiera puede completar lo que falta.'],
  it: ['Modalità di valutazione', 'Come leggere le bolle', 'Numero', 'punti su 100', 'Anello', 'Un arco lungo conta di più, un arco pieno è soddisfatto.', 'Centro', 'Stella gialla', 'campeggio con stelle, il numero è sotto', 'più è scuro, più punti', 'Ricalcola quest’area', 'I dati vengono da OpenStreetMap. Chiunque può aggiungere ciò che manca.'],
};
// Woerter, die schon in der oeffentlichen Karte uebersetzt sind.
const word = (l, w) => doc.popupTemplate.split(l === 'en' ? '{%- else -%}' : `{%- when '${l}' -%}`)[1].match(new RegExp(`T_${w} = '([^']+)'`))[1];

const FAR = {
  de: ['Übersicht', ['Ring ohne Zahl, der gelbe Stern bleibt', 'je dunkler, desto mehr Punkte', 'Ringfarbe wie die Mitte, gelb gefüllt mit Sternen', 'Schilder zeigen die besten Plätze', 'je kräftiger, desto mehr gute Plätze']],
  en: ['Overview', ['ring without number, the yellow star stays', 'the darker, the more points', 'ring colour as in the centre, filled yellow for starred sites', 'labels show the best places', 'the stronger, the more good places']],
  fr: ['Vue large', ['anneau sans chiffre, l’étoile jaune reste', 'plus c’est foncé, plus il y a de points', 'couleur comme au centre, rempli de jaune si étoilé', 'les étiquettes montrent les meilleurs lieux', 'plus c’est intense, plus il y a de bons lieux']],
  es: ['Vista general', ['anillo sin número, la estrella amarilla se mantiene', 'cuanto más oscuro, más puntos', 'color como en el centro, relleno amarillo con estrellas', 'las etiquetas muestran los mejores lugares', 'cuanto más intenso, más lugares buenos']],
  it: ['Panoramica', ['anello senza numero, la stella gialla resta', 'più è scuro, più punti', 'colore come al centro, giallo dentro se con stelle', 'le etichette mostrano i luoghi migliori', 'più è intenso, più luoghi buoni']],
};

function control(id) {
  const C = 2 * Math.PI * 20.5; let o = 0;
  const arcs = CATS.map(([, c], i) => { const L = C * P[id].max[i] / 100, a = (col, f) => `<circle r="20.5" stroke="${col}" stroke-dasharray="${((L - 2) * f).toFixed(1)} 130" stroke-dashoffset="${(-o).toFixed(1)}"/>`, s = a('#E6ECEE', 1) + a(c, [1, 0.6, 0.8, 0.5][i]); o += L; return s; }).join('');
  const dot = (c, w) => `<span class="n"><i style="background:${c}"></i>${w}</span> `;
  const body = l => { const T = PANEL[l], n = k => P[k].n[LANGS.indexOf(l)]; return `<div class="lang l-${l}"><div class="s">${ids.map(k => k === id ? `<b>${n(k)}</b>` : `<a href="${link(k, '', l)}">${n(k)}&nbsp;↗</a>`).join('')}</div>
<div class="h">${T[1]}</div><div class="l"><svg viewBox="-40 -40 80 80" width="76" height="76">${deco('4', cur.chip)[0]}<circle r="25" fill="#fff"/><g transform="rotate(-90)" fill="none" stroke-width="6">${arcs}</g><circle r="15.5" fill="${SHADE[1][1]}"/><text y="5.8" text-anchor="middle" font-weight="700" font-size="16.5" fill="#fff">76</text>${deco('4', cur.chip)[1]}</svg><div>
<b>${T[2]}</b> ${T[3]}<br><b>${T[4]}</b> ${CATS.map(([k, c]) => dot(c, word(l, k))).join('')}<br>${T[5]}<br><b>${T[6]}</b> ${T[9]}<br><span class="n sc">0 ${SHADE.toReversed().map(([, c]) => `<i style="background:${c}"></i>`).join('')} 100</span><br><b>${T[7]}</b> ${T[8]}<br><b>${FAR[l][0]}</b> ${FAR[l][1][cur.fern - 1]}</div></div><div class="x">${T[11]}</div>
<div class="pick">${LANGS.map(x => `<label for="b-${x}" class="l-${x}">${x.toUpperCase()}</label>`).join('')}</div></div>`; };
  const html = `<div class="maplibregl-ctrl maplibregl-ctrl-group p">${LANGS.map((l, i) => `<input class="r L-${l}" type="radio" name="b" id="b-${l}"${l === (cur.lang === 'auto' ? 'en' : cur.lang) ? ' checked' : ''}>`).join('')}<details><summary>${LANGS.map((l, i) => `<span class="lang l-${l}">${PANEL[l][0]}: <b>${P[id].n[i]}</b></span>`).join('')}</summary>${LANGS.map(body).join('')}</details>
<a class="re" href="https://overpass-ultra.us/#run&amp;query=url:${base}${cur.self}">↻&nbsp;${LANGS.map(l => `<span class="lang l-${l}">${PANEL[l][10]}</span>`).join('')}&nbsp;↗</a><span class="f5">(F5)</span></div>`;
  const css = `.p{padding:3px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;color:#17262e;max-width:min(390px,calc(100vw - 20px));max-height:calc(100vh - 60px);overflow:auto}.r{position:absolute;opacity:0;pointer-events:none}.lang{display:none}
${LANGS.map(l => `.L-${l}:checked~details .lang.l-${l}{display:block}.L-${l}:checked~details summary .lang.l-${l},.L-${l}:checked~.re .lang.l-${l}{display:inline}.L-${l}:checked~details .pick .l-${l}{background:#eef1f3;color:#17262e}`).join('')}
summary{padding:7px 11px;cursor:pointer;font-size:14px;border-radius:9px}summary:hover{background:#eef1f3}.s{display:flex;flex-wrap:wrap;gap:3px;padding:4px 7px}.s a,.s b{padding:7px 10px;border-radius:8px;color:inherit;text-decoration:none;font-weight:600;background:#eef1f3}.s b{background:${SHADE[0][1]};color:#fff}.s a:hover{background:#d9e0e4}
.h{font-weight:600;padding:8px 11px 2px}.l{display:flex;gap:12px;padding:2px 11px 6px;font-size:12.5px;line-height:1.65}.l svg{flex:none}.n{white-space:nowrap}.l i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px 0 2px}.l .sc i{width:22px;margin:0;border-radius:0}.re{display:inline-block;padding:5px 11px 7px;color:#0a58a8;font-weight:600;font-size:13.5px}@media(hover:none){.f5{display:none}}.f5{color:#43555f;padding-right:10px}.x{padding:2px 11px 8px;font-size:12.5px}.pick{display:flex;gap:1px;padding:2px 5px 6px;font-size:11.5px;font-weight:600}.pick label{padding:4px 8px;border-radius:5px;cursor:pointer;color:#4c5f69}
@media(max-width:640px){.p{margin-bottom:52px!important}}`;
  return { type: 'HTMLControl', position: 'bottom-left', options: { html, css } };
}

// Symbol fuer Kopfzeile und Tab.
const ICON = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="-26 -26 52 52"><circle r="25" fill="#fff"/><g fill="none" stroke-width="6"><circle r="20.5" stroke="${CATS[0][1]}" stroke-dasharray="55 130"/><circle r="20.5" stroke="${CATS[1][1]}" stroke-dasharray="30 130" stroke-dashoffset="-58"/><circle r="20.5" stroke="${CATS[2][1]}" stroke-dasharray="20 130" stroke-dashoffset="-91"/><circle r="20.5" stroke="${CATS[3][1]}" stroke-dasharray="12 130" stroke-dashoffset="-114"/></g><circle r="15.5" fill="${SHADE[1][1]}"/></svg>`);

function write(id, name, set = {}) {
  cur = { ...STIL, lang: 'auto', ...set, self: name };
  const o = { server: doc.server, popupOnHover: true, title: 'Campingkarte', icon: ICON, options: { hash: 'm', center: [8.2, 56], zoom: 11 },
    controls: [control(id), { type: 'NavigationControl', position: 'top-right' }, { type: 'GeolocateControl', position: 'top-right' }],
    popupTemplate: popup(id), transform: transform(id), style: { layers: layers() } };
  const text = yaml.dump(o, { lineWidth: -1 });
  if (/^---/m.test(text)) throw Error('--- im Kopf');
  fs.mkdirSync(`${out}/${name}`.replace(/\/[^/]*$/, ''), { recursive: true });
  fs.writeFileSync(`${out}/${name}`, `---\n# TESTKARTE, Bewertungsmodus ${P[id].n[0]}. Gebaut von entwurf/bauen.mjs, nicht von Hand ändern.\n${text}---\n${query}`);
}
// Je Bewertungsmodus eine Karte in der Browsersprache und fuenf mit fester Sprache.
for (const id of ids) for (const lang of ['auto', ...LANGS]) write(id, `karte-${id}${lang === 'auto' ? '' : '-' + lang}.ultra`, { lang });
// Stilvarianten zum Vergleich.
for (let n = 1; n <= 5; n++) write('ausgewogen', `varianten/variante-${n}.ultra`, { lang: 'de', chip: n, fern: n });
