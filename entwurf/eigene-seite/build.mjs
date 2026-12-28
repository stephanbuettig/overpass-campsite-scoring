import fs from 'node:fs';import {createRequire} from 'node:module';const R='/home/user/overpass-campsite-scoring/';const req=createRequire(R);
const {parse}=await import(R+'tools/load.mjs');const osm=req('osm2geojson-ultra');const conv=osm.default||osm;
const {doc}=parse(fs.readFileSync(R+'campsite-scoring.ultra','utf8'));
let t=doc.transform.replace("var UI = 'auto'","var UI = 'de'");const mark='// Language of the info card';if(!t.includes(mark))throw 1;
t=t.replace(mark,'if(O)Object.assign(CAT,O);\n'+mark).replace('export default function score','function score');
const engine=`function engine(O){${t}\nreturn{score,distance,CAT}}`;
const gj=conv(JSON.parse(fs.readFileSync('/tmp/w/ruegen_A.json')));
const drop=/phone|email|fax|mobile|operator|addr:|^ref|registration|contact:(?!website)|note|description|source|wikidata|image/;
const rd=c=>typeof c==='number'?Math.round(c*1e6)/1e6:Array.isArray(c)?c.map(rd):c;
gj.features.forEach(f=>{for(const k in f.properties)if(drop.test(k))delete f.properties[k];if(f.geometry.coordinates)f.geometry.coordinates=rd(f.geometry.coordinates);delete f.id});
const iconMap=Function('return '+t.match(/var ICON = (\{[\s\S]*?\});/)[1])();const ICONS={};
for(const [v,n] of Object.entries(iconMap)){const [s,i]=n.split(':');const p=s==='maki'?`node_modules/@mapbox/maki/icons/${i}.svg`:`node_modules/@rapideditor/temaki/icons/${i}.svg`;ICONS[v]=fs.readFileSync(p,'utf8').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>[\s\S]*$/g,'').trim()}
const font=(n,p)=>`@font-face{font-family:'${n}';font-weight:300 900;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource-variable/${p}/files/${p}-latin-wght-normal.woff2`).toString('base64')}) format('woff2')}`;
const g=f=>fs.readFileSync(f).toString('base64');const js=s=>s.replace(/<\/script/g,'<\\/script');
const J=x=>JSON.stringify(x).replace(/</g,'\\u003c');
fs.writeFileSync('entwuerfe.html',`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Campingkarte, fünf Entwürfe</title><!-- Kartendaten © OpenStreetMap-Mitwirkende, ODbL. Kacheln OpenFreeMap / OpenMapTiles. Symbole Maki und Temaki, CC0. MapLibre GL JS, BSD. Schriften SIL OFL. -->
<style>${fs.readFileSync('node_modules/maplibre-gl/dist/maplibre-gl.css','utf8')}\n${[['Figtree','figtree'],['Instrument Sans','instrument-sans'],['Archivo','archivo'],['Source Serif 4','source-serif-4']].map(a=>font(...a)).join('\n')}\n${fs.readFileSync('app.css','utf8')}</style></head><body><nav id="bar" aria-label="Entwürfe"></nav><div id="about"></div><main id="stage"></main>
<script>${js(fs.readFileSync('node_modules/maplibre-gl/dist/maplibre-gl.js','utf8'))}</script><script>const DATA=${J(gj)},TILES=${fs.readFileSync('tiles.json')},GLYPHS=${J({Regular:g('g_Regular.pbf'),Bold:g('g_Bold.pbf')})},ICONS=${J(ICONS)},BOUNDS=[13.05,54.2,13.82,54.72];
${js(engine)}\n${js(fs.readFileSync('core.js','utf8'))}\n${js(fs.readFileSync('app.js','utf8'))}</script></body></html>`);
console.log((fs.statSync('entwuerfe.html').size/1e6).toFixed(1)+' MB');
