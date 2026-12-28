import fs from 'node:fs';import * as yaml from 'js-yaml';
const [out,base]=process.argv.slice(2);const R=new URL('../',import.meta.url).pathname;
const src=fs.readFileSync(R+'campsite-scoring.ultra','utf8');const m=src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);const doc=yaml.load(m[1]);
const P={ausgewogen:['Ausgewogen',null],wohnmobil:['Wohnmobil',`{max:[50,25,17,8],san:[[.5,{sanitary_dump_station:1}],[.3,{drinking_water:1,water_point:1}],[.1,{toilets:1}],[.1,{shower:1,public_bath:.6}]]}`],familie:['Familie',`{max:[38,22,12,28],san:[[.4,{toilets:1}],[.35,{shower:1,public_bath:.6}],[.15,{drinking_water:1,water_point:1}],[.1,{laundry:1}]]}`],'ohne-auto':['Ohne Auto',`{max:[35,45,15,5],ver:[[.55,CAT.ver.slots[0].use],[.3,{bakery:1,pastry:.5}],[.1,CAT.ver.slots[2].use],[.1,CAT.ver.slots[3].use]]}`]};
for(const id of Object.keys(P)){let t=doc.transform;
 const cut=(a,b)=>{if(t.split(a).length!==2)throw Error('Stelle nicht eindeutig: '+a);t=t.replace(a,()=>b)};
 cut('// Language of the info card.',`// ENTWURF: vier Maßstäbe, einer davon steuert die Karte.
var PROFILES = { ${Object.entries(P).map(([k,[n,c]])=>`'${k}': ${c||'null'}`).join(',\n    ')} };
var ACTIVE = '${id}', ALL = {};
Object.keys(PROFILES).forEach(function (id) {
  var P = PROFILES[id], c = {};
  Object.keys(CAT).forEach(function (k, i) {
    c[k] = Object.assign({}, CAT[k]);
    if (P) { c[k].max = P.max[i]; if (P[k]) c[k].slots = P[k].map(function (s) { return { share: s[0], use: s[1] }; }); }
  });
  ALL[id] = c;
});
CAT = ALL[ACTIVE];
var HUE = { san: '#734a08', ver: '#ac39ac', gas: '#C77400', att: '#0d7a52' };
// Bubble: vier Bögen, Länge = Gewicht, Farbe = erreichte Punkte, Zahl = Summe.
function seal(p) {
  var C = 125.66, o = 0, s = '';
  Object.keys(CAT).forEach(function (k) {
    var L = C * CAT[k].max / 100, w = L - 2.2, f = w * Math.min(1, p['score_' + k] / CAT[k].max);
    function arc(c, l) { return '<circle r="20" cx="25" cy="25" fill="none" stroke="' + c + '" stroke-width="6" stroke-dasharray="' + l.toFixed(1) + ' 126" stroke-dashoffset="' + (-o).toFixed(1) + '"/>'; }
    s += arc('#e3e8ea', w) + (f > 0.4 ? arc(HUE[k], f) : ''); o += L;
  });
  var star = p.st ? '<circle cx="42" cy="8" r="8" fill="' + p.col + '" stroke="#fff" stroke-width="1.5"/><text x="42" y="11.6" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="10" fill="#fff">' + p.st + '</text>' : '';
  return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 50 50"><circle cx="25" cy="25" r="24.5" fill="#fff"/><g transform="rotate(-90 25 25)">' + s + '</g><text x="25" y="31" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="17" fill="#17262e">' + p.score + '</text>' + star + '</svg>');
}

  // Language of the info card.`);
 cut("p.score = Math.round(total);",`p.score = Math.round(total);
      Object.keys(ALL).forEach(function (id) {
        var t = 0;
        Object.keys(ALL[id]).forEach(function (k) { t += categoryShare(ALL[id][k], acc[k]) * ALL[id][k].max; });
        p['p_' + id.replace('-', '_')] = Math.round(t);
      });`);
 cut("if (z) p.st = z;","if (z) p.st = z;\n      p.img = seal(p);");
 t=t.replace(/[^\x00-\xff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 const L=doc.style.layers.filter(l=>!/^camp-(hitarea|star|dot|stars|disc|tent)$/.test(l.id));
 const size=(a,b)=>['interpolate',['linear'],['get','score'],0,a,100,b];
 L.splice(L.findIndex(l=>l.id==='camp-label'),0,{id:'camp-seal',type:'symbol',filter:['has','score'],layout:{'icon-image':['get','img'],'icon-size':['interpolate',['linear'],['zoom'],7,size(.28,.62),11,size(.46,.96),16,size(.6,1.15)],'icon-overlap':'always','icon-ignore-placement':true,'symbol-sort-key':['get','score']}});
 const lab=L.find(l=>l.id==='camp-label');lab.layout['text-offset']=[0,1.9];
 const chip=(k,n)=>`{% if tags.${k} == "yes" %}<span class="y" style="${C}background:#e6f1ea;color:#165234">${n}</span> {% elsif tags.${k} == "no" %}<span style="${C}background:#fbe9e4;color:#8c2f17">✕ ${n}</span> {% else %}<span style="${C}background:#eff2f3;color:#5a6b74">${n} unbekannt</span> {% endif %}`,C='display:inline-block;font-size:12px;padding:3px 7px;border-radius:5px;margin:0 1px 4px 0;';
 const camp=`<div style="width:280px;font-family:sans-serif;font-size:13px;color:#17262e"><div style="font-size:17px;font-weight:700;line-height:1.25;margin-bottom:3px">{{tags.name | default: "Platz ohne Namen"}}</div><div style="color:#4c5f69;margin-bottom:9px">{{tags.score}} von 100 Punkten{% if tags.st %}, {{tags.st}} Sterne{% endif %}</div>
${chip('a_wc','Toilette')}${chip('a_sh','Dusche')}${chip('a_dw','Trinkwasser')}${chip('a_du','Entsorgung')}${chip('a_el','Strom')}${chip('a_net','Internet')}
<table style="width:100%;border-collapse:collapse;margin:9px 0;text-align:center;font-size:11px;color:#4c5f69"><tr>${Object.entries(P).map(([k,[n]])=>`<td style="border:1px solid #dde3e6;padding:5px 2px;width:25%${k===id?';background:#eef4f3':''}"><b style="display:block;font-size:17px;color:#17262e">{{tags.p_${k.replace('-','_')}}}</b>${n}</td>`).join('')}</tr></table>
{% if tags.r_acc or tags.r_grp or tags.r_perm %}<div style="color:#8c2f17;margin-bottom:6px">Eingeschränkt nutzbar</div>{% endif %}<a href="https://www.google.com/maps/dir/?api=1&destination={{tags.nav_lat}},{{tags.nav_lon}}" style="font-weight:700">Route</a>{% if tags.website %} &nbsp; <a href="{{tags.website | escape}}" style="font-weight:700">Website</a>{% endif %} &nbsp; <a href="https://www.openstreetmap.org/{{type}}/{{id}}" style="font-weight:700">OSM</a></div>`;
 const old=doc.popupTemplate,mk='{% elsif tags.tourism == "camp_site" or tags.tourism == "caravan_site" %}',i=old.indexOf(mk);if(i<0)throw Error('popup');
 const popup=old.slice(0,i)+mk+camp+'{% endif %}';
 const link=k=>`https://overpass-ultra.us/#run&map&query=url:${base}karte-${k}.ultra`;
 const html=`<div class="maplibregl-ctrl maplibregl-ctrl-group p"><div class="s">${Object.entries(P).map(([k,[n]])=>k===id?`<b>${n}</b>`:`<a href="${link(k)}">${n}</a>`).join('')}</div><details><summary>So liest du die Bubbles</summary><p>Die Zahl ist die Punktzahl. Jeder Bogen steht für eine Gruppe, seine Länge für ihr Gewicht, die Farbe für die erreichten Punkte.</p><p><i style="background:#734a08"></i>Sanitär <i style="background:#ac39ac"></i>Einkauf <i style="background:#C77400"></i>Essen gehen <i style="background:#0d7a52"></i>Freizeit</p></details></div>`;
 const css=`.p{padding:5px;border-radius:12px;font:600 14px sans-serif;color:#17262e;max-width:380px}.s{display:flex;flex-wrap:wrap}.s a,.s b{padding:8px 11px;border-radius:8px;color:inherit;text-decoration:none;font-weight:600}.s b{background:#17262e;color:#fff}.s a:hover{background:#eef1f2}summary{padding:6px 11px;cursor:pointer;font-size:13px}p{margin:4px 11px 9px;font-weight:400;font-size:13px;line-height:1.45}i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px 0 8px}`;
 const o={server:doc.server,popupOnHover:false,options:{center:[8.2,56],zoom:11},controls:[{type:'HTMLControl',position:'top-left',options:{html,css}},{type:'NavigationControl',position:'top-right'},{type:'GeolocateControl',position:'top-right'},{type:'ScaleControl',position:'bottom-left'}],popupTemplate:popup,transform:t,style:{layers:L}};
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(`${out}/karte-${id}.ultra`,`---\n# ENTWURF 1 "Ultra Plus", Maßstab ${P[id][0]}. Nicht die öffentliche Karte.\n${yaml.dump(o,{lineWidth:-1})}---\n${m[2]}`)}
