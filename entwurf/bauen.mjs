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
const CATS = [['san', '#734a08'], ['ver', '#ac39ac'], ['gas', '#C77400'], ['att', '#0d7a52']];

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
  var HUE = { san: '#734a08', ver: '#ac39ac', gas: '#C77400', att: '#0d7a52' };

  // Bubble. Mitte: Farbe der Klasse und Punktzahl. Ring: ein Bogen je Gruppe,
  // Laenge = Gewicht, Fuellung = erreichte Punkte. Zacken und Marke: Sterne.
  function seal(p) {
    var R = 20.5, C = 2 * Math.PI * R, o = 0, s = '', star = '';
    var m = p.st ? 39 : 26, dark = p.qr === 3 || p.qr > 4;
    Object.keys(CAT).forEach(function (k) {
      var L = C * CAT[k].max / 100, w = L - 2, f = w * Math.min(1, p['score_' + k] / CAT[k].max);
      function arc(c, l) {
        return '<circle r="' + R + '" fill="none" stroke="' + c + '" stroke-width="6" stroke-dasharray="' +
               l.toFixed(1) + ' 130" stroke-dashoffset="' + (-o).toFixed(1) + '"/>';
      }
      s += arc('#dde3e6', w) + (f > 0.4 ? arc(HUE[k], f) : '');
      o += L;
    });
    if (p.st) {
      var pts = [];
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 37;
        pts.push((r * Math.cos(a)).toFixed(1) + ',' + (r * Math.sin(a)).toFixed(1));
      }
      star = '<polygon points="' + pts.join(' ') + '" fill="' + p.col + '" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>';
    }
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + 2 * m + '" height="' + 2 * m +
      '" viewBox="' + -m + ' ' + -m + ' ' + 2 * m + ' ' + 2 * m + '">' + star + '<circle r="25" fill="#fff"/><g transform="rotate(-90)">' + s +
      '</g><circle r="15.5" fill="' + p.col + '"/><text y="5.8" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="' +
      (p.score > 99 ? 14 : 16.5) + '" fill="' + (dark ? '#17262e' : '#fff') + '">' + p.score + '</text>' +
      (p.st ? '<circle cx="21" cy="21" r="10" fill="#fff" stroke="' + p.col + '" stroke-width="2.5"/><text x="21" y="25.3" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="12" fill="#17262e">' + p.st + '</text>' : '') + '</svg>');
  }

  // Language of the info card.`);
  t = once(t, '|score(_\\w+)?|[ar]_\\w+)$/', '|score(_\\w+)?|[ardw]_\\w+|s[0-3](_\\w+)?|img)$/');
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
  t = once(t, 'if (z) p.st = z;', 'if (z) p.st = z;\n      p.img = seal(p);');
  // Zeichen an einer Flaeche setzt MapLibre je Kachel einmal, nah herangezoomt also
  // mehrfach. Darum bekommt jede Flaeche genau einen eigenen Punkt.
  t = once(t, 'data.features = others.concat(camps);', `data.features = others.concat(camps, camps.filter(function (c) {
      if (c.geometry.type === 'Point') c.properties.pt = 1;
      return c.geometry.type !== 'Point';
    }).map(function (c) {
      var v = vertices(c.geometry), xs = v.map(function (q) { return q[0]; }), ys = v.map(function (q) { return q[1]; });
      function mid(a) { return (Math.min.apply(null, a) + Math.max.apply(null, a)) / 2; }
      var m = [mid(xs), mid(ys)];
      if (polygons(c.geometry).length && !contains(c.geometry, m)) m = navPoint(c) || m;
      return { type: 'Feature', id: c.id, geometry: { type: 'Point', coordinates: m }, properties: Object.assign({}, c.properties, { pt: 1 }) };
    }));`);
  if (/[^\x00-\xff]/.test(t)) throw Error('Zeichen jenseits von Latin-1');
  return t;
}

const link = (k, view = '') => `https://overpass-ultra.us/#run&map${view}&query=url:${base}karte-${k}.ultra`;

// Das Fenster. Ultra erlaubt darin kein JavaScript, wohl aber Auswahlknoepfe und
// CSS. Sprache und Massstab stehen deshalb alle im Fenster, sichtbar ist die Wahl.
const LANGS = ['de', 'en', 'fr', 'es', 'it'];
const MORE = {
  here: ['am Platz', 'on site', 'sur place', 'en el lugar', 'sul posto'],
  none: ['nichts in der Nähe', 'nothing nearby', 'rien à proximité', 'nada cerca', 'nulla vicino'],
  whole: ['Ganze Karte so bewerten', 'Score the whole map this way', 'Noter toute la carte ainsi', 'Puntuar así todo el mapa', 'Valuta così tutta la mappa'],
};
const A = 'color:#0a58a8; font-weight:600; text-decoration:underline; white-space:nowrap;';

function ring(n) {
  const R = 20.5, C = 2 * Math.PI * R; let o = 0;
  const arcs = CATS.map(([k, c], i) => {
    const m = P[ids[n]].max[i], L = C * m / 100, w = L - 2, off = (-o).toFixed(1); o += L;
    return `<circle r="${R}" stroke="#dde3e6" stroke-dasharray="${w.toFixed(1)} 130" stroke-dashoffset="${off}"/>{% if tags.s${n}_${k} > 0 %}<circle r="${R}" stroke="${c}" stroke-dasharray="{{tags.s${n}_${k} | times: ${(w / m).toFixed(4)} | round: 1}} 130" stroke-dashoffset="${off}"/>{% endif %}`;
  }).join('');
  const star = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 37; return (r * Math.cos(a)).toFixed(1) + ',' + (r * Math.sin(a)).toFixed(1); }).join(' ');
  return `<svg class="only q${n}" viewBox="-39 -39 78 78" width="80" height="80" style="margin:0 -3px -6px -2px;">{% if tags.st %}<polygon points="${star}" fill="{{tags.col}}"/>{% endif %}<circle r="25" fill="#fff"/><g transform="rotate(-90)" fill="none" stroke-width="6">${arcs}</g><circle r="15.5" fill="{{tags.col}}"/><text y="5.8" text-anchor="middle" font-weight="700" font-size="{% if tags.s${n} > 99 %}14{% else %}16.5{% endif %}" fill="{% if tags.qr == 3 or tags.qr > 4 %}#17262e{% else %}#fff{% endif %}">{{tags.s${n}}}</text>{% if tags.st %}<circle cx="21" cy="21" r="10" fill="#fff" stroke="{{tags.col}}" stroke-width="2.5"/><text x="21" y="25.3" text-anchor="middle" font-weight="700" font-size="12" fill="#17262e">{{tags.st}}</text>{% endif %}</svg>`;
}

function score(n, id) {
  const max = P[ids[n]].max;
  return `<div class="only q${n}">
      <div style="display:flex; gap:2px; height:10px; margin:9px 0 6px;">${CATS.map(([k, c], i) => `<div style="flex:${max[i]} 0 0; background:#dde3e6; overflow:hidden;${i === 0 ? ' border-radius:5px 0 0 5px;' : i === 3 ? ' border-radius:0 5px 5px 0;' : ''}"><div style="height:100%; width:{{tags.s${n}_${k} | times: 100 | divided_by: ${max[i]}}}%; background:${c};"></div></div>`).join('')}</div>
      <table style="width:100%; border-collapse:collapse; margin-bottom:9px;">${CATS.map(([k, c], i) => `
        <tr><td style="padding:2px 6px 2px 0; white-space:nowrap; vertical-align:top;"><span style="display:inline-block; width:9px; height:9px; border-radius:2px; background:${c}; margin-right:6px;"></span>{{T_${k}}}</td><td style="padding:2px 6px; width:99%; max-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#4c5f69;">{% if tags.d_${k} == 0 %}{{T_here}}{% elsif tags.d_${k} %}{{tags.d_${k}}}&nbsp;m{% else %}{{T_none}}{% endif %}{% if tags.w_${k} %}, {{tags.w_${k} | escape}}{% endif %}</td><td style="padding:2px 0; text-align:right; white-space:nowrap; vertical-align:top;"><b>{{tags.s${n}_${k} | replace: ".", T_dec}}</b><span style="color:#5d6e77;">/${max[i]}</span></td></tr>`).join('')}
      </table>${ids[n] === id ? '' : `
      <div style="margin:-3px 0 9px;"><a href="${link(ids[n], '&m=13/{{tags.nav_lat}}/{{tags.nav_lon}}').replace(/&/g, '&amp;')}" style="${A}">{{T_whole}}&nbsp;↗</a></div>`}
    </div>`;
}

function popup(id) {
  let t = doc.popupTemplate;
  const words = i => Object.entries(MORE).map(([k, a]) => `{%- assign T_${k} = '${a[i]}' -%}`).join('') + ids.map((k, n) => `{%- assign T_p${n} = '${P[k].n[i]}' -%}`).join('');
  t = once(t, '{%- case tags.lg -%}', '{%- case L -%}');
  t = once(t, '{%- assign chip = ', `{%- case L -%}${LANGS.filter(l => l !== 'en').map(l => `{%- when '${l}' -%}${words(LANGS.indexOf(l))}`).join('\n  ')}\n  {%- else -%}${words(1)}{%- endcase -%}\n  {%- assign chip = `);
  // Chips ruhiger: gleiche Angaben, gleiche Reihenfolge, einheitliche Zeichen.
  const C = 'display:inline-block; border-radius:6px; padding:3px 8px; margin:0 1px 5px 0; line-height:1.35; white-space:nowrap;';
  t = t.replace(/(assign (chip\w*) = ')[^']*'/g, (_, a, n) => a + C + { chip: ' background:#eef1f3; color:#26363f;', chipJa: ' background:#e2f1e7; color:#14512f;', chipNein: ' background:#fbe3dc; color:#8c2f17; font-weight:600;',
    chipFehlt: ' background:#fff; color:#7c4a39; box-shadow:inset 0 0 0 1px #dcc8c0;', chipStern: ' background:#fff0c7; color:#5c4300; font-weight:600;' }[n] + "'");
  t = t.replaceAll('✅&nbsp;', '✓&nbsp;').replaceAll('⚠️&nbsp;{{T_no', '✕&nbsp;{{T_no').replace('⭐&nbsp;{{tags.st}}', '★&nbsp;{{tags.st}}');
  // Route steht unten im Rahmen. Hier trifft es das Fenster der Einrichtungen.
  t = t.replace(/ *<a href="\{\{gmaps\}\}\{\{tags\.nav_lat[^\n]*T_route\}\}<\/span><\/a> &nbsp;\n/, '');
  // Kopf mit Ring, dann Massstaebe, Balken, naechste Ziele.
  const a = t.indexOf('<div style="max-width:320px;'), chips = '<div style="margin-top:8px; line-height:2.1;">', b = t.indexOf(chips);
  if (a < 0 || b < a) throw Error('Kopf der Karte nicht gefunden');
  const top = `<div>
    <div style="display:flex; align-items:center; gap:10px;">
      <div style="flex:none;">${ids.map((_, n) => ring(n)).join('')}</div>
      <div style="min-width:0;">
        <div style="font-weight:700; font-size:17px; line-height:1.22;">{{tags.name | default: T_place}}</div>
        <div style="color:#4c5f69; margin-top:2px;">{% if tags.kind == "motorhome" %}🚐{% elsif tags.kind == "tent" %}⛺{% elsif tags.kind == "shelter" %}🛖{% elsif tags.kind == "wild" %}🌲{% else %}🏕️{% endif %} {% if tags.tourism == "camp_site" %}{{T_campsite}}{% else %}{{T_pitchsite}}{% endif %}${ids.map((_, n) => `<span class="only in q${n}">, <b style="color:#17262e;">{{tags.s${n}}}/100</b></span>`).join('')}</div>
      </div>
    </div>
    <div class="tabs">${ids.map((_, n) => `<label for="p${n}-{{K}}" class="t${n}"><b>{{tags.s${n}}}</b>{{T_p${n}}}</label>`).join('')}</div>
    ${ids.map((_, n) => score(n, id)).join('\n    ')}
    <div style="margin-bottom:1px;">`;
  t = t.slice(0, a) + top + t.slice(b + chips.length);
  // Die Art des Platzes steht jetzt im Kopf.
  t = once(t, '<span style="{{chip}}">{% if tags.tourism == "camp_site" %}{{T_campsite}}{% else %}{{T_pitchsite}}{% endif %}</span>\n', '\n');
  t = once(t, '📋&nbsp;{{T_data}}: ', '<span style="letter-spacing:1px; color:#17262e;">{% for i in (1..tags.dn) %}{% if i <= tags.dk %}●{% else %}○{% endif %}{% endfor %}</span> {{T_data}}: ');
  t = t.replaceAll('color:#777; font-size:11px;', 'color:#4c5f69; font-size:11.5px;').replaceAll('margin-top:7px; color:#555;', 'margin-top:5px; color:#4c5f69; font-size:11.5px;');
  // Fuss: Route als Knopf, der Rest als Verweise.
  const f = t.lastIndexOf('<div style="margin-top:8px; padding-top:6px;'), g = t.lastIndexOf('{% endif %}');
  const foot = `<div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px 14px; margin-top:9px;">
      {% if tags.website %}<a href="{{tags.website}}" style="${A}">{{T_website}}</a>{% endif %}
      {% if tags.phone %}<a href="tel:{{tags.phone}}" style="${A}">{{tags.phone}}</a>{% endif %}
      {% if tags.email %}<a href="mailto:{{tags.email}}" style="${A}">{{T_email}}</a>{% endif %}
      <a href="https://www.openstreetmap.org/{{type}}/{{id}}" style="${A}">OSM</a>
    </div>
  </div>
  `;
  t = t.slice(0, f) + foot + t.slice(g);
  const css = `:host{display:block;max-height:calc(50vh - 28px);overflow:auto;scrollbar-width:thin}.card{width:300px;max-width:100%;font:12.5px/1.4 system-ui,sans-serif;color:#17262e}.r{position:absolute;opacity:0;pointer-events:none}.only,.lang,.go span{display:none}.lang{max-height:calc(50vh - 95px);overflow:auto;scrollbar-width:thin;background:linear-gradient(#fff0,#fff 70%) bottom/100% 36px no-repeat local,linear-gradient(#17262e00,#17262e33) bottom/100% 12px no-repeat scroll}
${LANGS.map(l => `.L-${l}:checked~.lang.l-${l}{display:block}.L-${l}:checked~.pick .l-${l}{background:#eef1f3;color:#17262e}.L-${l}:checked~.pick .w-${l}{display:inline}.L-${l}:focus-visible~.pick .l-${l}{outline:3px solid #1d6fd1;outline-offset:1px}`).join('')}
.P0~.lang{min-height:150px}${ids.map((_, n) => `.P${n}:checked~.lang .q${n}{display:block}.P${n}:checked~.lang .in.q${n}{display:inline}.P${n}:checked~.lang .t${n}{background:#17262e;color:#fff}.P${n}:focus-visible~.lang .t${n}{outline:3px solid #1d6fd1;outline-offset:-3px}`).join('')}
.tabs{display:flex;gap:2px;margin-top:11px;border-radius:8px;overflow:hidden;text-align:center;font-size:10.5px}.tabs label{flex:1 1 0;min-width:0;padding:6px 1px;background:#eef1f3;cursor:pointer}.tabs label:hover,.pick label:hover{background:#d9e0e4}.tabs b{display:block;font-size:16px;line-height:1.2}
.pick{display:flex;align-items:center;gap:1px;margin-top:8px;padding-top:9px;border-top:1px solid #dde3e6;font-size:11px;font-weight:600}.pick label{padding:4px 7px;border-radius:5px;cursor:pointer;color:#4c5f69}.go{margin-right:auto;background:#17262e;color:#fff;font-size:12.5px;text-decoration:none;padding:7px 13px;border-radius:7px}.go:hover{background:#2c424d}`;
  // Ein Klick auf die Bubble trifft auch die Flaeche darunter. Dann nur ein Fenster.
  const one = '{% if tags.score %}{% unless tags.pt %}div:has(>.k-{{id}}):has(~div>.k-{{id}}p),div:has(>.k-{{id}}):has(~div>.k-{{id}}p)+hr,div:has(>.k-{{id}}p)~div:has(>.k-{{id}}),div:has(>.k-{{id}}p)~hr:has(+div>.k-{{id}}){display:none}{% endunless %}{% endif %}';
  // Die Kennungen tragen die OSM-Nummer: an einer Stelle koennen mehrere Fenster stehen.
  return `{%- capture K -%}{{id}}{% if tags.pt %}p{% endif %}{%- endcapture -%}{% if tags.c or tags.score %}<div class="card k-{{K}}"><style>${css}${one}</style>
  ${LANGS.map(l => `<input class="r L-${l}" type="radio" name="l-{{K}}" id="l-${l}-{{K}}"{% if tags.lg == "${l}" %} checked{% endif %}>`).join('')}
  {% if tags.score %}${ids.map((k, n) => `<input class="r P${n}" type="radio" name="p-{{K}}" id="p${n}-{{K}}"${k === id ? ' checked' : ''}>`).join('')}{% endif %}
  {%- assign LS = "${LANGS.join(',')}" | split: "," -%}
  {% for L in LS %}<div class="lang l-{{L}}">
  ${t}
  </div>{% endfor %}
  <div class="pick"><a class="go" href="https://www.google.com/maps/search/?api=1&amp;query={{tags.nav_lat}},{{tags.nav_lon}}">🧭&nbsp;${LANGS.map(l => `<span class="w-${l}">${word(l, 'route')}</span>`).join('')}</a>${LANGS.map(l => `<label for="l-${l}-{{K}}" class="l-${l}">${l.toUpperCase()}</label>`).join('')}</div>
  </div>{% endif %}`;
}

// Bis Zoom 10 die bisherigen Punkte und Sterne, darueber die Ringe.
function layers() {
  const old = ['camp-hitarea', 'camp-star', 'camp-dot', 'camp-stars'], L = [];
  const size = (a, b) => ['interpolate', ['linear'], ['get', 'score'], 0, a, 100, b];
  for (const l of structuredClone(doc.style.layers)) {
    if (/^camp-(disc|tent)$/.test(l.id)) continue;
    if (old.includes(l.id)) {
      l.maxzoom = 10.2;
      for (const k of ['icon-opacity', 'text-opacity']) if (Array.isArray(l.paint[k])) l.paint[k] = ['interpolate', ['linear'], ['zoom'], 9.8, 1, 10.2, 0];
    }
    if (old.includes(l.id) || l.id === 'camp-label') l.filter = ['all', l.filter, ['has', 'pt']];
    if (l.id === 'camp-label') {
      L.push({ id: 'camp-seal', type: 'symbol', minzoom: 9.8, filter: ['has', 'pt'],
        layout: { 'icon-image': ['get', 'img'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, size(0.42, 0.78), 12, size(0.52, 0.96), 16, size(0.66, 1.15)],
          'icon-overlap': 'always', 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 'score'] },
        paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], 9.8, 0, 10.2, 1] } });
      l.layout['text-offset'] = [0, 2.7];
    }
    L.push(l);
  }
  return L;
}

// Bedienfeld unten links, dort verdeckt es die Fenster am wenigsten. Es ist von
// ihnen technisch getrennt und hat deshalb eine eigene Sprachwahl.
const PANEL = {
  de: ['Maßstab', 'So liest du die Bubbles', 'Zahl', 'Punkte von 100', 'Ring', 'Lange Bögen zählen viel, volle Bögen sind erfüllt.', 'Mitte', 'Zacken', 'Platz mit Sternen, Anzahl in der kleinen Marke', 'unbekannt'],
  en: ['Profile', 'How to read the bubbles', 'Number', 'points out of 100', 'Ring', 'Long arcs weigh more, full arcs are fully met.', 'Centre', 'Points', 'site with stars, the small badge shows how many', 'unknown'],
  fr: ['Profil', 'Lire les bulles', 'Chiffre', 'points sur 100', 'Anneau', 'Un arc long compte plus, un arc plein est entièrement rempli.', 'Centre', 'Pointes', 'camping étoilé, le badge indique le nombre', 'inconnu'],
  es: ['Perfil', 'Cómo leer las burbujas', 'Número', 'puntos de 100', 'Anillo', 'Un arco largo cuenta más, un arco lleno está cumplido.', 'Centro', 'Puntas', 'camping con estrellas, la insignia indica cuántas', 'desconocido'],
  it: ['Profilo', 'Come leggere le bolle', 'Numero', 'punti su 100', 'Anello', 'Un arco lungo conta di più, un arco pieno è soddisfatto.', 'Centro', 'Punte', 'campeggio con stelle, il distintivo ne indica il numero', 'sconosciuto'],
};
// Woerter, die schon in der oeffentlichen Karte uebersetzt sind.
const word = (l, w) => doc.popupTemplate.split(l === 'en' ? '{%- else -%}' : `{%- when '${l}' -%}`)[1].match(new RegExp(`T_${w} = '([^']+)'`))[1];

function control(id) {
  const C = 2 * Math.PI * 20.5; let o = 0;
  const arcs = CATS.map(([, c], i) => { const L = C * P[id].max[i] / 100, a = (col, f) => `<circle r="20.5" stroke="${col}" stroke-dasharray="${((L - 2) * f).toFixed(1)} 130" stroke-dashoffset="${(-o).toFixed(1)}"/>`, s = a('#dde3e6', 1) + a(c, [1, 0.6, 0.8, 0.5][i]); o += L; return s; }).join('');
  const dot = (c, w) => `<span class="n"><i style="background:${c}"></i>${w}</span> `;
  const body = l => { const T = PANEL[l], n = k => P[k].n[LANGS.indexOf(l)]; return `<div class="lang l-${l}"><div class="s">${ids.map(k => k === id ? `<b>${n(k)}</b>` : `<a href="${link(k)}">${n(k)}&nbsp;↗</a>`).join('')}</div>
<div class="h">${T[1]}</div><div class="l"><svg viewBox="-26 -26 52 52" width="58" height="58"><circle r="25" fill="#fff"/><g transform="rotate(-90)" fill="none" stroke-width="6">${arcs}</g><circle r="15.5" fill="#2E9E52"/><text y="5.8" text-anchor="middle" font-weight="700" font-size="16.5" fill="#fff">76</text></svg><div>
<b>${T[2]}</b> ${T[3]}<br><b>${T[4]}</b> ${CATS.map(([k, c]) => dot(c, word(l, k))).join('')}<br>${T[5]}<br><b>${T[6]}</b> ${[['#2563C9', 'deluxe'], ['#2E9E52', 'serviced'], ['#A03CB0', 'glamping'], ['#E8A33D', 'standard'], ['#D4562B', 'basic'], ['#7A8794', 'single']].map(([c, w]) => dot(c, word(l, w))).join('')}${dot('#9AA5B1', T[9])}<br><b>${T[7]}</b> ${T[8]}</div></div>
<div class="pick">${LANGS.map(x => `<label for="b-${x}" class="l-${x}">${x.toUpperCase()}</label>`).join('')}</div></div>`; };
  const html = `<div class="maplibregl-ctrl maplibregl-ctrl-group p">${LANGS.map((l, i) => `<input class="r L-${l}" type="radio" name="b" id="b-${l}"${i ? '' : ' checked'}>`).join('')}<details><summary>${LANGS.map((l, i) => `<span class="lang l-${l}">${PANEL[l][0]}: <b>${P[id].n[i]}</b></span>`).join('')}</summary>${LANGS.map(body).join('')}</details></div>`;
  const css = `.p{padding:3px;border-radius:12px;font:13px/1.5 system-ui,sans-serif;color:#17262e;max-width:min(390px,calc(100vw - 20px));max-height:70vh;overflow:auto}.r{position:absolute;opacity:0;pointer-events:none}.lang{display:none}
${LANGS.map(l => `.L-${l}:checked~details .lang.l-${l}{display:block}.L-${l}:checked~details summary .lang.l-${l}{display:inline}.L-${l}:checked~details .pick .l-${l}{background:#eef1f3;color:#17262e}`).join('')}
summary{padding:7px 11px;cursor:pointer;font-size:14px;border-radius:9px}summary:hover{background:#eef1f3}.s{display:flex;flex-wrap:wrap;gap:3px;padding:4px 7px}.s a,.s b{padding:7px 10px;border-radius:8px;color:inherit;text-decoration:none;font-weight:600;background:#eef1f3}.s b{background:#17262e;color:#fff}.s a:hover{background:#d9e0e4}
.h{font-weight:600;padding:8px 11px 2px}.l{display:flex;gap:12px;padding:2px 11px 6px;font-size:12.5px;line-height:1.65}.l svg{flex:none}.n{white-space:nowrap}.l i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px 0 2px}.pick{display:flex;gap:1px;padding:2px 5px 6px;font-size:11.5px;font-weight:600}.pick label{padding:4px 8px;border-radius:5px;cursor:pointer;color:#4c5f69}
@media(max-width:640px){.p{margin-bottom:52px!important}}`;
  return { type: 'HTMLControl', position: 'bottom-left', options: { html, css } };
}

fs.mkdirSync(out, { recursive: true });
for (const id of ids) {
  const o = { server: doc.server, popupOnHover: false, options: { center: [8.2, 56], zoom: 11 },
    controls: [control(id), { type: 'NavigationControl', position: 'top-right' }, { type: 'GeolocateControl', position: 'top-right' }],
    popupTemplate: popup(id), transform: transform(id), style: { layers: layers() } };
  const text = yaml.dump(o, { lineWidth: -1 });
  if (/^---/m.test(text)) throw Error('--- im Kopf');
  fs.writeFileSync(`${out}/karte-${id}.ultra`, `---\n# TESTKARTE, Maßstab ${P[id].n[0]}. Gebaut von entwurf/bauen.mjs, nicht von Hand ändern.\n${text}---\n${query}`);
}
