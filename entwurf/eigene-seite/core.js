/* Gemeinsamer Kern: Daten, Wertung, Karte. DATA, TILES, GLYPHS, ICONS, engine() kommen aus dem Build. */
const CATS=[['san','Sanitär','#734a08'],['ver','Einkauf','#ac39ac'],['gas','Essen gehen','#C77400'],['att','Freizeit','#0d7a52']];
const CCOL=Object.fromEntries(CATS.map(c=>[c[0],c[2]]));
const NAMES={toilets:'Toilette',shower:'Dusche',drinking_water:'Trinkwasser',sanitary_dump_station:'Entsorgung',water_point:'Wasserstelle',public_bath:'Bad',laundry:'Waschsalon',supermarket:'Supermarkt',convenience:'Kleiner Laden',bakery:'Bäcker',butcher:'Metzger',greengrocer:'Obst und Gemüse',deli:'Feinkost',seafood:'Fischladen',pastry:'Konditorei',confectionery:'Süßwaren',beverages:'Getränke',alcohol:'Wein und Spirituosen',farm:'Hofladen',kiosk:'Kiosk',marketplace:'Markt',general:'Gemischtwaren',health_food:'Bioladen',restaurant:'Restaurant',fast_food:'Imbiss',cafe:'Café',ice_cream:'Eisdiele',biergarten:'Biergarten',pub:'Kneipe',bar:'Bar',food_court:'Gastronomie',playground:'Spielplatz',miniature_golf:'Minigolf',water_park:'Erlebnisbad',swimming_area:'Badestelle',sports_centre:'Sportzentrum',fitness_centre:'Fitness',fitness_station:'Fitnesspark',sauna:'Sauna',beach_resort:'Strandbad',bowling_alley:'Bowling',horse_riding:'Reiten',theme_park:'Freizeitpark',zoo:'Zoo',aquarium:'Aquarium',amusement_arcade:'Spielhalle'};
const FACTN={a_wc:'Toilette',a_sh:'Dusche',a_dw:'Trinkwasser',a_du:'Entsorgung',a_el:'Strom',a_net:'Internet'};
const S=(share,use)=>({share,use});
const FOOD={supermarket:1,convenience:.8,grocery:.8,general:.7,farm:.5,marketplace:.5,frozen_food:.5,health_food:.5},FRESH={butcher:1,greengrocer:1,deli:.8,dairy:.8,cheese:.8,seafood:.8},KIOSK={kiosk:1,beverages:1,alcohol:.5,confectionery:.5};
const PROFILES={
 std:{name:'Ausgewogen',hint:'die heutige Wertung',max:[45,25,18,12]},
 wom:{name:'Wohnmobil',hint:'Entsorgung und Wasser zählen am meisten',max:[50,25,17,8],san:[S(.5,{sanitary_dump_station:1}),S(.3,{drinking_water:1,water_point:1}),S(.1,{toilets:1}),S(.1,{shower:1,public_bath:.6})]},
 fam:{name:'Familie',hint:'Spielplatz und Bad zählen mehr als Restaurants',max:[38,22,12,28],san:[S(.4,{toilets:1}),S(.35,{shower:1,public_bath:.6}),S(.15,{drinking_water:1,water_point:1}),S(.1,{laundry:1})]},
 fuss:{name:'Ohne Auto',hint:'Einkauf in Gehweite zählt am meisten',max:[35,45,15,5],ver:[S(.55,FOOD),S(.3,{bakery:1,pastry:.5}),S(.1,FRESH),S(.1,KIOSK)]}};
const HUB=(()=>{ // Treffer je Platz, einmal berechnet
 const out=engine(null).score(structuredClone(DATA)),pois=[],camps=[];
 out.features.forEach(f=>{const p=f.properties;if(p.score!=null)camps.push(f);else if(p.c)pois.push(p)});
 const dist=engine(null).distance;
 return{pois,camps:camps.map(f=>{const p=f.properties,id=p['@type']+p['@id'];const poly=f.geometry.type!=='Point';
  const hits=pois.filter(q=>q.acc!=='private'&&Math.abs(q.nav_lat-p.nav_lat)<.02&&Math.abs(q.nav_lon-p.nav_lon)<.03).map(q=>({q,d:Math.round(dist(f.geometry,[q.nav_lon,q.nav_lat]))})).filter(h=>h.d<=1000&&!(h.q.acc==='customers'&&!(poly&&h.d===0))).sort((a,b)=>a.d-b.d);
  return{id,name:p.name||(p.tourism==='caravan_site'?'Stellplatz ohne Namen':'Zeltplatz ohne Namen'),named:!!p.name,lon:p.nav_lon,lat:p.nav_lat,hits,geometry:f.geometry}})}})();
const CID=Object.fromEntries(HUB.camps.map(c=>[c.id,c]));
function rate({max,san,ver,reach=1}){
 const base=engine(null).CAT,o={};
 ['san','ver','gas','att'].forEach((k,i)=>{o[k]={...base[k],max:max[i],rings:base[k].rings.map(([r,f])=>[r*reach,f])}});
 if(san)o.san.slots=san;if(ver)o.ver.slots=ver;
 const r=engine(o).score(structuredClone(DATA)).features.map(f=>f.properties).filter(p=>p.score!=null)
  .map(p=>({...CID[p['@type']+p['@id']],p,score:p.score,parts:CATS.map((c,i)=>max[i]?p['score_'+c[0]]/max[i]:0),max}));
 return r.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'de'));
}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const el=(h)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild};
const icon=(v,col='#fff',s=14)=>`<svg width="${s}" height="${s}" viewBox="0 0 15 15" fill="${col}" aria-hidden="true">${ICONS[v]||ICONS.restaurant}</svg>`;
const walk=d=>d===0?'auf dem Platz':d+' m';
const mins=d=>Math.max(1,Math.round(d/80));
const starTxt=p=>p.st?p.st+' Sterne':'';
const brief=c=>{const s=new Set(),a=[],b=[];for(const h of c.hits){if(s.has(h.q.v))continue;s.add(h.q.v);const n=NAMES[h.q.v]||h.q.v;h.d===0?a.push(n):b.push(n+' '+h.d+' m')}return[a.length?'Am Platz: '+a.slice(0,3).join(', ')+(a.length>3?' und '+(a.length-3)+' mehr':''):'',b.slice(0,a.length?1:3).join(', ')].filter(Boolean).join('. ')||'Nichts im Umkreis eingetragen'};
function near(c,values){return c.hits.find(h=>values.includes(h.q.v))}
/* Ring aus vier Bögen. Bogenlänge = Gewicht, Füllung = erreichte Punkte. */
function seal(c,size,{num=true,ink='#17262e',track='#e3e8ea'}={}){
 const r=20,C=2*Math.PI*r,gap=2.2,tot=c.max.reduce((a,b)=>a+b,0)||1;let o=0,s='';
 c.max.forEach((m,i)=>{const L=C*m/tot;if(L>gap){const w=L-gap,f=w*Math.min(1,c.parts[i]);s+=`<circle r="${r}" cx="25" cy="25" fill="none" stroke="${track}" stroke-width="6" stroke-dasharray="${w} ${C}" stroke-dashoffset="${-o}"/>`;if(f>.4)s+=`<circle r="${r}" cx="25" cy="25" fill="none" stroke="${CATS[i][2]}" stroke-width="6" stroke-dasharray="${f} ${C}" stroke-dashoffset="${-o}"/>`}o+=L});
 return `<svg class="seal" width="${size}" height="${size}" viewBox="0 0 50 50"><circle cx="25" cy="25" r="24.5" fill="#fff"/><g transform="rotate(-90 25 25)">${s}</g>${num?`<text x="25" y="31" text-anchor="middle" font-size="17" font-weight="750" fill="${ink}" style="font-variant-numeric:tabular-nums">${c.score}</text>`:''}</svg>`}
/* Karte ohne Netz: Kacheln und Schrift liegen in der Datei. */
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
maplibregl.addProtocol('loc',async({url})=>{const k=url.slice(6);
 if(k.startsWith('g/'))return{data:/0-255/.test(k)?b64(GLYPHS[k.includes('Bold')?'Bold':'Regular']).buffer:new ArrayBuffer(0)};
 const t=TILES[k];if(!t)return{data:new ArrayBuffer(0)};
 return{data:await new Response(new Blob([b64(t)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}});
function basemap(t){const L=(id,type,sl,paint,x={})=>({id,type,source:'o','source-layer':sl,paint,...x});const cls=(...a)=>['in',['get','class'],['literal',a]];
 const w=(a,b)=>['interpolate',['exponential',1.5],['zoom'],8,a,13,b,16,b*4];
 return{version:8,glyphs:'loc://g/{fontstack}/{range}',sources:{o:{type:'vector',tiles:['loc://{z}/{x}/{y}'],minzoom:9,maxzoom:12,bounds:BOUNDS,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>, <a href="https://openfreemap.org" target="_blank">OpenFreeMap</a>'}},
 layers:[{id:'bg',type:'background',paint:{'background-color':t.land}},
 L('wood','fill','landcover',{'fill-color':t.wood},{filter:cls('wood')}),L('grass','fill','landcover',{'fill-color':t.grass},{filter:cls('grass')}),L('sand','fill','landcover',{'fill-color':t.sand},{filter:cls('sand')}),
 L('res','fill','landuse',{'fill-color':t.town},{filter:cls('residential','suburb','neighbourhood')}),
 L('water','fill','water',{'fill-color':t.water}),L('ww','line','waterway',{'line-color':t.water,'line-width':1.2}),
 L('minorc','line','transportation',{'line-color':t.casing,'line-width':w(.6,3)},{filter:cls('tertiary','minor'),minzoom:10}),
 L('minor','line','transportation',{'line-color':t.road,'line-width':w(.3,1.8)},{filter:cls('tertiary','minor'),minzoom:10}),
 L('majc','line','transportation',{'line-color':t.casing,'line-width':w(1.4,5)},{filter:cls('motorway','trunk','primary','secondary')}),
 L('maj','line','transportation',{'line-color':t.major||t.road,'line-width':w(.8,3.4)},{filter:cls('motorway','trunk','primary','secondary')}),
 L('rail','line','transportation',{'line-color':t.casing,'line-width':1,'line-dasharray':[4,3]},{filter:cls('rail'),minzoom:10}),
 L('wn','symbol','water_name',{'text-color':t.waterText,'text-halo-color':t.water,'text-halo-width':1},{layout:{'text-field':['coalesce',['get','name:de'],['get','name']],'text-font':['Noto Sans Regular'],'text-size':12,'text-letter-spacing':.08}}),
 L('pl','symbol','place',{'text-color':t.text,'text-halo-color':t.land,'text-halo-width':1.6},{filter:cls('city','town','village','hamlet','suburb'),layout:{'text-field':['coalesce',['get','name:de'],['get','name']],'text-font':['case',cls('city','town'),['literal',['Noto Sans Bold']],['literal',['Noto Sans Regular']]],'text-size':['interpolate',['linear'],['zoom'],9,['match',['get','class'],'city',15,'town',12,10],13,['match',['get','class'],'city',20,'town',16,13]],'text-padding':6}})]}}
function makeMap(box,theme,o={}){const m=new maplibregl.Map({container:box,style:basemap(theme),center:[13.66,54.365],zoom:10.9,minZoom:9,maxZoom:16.5,maxBounds:[[13.06,54.205],[13.815,54.715]],attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false,...o});m.touchZoomRotate.disableRotation();return m}
/* Linien und Symbole zu den Treffern eines Platzes */
function linkLayer(map){let ms=[];const ready=fn=>map.isStyleLoaded()&&map.getSource('ln')?fn():map.once('idle',fn);
 map.on('load',()=>{map.addSource('ln',{type:'geojson',data:{type:'FeatureCollection',features:[]}});map.addSource('ar',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'ar',type:'fill',source:'ar',paint:{'fill-color':'#17262e','fill-opacity':.1}});map.addLayer({id:'arl',type:'line',source:'ar',paint:{'line-color':'#17262e','line-width':1.5}});
  map.addLayer({id:'ln',type:'line',source:'ln',paint:{'line-color':['get','c'],'line-width':2,'line-opacity':.55,'line-dasharray':[1.5,1.5]}})});
 return{show(list){ms.forEach(m=>m.remove());ms=[];ready(()=>{const fs=[],seen=new Set();
   list.forEach(c=>c.hits.forEach(h=>{const k=h.q['@type']+h.q['@id'];if(h.d>0)fs.push({type:'Feature',properties:{c:CCOL[h.q.c]},geometry:{type:'LineString',coordinates:[[c.lon,c.lat],[h.q.nav_lon,h.q.nav_lat]]}});
    if(seen.has(k))return;seen.add(k);const e=el(`<div class="poi" style="background:${CCOL[h.q.c]}" title="${esc((h.q.n?h.q.n+', ':'')+(NAMES[h.q.v]||h.q.v)+', '+walk(h.d))}">${icon(h.q.v,'#fff',12)}</div>`);ms.push(new maplibregl.Marker({element:e}).setLngLat([h.q.nav_lon,h.q.nav_lat]).addTo(map))}));
   map.getSource('ln').setData({type:'FeatureCollection',features:fs});map.getSource('ar').setData({type:'FeatureCollection',features:list.filter(c=>c.geometry.type!=='Point').map(c=>({type:'Feature',properties:{},geometry:c.geometry}))})})}}}
function focus(map,c,pad){const b=new maplibregl.LngLatBounds([c.lon,c.lat],[c.lon,c.lat]);c.hits.slice(0,14).forEach(h=>b.extend([h.q.nav_lon,h.q.nav_lat]));map.fitBounds(b,{padding:pad,maxZoom:14.6,duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:700})}
/* Marker, die beim Neubewerten bestehen bleiben */
function markers(map,draw,click){const M={};return{set(list){const ids=new Set(list.map(c=>c.id));for(const k in M)if(!ids.has(k)){M[k].remove();delete M[k]}
  list.forEach((c,i)=>{let m=M[c.id];if(!m){const e=el('<button class="mk" type="button"></button>');e.addEventListener('click',ev=>{ev.stopPropagation();click(c.id)});m=M[c.id]=new maplibregl.Marker({element:e}).setLngLat([c.lon,c.lat]).addTo(map)}
   const e=m.getElement();e.setAttribute('aria-label',c.name+', '+c.score+' von 100 Punkten');e.title=c.name;e.style.zIndex=c.score+1;draw(e,c,i)})},el:id=>M[id]?.getElement()}}
