// The test page: the map of the .ultra files on a page of its own. Rules, look
// and card come unchanged from maps/*.ultra, so there is one source for both.
// Only what Overpass Ultra does around them is rebuilt here, plus what it
// cannot do: switching the mode in place and a card at the bottom on phones.
import { Map, Popup, NavigationControl, GeolocateControl, AttributionControl } from 'maplibre-gl';
import * as yaml from 'js-yaml';
import osm2geojson from 'osm2geojson-ultra';
import { Liquid } from 'liquidjs';
import DOMPurify from 'dompurify';
import { TEXT, MODES, LANGS } from './text.mjs';
import { icon, MODE_ICONS } from './icons.mjs';

// Both allow use by any website. The server of the .ultra files does not.
const SERVERS = [['https://overpass.private.coffee/api/interpreter', 30], ['https://overpass-api.de/api/interpreter', 60]];
const MIN_ZOOM = 8;
const $ = s => document.querySelector(s);
const phone = matchMedia('(max-width:700px),(hover:none)');

const hash = new URLSearchParams(location.hash.slice(1));
const browser = (navigator.languages || []).map(l => l.slice(0, 2)).find(l => LANGS.includes(l));
let mode = MODES.includes(hash.get('mode')) ? hash.get('mode') : 'balanced';
let lang = LANGS.includes(hash.get('lang')) ? hash.get('lang') : browser || 'en';
// Drafts to compare, chosen in the address: &design=a, b, c or d
document.body.dataset.design = ['a', 'b', 'c', 'd'].includes(hash.get('design')) ? hash.get('design') : 'a';
for (const [d, s] of [['a', '#bar'], ['b', '#modes'], ['b', '#tools'], ['c', '#bar']]) if (document.body.dataset.design === d) $(s).classList.add('glass');
let raw = null, area = null, features = [], file = null, busy = null, card = null, popup = null, turn = 0;

// One .ultra file, read the way Ultra reads it
const files = {};
const read = (m, l) => files[m + l] ??= (async () => {
  const r = await fetch(`../maps/${m}-${l}.ultra`);
  if (!r.ok) throw Error('map file ' + r.status);
  const [, head, query] = (await r.text()).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const doc = yaml.load(head);
  const { default: score } = await import('data:text/javascript;base64,' + btoa(doc.transform));
  return { doc, query, score, layers: doc.style.layers, template: new Liquid().parse(doc.popupTemplate) };
})().catch(e => { delete files[m + l]; throw e; });

const T = () => TEXT[lang];
function texts() {
  document.documentElement.lang = lang;
  document.title = T().title;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T()[e.dataset.t]; });
  $('#modes').setAttribute('aria-label', T().mode);
  document.querySelectorAll('#modes button').forEach((b, i) => {
    b.lastChild.textContent = b.title = T().modes[i];
    b.setAttribute('aria-label', T().modes[i]);
    b.setAttribute('aria-pressed', MODES[i] === mode);
  });
  const i = MODES.indexOf(mode);
  $('#now').innerHTML = icon(MODE_ICONS[i]) + `<span>${T().modes[i]}</span>` + icon('down');
  $('#lang').value = lang; $('#code').textContent = lang.toUpperCase();
  $('#help').title = T().help; $('#help').setAttribute('aria-label', T().help);
  slide();
  $('#shut').setAttribute('aria-label', T().close);
}
function remember() {
  const h = new URLSearchParams(location.hash.slice(1));
  h.set('mode', mode); h.set('lang', lang);
  history.replaceState(null, '', '#' + decodeURIComponent(h.toString()));
}
// The marker behind the active mode glides to the next one
function slide() {
  const b = $('#modes [aria-pressed=true]'), s = $('#modes').style;
  if (b) { s.setProperty('--x', b.offsetLeft + 'px'); s.setProperty('--w', b.offsetWidth + 'px'); }
}
const say = (key, kind = '') => { const e = $('#say'); e.textContent = key ? T()[key] : ''; e.className = kind; e.hidden = !key; };

// ---- map ----
const map = new Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty', hash: 'm',
  center: [8.2, 56], zoom: 11, maxPitch: 0, dragRotate: false, attributionControl: false,
});
map.touchZoomRotate.disableRotation();
map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
const here = new GeolocateControl({ positionOptions: { enableHighAccuracy: true } });
map.addControl(here, 'bottom-right');
map.addControl(new AttributionControl({ compact: true, customAttribution: '<a href="https://overpass.private.coffee">Overpass by Private.coffee</a>' }), 'bottom-left');

// Bubbles and labels are pictures in the data (data:image/svg+xml)
map.setMissingStyleImageResolver(async id => {
  if (!id.startsWith('data:image/svg+xml')) return;
  const image = new Image();
  image.src = id;
  await image.decode();
  const ratio = devicePixelRatio > 1 ? 2 : 1;
  image.width *= ratio; image.height *= ratio;
  if (!map.hasImage(id)) map.addImage(id, image, { pixelRatio: ratio });
});
const ready = new Promise(ok => map.once('style.load', ok)).then(() => {
  for (const s of ['maki', 'temaki']) map.addSprite(s, new URL(`sprites/${s}`, location.href.split('#')[0]).href);
  map.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
});

let shown = [];
async function draw() {
  const mine = ++turn, f = await read(mode, lang);
  await ready;
  if (mine !== turn) return;                     // a later click won
  file = f;
  for (const id of shown) map.removeLayer(id);
  shown = f.layers.map(l => { map.addLayer({ ...l, source: 'places' }); return l.id; });
  features = raw ? f.score(structuredClone(raw)).features : [];
  map.getSource('places').setData({ type: 'FeatureCollection', features });
  if (card) { const again = find(card.key); again ? open(again, true, card.at) : close(); }
}

// ---- data ----
const view = () => { const b = map.getBounds(); return [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]; };
const inside = () => { if (!area) return false; const v = view(), e = 1e-6; return v[0] >= area[0] - e && v[1] >= area[1] - e && v[2] <= area[2] + e && v[3] <= area[3] + e; };
function button() {
  const far = map.getZoom() < MIN_ZOOM, b = $('#load');
  b.hidden = !!busy || inside();
  b.disabled = far;
  b.innerHTML = (far ? '' : icon('again')) + `<span>${far ? T().closer : T().load}</span>`;
}
const pause = (s, signal) => new Promise((ok, no) => {
  const t = setTimeout(ok, s * 1000);
  signal.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }, { once: true });
});
async function ask(query, signal) {
  let last;
  for (let round = 0; round < 3; round++) {
    let wait = 10;
    if (round) say('busy', 'wait');
    for (const [url, limit] of SERVERS) {
      try {
        const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.any([signal, AbortSignal.timeout(limit * 1000)]) });
        // A busy server says how long to stay away
        if (!r.ok) { wait = Math.max(wait, Math.min(60, +r.headers.get('retry-after') || 0)); throw Error(url + ' ' + r.status); }
        const json = await r.json();
        // Overpass reports a query that ran out of time with status 200
        if (/runtime error|timed out/i.test(json.remark || '')) throw Error(json.remark);
        return json;
      } catch (e) {
        if (signal.aborted) throw e;
        last = e;
      }
    }
    if (round < 2) { say('busy', 'wait'); await pause(wait, signal); }
  }
  throw last;
}
async function load() {
  if (map.getZoom() < MIN_ZOOM) return button();
  busy?.abort();
  const mine = busy = new AbortController(), box = view(), c = map.getCenter();
  say('loading', 'wait'); button();
  try {
    const f = await read(mode, lang);
    const query = f.query.replaceAll('{{bbox}}', box.map(x => x.toFixed(6)).join())
      .replaceAll('{{lat}}', c.lat.toFixed(5)).replaceAll('{{lng}}', c.lng.toFixed(5)).replaceAll('{{zoom}}', map.getZoom().toFixed(1));
    const json = await ask(query, mine.signal);
    if (busy !== mine) return;
    raw = osm2geojson(json); area = box;
    await draw();
    say(features.some(x => x.properties.pt) ? '' : 'none');
  } catch (e) {
    if (busy !== mine) return;
    console.error(e); say('failed', 'bad');
  } finally {
    if (busy === mine) { busy = null; button(); }
  }
}
// The heart of the page: same view, other mode. Data that is already there is
// scored again at once, only a new area asks the server.
async function setMode(m) {
  mode = m; texts(); remember();
  try { if (inside()) await draw(); else await load(); } catch (e) { console.error(e); say('failed', 'bad'); }
}

// ---- card ----
const key = p => p['@type'] + '/' + p['@id'];
const find = k => { const all = features.filter(f => key(f.properties) === k); return all.find(f => f.properties.pt) || all[0]; };
const layers = () => shown.filter(id => map.getLayer(id) && !/^camp-(area|outline)$/.test(id));
function at(point) {
  if (!shown.length) return null;
  const r = 5, hit = map.queryRenderedFeatures([[point.x - r, point.y - r], [point.x + r, point.y + r]], { layers: layers() });
  // Places before single facilities, then the nearest: bubbles overlap
  const far = h => { const p = map.project([h.properties.nav_lon, h.properties.nav_lat]); return Math.hypot(p.x - point.x, p.y - point.y) + (h.properties.score == null ? 1e6 : 0); };
  const f = hit.sort((a, b) => far(a) - far(b))[0];
  return f ? find(key(f.properties)) : null;
}
const OWN = `:host{margin:0!important}:host::before,.tap,.all,.keep,.also,.pick{display:none!important}
div:has(>div>.card){animation:none!important;width:auto!important;max-height:none!important;overflow:visible!important}
.card .go{flex:1 1 100%!important}.sub .wide{display:inline!important}.name{padding-right:36px!important}`;
function render(f, full) {
  const host = document.createElement('div'), p = f.properties;
  host.className = 'host';
  const html = new Liquid().renderSync(file.template, { type: p['@type'], id: p['@id'], tags: Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('@'))) });
  const root = host.attachShadow({ mode: 'open' });
  // Names and links come from OpenStreetMap, anyone can write them
  root.innerHTML = `<div><div>${DOMPurify.sanitize(html, { FORCE_BODY: true })}</div></div><style>${OWN}</style>`;
  root.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
  const tick = root.querySelector('.full');
  if (tick) tick.checked = full;
  root.addEventListener('change', e => { const m = e.target.className.match(/\bP(\d)/); if (m) setMode(MODES[m[1]]); });
  return host;
}
function clear() { popup?.remove(); popup = null; $('#sheet').hidden = true; $('#sheet').style.transform = ''; $('#inner').replaceChildren(); document.body.classList.remove('open'); }
function close() { card = null; clear(); }
function open(f, full, where) {
  const still = !$('#sheet').hidden;            // same card, other mode: no second entrance
  clear();
  $('#sheet').classList.toggle('still', still);
  card = { key: key(f.properties), full, at: where };
  const host = render(f, full);
  if (phone.matches) {
    $('#inner').append(host); $('#inner').scrollTop = 0; $('#sheet').hidden = false; document.body.classList.add('open');
    return;
  }
  popup = new Popup({ closeButton: full, closeOnClick: false, maxWidth: 'none', offset: 24, focusAfterOpen: false, className: full ? 'full' : 'peek' })
    .setLngLat(where).setDOMContent(host).addTo(map);
  if (full) popup.on('close', () => { if (popup && !popup.isOpen()) close(); });
}
// Move the map just enough that nothing covers the opened place
function uncover() {
  const m = $('#map').getBoundingClientRect(), pad = 10;
  if (phone.matches) {
    const p = map.project(card.at), bar = $('#bar').getBoundingClientRect(), top = (bar.top < m.height / 2 ? bar.bottom : 0) + 45, low = $('#sheet').getBoundingClientRect().top - 45;
    const y = p.y < top ? p.y - top : p.y > low ? p.y - low : 0, x = p.x < 30 ? p.x - 30 : p.x > m.width - 30 ? p.x - m.width + 30 : 0;
    if (x || y) map.panBy([x, y], { duration: 250 });
    return;
  }
  const r = popup.getElement().getBoundingClientRect(), b = $('#bar').getBoundingClientRect();
  let x = r.left < pad ? r.left - pad : r.right > m.width - pad ? r.right - m.width + pad : 0;
  let y = r.top < pad ? r.top - pad : r.bottom > m.height - pad ? r.bottom - m.height + pad : 0;
  if (r.left - x < b.right + pad && r.right - x > b.left && r.top - y < b.bottom + pad) y = b.top < m.height / 2 ? r.top - b.bottom - pad : r.bottom - b.top + pad;
  if (x || y) map.panBy([x, y], { duration: 250 });
}
const spot = (f, e) => f.geometry.type === 'Point' ? f.geometry.coordinates.slice(0, 2) : [+f.properties.nav_lon || e.lngLat.lng, +f.properties.nav_lat || e.lngLat.lat];
map.on('mousemove', e => {
  if (phone.matches || card?.full) { map.getCanvas().style.cursor = at(e.point) ? 'pointer' : ''; return; }
  const f = at(e.point);
  map.getCanvas().style.cursor = f ? 'pointer' : '';
  if (!f) return card && close();
  if (card?.key !== key(f.properties)) open(f, false, spot(f, e));
});
map.on('mouseout', () => { if (card && !card.full) close(); });
map.on('click', e => {
  const f = at(e.point);
  if (!f) return close();
  open(f, true, spot(f, e)); uncover();
});
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
$('#shut').innerHTML = icon('x'); $('#shut').onclick = close;
$('#help').innerHTML = icon('help');
phone.addEventListener('change', close);

// ---- controls ----
$('#modes').append(...MODES.map(m => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = icon(MODE_ICONS[MODES.indexOf(m)]) + '<span></span>'; b.onclick = () => { fold(); setMode(m); }; return b; }));
$('#lang').append(...LANGS.map(l => new Option(l.toUpperCase(), l)));
$('#lang').onchange = async e => { lang = e.target.value; e.target.blur(); texts(); remember(); button(); legend(); try { await draw(); } catch (x) { console.error(x); say('failed', 'bad'); } };
$('#load').onclick = load;
async function legend() {
  if ($('#legend').hidden) return;
  const html = new DOMParser().parseFromString((await read(mode, lang)).doc.controls[0].options.html, 'text/html').querySelector(`details>.lang.l-${lang}`);
  $('#legend').innerHTML = DOMPurify.sanitize([...html.querySelectorAll('.h,.l,.l~.x')].map(e => e.outerHTML).join(''));
}
const toggle = (b, box) => { const on = box.hidden; fold(); box.hidden = !on; b.setAttribute('aria-expanded', on); document.body.classList.toggle('menu', on && b.id === 'now'); };
function fold() {
  $('#legend').hidden = true; document.body.classList.remove('menu');
  for (const b of ['#help', '#now']) $(b).setAttribute('aria-expanded', false);
}
$('#help').onclick = () => { toggle($('#help'), $('#legend')); legend(); };
$('#now').onclick = () => { const on = !document.body.classList.contains('menu'); fold(); document.body.classList.toggle('menu', on); $('#now').setAttribute('aria-expanded', on); };
map.on('mousedown', fold); map.on('touchstart', fold);
// While a finger or the mouse moves the map, everything above it steps back
let rest;
map.on('movestart', e => { if (e.originalEvent) { clearTimeout(rest); document.body.classList.add('moving'); } });
map.on('moveend', () => { clearTimeout(rest); rest = setTimeout(() => document.body.classList.remove('moving'), 350); });
addEventListener('resize', slide);
document.fonts?.ready.then(slide);
new ResizeObserver(slide).observe($('#modes'));
// Credits show for a few seconds, then stay behind the small i
setTimeout(() => { const c = document.querySelector('.maplibregl-ctrl-attrib'); c?.classList.remove('maplibregl-compact-show'); c?.removeAttribute('open'); }, 6000);
// Pull the card down to close it
let from = null;
$('#sheet').addEventListener('touchstart', e => { from = $('#inner').scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
$('#sheet').addEventListener('touchmove', e => {
  if (from === null) return;
  const d = Math.max(0, e.touches[0].clientY - from);
  $('#sheet').style.transition = 'none'; $('#sheet').style.transform = d > 6 ? `translateY(${d}px)` : '';
}, { passive: true });
$('#sheet').addEventListener('touchend', e => {
  if (from === null) return;
  $('#sheet').style.transition = '';
  if (e.changedTouches[0].clientY - from > 70) close(); else $('#sheet').style.transform = '';
  from = null;
});
map.on('moveend', button);
addEventListener('hashchange', () => { const h = new URLSearchParams(location.hash.slice(1)), m = h.get('mode'); if (MODES.includes(m) && m !== mode) setMode(m); });
here.on('geolocate', () => map.once('moveend', () => { if (!inside()) load(); }));

texts(); remember();
map.once('load', load);
