'use strict';
// ───────── Outils généraux
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Math.random().toString(36).slice(2,10), G=geodesic.Geodesic.WGS84;
const nf=(v,d=0)=>v.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d});
const num=v=>{const n=parseFloat(String(v).replace(/\s/g,'').replace(',','.'));return isFinite(n)?n:NaN};
const fDist=m=>m<1000?nf(m)+' m':nf(m/1000,m<1e5?2:1)+' km';
const fArea=a=>a<1e6?nf(a)+' m²':nf(a/1e6,a<1e9?2:0)+' km²';
const fAz=a=>nf(a,1)+'°', norm=a=>((a%360)+360)%360;
// Coordonnées : toujours [latitude, longitude]. Calculs sur l'ellipsoïde WGS84.
const inv=(a,b)=>{const r=G.Inverse(a[0],a[1],b[0],b[1]);return{d:r.s12,az:norm(r.azi1),back:norm(r.azi2+180)}};
const dir=(a,az,d)=>{const r=G.Direct(a[0],a[1],az,d);return[r.lat2,r.lon2]};
const pathLen=c=>c.slice(1).reduce((s,p,i)=>s+inv(c[i],p).d,0);
const area=c=>{if(c.length<3)return{a:0,p:0};const p=G.Polygon(false);c.forEach(x=>p.AddPoint(x[0],x[1]));const r=p.Compute(false,true);return{a:Math.abs(r.area),p:r.perimeter}};
const dens=(c,close)=>{const o=[],s=close?[...c,c[0]]:c;for(let i=0;i<s.length-1;i++){const r=inv(s[i],s[i+1]),n=Math.min(200,Math.ceil(r.d/4e4));o.push(s[i]);for(let k=1;k<n;k++)o.push(dir(s[i],r.az,r.d*k/n))}if(!close&&s.length)o.push(s[s.length-1]);return o};
const ring=(c,r)=>Array.from({length:144},(_,i)=>dir(c,i*2.5,r));
const fLL=p=>`${nf(Math.abs(p[0]),5)}° ${p[0]<0?'S':'N'}, ${nf(Math.abs(p[1]),5)}° ${p[1]<0?'O':'E'}`;
const toMgrs=p=>{try{return mgrs.forward([p[1],p[0]],5).replace(/^(\d+\w)(\w\w)(\d{5})(\d{5})$/,'$1 $2 $3 $4')}catch{return'–'}};
function parseCoord(t){
  t=t.trim().toUpperCase().replace(/[’′]/g,"'").replace(/[”″]|''/g,'"');
  const m=t.replace(/\s/g,'');
  if(/^\d{1,2}[C-X][A-Z]{2}(\d\d)*$/.test(m))try{const p=mgrs.toPoint(m);return ok([p[1],p[0]])}catch{return null}
  // virgule décimale à la française : « 15,3694 44,1910 », « 15,3694, 44,1910 » ou « 15,3694 ; 44,1910 »
  let s=t;if(/\d,\d+[^,]*[;,\s][^,]*\d,\d/.test(s))s=s.replace(/(\d),(?=\d)/g,'$1.');
  const n='(-?\\d+(?:\\.\\d+)?)\\s*(?:[°D]\\s*)?(?:(\\d+(?:\\.\\d+)?)\\s*\'\\s*)?(?:(\\d+(?:\\.\\d+)?)\\s*"\\s*)?', pre=/^[NSEOW]/.test(s);
  const re=new RegExp(pre?'([NSEOW])\\s*'+n:n+'([NSEOW])?','g'),v=[];let x;
  if(/[^\d\s.,;:°'"NSEOWD-]/.test(s))return null;
  while((x=re.exec(s))&&v.length<3){const q=pre?x.slice(2,5):x.slice(1,4),h=(pre?x[1]:x[4])||'';let k=Math.abs(+q[0])+(+q[1]||0)/60+(+q[2]||0)/3600;if(q[0][0]=='-'||/[SOW]/.test(h))k=-k;v.push([k,h])}
  if(v.length!=2)return null;
  if(/[EOW]/.test(v[0][1]||'')||/[NS]/.test(v[1][1]||''))v.reverse();
  return ok([v[0][0],v[1][0]]);
  function ok(p){return Math.abs(p[0])<=90&&Math.abs(p[1])<=180?p:null}
}
let msgT;function msg(t,btn,fn){const m=$('msg');m.textContent=t+' ';if(btn){const b=document.createElement('button');b.textContent=btn;b.onclick=()=>{m.hidden=true;fn()};m.append(b)}m.hidden=false;clearTimeout(msgT);msgT=setTimeout(()=>m.hidden=true,7000)}
function ask(title,body,yes,fn,cls='pri'){const d=$('dlg');d.innerHTML=`<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="row"><button class="btn" data-n>Annuler</button><button class="${cls=='bad'?'btn bad':'pri'}" data-y>${esc(yes)}</button></div>`;d.querySelector('[data-n]').onclick=()=>d.close();d.querySelector('[data-y]').onclick=()=>{d.close();fn()};d.showModal()}

// ───────── Données du projet
const COL=['#c4281c','#1f5fae','#2f8f3a','#e08a00','#7b3fa0','#111111','#ffffff'];
const SYM={rond:'Rond',carre:'Carré',triangle:'Triangle',losange:'Losange',croix:'Croix',etoile:'Étoile'};
const TYPES={point:'Point',line:'Ligne',polygon:'Surface',circle:'Cercle',azimuth:'Azimut'};
const blank=()=>{const id=uid();return{version:1,layers:[{id,name:'Calque 1',visible:true,opacity:1}],active:id,entities:[]}};
let P=blank(),hist=[],fut=[],sel=new Set(),last=JSON.stringify(P);
const KEY='carte-ksa-yemen-v1', ent=id=>P.entities.find(e=>e.id==id), lay=id=>P.layers.find(l=>l.id==id);
function store(){try{localStorage.setItem(KEY,last);$('save').textContent='Gardé dans ce navigateur'}catch{$('save').textContent='Pensez à enregistrer votre fichier'}}
function commit(){const s=JSON.stringify(P);if(s!==last){hist.push(last);if(hist.length>80)hist.shift();fut=[];last=s;store()}render()}
function travel(a,b){if(!a.length)return;b.push(last);last=a.pop();P=JSON.parse(last);sel=new Set([...sel].filter(ent));store();render()}
// Contrôle de tout ce qui vient d'un fichier ouvert
function clean(p){
  const pt=c=>Array.isArray(c)&&c.length>=2&&isFinite(c[0])&&isFinite(c[1])&&Math.abs(c[0])<=90&&Math.abs(c[1])<=180, col=(c,d)=>/^#[0-9a-f]{6}$/i.test(c)?c:d, n=(v,a,b,d)=>v!=null&&isFinite(v)?Math.min(b,Math.max(a,+v)):d, day=v=>/^\d{4}-\d\d-\d\d$/.test(v)?v:'';
  const map={},series={},layers=(p.layers||[]).map(l=>{const id=uid();map[l.id]=id;return{id,name:String(l.name||'Calque').slice(0,120),visible:l.visible!==false,opacity:n(l.opacity,0,1,1)}});
  if(!layers.length)layers.push({id:uid(),name:'Calque 1',visible:true,opacity:1});
  const min={point:1,line:2,polygon:3,circle:1,azimuth:2};
  const entities=(p.entities||[]).filter(e=>Object.hasOwn(min,e.type)&&Array.isArray(e.coords)&&e.coords.length>=min[e.type]&&e.coords.every(pt)&&(e.type!='circle'||e.radius>0)).map(e=>({id:uid(),layer:map[e.layer]||layers[0].id,type:e.type,name:String(e.name||'').slice(0,300),note:String(e.note||'').slice(0,5000),start:day(e.start),end:day(e.end),...(e.serie&&day(e.start)?{serie:series['s'+e.serie]??=uid()}:{}),coords:e.coords.map(c=>[+c[0],+c[1]]),...(e.type=='circle'?{radius:n(e.radius,1,5e6,1000)}:{}),style:{color:col(e.style?.color,COL[0]),fill:col(e.style?.fill,COL[0]),opacity:n(e.style?.opacity,0,1,.35),weight:n(e.style?.weight,1,12,3),dash:!!e.style?.dash,symbol:SYM[e.style?.symbol]?e.style.symbol:'rond',size:n(e.style?.size,8,48,18),label:e.style?.label!==false}}));
  return{version:1,layers,active:map[p.active]||layers[0].id,entities}}

// ───────── Carte
const map=L.map('map',{zoomControl:false,minZoom:4,maxZoom:18,maxBounds:[[0,20],[46,76]],boxZoom:false,zoomSnap:.5,attributionControl:true}).setView([20.5,46.5],5.5);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
L.control.zoom({position:'bottomright',zoomInTitle:'Zoomer',zoomOutTitle:'Dézoomer'}).addTo(map);L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
const pane=(n,z,ev)=>{const p=map.createPane(n);p.style.zIndex=z;if(!ev)p.style.pointerEvents='none';return p};
pane('off',100);pane('base',200);pane('cmp',210);pane('data',250);pane('bord',300);pane('noms',330);pane('tmp',620);pane('edit',640,1);
const offline=L.imageOverlay(RELIEF,RB,{pane:'off'});
// Relief calculé à partir des altitudes brutes (tuiles « Terrain Tiles », AWS)
const elev=new Map(), lut=(()=>{const t=new Uint8Array(9501*3);for(let h=-5000;h<=4500;h++){let i=1;while(i<RAMP.length-1&&RAMP[i][0]<h)i++;const a=RAMP[i-1],b=RAMP[i],k=Math.min(1,Math.max(0,(h-a[0])/(b[0]-a[0])));for(let c=0;c<3;c++)t[(h+5000)*3+c]=a[c+1]+(b[c+1]-a[c+1])*k}return t})();
const Relief=L.GridLayer.extend({createTile(c,done){
  const cv=document.createElement('canvas');cv.width=cv.height=256;const im=new Image();im.crossOrigin='anonymous';
  im.onerror=()=>{this.fire('tileerror');done(null,cv)};
  im.onload=()=>{const x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const d=x.getImageData(0,0,256,256),q=d.data,H=new Float32Array(65536);
    for(let i=0;i<65536;i++)H[i]=q[i*4]*256+q[i*4+1]+q[i*4+2]/256-32768;
    elev.set(c.z+'/'+c.x+'/'+c.y,H);if(elev.size>400)elev.delete(elev.keys().next().value);
    const k=Math.min(.02,.0018*2**(c.z-7)*1);
    for(let y=0;y<256;y++)for(let X=0;X<256;X++){const i=y*256+X,h=H[i],xa=X?i-1:i,xb=X<255?i+1:i,ya=y?i-256:i,yb=y<255?i+256:i;
      const gx=(H[xb]-H[xa])/(xb-xa)*k,gy=(H[yb]-H[ya])/((yb-ya)/256)*k;let s=1;
      if(h>=0){s=.62+.38*(1+.6*gx+.6*gy)/Math.sqrt(1+gx*gx+gy*gy);s=Math.min(1.25,Math.max(.4,s))}
      const j=(Math.max(-5000,Math.min(4500,Math.round(h)))+5000)*3;q[i*4]=lut[j]*s;q[i*4+1]=lut[j+1]*s;q[i*4+2]=lut[j+2]*s;q[i*4+3]=255}
    x.putImageData(d,0,0);this.fire('tileload');done(null,cv)};
  im.src=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${c.z}/${c.x}/${c.y}.png`;return cv}});
const NASA='Imagerie : <a href="https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api">NASA GIBS / ESDIS</a>', EOX='<a href="https://maps.eox.at">EOX::Maps</a>', CDS='<a href="https://cloudless.eox.at">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025), CC BY-NC-SA 4.0';
const gibs=(layers,o={})=>(date,pane)=>L.tileLayer.wms('https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi',{layers,format:'image/png',transparent:true,version:'1.3.0',time:date,pane,attribution:NASA,maxNativeZoom:o.nz||9,...o});
const eox=(id,ext,o)=>(d,pane)=>L.tileLayer(`https://tiles.maps.eox.at/wmts/1.0.0/${id}/default/g/{z}/{y}/{x}.${ext}`,{pane,...o});
const BASES={
 relief:{n:'Élévations',d:'Relief ombré et altitude sous le curseur',mk:(d,pane)=>new Relief({pane,maxNativeZoom:13,attribution:'Relief : <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a> (Mapzen, SRTM, GMTED2010, ETOPO1)'}),leg:['Altitude',`linear-gradient(90deg,${RAMP.filter(r=>r[0]>=0).map(r=>`rgb(${r.slice(1)})`)})`,['0 m','1 000 m','2 600 m','4 500 m']]},
 s2:{n:'Satellite et ortho',d:'Image orthorectifiée sans nuages, 10 m, année 2025',mk:eox('s2cloudless-2025_3857','jpg',{maxNativeZoom:14,attribution:CDS})},
 jour:{n:'Satellite du jour',d:'Vue quotidienne, 375 m, nuages visibles',dated:1,mk:gibs('VIIRS_NOAA20_CorrectedReflectance_TrueColor',{nz:9})},
 hls:{n:'Satellite daté détaillé',d:'Sentinel-2 et Landsat, 30 m, tous les 2 à 3 jours. Zoomez pour l’afficher',dated:1,mk:gibs('HLS_L30_Nadir_BRDF_Adjusted_Reflectance,HLS_S30_Nadir_BRDF_Adjusted_Reflectance',{nz:13,minZoom:7})},
 temp:{n:'Températures au sol',d:'Température de surface en journée, 1 km. Vide sous les nuages',dated:1,mk:gibs('VIIRS_NOAA20_Land_Surface_Temp_Day',{nz:8}),leg:['Température du sol','linear-gradient(90deg,rgb(92,255,41),rgb(150,255,0),rgb(217,255,0),rgb(255,239,0),rgb(255,189,0),rgb(255,136,0),rgb(255,86,0))',['0 °C','20 °C','40 °C','60 °C']]},
 nuit:{n:'Lumières nocturnes',d:'Pour repérer coupures ou éclairages inhabituels. Sous les nuages, la NASA reprend une nuit précédente',dated:1,mk:gibs('VIIRS_NOAA20_GapFilled_BRDF_Corrected_DayNightBand_Radiance',{nz:8})},
 esri:{n:'Ortho haute résolution',d:'Moins d’1 m par endroits. Demande une clé Esri gratuite',key:1,mk:(d,pane)=>L.tileLayer('https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token='+encodeURIComponent(U.key),{pane,maxNativeZoom:18,attribution:'Powered by <a href="https://www.esri.com">Esri</a> | Esri, Maxar, Earthstar Geographics, GIS User Community'})},
 plan:{n:'Plan',d:'Carte claire avec routes et villes',mk:eox('terrain-light_3857','jpg',{maxNativeZoom:13,attribution:EOX+', données © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'})}};
const OVERS={
 bord:{n:'Frontières',d:'Trait plein : internationale. Tirets : contestée ou indéfinie'},
 prov:{n:'Provinces et gouvernorats',d:'Arabie saoudite et Yémen'},
 noms:{n:'Noms des pays et des villes',d:''},
 routes:{n:'Routes et lieux détaillés',d:'Utile sur les fonds satellite',mk:eox('overlay_bright_3857','png',{maxNativeZoom:14,attribution:EOX+', données © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'})},
 feux:{n:'Sources de chaleur',d:'Détections des satellites VIIRS au jour choisi',heat:1}};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`, ago=n=>{const d=new Date;d.setDate(d.getDate()-n);return iso(d)}, fr=d=>d.split('-').reverse().join('/');
// Aucune date future n'est interdite. Cette borne garde seulement les années à 4 chiffres pendant la saisie
const DMAX='9999-12-31';
// Date tapée au clavier : le navigateur signale un changement à chaque chiffre (année 0002, 0020, 0202, 2027).
// On attend la fin de la saisie (pause, Entrée ou sortie du champ), sinon le champ est redessiné avant la fin de l'année.
{let tape=null,att=null,minu=0;const estD=e=>e.target.type=='date',fin=()=>{clearTimeout(minu);const t=att;tape=att=null;if(t?.isConnected)t.dispatchEvent(new Event('change',{bubbles:true}))};
addEventListener('keydown',e=>{if(!estD(e))return;if(e.key=='Enter')fin();else if(!['Tab','Shift','Escape'].includes(e.key)){tape=e.target;clearTimeout(minu);if(att)minu=setTimeout(pause,1500)}},true);
const pause=()=>{if(att&&(!att.value||att.value>='1900'))fin()};
addEventListener('pointerdown',e=>{if(estD(e))tape=null},true);
addEventListener('change',e=>{if(!estD(e)||tape!=e.target)return;e.stopImmediatePropagation();att=e.target;clearTimeout(minu);minu=setTimeout(pause,1500)},true);
addEventListener('focusout',e=>{if(estD(e))fin()},true)}
let U={base:'relief',overs:{bord:1,noms:1},hab:1,date:ago(2),cmp:0,date2:ago(9),key:''};
try{const u=JSON.parse(localStorage.getItem(KEY+'-vue'));if(u&&BASES[u.base])U={...U,base:u.base,overs:u.overs||{},key:String(u.key||''),hab:u.hab===0?0:1}}catch{}
let baseL,cmpL,overL={};
function setBase(){
  baseL?.remove();cmpL?.remove();cmpL=null;const b=BASES[U.base];$('msg').hidden=true;
  if(b.dated)offline.remove();else offline.addTo(map);
  if(b.key&&!U.key)baseL=null;else{baseL=b.mk(U.date,'base');watch(baseL,b.n);baseL.addTo(map)}
  const c=b.dated&&U.cmp;if(c)cmpL=b.mk(U.date2,'cmp').addTo(map);
  for(const i of['swipe','sdl','sdr'])$(i).hidden=!c;$('sdl').textContent=fr(U.date);$('sdr').textContent=fr(U.date2);swipe();
  if(b.dated&&(U.date>ago(0)||c&&U.date2>ago(0)))msg(`Pas encore d’image satellite pour le ${fr(U.date>ago(0)?U.date:U.date2)}.`);
  $('leg').hidden=!b.leg;if(b.leg)$('leg').innerHTML=`${b.leg[0]}<i style="background:${b.leg[1]}"></i><div>${b.leg[2].map(x=>`<span>${x}</span>`).join('')}</div>`;keep()}
function watch(l,n){let ok=0,ko=0;if(l.wmsParams?.time>ago(0))return;l.on('tileload',()=>ok++).on('tileerror',()=>{if(++ko==4&&!ok)msg(n==BASES.esri.n?'Esri n’envoie pas d’images. Vérifiez que la clé est complète, non expirée, et que les deux droits « Basemaps » sont cochés.':`Le fond « ${n} » ne répond pas. Vérifiez votre connexion et ouvrez ce fichier dans Chrome, Edge ou Firefox.`)})}
function setOver(k){overL[k]?.remove();delete overL[k];if(!U.overs[k])return keep();
  const line=(c,o)=>L.polyline(c.map(l=>l.map(p=>[p[1],p[0]])),{pane:'bord',interactive:false,renderer:RB1,...o});
  if(k=='bord')overL[k]=L.layerGroup([line(GEO.bord,{color:'#fff',weight:4,opacity:.7}),line(GEO.bord,{color:'#3a1f4d',weight:1.8}),line(GEO.disp,{color:'#fff',weight:4,opacity:.6}),line(GEO.disp,{color:'#3a1f4d',weight:1.8,dashArray:'6 5'})]);
  else if(k=='prov')overL[k]=L.layerGroup([line(GEO.prov,{color:'#fff',weight:2.6,opacity:.5}),line(GEO.prov,{color:'#6d4a85',weight:1,dashArray:'4 3'})]);
  else if(k=='noms')overL[k]=L.layerGroup();else if(k=='feux'){overL[k]=L.layerGroup();heat()}else{overL[k]=OVERS[k].mk(U.date,'data');watch(overL[k],OVERS[k].n)}
  overL[k].addTo(map);names();keep()}
const RB1=L.svg({pane:'bord',padding:.5});
function names(){const z=map.getZoom(),t=(n,p,c)=>L.marker([p[1],p[0]],{pane:'noms',interactive:false,keyboard:false,icon:L.divIcon({className:'geo '+c,iconSize:[0,0],html:`<span>${esc(n)}</span>`})});
  if(overL.noms){overL.noms.clearLayers();if(z<8)GEO.pays.filter(a=>z>=7||!['Koweït','Qatar','Bahreïn','Djibouti','Liban','Palestine'].includes(a[0])).forEach(a=>overL.noms.addLayer(t(a[0],[a[1],a[2]],'pays')));const m=z<5.5?-1:z<6.5?3:z<7.5?6:z<8.5?8:99,b=map.getBounds().pad(.3);GEO.villes.forEach(a=>{if((a[3]<=m||(a[4]&&z>=5.5))&&b.contains([a[2],a[1]]))overL.noms.addLayer(t(a[0],[a[1],a[2]],'ville'+(a[4]?' cap':'')))})}
  if(overL.prov){overL.prov.eachLayer(l=>{if(l instanceof L.Marker)overL.prov.removeLayer(l)});if(z>=6.5)GEO.pnoms.forEach(a=>overL.prov.addLayer(t(a[0],[a[1],a[2]],'prov')))}}
const keep=()=>{try{localStorage.setItem(KEY+'-vue',JSON.stringify({base:U.base,overs:U.overs,key:U.key,hab:U.hab}))}catch{}};
// ───────── Sources de chaleur
// HEAT.c : cellules d'environ 1 km où une chaleur a été vue au moins HEAT.min jours, sur au moins 4 mois différents, en un an.
// Chaque cellule garde son nombre de jours et sa puissance haute habituelle (95e centile, MW).
const habit=(()=>{const m=new Map();let k=0;for(const t of HEAT.c.split(';')){const[a,n,p]=t.split(',');k+=parseInt(a,36);m.set(k,[parseInt(n,36),parseInt(p,36)])}return m})();
const cellOf=(la,lo)=>Math.floor(la*100+1e-7)*1e4+Math.floor(lo*100+1e-7);
// Les satellites placent un même feu à 1 km près : on regarde aussi les cellules voisines
const habitAt=(la,lo)=>{const c=cellOf(la,lo);let b=habit.get(c);if(b)return b;for(const y of[-1e4,0,1e4])for(const x of[-1,0,1]){const h=habit.get(c+y+x);if(h&&(!b||h[1]>b[1]))b=h}return b};
// Lecture des attributs d'une tuile vectorielle (format MVT) : seules les propriétés des points sont utiles ici
function mvtProps(buf){
  const u=new Uint8Array(buf),dv=new DataView(buf),td=new TextDecoder,out=[];
  const rd=(p,end,fn)=>{const vi=()=>{let r=0,m=1,b;do{b=u[p++];r+=(b&127)*m;m*=128}while(b&128);return r};while(p<end){const t=vi(),f=t>>>3,w=t&7;if(w==0)fn(f,vi());else if(w==2){const n=vi();fn(f,p,p+n);p+=n}else if(w==1){fn(f,dv.getFloat64(p,true));p+=8}else if(w==5){fn(f,dv.getFloat32(p,true));p+=4}else throw Error('tuile illisible')}};
  rd(0,u.length,(f,a,b)=>{if(f!=3)return;const K=[],V=[],F=[];
    rd(a,b,(f,a,b)=>{if(f==3)K.push(td.decode(u.subarray(a,b)));else if(f==4){let v;rd(a,b,(f,a,b)=>v=f==1?td.decode(u.subarray(a,b)):f==6?(a%2?-(a+1)/2:a/2):a);V.push(v)}else if(f==2)F.push([a,b])});
    for(const[a,b]of F){const o={};rd(a,b,(f,a,b)=>{if(f!=2)return;const t=[];let p=a;while(p<b){let r=0,m=1,c;do{c=u[p++];r+=(c&127)*m;m*=128}while(c&128);t.push(r)}for(let i=0;i<t.length;i+=2)o[K[t[i]]]=V[t[i+1]]});out.push(o)}});
  return out}
let heatPts=[],heatInfo='',heatRun=0;const RH=L.canvas({pane:'data',padding:.3,tolerance:4}),heatCache=new Map();map.getPane('data').style.pointerEvents='auto';
const setInfo=t=>{heatInfo=t;if($('hinfo'))$('hinfo').textContent=t};
async function heat(){const run=++heatRun,d=U.date;heatPts=[];drawHeat();if(d>ago(0))return setInfo('Pas encore de données pour cette date.');setInfo('Chargement des points de chaleur…');
  if(!heatCache.has(d)){const J=[];for(const s of['NOAA20','NOAA21'])for(const y of[1,2])for(const x of[5,6])J.push(fetch(`https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_${s}_Thermal_Anomalies_375m_All/default/${d}/500m/3/${y}/${x}.mvt`).then(async r=>{if(r.status==404)return null;if(!r.ok)throw 0;return[s,mvtProps(await r.arrayBuffer())]}));
    const R=await Promise.allSettled(J),seen=new Set,P=[];for(const q of R)if(q.value)for(const p of q.value[1]){const la=+p.LATITUDE,lo=+p.LONGITUDE,k=q.value[0]+la+','+lo+p.ACQ_TIME;if(!(la>=11.5&&la<37.5&&lo>=34&&lo<60)||seen.has(k))continue;seen.add(k);const h=habitAt(la,lo),f=+p.FRP||0;P.push({la,lo,f,h,t:String(p.ACQ_TIME||''),s:q.value[0],c:String(p.CONFIDENCE||''),k:!h?0:f>2*h[1]&&f>h[1]+20?1:2})}
    const ko=R.filter(q=>q.status=='rejected').length;if(run!=heatRun)return;if(ko){if(!P.length)return setInfo('Les points de chaleur ne répondent pas. Vérifiez votre connexion, puis choisissez à nouveau la date.');heatPts=P;drawHeat();return setInfo(heatInfo+' Une partie des données n’a pas répondu.')}
    if(R.every(q=>q.value===null)){return setInfo('Pas encore de données pour cette date.')}
    heatCache.set(d,P);if(heatCache.size>10)heatCache.delete(heatCache.keys().next().value)}
  if(run!=heatRun)return;heatPts=heatCache.get(d);drawHeat()}
const HK=[['Inhabituelle','#d4006a'],['Lieu habituel, puissance anormale','#ff7a00'],['Habituelle','#6f7774']],CONF={low:'faible',nominal:'normale',high:'forte'};
function drawHeat(){const g=overL.feux;if(!g)return;g.clearLayers();const n=[0,0,0],d=U.date;
  for(const p of[...heatPts].sort((a,b)=>b.k-a.k||a.f-b.f)){n[p.k]++;if(p.k==2&&U.hab)continue;
    L.circleMarker([p.la,p.lo],{pane:'data',renderer:RH,radius:p.k==2?3:Math.min(9,3.5+Math.sqrt(p.f)/3),color:'#fff',weight:p.k==2?.5:1.2,fillColor:HK[p.k][1],fillOpacity:.92}).on('click',e=>{if(tool!='select')return;L.DomEvent.stopPropagation(e);
      const x=document.createElement('div');x.innerHTML=`<b>Chaleur : ${HK[p.k][0].toLowerCase()}</b><br>${fr(d)} à ${esc(p.t)} (heure UTC)<br>Puissance : ${nf(p.f,1)} MW${p.h?` (jusqu’à ${nf(p.h[1])} MW d’habitude)`:''}<br>${p.h?`Chaleur vue ici ou à moins de 2 à 3 km ${p.h[0]} jours en un an`:'Lieu non répertorié comme source habituelle'}<br>Confiance du satellite : ${CONF[p.c]||esc(p.c)}<br>${fLL([p.la,p.lo])}<br><button class="btn" style="margin-top:8px">Ajouter comme point</button>`;
      x.querySelector('button').onclick=()=>{map.closePopup();add('point',[[p.la,p.lo]],{name:'Chaleur '+fr(d),start:d,end:d,note:`Détection VIIRS ${p.s} à ${p.t} UTC, ${nf(p.f,1)} MW, ${HK[p.k][0].toLowerCase()}. Source : NASA. Cause à vérifier.`});msg('Point ajouté au calque « '+lay(P.active).name+' ».')};
      L.popup({maxWidth:290}).setLatLng([p.la,p.lo]).setContent(x).openOn(map)}).addTo(g)}
  if(heatPts.length||heatCache.has(d))setInfo(`${nf(n[0])} inhabituelles (rose), ${nf(n[1])} de puissance anormale (orange), ${nf(n[2])} habituelles ${U.hab?'masquées':'(gris)'}, entre 11° et 37° N et 34° et 60° E. Cliquez sur un point pour le détail.`)}
// Comparaison de deux dates : la seconde image n'est visible qu'à droite du curseur
let sx=.5;function swipe(){const s=map.getSize(),x=s.x*sx,a=map.containerPointToLayerPoint([x,0]),b=map.containerPointToLayerPoint(s);map.getPane('cmp').style.clipPath='none';if(cmpL)map.getPane('cmp').style.clip=`rect(${a.y}px ${b.x}px ${b.y}px ${a.x}px)`;for(const i of['swipe','sdl','sdr'])$(i).style.left=x+'px'}
map.on('move zoomend resize',swipe);
$('swipe').onpointerdown=e=>{e.preventDefault();$('swipe').setPointerCapture(e.pointerId);$('swipe').onpointermove=v=>{const r=$('map').getBoundingClientRect();sx=Math.min(.98,Math.max(.02,(v.clientX-r.left)/r.width));swipe()}};$('swipe').onpointerup=()=>$('swipe').onpointermove=null;
function viewUI(){
  $('bases').innerHTML=Object.entries(BASES).map(([k,b])=>`<label class="opt"><input type="radio" name="base" value="${k}" ${U.base==k?'checked':''}><span>${b.n}<small>${b.d}</small></span></label>`+(U.base==k&&b.dated?`<div class="sub"><label class="f">Date de l’image<input type="date" id="d1" min="2018-01-05" max="${DMAX}" value="${U.date}"></label><label class="opt"><input type="checkbox" id="cmp" ${U.cmp?'checked':''}><span>Comparer avec une autre date</span></label>${U.cmp?`<label class="f">Date affichée à droite<input type="date" id="d2" min="2018-01-05" max="${DMAX}" value="${U.date2}"></label>`:''}</div>`:'')+(U.base==k&&b.key?`<div class="sub"><label class="f">Clé Esri<input type="password" id="key" autocomplete="off" value="${esc(U.key)}"></label><p class="mut">Créez un compte gratuit sur <a href="https://location.arcgis.com/sign-up/" target="_blank" rel="noopener">ArcGIS Location Platform</a>, puis collez votre clé ici. Elle reste dans ce navigateur : ne la partagez pas. Elle dure un an au maximum.</p></div>`:'')).join('');
  $('overs').innerHTML=Object.entries(OVERS).map(([k,o])=>`<label class="opt"><input type="checkbox" data-o="${k}" ${U.overs[k]?'checked':''}><span>${o.n}<small>${o.d}</small></span></label>`+(k=='feux'&&U.overs[k]?`<div class="sub"><label class="f">Date des points chauds<input type="date" id="d3" min="2018-01-05" max="${DMAX}" value="${U.date}"></label><label class="opt"><input type="checkbox" id="hab" ${U.hab?'checked':''}><span>Masquer les sources habituelles<small>Torchères, usines et autres lieux chauds toute l’année</small></span></label><p class="mut" id="hinfo" role="status">${heatInfo}</p></div>`:'')).join('')}
// Le satellite et la chaleur partagent la même date. Les champs ne sont pas redessinés, pour garder la saisie en cours
const memeJour=()=>{for(const i of['d1','d3'])if($(i)&&$(i).value!=U.date)$(i).value=U.date};
$('bases').onchange=e=>{const t=e.target;if(t.name=='base')U.base=t.value;else if(t.id=='cmp')U.cmp=t.checked;else if(t.type=='date'&&(!t.value||t.value<t.min))return viewUI();else if(t.id=='d1')U.date=t.value;else if(t.id=='d2')U.date2=t.value;else if(t.id=='key')U.key=t.value.trim();setBase();if(t.id=='d1')setOver('feux');t.type=='date'?memeJour():viewUI()};
$('overs').onchange=e=>{const t=e.target;if(t.id=='hab'){U.hab=t.checked?1:0;drawHeat();keep()}else if(t.id=='d3'){if(!t.value||t.value<t.min)return viewUI();U.date=t.value;setBase();setOver('feux');return memeJour()}else{U.overs[t.dataset.o]=t.checked?1:0;setOver(t.dataset.o)}viewUI()};

// ───────── Affichage des entités
const shapeSvg=(s,z,c,o)=>{const a={rond:'<circle cx="12" cy="12" r="9"/>',carre:'<rect x="4" y="4" width="16" height="16"/>',triangle:'<path d="M12 3 22 20H2Z"/>',losange:'<path d="M12 2 22 12 12 22 2 12Z"/>',croix:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" transform="rotate(45 12 12)"/>',etoile:'<path d="m12 2 3 7 7 .6-5.4 4.7L18.300 22 12 17.800 5.700 22l1.700-7.700L2 9.600 9 9Z"/>'}[s];return`<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="${c}" fill-opacity="${o}" stroke="${c.toLowerCase()=='#ffffff'?'#222':'#fff'}" stroke-width="1.8" stroke-linejoin="round">${a}</svg>`};
const icon=(e,s)=>{const z=e.style.size;return L.divIcon({className:'sym'+(s?' sel':''),iconSize:[z,z],html:shapeSvg(e.style.symbol,z,e.style.color,e.style.opacity)})};
const title=e=>e.name||TYPES[e.type];
const geom=e=>e.type=='circle'?ring(e.coords[0],e.radius):dens(e.coords,e.type=='polygon');
let views={},rend={};
function draw(e,l){const s=e.style,on=sel.has(e.id),p='u'+l.id;let v;
  if(e.type=='point')v=L.marker(e.coords[0],{pane:p,icon:icon(e,on),zIndexOffset:1e4,keyboard:false});
  else{const o={pane:p,renderer:rend[l.id],color:on?'#0b6e69':s.color,weight:s.weight+(on?2:0),dashArray:s.dash?`${s.weight*3} ${s.weight*2.5}`:null,fillColor:s.fill,fillOpacity:s.opacity,smoothFactor:.3};v=e.type=='polygon'||e.type=='circle'?L.polygon(geom(e),o):L.polyline(geom(e),o)}
  const g=L.featureGroup([v]);
  if(e.type=='azimuth'){const r=inv(...e.coords);g.addLayer(L.marker(e.coords[1],{pane:p,zIndexOffset:1e4,keyboard:false,icon:L.divIcon({className:'sym',iconSize:[18,18],html:`<svg width="18" height="18" viewBox="0 0 24 24" style="transform:rotate(${arrive(e)}deg)"><path d="M12 12 19 26 12 22 5 26Z" fill="${s.color}" stroke="#fff"/></svg>`})}))}
  const txt=[s.label&&e.name?esc(e.name):'',e.type=='azimuth'&&s.label?fAz(inv(...e.coords).az):''].filter(Boolean).join(' · ');
  if(txt)v.bindTooltip(txt,{permanent:true,direction:e.type=='point'?'right':e.type=='polygon'||e.type=='circle'?'center':'auto',offset:e.type=='point'?[s.size/2,0]:[0,0],className:'lbl',opacity:l.opacity});
  g.on('click',v=>{if(tool!='select')return;L.DomEvent.stopPropagation(v);const o=v.originalEvent;pick(e.id,o.ctrlKey||o.metaKey||o.shiftKey)});
  return g}
const arrive=e=>{const a=map.project(e.coords[1],10),d=inv(...e.coords),b=map.project(dir(e.coords[1],d.back,Math.max(1,Math.min(d.d,2e4))),10);return Math.atan2(a.x-b.x,b.y-a.y)*180/Math.PI};
function render(){
  Object.values(views).forEach(v=>v.remove());views={};
  P.layers.forEach((l,i)=>{const n='u'+l.id;let p=map.getPane(n);if(!p){p=map.createPane(n);p.style.pointerEvents='none';rend[l.id]=L.svg({pane:n,padding:.5})}p.style.zIndex=400+P.layers.length-i;p.style.opacity=l.opacity;p.classList.toggle('upane',true)});
  for(const e of P.entities){const l=lay(e.layer);if(l?.visible)views[e.id]=draw(e,l).addTo(map)}
  handles();panel();props();$('undo').disabled=!hist.length;$('redo').disabled=!fut.length;document.dispatchEvent(new Event('rendu'))}
function pick(id,add){if(add)sel.has(id)?sel.delete(id):sel.add(id);else sel=new Set(id?[id]:[]);render()}
// Poignées pour déplacer les sommets de l'entité sélectionnée
let hs=[];function handles(){hs.forEach(h=>h.remove());hs=[];if(tool!='select'||sel.size!=1)return;const e=ent([...sel][0]);if(!e||!lay(e.layer).visible)return;
  const mk=(p,c,drag,end,del)=>{const m=L.marker(p,{pane:'edit',draggable:true,keyboard:false,icon:L.divIcon({className:c,iconSize:c=='vm'?[11,11]:[14,14]})}).addTo(map);m.on('drag',()=>{const x=m.getLatLng();drag([x.lat,x.lng]);live(e)}).on('dragend',commit);if(del)m.on('contextmenu',del);hs.push(m);return m};
  if(e.type=='circle'){let rm;const edge=()=>dir(e.coords[0],90,e.radius);mk(e.coords[0],'vx',p=>{e.coords[0]=p;rm.setLatLng(edge())});rm=mk(edge(),'vx',p=>{e.radius=Math.max(1,inv(e.coords[0],p).d)});return}
  e.coords.forEach((c,i)=>mk(c,'vx',p=>{e.coords[i]=p},0,()=>{if((e.type=='line'&&e.coords.length>2)||(e.type=='polygon'&&e.coords.length>3)){e.coords.splice(i,1);commit()}}));
  if((e.type=='line'||e.type=='polygon')&&e.coords.length<150)e.coords.forEach((c,i)=>{const n=e.coords[(i+1)%e.coords.length];if(i==e.coords.length-1&&e.type=='line')return;const r=inv(c,n);let put=0;mk(dir(c,r.az,r.d/2),'vm',p=>{if(!put){e.coords.splice(i+1,0,p);put=1}else e.coords[i+1]=p})})}
function live(e){views[e.id]?.remove();views[e.id]=draw(e,lay(e.layer)).addTo(map);const m=$('props').querySelector('.meas');if(m)m.outerHTML=meas(e);document.dispatchEvent(new Event('rendu'))}

// ───────── Panneau des calques
const I={eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.500"/>',off:'<path d="M4 4l16 16M9 6.500A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3 3.400M6 8.300A17 17 0 0 0 2 12s4 6 10 6a10 10 0 0 0 4-.8"/>',up:'<path d="m6 14 6-6 6 6"/>',dn:'<path d="m6 10 6 6 6-6"/>',bin:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',pen:'<path d="m4 20 1-5L16 4l4 4L9 19Z"/>'},svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
function panel(){$('layers').innerHTML=P.layers.map((l,i)=>{const es=P.entities.filter(e=>e.layer==l.id),on=l.id==P.active,n=esc(l.name);return`<div class="lay ${on?'on':''}" data-l="${l.id}"><div class="lh"><button class="ic" data-a="eye" aria-pressed="${l.visible}" title="${l.visible?'Masquer':'Afficher'}" aria-label="${l.visible?'Masquer':'Afficher'} ${n}">${svg(l.visible?I.eye:I.off)}</button><button class="nm" data-a="act" title="Dessiner dans ce calque">${n}</button><span class="mut">${es.length}</span><button class="ic" data-a="ren" title="Renommer" aria-label="Renommer ${n}">${svg(I.pen)}</button><button class="ic" data-a="up" title="Monter" aria-label="Monter ${n}" ${i?'':'disabled'}>${svg(I.up)}</button><button class="ic" data-a="dn" title="Descendre" aria-label="Descendre ${n}" ${i<P.layers.length-1?'':'disabled'}>${svg(I.dn)}</button><button class="ic" data-a="bin" title="Supprimer le calque" aria-label="Supprimer ${n}">${svg(I.bin)}</button></div>${on?`<div class="lt"><span>Opacité</span><input type="range" min="0" max="1" step=".05" value="${l.opacity}" data-a="op" aria-label="Opacité du calque"><button class="btn" data-a="exp">Exporter ce calque</button>${es.length?'<button class="btn" data-a="all">Tout sélectionner</button>':''}</div>${es.length?`<ul>${es.slice(0,400).map(e=>`<li><button data-e="${e.id}" aria-pressed="${sel.has(e.id)}"><i style="background:${e.type=='polygon'||e.type=='circle'?e.style.fill:e.style.color};box-shadow:0 0 0 1px #0004"></i><span>${esc(title(e))}${e.serie?' · '+fr(e.start):''}</span></button></li>`).join('')}</ul>`:'<p class="mut" style="padding:0 8px 8px">Calque vide. Choisissez un outil pour dessiner ici.</p>'}`:''}</div>`}).join('')}
$('layers').onclick=e=>{const eb=e.target.closest('[data-e]');if(eb){if(tool!='select')setTool('select');pick(eb.dataset.e,e.ctrlKey||e.metaKey||e.shiftKey);const v=views[eb.dataset.e];if(v&&!map.getBounds().intersects(v.getBounds()))map.fitBounds(v.getBounds(),{maxZoom:9,padding:[60,60]});return}
  const b=e.target.closest('button[data-a]');if(!b)return;const l=lay(b.closest('[data-l]').dataset.l),i=P.layers.indexOf(l),a=b.dataset.a;
  if(a=='eye'){l.visible=!l.visible;if(!l.visible)P.entities.forEach(x=>x.layer==l.id&&sel.delete(x.id))}
  if(a=='act')P.active=l.id;if(a=='up')P.layers.splice(i-1,0,P.layers.splice(i,1)[0]);if(a=='dn')P.layers.splice(i+1,0,P.layers.splice(i,1)[0]);
  if(a=='all'){if(tool!='select')setTool('select');if(!l.visible)return msg('Affichez d’abord ce calque.');sel=new Set(P.entities.filter(x=>x.layer==l.id).map(x=>x.id))}
  if(a=='exp')return exportLayer(l);
  if(a=='ren')return rename(l);
  if(a=='bin'){const n=P.entities.filter(x=>x.layer==l.id).length;return n?ask('Supprimer ce calque ?',`« ${l.name} » contient ${n} entité${n>1?'s':''}. Elles seront supprimées aussi. Pour pouvoir le remettre plus tard, exportez-le d’abord.`,'Supprimer',()=>dropLayer(l),'bad'):dropLayer(l)}
  commit()};
function dropLayer(l){l=lay(l.id);if(!l)return;P.layers.splice(P.layers.indexOf(l),1);P.entities=P.entities.filter(x=>x.layer!=l.id||(sel.delete(x.id),false));if(!P.layers.length)P.layers=blank().layers;if(!lay(P.active))P.active=P.layers[0].id;commit();msg(`Calque « ${l.name} » supprimé.`,'Annuler',()=>travel(hist,fut))}
$('layers').ondblclick=e=>{const b=e.target.closest('.nm');if(b)rename(lay(b.closest('[data-l]').dataset.l))};
$('layers').oninput=e=>{if(e.target.dataset.a=='op'){const l=lay(e.target.closest('[data-l]').dataset.l);l.opacity=+e.target.value;map.getPane('u'+l.id).style.opacity=l.opacity}};
$('layers').onchange=e=>{if(e.target.dataset.a=='op')commit()};
function rename(l){const h=document.querySelector(`[data-l="${l.id}"] .nm`);if(!h)return;const i=document.createElement('input');i.value=l.name;i.maxLength=120;i.setAttribute('aria-label','Nom du calque');h.replaceWith(i);i.focus();i.select();let d=0;const end=ok=>{if(d)return;d=1;if(ok&&i.value.trim())l.name=i.value.trim();commit()};i.onkeydown=e=>{e.stopPropagation();if(e.key=='Enter')end(1);if(e.key=='Escape')end(0)};i.onblur=()=>end(1)}
$('addlayer').onclick=()=>{const l={id:uid(),name:'Calque '+(P.layers.length+1),visible:true,opacity:1};P.layers.unshift(l);P.active=l.id;commit();rename(l)};

// ───────── Fiche de l'entité sélectionnée
function meas(e){const r=[];if(e.type=='point')r.push(['Position',fLL(e.coords[0])],['MGRS',toMgrs(e.coords[0])]);if(e.type=='line')r.push(['Longueur',fDist(pathLen(e.coords))]);
  if(e.type=='polygon'){const a=area(e.coords);r.push(['Surface',nf(a.a/1e6,2)+' km²'],['',nf(a.a)+' m²'],['Périmètre',fDist(a.p)])}
  if(e.type=='circle'){const a=area(ring(e.coords[0],e.radius)).a;r.push(['Diamètre',fDist(e.radius*2)],['Surface',nf(a/1e6,2)+' km²'],['Centre',fLL(e.coords[0])])}
  if(e.type=='azimuth'){const i=inv(...e.coords);r.push(['Azimut',fAz(i.az)],['En millièmes',nf(i.az*6400/360)+' mil'],['Azimut inverse',fAz(i.back)],['Distance',fDist(i.d)])}
  return`<div class="meas">${r.map(x=>`<span>${x[0]}</span><b>${x[1]}</b>`).join('')}</div>`}
const styleUI=(s,t,pre='')=>`<div class="row">${t!='polygon'&&t!='circle'?`<label class="f">Couleur<br><input type="color" data-s="color" value="${s.color}"></label>`:`<label class="f">Contour<br><input type="color" data-s="color" value="${s.color}"></label><label class="f">Remplissage<br><input type="color" data-s="fill" value="${s.fill}"></label>`}${t=='point'?`<label class="f">Symbole<select data-s="symbol">${Object.entries(SYM).map(([k,n])=>`<option value="${k}" ${s.symbol==k?'selected':''}>${n}</option>`).join('')}</select></label><label class="f">Taille<br><input type="range" min="8" max="48" data-s="size" value="${s.size}" style="width:84px"></label>`:`<label class="f">Épaisseur<br><input type="range" min="1" max="12" data-s="weight" value="${s.weight}" style="width:84px"></label>`}${t=='line'||t=='azimuth'?'':`<label class="f">Transparence <span>${Math.round(100-s.opacity*100)} %</span><br><input type="range" min="0" max="100" data-s="tr" value="${Math.round(100-s.opacity*100)}" style="width:96px"></label>`}${t=='point'?'':`<label class="f">Tirets<br><input type="checkbox" data-s="dash" ${s.dash?'checked':''}></label>`}</div>`;
const readStyle=(t,s)=>{const k=t.dataset.s;if(k=='tr'){s.opacity=1-t.value/100;const o=t.closest('label').querySelector('span');if(o)o.textContent=t.value+' %'}else s[k]=t.type=='checkbox'?t.checked:t.type=='range'?+t.value:t.value};
function props(){const p=$('props'),es=[...sel].map(ent).filter(Boolean);p.hidden=!es.length||tool!='select';if(p.hidden)return;
  const move=`<label class="f">Calque<select data-p="layer">${es.length>1?'<option value="">Déplacer vers…</option>':''}${P.layers.map(l=>`<option value="${l.id}" ${es.length==1&&es[0].layer==l.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select></label>`;
  if(es.length>1){p.innerHTML=`<h2>${es.length} entités sélectionnées</h2>${move}<button class="btn bad" data-p="del">Supprimer les ${es.length} entités</button>`;return}
  const e=es[0];p.innerHTML=`<h2>${TYPES[e.type]}</h2><label class="f">Nom<input data-p="name" maxlength="300" value="${esc(e.name)}" placeholder="Sans nom"></label><label class="opt" style="padding:0"><input type="checkbox" data-s="label" ${e.style.label?'checked':''}><span>Afficher le nom sur la carte</span></label>${meas(e)}
  ${e.type=='point'?`<label class="f">Coordonnées<input data-p="ll" value="${e.coords[0].map(x=>x.toFixed(6)).join(', ')}"></label>`:''}${e.type=='circle'?`<label class="f">Diamètre (km)<input data-p="diam" inputmode="decimal" value="${+(e.radius/500).toFixed(3)}"></label>`:''}${e.type=='azimuth'?`<div class="row"><label class="f">Azimut (°)<input data-p="az" inputmode="decimal" value="${inv(...e.coords).az.toFixed(2)}"></label><label class="f">Distance (km)<input data-p="km" inputmode="decimal" value="${(inv(...e.coords).d/1000).toFixed(3)}"></label></div>`:''}
  ${styleUI(e.style,e.type)}<div class="row"><label class="f">Date de début<input type="date" data-p="start" max="${DMAX}" value="${e.start}"></label><label class="f">Date de fin<input type="date" data-p="end" max="${DMAX}" value="${e.end}"></label></div><label class="f">Notes<textarea rows="2" data-p="note">${esc(e.note)}</textarea></label>${move}
  <button class="btn" data-p="suite">Nouvelle position à une autre date</button><div class="row"><button class="btn" data-p="dup">Dupliquer</button><button class="btn bad" data-p="del">Supprimer</button></div>`}
$('props').oninput=e=>{const x=ent([...sel][0]);if(e.target.dataset.s&&x){readStyle(e.target,x.style);live(x)}};
$('props').onchange=e=>{const t=e.target,k=t.dataset.p,x=ent([...sel][0]);if(!x)return;if(t.dataset.s)return commit();
  if(k=='layer'){if(!t.value)return;sel.forEach(i=>ent(i).layer=t.value);if(!lay(t.value).visible)sel.clear()}
  else if(['name','note'].includes(k))x[k]=t.value.trim();
  else if(k=='start'||k=='end'){x[k]=t.value;if(x.start&&x.end&&x.end<x.start)msg('Attention : la date de fin est avant la date de début.')}
  else if(k=='ll'){const c=parseCoord(t.value);if(c)x.coords[0]=c;else msg('Coordonnée non reconnue.')}
  else if(k=='diam'){const n=num(t.value);if(n>0&&n<=1e4)x.radius=n*500;else msg('Indiquez un diamètre en km, supérieur à 0.')}
  else if(k=='az'||k=='km'){const i=inv(...x.coords),n=num(t.value);if(k=='az'&&n>=0&&n<=360)x.coords[1]=dir(x.coords[0],n,i.d);else if(k=='km'&&n>0&&n<=1e4)x.coords[1]=dir(x.coords[0],i.az,n*1000);else msg('Valeur non valide.')}
  commit()};
$('props').onclick=e=>{const k=e.target.dataset.p;if(k=='del')del();if(k=='dup'){const x=structuredClone(ent([...sel][0]));x.id=uid();delete x.serie;x.coords=x.coords.map(c=>[c[0]-.05,c[1]+.05]);if(x.name)x.name+=' (copie)';P.entities.push(x);sel=new Set([x.id]);commit()}};
function del(){const n=sel.size;if(!n)return;P.entities=P.entities.filter(e=>!sel.has(e.id));sel.clear();commit();msg(n>1?`${n} entités supprimées.`:'Entité supprimée.','Annuler',()=>travel(hist,fut))}

// ───────── Outils de dessin et de mesure
const TOOLS={select:['Sélection','<path d="m5 3 14 8-6 2-3 6Z"/>'],point:['Point','<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11Z"/><circle cx="12" cy="10" r="2"/>'],coord:['Coord.','<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>'],line:['Ligne','<path d="m4 18 5-9 6 5 5-9"/>'],polygon:['Surface','<path d="m5 8 8-4 7 7-4 9-10-2Z"/>'],circle:['Cercle','<circle cx="12" cy="12" r="8.500"/><path d="M12 12h8"/>'],azimuth:['Azimut','<path d="M6 20V4M3.500 7 6 4l2.500 3M6 20 19 8M14 8h5v5"/>'],measure:['Mesure','<path d="M3 15 15 3l6 6L9 21ZM7 11l2 2M10 8l3 3M13 5l2 2"/>']};
let tool='select',pts=[],tmp=L.layerGroup().addTo(map),cur=null,zone=0;
const O={az:'two',ang:'45',km:'100',diam:'50',mes:'dist'},ST={color:'#c4281c',fill:'#c4281c',opacity:.35,weight:3,dash:false,symbol:'rond',size:18,label:true},SP={...ST,opacity:1};
const RT=L.svg({pane:'tmp',padding:.5});
$('rail').innerHTML=Object.entries(TOOLS).map(([k,t])=>`<button data-t="${k}">${svg(t[1])}${t[0]}</button>`).join('');
$('rail').onclick=e=>{const b=e.target.closest('[data-t]');if(b)setTool(b.dataset.t)};
function setTool(t){tool=t;pts=[];cur=null;zone=0;tmp.clearLayers();document.body.classList.toggle('drawing',t!='select');map.doubleClickZoom[t=='select'?'enable':'disable']();document.querySelectorAll('#rail button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t==t));if(t!='select')sel.clear();bar();render()}
const seg=(k,o)=>`<span class="seg">${Object.entries(o).map(([v,n])=>`<button data-seg="${k}" data-v="${v}" aria-pressed="${O[k]==v}">${n}</button>`).join('')}</span>`;
const HINT=()=>({point:'Cliquez sur la carte pour poser un point.',coord:'Saisissez une coordonnée, puis Ajouter.',line:'Cliquez pour chaque sommet, double-cliquez pour finir.',polygon:'Cliquez pour chaque sommet, double-cliquez pour fermer la surface.',circle:num(O.diam)>0?'Cliquez à l’endroit du centre.':pts.length?'Cliquez sur le bord du cercle.':'Cliquez sur le centre, puis sur le bord.',azimuth:O.az=='two'?(pts.length?'Cliquez sur le point visé.':'Cliquez sur le point de départ.'):'Cliquez sur le point de départ : la droite est tracée avec l’azimut indiqué.',measure:{dist:'Cliquez sur deux points.',poly:'Cliquez le long du trajet, double-cliquez pour finir.',surf:'Cliquez autour de la zone, double-cliquez pour finir.'}[O.mes]})[tool];
function bar(){const b=$('bar');
  if(tool=='select'){b.hidden=false;b.innerHTML=`<div class="row"><button class="btn" data-b="zone" aria-pressed="${!!zone}">${zone?'Tracez un rectangle sur la carte':'Sélectionner par zone'}</button><span class="mut">Cliquez sur une entité. Ctrl + clic pour en ajouter.</span></div>`;return}
  b.hidden=false;const s=tool=='point'||tool=='coord'?SP:ST,t=tool=='coord'?'point':tool;
  b.innerHTML=`<div class="hint" id="hint">${HINT()}</div>`+(tool=='measure'?`<div class="row">${seg('mes',{dist:'Entre deux points',poly:'Polyligne',surf:'Surface'})}</div><div class="res" id="res" aria-live="polite">–</div><div class="row"><button class="btn" data-b="keep" id="keepb" disabled>Garder sur la carte</button><button class="btn" data-b="clr">Effacer</button><button class="btn" data-b="end">Quitter</button></div>`:
  `${tool=='coord'?`<div class="row"><label class="f">Coordonnée<input type="text" id="cin" placeholder="15,3694 44,1910" autocomplete="off"></label><label class="f">Nom<input type="text" id="cnm" style="width:150px" autocomplete="off"></label><button class="pri" data-b="addc">Ajouter</button></div><p class="mut">Formats acceptés : 15.3694, 44.1910 · 15°22'10"N 44°11'28"E · ${toMgrs([15.3694,44.191])}</p>`:''}
  ${tool=='azimuth'?`<div class="row">${seg('az',{two:'Entre deux points',ang:'Azimut donné'})}${O.az=='ang'?`<label class="f">Azimut (°)<input type="number" min="0" max="360" step="any" data-o="ang" value="${O.ang}"></label><label class="f">Longueur (km)<input type="number" min="0" step="any" data-o="km" value="${O.km}"></label>`:'<span class="res" id="res"></span>'}</div>`:''}
  ${tool=='circle'?`<div class="row"><label class="f">Diamètre (km)<input type="number" min="0" step="any" data-o="diam" value="${O.diam}" placeholder="libre"></label><span class="mut" style="max-width:230px">Laissez vide pour le régler à la souris.</span><span class="res" id="res"></span></div>`:''}
  ${styleUI(s,t)}<div class="row">${tool=='line'||tool=='polygon'?'<span class="res" id="res"></span><button class="btn" data-b="back">Retirer le dernier sommet</button><button class="pri" data-b="fin">Terminer</button>':''}<button class="btn" data-b="end">Quitter l’outil</button></div>`);
  if(tool=='coord'){$('cin').focus();$('bar').onkeydown=e=>{if(e.key=='Enter'&&(e.target.id=='cin'||e.target.id=='cnm'))addCoord()}}}
L.DomEvent.disableClickPropagation($('bar'));
$('bar').oninput=e=>{const t=e.target;if(t.dataset.s)readStyle(t,tool=='point'||tool=='coord'?SP:ST);if(t.dataset.o){O[t.dataset.o]=t.value;$('hint').textContent=HINT()}preview()};
$('bar').onclick=e=>{const g=e.target.closest('[data-seg]');if(g){O[g.dataset.seg]=g.dataset.v;pts=[];tmp.clearLayers();return bar()}
  switch(e.target.dataset.b){case'zone':zone=!zone;map.dragging[zone?'disable':'enable']();bar();break;case'addc':addCoord();break;case'end':setTool('select');break;case'fin':finish();break;case'back':pts.pop();preview();break;case'clr':pts=[];done=0;tmp.clearLayers();$('res').textContent='–';$('keepb').disabled=true;break;
    case'keep':{const s=pts,t=O.mes=='surf'?'polygon':'line';add(t,s,{name:O.mes=='surf'?fArea(area(s).a):fDist(pathLen(s))});pts=[];done=0;tmp.clearLayers();bar()}}};
function addCoord(){const c=parseCoord($('cin').value);if(!c)return msg('Coordonnée non reconnue. Exemple : 15.3694, 44.1910');add('point',[c],{name:$('cnm').value.trim()});if(!map.getBounds().contains(c))map.panTo(c);bar()}
function add(type,coords,x={}){const l=lay(P.active);if(!l.visible){l.visible=true}P.entities.push({id:uid(),layer:P.active,type,name:'',note:'',start:'',end:'',coords,...x,style:{...(type=='point'?SP:ST)}});commit()}
let done=0;
function snap(ll){const p=map.latLngToContainerPoint(ll);let b=null,m=11;for(const e of P.entities){if(!lay(e.layer).visible)continue;for(const c of e.coords){const d=p.distanceTo(map.latLngToContainerPoint(c));if(d<m){m=d;b=c}}}return b?[...b]:[ll.lat,ll.lng]}
map.on('click',e=>{if(tool=='select'){if(!zone&&sel.size)pick(null);return}const p=snap(e.latlng);
  if(tool=='coord')return;if(tool=='point')return add('point',[p]);
  if(tool=='azimuth'&&O.az=='ang'){const a=num(O.ang),k=num(O.km);if(!(a>=0&&a<=360&&k>0&&k<=1e4))return msg('Indiquez un azimut entre 0 et 360° et une longueur en km.');return add('azimuth',[p,dir(p,a,k*1000)])}
  if(tool=='circle'&&num(O.diam)>0)return num(O.diam)<=1e4?add('circle',[p],{radius:num(O.diam)*500}):msg('Le diamètre maximal est de 10 000 km.');
  if(done){pts=[];done=0}
  const q=pts[pts.length-1];if(q&&map.latLngToContainerPoint(q).distanceTo(map.latLngToContainerPoint(p))<3)return;
  pts.push(p);
  if(pts.length==2){if(tool=='azimuth'){const s=pts;pts=[];add('azimuth',s)}else if(tool=='circle'){const s=pts;pts=[];add('circle',[s[0]],{radius:inv(...s).d})}else if(tool=='measure'&&O.mes=='dist')done=1}
  if($('hint'))$('hint').textContent=HINT();preview()});
map.on('dblclick',()=>{if(tool=='line'||tool=='polygon'||tool=='measure')finish()});
function finish(){const n=tool=='polygon'||(tool=='measure'&&O.mes=='surf')?3:2;if(pts.length<n)return tool=='measure'?0:msg(n==3?'Il faut au moins trois sommets.':'Il faut au moins deux sommets.');if(tool=='measure'){done=1;return preview()}const s=pts;pts=[];add(tool,s);preview()}
function preview(){tmp.clearLayers();const r=$('res');if(!pts.length){if(r)r.textContent=tool=='measure'?'–':'';return}
  const c=done||!cur?pts:[...pts,cur],o={pane:'tmp',renderer:RT,interactive:false,color:tool=='measure'?'#111':ST.color,weight:ST.weight,dashArray:'7 6',fillColor:ST.fill,fillOpacity:tool=='measure'?.15:ST.opacity};
  const surf=tool=='polygon'||(tool=='measure'&&O.mes=='surf');let t='';
  if(tool=='circle'){const d=c[1]?inv(...c).d:0;if(d)tmp.addLayer(L.polygon(ring(c[0],d),o));t=fDist(2*d)}
  else{if(tool=='measure')tmp.addLayer(L.polyline(dens(c),{...o,color:'#fff',weight:7,dashArray:null}));tmp.addLayer(surf&&c.length>2?L.polygon(dens(c,1),o):L.polyline(dens(c),o));
    if(surf)t=c.length>2?fArea(area(c).a):'';else if(tool=='azimuth')t=c[1]?`${fAz(inv(...c).az)} · ${fDist(inv(...c).d)}`:'';else if(c.length>1){t=fDist(pathLen(c));if(tool=='measure'&&O.mes=='dist')t+=` · azimut ${fAz(inv(...c).az)}`}}
  pts.forEach(p=>tmp.addLayer(L.circleMarker(p,{pane:'tmp',renderer:RT,interactive:false,radius:4,color:'#111',weight:2,fillColor:'#fff',fillOpacity:1})));
  if(r)r.textContent=t||(tool=='measure'?'–':'');if($('keepb'))$('keepb').disabled=!(done||pts.length>=(surf?3:2))}
// Position du curseur, altitude, sélection par zone
function alt(ll){for(let z=Math.min(13,Math.ceil(map.getZoom()));z>=4;z--){const p=map.project(ll,z),H=elev.get(`${z}/${Math.floor(p.x/256)}/${Math.floor(p.y/256)}`);if(H)return nf(H[Math.floor(p.y%256)*256+Math.floor(p.x%256)])+' m'}return U.base=='relief'?'–':'voir le fond Élévations'}
map.on('mousemove',e=>{const l=[e.latlng.lat,e.latlng.lng];$('cll').textContent=fLL(l);$('cmg').textContent=toMgrs(l);$('cal').textContent=alt(e.latlng);if(pts.length&&!done){cur=snap(e.latlng);preview()}});
const zm=()=>{$('czm').textContent=nf(map.getZoom(),1)};map.on('zoomend',zm);map.on('moveend',names);zm();
let z0;$('map').addEventListener('pointerdown',e=>{if(!zone||tool!='select')return;const r=$('map').getBoundingClientRect();z0=[e.clientX-r.left,e.clientY-r.top];$('zone').hidden=false;box(z0)},true);
const box=p=>Object.assign($('zone').style,{left:Math.min(z0[0],p[0])+'px',top:Math.min(z0[1],p[1])+'px',width:Math.abs(p[0]-z0[0])+'px',height:Math.abs(p[1]-z0[1])+'px'});
addEventListener('pointermove',e=>{if(z0){const r=$('map').getBoundingClientRect();box([e.clientX-r.left,e.clientY-r.top])}});
addEventListener('pointerup',e=>{if(!z0)return;const r=$('map').getBoundingClientRect(),a=z0;z0=null;$('zone').hidden=true;const b=L.latLngBounds(map.containerPointToLatLng(a),map.containerPointToLatLng([e.clientX-r.left,e.clientY-r.top]));
  sel=new Set(P.entities.filter(x=>lay(x.layer).visible&&b.intersects(L.latLngBounds(geom(x)))).map(x=>x.id));setTimeout(()=>{zone=0;map.dragging.enable();bar();render();if(!sel.size)msg('Aucune entité dans cette zone.')},0)});
addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select')||document.querySelector('dialog[open]'))return;const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();if(k=='delete'||k=='backspace'){if(tool=='select')del();else if(pts.length){pts.pop();preview()}}else if(k=='escape'){if(pts.length){pts=[];done=0;preview()}else setTool('select')}else if(k=='enter'&&pts.length&&e.target.tagName!='BUTTON')finish();else if(c&&k=='z'&&!e.shiftKey){e.preventDefault();travel(hist,fut)}else if(c&&(k=='y'||(k=='z'&&e.shiftKey))){e.preventDefault();travel(fut,hist)}});
$('undo').onclick=()=>travel(hist,fut);$('redo').onclick=()=>travel(fut,hist);

// ───────── Fichiers (GeoJSON, lisible aussi dans QGIS ou ArcGIS)
const xy=c=>[+c[1].toFixed(7),+c[0].toFixed(7)];
function toFile(ls=P.layers){const ids=new Set(ls.map(l=>l.id));return{type:'FeatureCollection',carte:{version:1,layers:ls,active:ids.has(P.active)?P.active:ls[0].id},features:P.entities.filter(e=>ids.has(e.layer)).map(e=>{const g=e.type=='point'?{type:'Point',coordinates:xy(e.coords[0])}:e.type=='line'||e.type=='azimuth'?{type:'LineString',coordinates:e.coords.map(xy)}:(()=>{let r=(e.type=='circle'?ring(e.coords[0],e.radius):e.coords).map(xy);const s=r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-q[0]*p[1]},0);if(s<0)r.reverse();r.push(r[0]);return{type:'Polygon',coordinates:[r]}})();return{type:'Feature',geometry:g,properties:{nom:e.name,calque:lay(e.layer)?.name,debut:e.start,fin:e.end,notes:e.note,entite:e}}})}}
function fromFile(j){if(j?.type!='FeatureCollection'||!Array.isArray(j.features))throw 0;
  if(j.carte)return clean({...j.carte,entities:j.features.map(f=>f.properties?.entite).filter(Boolean)});
  const p=blank(),y=c=>[c[1],c[0]];p.layers[0].name='Import';for(const f of j.features){const g=f.geometry;if(!g)continue;const n=String(f.properties?.nom??f.properties?.name??f.properties?.Name??''),t=g.type.replace('Multi',''),cs=g.type.startsWith('Multi')?g.coordinates:[g.coordinates];for(const c of cs){const e=t=='Point'?['point',[y(c)]]:t=='LineString'?['line',c.map(y)]:t=='Polygon'?['polygon',c[0].slice(0,-1).map(y)]:0;if(e)p.entities.push({layer:p.layers[0].id,type:e[0],coords:e[1],name:n,style:e[0]=='point'?SP:ST})}}return clean(p)}
function download(j,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(j)],{type:'application/geo+json'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4e3)}
$('export').onclick=()=>{download(toFile(),`carte-${ago(0)}.geojson`);msg('Toute la carte est enregistrée dans vos téléchargements. Utilisez Ouvrir pour la retrouver.')};
function exportLayer(l){const n=l.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'sans-nom';download(toFile([{...l,visible:true}]),`calque-${n}-${ago(0)}.geojson`);msg(`Calque « ${l.name} » exporté. Vérifiez qu’il est dans vos téléchargements avant de le retirer.`,'Retirer de la carte',()=>dropLayer(l))}
let addMode=0;$('open').onclick=()=>{addMode=0;$('file').click()};$('implayer').onclick=()=>{addMode=1;$('file').click()};
const fit=(es=P.entities)=>{const b=L.latLngBounds([]);es.forEach(e=>geom(e).forEach(c=>b.extend(c)));if(b.isValid())map.fitBounds(b,{padding:[50,50],maxZoom:9})};
const plur=(n,m)=>`${n} ${m}${n>1?'s':''}`;
function addLayers(p){const names=new Set(P.layers.map(l=>l.name));for(const l of p.layers){let n=l.name,i=2;while(names.has(n))n=`${l.name} (${i++})`;l.name=n;names.add(n)}
  const empty=P.layers.length==1&&!P.entities.length&&/^Calque \d+$/.test(P.layers[0].name);P.layers=empty?p.layers:[...p.layers,...P.layers];P.entities.push(...p.entities);P.active=p.active;sel.clear();setTool('select');commit();fit(p.entities);msg(`${plur(p.layers.length,'calque')} ajouté${p.layers.length>1?'s':''}, avec ${plur(p.entities.length,'entité')}.`,'Annuler',()=>travel(hist,fut))}
function replaceAll(p){P=p;sel.clear();setTool('select');commit();fit();msg(`Carte ouverte, avec ${plur(p.entities.length,'entité')}.`)}
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let p;try{const j=JSON.parse(await f.text());if(j?.format==FORMAT)return importEv(j);p=fromFile(j);if(!j.carte)p.layers[0].name=f.name.replace(/\.\w+$/,'').slice(0,120)}catch{return msg('Ce fichier ne peut pas être lu. Choisissez un fichier .geojson.')}
  if(addMode)return addLayers(p);if(!P.entities.length)return replaceAll(p);
  const d=$('dlg');d.innerHTML=`<h2>Que faire de ce fichier ?</h2><p>Vous avez déjà des dessins sur la carte. Le fichier contient ${plur(p.layers.length,'calque')} et ${plur(p.entities.length,'entité')}.</p><div class="row"><button class="btn" data-x="0">Annuler</button><button class="btn bad" data-x="2">Remplacer ma carte</button><button class="pri" data-x="1">Ajouter à ma carte</button></div>`;d.onclick=null;d.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{d.close();if(b.dataset.x==1)addLayers(p);if(b.dataset.x==2)replaceAll(p)});d.showModal()};
$('new').onclick=()=>{const go=()=>{P=blank();sel.clear();setTool('select');commit()};P.entities.length?ask('Commencer une nouvelle carte ?','Les dessins affichés seront retirés. Enregistrez-les d’abord si vous voulez les garder.','Nouvelle carte',go,'bad'):go()};
$('help').onclick=()=>{const d=$('dlg');d.innerHTML=`<h2>Aide</h2><dl><dt>Dessiner</dt><dd>Choisissez d’abord un calque à gauche, puis un outil. Le dessin s’ajoute au calque entouré en vert.</dd><dt>Modifier</dt><dd>Avec Sélection, cliquez sur une entité. Déplacez ses ronds blancs, ou changez ses valeurs à droite. Un clic droit sur un rond retire ce sommet.</dd><dt>Tout voir ensemble</dt><dd>Chaque calque dont l’œil est ouvert s’affiche sur la même carte.</dd><dt>Azimuts</dt><dd>Ils sont comptés depuis le nord géographique, dans le sens des aiguilles d’une montre. Un clic près d’un point existant s’y accroche.</dd><dt>Chercher une anomalie</dt><dd>Choisissez un fond daté, cochez Comparer avec une autre date, puis faites glisser la barre blanche. </dd><dt>Sources de chaleur</dt><dd>Une source est dite habituelle si une chaleur y a été vue au moins ${HEAT.min} jours, sur au moins 4 mois différents, à 2 ou 3 km près, entre le ${fr(HEAT.from)} et le ${fr(HEAT.to)}. Elle reste signalée en orange si sa puissance dépasse nettement son niveau courant. Une source inhabituelle peut être un feu agricole, un incendie ou une nouvelle torchère : ce n’est pas une preuve de frappe.</dd><dt>Événements</dt><dd>Ajouter un événement sert à noter ce que vous avez vu ou lu, même sans article. Un losange blanc est non vérifié, clair il est probable, plein il est confirmé. Un chiffre indique plusieurs événements au même endroit. La base reste dans ce navigateur et n’est pas dans le fichier Enregistrer : utilisez Sauvegarder la base, puis Charger une base pour la retrouver ou la copier sur un autre appareil.</dd><dt>Voir une journée</dt><dd>Choisissez un jour dans Événements : la carte montre les événements validés ce jour-là, et les titres à trier si vous le demandez. Lire le bulletin affiche les événements validés du jour et, à part, les titres de presse encore à trier. Les journées sont celles du Yémen.</dd><dt>Film et frise</dt><dd>Donnez une date de début à vos dessins dans leur fiche. Pour une ligne de front qui bouge, sélectionnez-la et cliquez sur Nouvelle position à une autre date, puis déplacez ses ronds blancs. Film et frise montre ensuite, jour par jour, vos dessins et les événements validés. Créer le film en fait une vidéo à joindre à un dossier. Rien n’est envoyé : la vidéo est fabriquée dans votre navigateur.</dd><dt>Garder son travail</dt><dd>La carte reste dans ce navigateur, sur cet ordinateur. Cliquez sur Enregistrer pour garder toute la carte dans un fichier.</dd><dt>Ranger un calque</dt><dd>Choisissez le calque, cliquez sur Exporter ce calque, vérifiez le fichier dans vos téléchargements, puis supprimez le calque. Importer un calque le remet sur la carte sans toucher au reste.</dd></dl><div class="row"><button class="pri">Fermer</button></div>`;d.querySelector('button').onclick=()=>d.close();d.showModal()};

// ───────── Démarrage
try{const s=JSON.parse(localStorage.getItem(KEY));if(s){P=clean(s);last=JSON.stringify(P)}}catch{}
setBase();Object.keys(OVERS).forEach(setOver);viewUI();setTool('select');
