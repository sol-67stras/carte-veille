
// ───────── Trafic aérien
// En direct : API de FlyItalyADSB (CC BY-SA 4.0), avec la clé gratuite du visiteur, gardée dans son navigateur.
// Jours passés et statistiques : branche « trafic-donnees » du dépôt, remplie chaque jour par source/trafic/collecte.py (adsb.lol, ODbL).
const AVK=KEY+'-avions',AVD='https://raw.githubusercontent.com/sol-67stras/carte-veille/trafic-donnees/',AVI='https://api.flyitalyadsb.com/v2/';
let V={on:0,mode:'jour',tout:1,sup:1,fil:1,mil:0,cle:'',jour:'',min:720};
try{const v=JSON.parse(localStorage.getItem(AVK));if(v)for(const k in V)if(typeof v[k]==typeof V[k])V[k]=v[k]}catch{}
if(!['direct','jour'].includes(V.mode))V.mode='jour';
const vKeep=()=>{try{localStorage.setItem(AVK,JSON.stringify(V))}catch{}};
const ACOL=['#1b55c9','#b3261e'],AVP='M0-9 1.500-3.500 9 1.500V3.500L1.500 1.500 1 6 3.500 8V9.200L0 8.200-3.500 9.200V8L-1 6-1.500 1.500-9 3.500V1.500L-1.500-3.500Z',avPath=new Path2D(AVP);
// Même canevas que les sources de chaleur, pour que les deux calques restent cliquables ensemble
const Avion=L.CircleMarker.extend({_updatePath(){const r=this._renderer,c=r._ctx,o=this.options;if(!r._drawing||this._empty())return;c.save();c.translate(this._point.x,this._point.y);c.rotate(o.cap*Math.PI/180);const z=Math.min(1.1,Math.max(.6,.6+(this._map.getZoom()-5)*.13));c.scale(z,z);c.lineJoin='round';if(o.sup){c.fillStyle='#fff';c.strokeStyle=o.fillColor;c.lineWidth=1.8;c.fill(avPath);c.stroke(avPath)}else{c.fillStyle=o.fillColor;c.strokeStyle='#fff';c.lineWidth=2;c.stroke(avPath);c.fill(avPath)}c.restore()}});
const avG=L.layerGroup(),avT=L.layerGroup(),avA=L.layerGroup();
pane('aveugle',240);const RAV=L.svg({pane:'aveugle',padding:.5});
document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><pattern id="hach" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#3c4a47" fill-opacity=".10"/><path d="M0 0V9" stroke="#3c4a47" stroke-opacity=".45" stroke-width="2"/></pattern><pattern id="pointe" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.300" fill="#3c4a47" fill-opacity=".5"/><circle cx="6.500" cy="6.500" r="1.300" fill="#fff" fill-opacity=".45"/></pattern></defs></svg>');
const ftm=a=>a===-1?'au sol':nf(Math.round(a*30.48/10)*10)+' m',kmh=k=>nf(k*1.852)+' km/h';
// Riyad et Sanaa : UTC+3 toute l'année. Les fichiers sont découpés en jours UTC.
const loc=ms=>{const d=new Date(ms+108e5).toISOString();return{j:d.slice(0,10),h:d.slice(11,16)}},j0=j=>Date.parse(j+'T00:00:00Z');
let avInfo='',avS=null,avSP=null,avSel=null,avRun=0;const say=t=>{avInfo=t;if($('avinfo'))$('avinfo').textContent=t};
const getJ=async u=>{const r=await fetch(u);if(!r.ok)throw Object.assign(Error('http'),{s:r.status});return r.json()};
const stats=()=>avSP??=getJ(AVD+'stats.json').then(s=>avS=s).catch(e=>{avSP=null;throw e});

// Ce qui a été capté ce jour-là, par case de 1° : rien, ou des avions pendant moins de la moitié du temps (tranches de 2 min)
function couverture(D){avA.clearLayers();if(!avS||!D)return;const[a0,a1,o0,o1]=avS.region,w=o1-o0,T=Array.from({length:(a1-a0)*w},()=>new Set);
  for(const v of D)for(let i=1;i<v.p.length;i++){const a=v.p[i-1],b=v.p[i],n=Math.max(1,Math.ceil((b[2]-a[2])/60),Math.ceil(Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))*5));for(let k=0;k<=n;k++){const y=Math.floor(a[0]+k/n*(b[0]-a[0]))-a0,x=Math.floor(a[1]+k/n*(b[1]-a[1]))-o0;if(x>=0&&x<w&&y>=0&&y<a1-a0)T[y*w+x].add(Math.floor((a[2]+k/n*(b[2]-a[2]))/120))}}
  const zone=(f,m)=>{const R=[];for(let y=a0;y<a1;y++)for(let x=0,s=-1;x<=w;x++){const b=x<w&&f(T[(y-a0)*w+x].size);if(b&&s<0)s=x;if(!b&&s>=0){R.push([[[y,o0+s],[y+1,o0+s],[y+1,o0+x],[y,o0+x]]]);s=-1}}
    return L.polygon(R,{pane:'aveugle',renderer:RAV,interactive:false,stroke:false,fillColor:`url(#${m})`,fillOpacity:1,smoothFactor:0}).addTo(avA)};
  zone(n=>!n,'hach');zone(n=>n&&n<360,'pointe')}

// ── Affichage commun : a = {id,la,lo,alt,cap,gs,cs,r,t,m,vu}
const cap=(a,b)=>norm(Math.atan2((b[1]-a[1])*Math.cos(a[0]*Math.PI/180),b[0]-a[0])*180/Math.PI);
const filLine=(q,m,fort,p=q.map(c=>[c[0],c[1]]))=>[L.polyline(p,{pane:'data',renderer:RH,interactive:false,color:'#fff',weight:fort?5:3.5,opacity:.7}),L.polyline(p,{pane:'data',renderer:RH,interactive:false,color:ACOL[m],weight:fort?2.8:1.5,opacity:fort?1:.75})];
const avNom=a=>a.cs||a.r||a.id.toUpperCase();
function avMark(a,g=avG){return new Avion([a.la,a.lo],{pane:'data',renderer:RH,radius:10,cap:a.cap||0,fillColor:ACOL[a.m],sup:a.sup}).on('click',e=>{if(tool!='select')return;L.DomEvent.stopPropagation(e);avPopup(a);avSel=a.id;V.mode=='direct'?trace(a):jourDraw()}).addTo(g)}
function avPopup(a){const x=document.createElement('div'),q=loc(a.vu);
  x.innerHTML=`<b>${esc(avNom(a))}</b>${a.m?' · militaire':''}<br>${a.t?'Type : '+esc(a.t)+'<br>':''}${a.r?'Immatriculation : '+esc(a.r)+'<br>':''}Code OACI : ${esc(a.id.toUpperCase())}<br>Altitude : ${a.alt==null?'inconnue':ftm(a.alt)}${a.gs>0?'<br>Vitesse : '+kmh(a.gs):''}<br>${a.sup?'<b>Position supposée</b>':'Vu'} le ${fr(q.j)} à ${q.h} (heure de Riyad)<br>${a.sup?'<span class="mut">Aucun récepteur ne le captait. Trajet direct supposé entre ses deux derniers points connus.</span><br>':''}<span class="mut" id="avtr"></span><button class="btn" style="margin-top:8px">Garder la trajectoire comme ligne</button>`;
  x.querySelector('button').onclick=()=>{const p=avTrace(a);if(!p||p.length<2)return msg('Pas encore de trajectoire pour cet avion.');map.closePopup();const s=p.length>400?p.filter((_,i)=>i%Math.ceil(p.length/400)==0||i==p.length-1):p;add('line',s.map(c=>[c[0],c[1]]),{name:'Vol '+avNom(a),start:q.j,end:q.j,note:`${a.t||'Type inconnu'}${a.r?', '+a.r:''}. Trajectoire ${a.sup?'supposée (non captée)':'captée'} jusqu’à ${loc(a.fin||a.vu).h}, heure de Riyad. Source : ${V.mode=='direct'?'FlyItalyADSB, CC BY-SA 4.0':'adsb.lol, ODbL'}.`});msg('Trajectoire ajoutée au calque « '+lay(P.active).name+' ».')};
  L.popup({maxWidth:290}).setLatLng([a.la,a.lo]).setContent(x).openOn(map)}
map.on('popupclose',()=>{if(avSel){avSel=null;if(V.on)V.mode=='direct'?liveDraw():jourDraw()}});
function avTrace(a){return V.mode=='direct'?liveFil.get(a.id):a.fil}
const compte=(n,m)=>`${plur(n,'avion')} ${V.mil?'militaire'+(n>1?'s':'')+' ':''}affiché${n>1?'s':''}${V.mil||!m?'':`, dont ${plur(m,'militaire')}`}`;

// ── En direct
// Cercles de 500 km (limite de la clé gratuite) qui couvrent la carte ; seuls ceux qui touchent la vue sont demandés
const CERCLES=[];for(let y=0;y<4;y++)for(let x=0;x<5;x++){const la=14.500+y*6.500,lo=36.500+(x-(y%2)/2)*7.600;if(lo<62.500)CERCLES.push([la,lo])}
let enVol=new Map(),liveFil=new Map(),liveT=0,liveI=0,liveLast=new Map(),liveErr='';
const avStop=()=>{avRun++;clearTimeout(liveT)};
async function tick(run){if(run!=avRun)return;
  if(document.hidden){liveT=setTimeout(()=>tick(run),2e3);return}
  const b=map.getBounds(),c=map.getCenter(),near=i=>{const[la,lo]=CERCLES[i];const q=L.latLng(Math.min(b.getNorth(),Math.max(b.getSouth(),la)),Math.min(b.getEast(),Math.max(b.getWest(),lo)));return q.distanceTo([la,lo])<5e5};
  let I=CERCLES.map((_,i)=>i).filter(near);if(!I.length)I=[0];
  const i=I.reduce((a,b)=>(liveLast.get(b)||0)<(liveLast.get(a)||0)?b:a),age=Date.now()-(liveLast.get(i)||0);let wait=3e3;
  if(age<1e4)wait=1e4-age;
  else{liveLast.set(i,Date.now());
    try{const[la,lo]=CERCLES[i],r=await fetch(`${AVI}lat/${la}/lon/${lo.toFixed(2)}/dist/500`,{headers:{'X-Api-Key':V.cle}});
      if(run!=avRun)return;
      if(r.status==401||r.status==403){avStop();return say('La clé FlyItalyADSB est refusée. Vérifiez qu’elle est complète.')}
      if(r.status==429){wait=1e3*Math.min(300,Math.max(20,+r.headers.get('Retry-After')||60));liveLast.delete(i);liveErr='Limite de demandes atteinte, reprise automatique.'}
      else if(!r.ok)throw 0;
      else{const j=await r.json();if(run!=avRun)return;liveErr='';recu(j)}
    }catch{if(run!=avRun)return;liveErr='La source en direct ne répond pas, nouvel essai automatique.';wait=1e4}
    liveDraw()}
  liveT=setTimeout(()=>tick(run),wait)}
function recu(j){const now=(j.now>1e12?j.now:j.now*1e3)||Date.now();
  for(const x of j.ac||[]){if(!isFinite(x.lat)||!isFinite(x.lon)||!/^[0-9a-f]{6}$/i.test(x.hex))continue;
    const id=x.hex.toLowerCase(),vu=now-(+x.seen_pos||0)*1e3,o=enVol.get(id);if(o&&o.vu>=vu)continue;
    const alt=x.alt_baro=='ground'?-1:isFinite(x.alt_baro)?Math.round(x.alt_baro/100):isFinite(x.alt_geom)?Math.round(x.alt_geom/100):null,p=[+x.lat,+x.lon,vu],f=liveFil.get(id)||[],z=f[f.length-1];
    if(!z||(vu>z[2]&&(z[0]!=p[0]||z[1]!=p[1])))f.push(p);if(f.length>3000)f.splice(0,500);liveFil.set(id,f);
    enVol.set(id,{id,la:p[0],lo:p[1],alt,cap:+x.track||+x.true_heading||(z?cap(z,p):0),gs:+x.gs||0,cs:String(x.flight||'').trim(),r:String(x.r||''),t:String(x.t||''),m:x.dbFlags&1?1:0,vu})}
  const lim=Date.now()-18e4;for(const[id,a]of enVol)if(a.vu<lim){enVol.delete(id);if(id!=avSel)liveFil.delete(id)}}
function liveDraw(){avG.clearLayers();avT.clearLayers();if(!V.on||V.mode!='direct')return;let n=0,m=0;
  for(const a of enVol.values()){if(V.mil&&!a.m)continue;n++;m+=a.m;const s=a.id==avSel,f=liveFil.get(a.id);if((V.fil||s)&&f?.length>1)filLine(f,a.m,s).forEach(l=>l.addTo(avT))}
  for(const a of enVol.values())if(!V.mil||a.m)avMark(a);
  if(V.cle)say(liveErr||(liveLast.size?`${compte(n,m)}. Dernière mise à jour à ${loc(Date.now()).h} (heure de Riyad).`:'Chargement…'))}
// Trajectoire complète du jour, demandée au clic
async function trace(a){liveDraw();const T=t=>{if($('avtr')&&avSel==a.id)$('avtr').innerHTML=esc(t)+'<br>'};T('Chargement de la trajectoire…');
  try{const P=[];for(const d of[a.vu-864e5,a.vu]){const r=await fetch(`${AVI}history/${a.id}/${new Date(d).toISOString().slice(0,10)}`,{headers:{'X-Api-Key':V.cle}});if(r.status==404)continue;if(!r.ok)throw 0;P.push(...lisTrace(await r.json()))}
    let s=P.length-1;while(s>0&&P[s][2]-P[s-1][2]<12e5)s--;const vol=P.slice(Math.max(0,s)),f=liveFil.get(a.id)||[];
    if(vol.length>1&&a.vu-vol[vol.length-1][2]<12e5){const z=vol[vol.length-1][2];liveFil.set(a.id,[...vol,...f.filter(p=>p[2]>z)]);T(`Trajectoire depuis ${loc(vol[0][2]).h}.`)}else T('Trajectoire depuis l’ouverture de la carte.');
    if(avSel==a.id)liveDraw()}
  catch{T('Trajectoire complète indisponible, seule la partie vue ici est tracée.')}}
// Deux formes acceptées : celle de readsb ({timestamp, trace:[[s,lat,lon,alt…]]}) ou une liste d'objets
function lisTrace(j){const t0=+j.timestamp||0,L0=Array.isArray(j)?j:j.trace||j.track||j.points||j.positions||j.history||[],o=[];
  for(const p of Array.isArray(L0)?L0:[]){let la,lo,t;if(Array.isArray(p)){t=t0+ +p[0];la=+p[1];lo=+p[2]}else{la=+p.lat;lo=+(p.lon??p.lng);const q=p.t??p.ts??p.time??p.timestamp;t=typeof q=='string'&&isNaN(q)?Date.parse(q)/1e3:+q;if(t<1e8)t+=t0}
    if(t>1e12)t/=1e3;if(Math.abs(la)<=90&&Math.abs(lo)<=180&&t>1e9)o.push([la,lo,t*1e3])}
  return o.sort((a,b)=>a[2]-b[2])}

// ── Un jour passé
let jourD=null;const jourC=new Map();
async function jourLire(d){if(jourC.has(d))return jourC.get(d);const j=await getJ(AVD+`jours/${d}.json`),A=[];A.sup=[];
  for(const[id,r,t,m,vols]of j.avions){let z=null;for(const[cs,q]of vols){const p=[];let a=[0,0,0,0];for(let i=0;i<q.length;i+=4){a=[a[0]+q[i],a[1]+q[i+1],a[2]+q[i+2],a[3]+q[i+3]];p.push([a[1]/1e3,a[2]/1e3,a[0]*j.pas,a[3]])}
    const v={id,r,t,m,cs,p};if(z){const s=relie(z,v);if(s)A.sup.push(s)}A.push(v);z=v}}
  jourC.set(d,A);if(jourC.size>4)jourC.delete(jourC.keys().next().value);return A}
// Même avion, même indicatif, perdu puis retrouvé en altitude à une distance compatible avec une vitesse de croisière :
// on suppose un trajet direct. C'est une déduction, toujours dessinée en pointillés et comptée à part.
function relie(u,v){const a=u.p[u.p.length-1],b=v.p[0],dt=b[2]-a[2];if(!u.cs||u.cs!=v.cs||dt<=0||a[3]<100||b[3]<100)return null;const i=inv(a,b),k=i.d/dt*3.6;if(i.d<3e4||k<550||k>1150)return null;
  const n=Math.max(1,Math.ceil(i.d/1e5)),p=[];for(let j=0;j<=n;j++){const q=j==n?b:j?dir(a,i.az,i.d*j/n):a;p.push([q[0],q[1],a[2]+dt*j/n,a[3]+(b[3]-a[3])*j/n])}return{id:u.id,r:u.r,t:u.t,m:u.m,cs:u.cs,p,sup:1}}
async function jourLoad(){const run=++avRun;jourD=null;avG.clearLayers();avT.clearLayers();say('Chargement du trafic de ce jour…');
  try{const s=await stats();if(run!=avRun)return;const L0=s.trajectoires;if(!L0.includes(V.jour)){V.jour=L0[L0.length-1]||'';avUI()}if(!V.jour)return say('Aucune journée enregistrée pour l’instant.');
    const D=await jourLire(V.jour);
    if(run!=avRun)return;jourD=D;couverture(D);jourDraw()}
  catch{if(run==avRun)say('Les données de trafic ne répondent pas. Vérifiez votre connexion, puis réessayez.')}}
const tirets=(p,m,fort)=>L.polyline(p.map(c=>[c[0],c[1]]),{pane:'data',renderer:RH,interactive:false,color:ACOL[m],weight:fort?2.8:1.5,opacity:fort?1:.7,dashArray:'3 6'});
const etat=(v,T,i)=>{const p=v.p,a=p[i-1],b=p[i],dt=b[2]-a[2]||1,k=(T-a[2])/dt,la=a[0]+k*(b[0]-a[0]),lo=a[1]+k*(b[1]-a[1]);return{...v,la,lo,alt:a[3]<0&&b[3]<0?-1:Math.max(0,Math.round(a[3]+k*(b[3]-a[3]))),cap:cap(a,b),gs:inv(a,b).d/dt*1.943844,vu:j0(V.jour)+T*1e3,fil:[...p.slice(0,i),[la,lo,T]]}};
function jourDraw(){avG.clearLayers();avT.clearLayers();if(!V.on||V.mode!='jour'||!jourD)return;const S=V.sup?jourD.sup:[],ok=v=>!V.mil||v.m;if(V.tout)return toutDraw([...jourD,...S].filter(ok));const T=V.min*60,A=[];let m=0,ns=0;
  for(const v of[...jourD,...S]){const p=v.p;if(!ok(v)||p[0][2]>T||p[p.length-1][2]<T)continue;let i=1;while(p[i][2]<T)i++;if(v.sup){ns++;if(p[0][2]==T||p[p.length-1][2]==T)continue}else m+=v.m;A.push(etat(v,T,i))}
  for(const a of A)if(V.fil||a.id==avSel)a.sup?tirets(a.fil,a.m,a.id==avSel).addTo(avT):filLine(a.fil,a.m,a.id==avSel).forEach(l=>l.addTo(avT));
  A.forEach(a=>avMark(a));
  if($('avh')){const q=loc(j0(V.jour)+T*1e3);$('avh').textContent=`${fr(q.j)} à ${q.h}`}
  const n=A.filter(a=>!a.sup).length;say(compte(n,m)+` à cette heure.${ns?` ${plur(ns,'autre')} en position supposée.`:''}`)}
// Toute la journée : une ligne par vol capté, cliquable, et les trajets supposés en pointillés
function toutDraw(A){const pts=v=>v.p.map(c=>[c[0],c[1]]),vus=A.filter(v=>!v.sup),sup=A.filter(v=>v.sup),n=new Set(vus.map(v=>v.id)).size,m=new Set(vus.filter(v=>v.m).map(v=>v.id)).size;
  L.polyline(vus.map(pts),{pane:'data',renderer:RH,interactive:false,color:'#fff',weight:2.6,opacity:.45}).addTo(avT);
  for(const v of[...sup,...vus].sort((a,b)=>(a.id==avSel)-(b.id==avSel)||a.m-b.m)){const s=v.id==avSel;L.polyline(pts(v),{pane:'data',renderer:RH,color:ACOL[v.m],weight:s?3.500:1.200,opacity:s?1:v.sup?.4:.55,dashArray:v.sup?'3 6':null}).on('click',e=>{if(tool!='select')return;L.DomEvent.stopPropagation(e);
    let b=[1/0,1,0];for(let i=1;i<v.p.length;i++)for(let k=0;k<=8;k++){const f=k/8,la=v.p[i-1][0]+f*(v.p[i][0]-v.p[i-1][0]),lo=v.p[i-1][1]+f*(v.p[i][1]-v.p[i-1][1]),d=(la-e.latlng.lat)**2+(lo-e.latlng.lng)**2;if(d<b[0])b=[d,i,v.p[i-1][2]+f*(v.p[i][2]-v.p[i-1][2])]}
    const a={...etat(v,b[2],b[1]),fil:v.p,fin:j0(V.jour)+v.p[v.p.length-1][2]*1e3};avPopup(a);avSel=a.id;jourDraw()}).addTo(avT)}
  say(`${compte(n,m)} sur la journée, de 3 h à 3 h (heure de Riyad).${sup.length?` En pointillés : ${plur(sup.length,'trajet')} supposé${sup.length>1?'s':''}.`:''} Cliquez sur une ligne pour le détail.`)}

// ── Panneau
function avStart(){avStop();[avT,avG,avA].forEach(g=>V.on?g.addTo(map):g.remove());avG.clearLayers();avT.clearLayers();avSel=null;map.closePopup();vKeep();
  if(!V.on)return;map.attributionControl.removeAttribution(AVATT.direct).removeAttribution(AVATT.jour).addAttribution(AVATT[V.mode]);
  if(V.mode=='jour')return jourLoad();
  stats().then(s=>s.trajectoires.length&&jourLire(s.trajectoires[s.trajectoires.length-1])).then(D=>V.on&&V.mode=='direct'&&couverture(D)).catch(()=>{});enVol.clear();liveFil.clear();liveLast.clear();liveErr='';
  if(!V.cle)return say('Ajoutez la clé gratuite pour voir les avions en direct.');say('Chargement…');tick(++avRun)}
const AVATT={direct:'Avions : <a href="https://flyitalyadsb.com">FlyItalyADSB</a>, CC BY-SA 4.0',jour:'Avions : <a href="https://www.adsb.lol">adsb.lol</a> et ses contributeurs, <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>'};
const avSvg=c=>`<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="${AVP}" fill="${c}"/></svg>`;
function avUI(){
  $('avions').innerHTML=`<label class="opt"><input type="checkbox" data-v="on" ${V.on?'checked':''}><span>Afficher les avions<small>Positions captées par des récepteurs bénévoles</small></span></label>`+(V.on?`<div class="sub">
  <span class="seg" role="group" aria-label="Période">${[['direct','En direct'],['jour','Jour passé']].map(([k,n])=>`<button data-vm="${k}" aria-pressed="${V.mode==k}" style="flex:1">${n}</button>`).join('')}</span>
  ${V.mode=='direct'?`<label class="f">Clé FlyItalyADSB<input type="password" data-v="cle" autocomplete="off" value="${esc(V.cle)}"></label>${V.cle?'':'<p class="mut">Elle est gratuite et prend une minute, sur <a href="https://flyitalyadsb.com/en/dati/api/" target="_blank" rel="noopener">le site de FlyItalyADSB</a>. Collez-la ici : elle reste dans ce navigateur. Ne la partagez pas.</p>'}`
  :`<label class="f">Date<input type="date" data-v="jour" max="${DMAX}" value="${V.jour}"></label><span class="seg" role="group" aria-label="Moment">${[[1,'Toute la journée'],[0,'À une heure']].map(([k,n])=>`<button data-vt="${k}" aria-pressed="${V.tout==k}" style="flex:1">${n}</button>`).join('')}</span>${V.tout?'':`<label class="f">Heure de Riyad et Sanaa : <span id="avh"></span><input type="range" min="0" max="1435" step="5" data-v="min" value="${V.min}"></label>`}`}
  ${V.mode=='jour'&&V.tout?'':`<label class="opt"><input type="checkbox" data-v="fil" ${V.fil?'checked':''}><span>Montrer les trajectoires<small>${V.mode=='direct'?'Depuis l’ouverture de la carte. Cliquez sur un avion pour son vol entier':'Du début du vol capté jusqu’à l’heure choisie'}</small></span></label>`}
  ${V.mode=='jour'?`<label class="opt"><input type="checkbox" data-v="sup" ${V.sup?'checked':''}><span>Trajets supposés, en pointillés<small>Avions perdus de vue puis retrouvés plus loin, reliés en ligne directe</small></span></label>`:''}
  <label class="opt"><input type="checkbox" data-v="mil" ${V.mil?'checked':''}><span>Militaires seulement<small>Selon une base publique. Beaucoup volent sans être visibles</small></span></label>
  <p class="mut" id="avinfo" role="status">${esc(avInfo)}</p>
  <div class="avl"><span>${avSvg(ACOL[0])}Civil ou non précisé</span><span>${avSvg(ACOL[1])}Militaire</span><span><svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" fill="url(#hach)"/></svg>Aucun avion capté</span><span><svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" fill="url(#pointe)"/></svg>Capté par moments</span></div>
  <p class="avert">Il manque beaucoup d’avions sur l’Arabie et le Yémen. Les sources gratuites y ont très peu de récepteurs : Riyad est capté par moments, Djeddah et le Yémen jamais. Un ciel vide n’y veut rien dire.</p>
  <div class="row"><button class="btn" data-vb="fr24">Comparer sur Flightradar24</button></div></div>`:'')+`<div class="row" style="margin-top:6px"><button class="btn" data-vb="stat">Statistiques du trafic</button></div>`}
$('avions').onclick=e=>{const m=e.target.dataset.vm,b=e.target.dataset.vb;if(m&&m!=V.mode){V.mode=m;say('');avUI();avStart()}
  const vt=e.target.dataset.vt;if(vt!=null&&+vt!=V.tout){V.tout=+vt;vKeep();avSel=null;map.closePopup();avUI();jourDraw()}
  if(b=='stat')avStats();if(b=='fr24'){const c=map.getCenter();open(`https://www.flightradar24.com/${c.lat.toFixed(2)},${c.lng.toFixed(2)}/${Math.round(map.getZoom())}`,'_blank','noopener')}};
$('avions').oninput=e=>{if(e.target.dataset.v=='min'){V.min=+e.target.value;map.closePopup();jourDraw()}};
$('avions').onchange=e=>{const t=e.target,k=t.dataset.v;if(!k)return;if(k=='min')return vKeep();
  if(k=='on'||k=='fil'||k=='mil'||k=='sup'){V[k]=t.checked?1:0;if(k=='on'){avUI();if(!V.on)for(const a of Object.values(AVATT))map.attributionControl.removeAttribution(a);return avStart()}vKeep();return V.mode=='direct'?liveDraw():jourDraw()}
  if(k=='cle')V.cle=t.value.trim();if(k=='jour')return t.value&&jourChoisi(t.value);
  avUI();avStart()};

// Un jour absent : on relit d'abord la liste en ligne, car la page peut être ouverte depuis plusieurs jours
async function jourChoisi(j){if(!avS?.trajectoires.includes(j)){avSP=null;try{await stats()}catch{}}
  const a=avS?.trajectoires||[];if(avS&&!a.includes(j)){const z=a[a.length-1];avUI();return msg(z&&j>z?`Le trafic du ${fr(j)} n’est pas encore publié. Dernier jour disponible : ${fr(z)}.`:'Les trajectoires de ce jour ne sont pas disponibles. Elles sont gardées 30 jours.')}
  V.jour=j;avUI();avStart()}

// ── Statistiques
const SM={n:['Avions différents','avions',0],h:['Heures de vol captées','heures',1],m:['Avions militaires','avions militaires',0]};
let SV={z:'',k:'n',d:90};
const med=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n?(b[n-1>>1]+b[n>>1])/2:0};
// Valeur attendue : médiane des 21 jours précédents, ou des 8 mêmes jours de la semaine pour le total mondial, qui varie le week-end.
// Un écart compte s'il dépasse nettement la variation ordinaire, et toujours au-delà de la moitié.
function attendu(J,f,hebdo){const v=J.map(f),pos=new Map(J.map((x,i)=>[x[0],i])),E=v.map((_,i)=>{const p=[];for(let s=1;s<=(hebdo?8:21);s++){const q=pos.get(new Date(j0(J[i][0])-s*(hebdo?7:1)*864e5).toISOString().slice(0,10));if(q!=null)p.push(v[q])}return p.length>=(hebdo?4:13)?med(p):null});
  const r=v.map((x,i)=>E[i]?Math.abs(x-E[i])/E[i]:null).filter(x=>x!=null),t=Math.min(.5,Math.max(.15,3*1.4826*med(r)));return v.map((x,i)=>({v:x,e:E[i],t,k:E[i]>=8&&Math.abs(x-E[i])>t*E[i]?Math.sign(x-E[i]):0}))}
// Événements de la base privée du navigateur, et dessins datés. Rien n'est envoyé.
function avEvts(){const o=[];if(typeof E!='undefined'&&Array.isArray(E?.liste))for(const e of E.liste)if(e.date)o.push({d:e.heure?new Date(Date.parse(e.date+'T'+e.heure+':00+03:00')).toISOString().slice(0,10):e.date,t:e.titre||e.lieux?.[0]?.nom||'Événement'});
  for(const e of P.entities)if(e.start)o.push({d:e.start,t:title(e)});return o}
async function avStats(){const d=$('avdlg');d.innerHTML='<h2>Statistiques du trafic</h2><p>Chargement…</p>';d.showModal();try{await stats()}catch{d.innerHTML='<h2>Statistiques du trafic</h2><p>Les données ne répondent pas. Vérifiez votre connexion, puis réessayez.</p><div class="row"><button class="btn" onclick="this.closest(\'dialog\').close()">Fermer</button></div>';return}
  statDraw()}
function statDraw(){const s=avS,J=Object.entries(s.jours),rec=J.slice(-28),vide=z=>!rec.some(x=>x[1].z[z].n>=3),Z=Object.keys(s.zones);if(!SV.z||vide(SV.z))SV.z=Z.find(z=>!vide(z))||Z[0];
  const z=SV.z,k=SV.k,A=attendu(J,x=>x[1].z[z][k]),W=attendu(J,x=>x[1].w,1),mc=med(J.map(x=>x[1].z[z].c)),i0=SV.d?Math.max(0,J.length-SV.d):0,ev=avEvts();
  const D=J.map((x,i)=>({d:x[0],...A[i],w:W[i],c:x[1].z[z].c,trou:x[1].z[z].c<.8*mc,p:x[1].z[z].p})).slice(i0),nm=s.zones[z][0],[tn,un,dec]=SM[k];
  // Courbe
  const w=860,h=250,l=44,r=12,t=26,b=26,mx=Math.max(4,...D.map(x=>Math.max(x.v,x.e?x.e*(1+x.t):0)))*1.05,j1=j0(D[0].d),jn=Math.max(864e5,j0(D[D.length-1].d)-j1),X=d=>l+(w-l-r)*(j0(d)-j1)/jn,Y=v=>t+(h-t-b)*(1-v/mx);
  const st=[1,2,5].flatMap(a=>[1,10,100,1e3,1e4].map(p=>a*p)).sort((a,b)=>a-b).find(a=>mx/a<=5),yy=[];for(let v=0;v<=mx;v+=st)yy.push(v);
  const band=D.filter(x=>x.e!=null),seg=(a,f)=>a.map((x,i)=>(i&&j0(x.d)-j0(a[i-1].d)<=1728e5?'L':'M')+X(x.d).toFixed(1)+' '+Y(f(x)).toFixed(1)).join(''),mois=D.filter((x,i)=>D.length>45?x.d.endsWith('-01'):i%7==0),le=ev.filter(e=>e.d>=D[0].d&&e.d<=D[D.length-1].d);
  const svgC=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(tn)} par jour, ${esc(nm)}">${yy.map(v=>`<path d="M${l} ${Y(v)}H${w-r}" stroke="#d9dfdc"/><text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${nf(v)}</text>`).join('')}${mois.map(x=>`<text x="${X(x.d)}" y="${h-8}" text-anchor="${X(x.d)>w-40?'end':'middle'}">${x.d.slice(8)}/${x.d.slice(5,7)}</text>`).join('')}
   ${band.length?`<path d="${band.map((x,i)=>(i?'L':'M')+X(x.d)+' '+Y(x.e*(1+x.t))).join('')}${[...band].reverse().map(x=>'L'+X(x.d)+' '+Y(Math.max(0,x.e*(1-x.t)))).join('')}Z" fill="#e6eae8"/>`:''}
   ${le.map(e=>`<path d="M${X(e.d)} ${t-4}V${h-b}" stroke="#17211f" stroke-dasharray="2 3" opacity=".6"/><path d="M${X(e.d)-5} ${t-14}h10l-5 9z" fill="#17211f"/>`).join('')}
   <path d="${seg(D,x=>x.v)}" fill="none" stroke="#2a78d6" stroke-width="2" stroke-linejoin="round"/>${D.filter(x=>x.k||x.trou).map(x=>`<circle cx="${X(x.d)}" cy="${Y(x.v)}" r="4.500" fill="${x.trou?'#fff':'#2a78d6'}" stroke="${x.trou?'#5a6764':'#17211f'}" stroke-width="2"/>`).join('')}<path id="avx" stroke="#17211f" opacity=".5"/></svg>`;
  // Profil horaire, en heure locale
  const P24=Array.from({length:24},(_,i)=>{const u=(i+21)%24;return D.reduce((a,x)=>a+x.p[u],0)/D.length}),m24=Math.max(1,...P24),bw=(w-l-r)/24;
  const svgH=`<svg viewBox="0 0 ${w} 130" role="img" aria-label="Nombre moyen d’avions par heure"><text x="${l-6}" y="16" text-anchor="end">${nf(m24)}</text><path d="M${l} 105H${w-r}" stroke="#bcc7c3"/>${P24.map((v,i)=>{const y=105-93*v/m24;return`<path d="M${l+i*bw+2} 105V${y+3}q0-3 3-3h${bw-10}q3 0 3 3V105Z" fill="#2a78d6"><title>${i} h : ${nf(v,1)} avions en moyenne</title></path>${i%3?'':`<text x="${l+i*bw+bw/2}" y="122" text-anchor="middle">${i} h</text>`}`}).join('')}</svg>`;
  const pct=(a,b)=>(a>b?'+':'−')+nf(Math.abs(a/b-1)*100)+' %',near=d=>ev.filter(e=>Math.abs(j0(e.d)-j0(d))<=864e5),
  sens=x=>x.trou?`Aucun avion capté pendant une partie de la journée (${nf(100*x.c/144)} % du temps couvert). Cela ressemble à une panne de récepteur, à un brouillage ou à une fermeture du ciel.`:x.w.k==x.k&&x.k?'Le trafic capté dans le monde entier a varié dans le même sens ce jour-là : la cause est sans doute la source de données, pas la région.':x.k<0?'La source mondiale fonctionnait normalement. Causes possibles : vols annulés ou détournés, jour férié, ou récepteur local affaibli.':'Causes possibles : vols détournés par cette zone, période de pointe, ou nouveau récepteur dans la région.';
  const ec=D.filter(x=>x.k||x.trou).reverse(),li=x=>{const n=near(x.d);return`<li><b>${fr(x.d)}</b> : ${nf(x.v,dec)} ${un}${x.e?`, soit ${pct(x.v,x.e)} par rapport aux trois semaines précédentes`:''}.<br>${sens(x)}${n.length?`<br>À moins d’un jour d’écart : ${n.slice(0,4).map(e=>esc(e.t)).join(', ')}${n.length>4?` et ${n.length-4} autres`:''}.`:''}</li>`};
  $('avdlg').innerHTML=`<h2>Statistiques du trafic</h2><div class="fil"><label class="f">Zone<select data-q="z">${Z.map(q=>`<option value="${q}" ${q==z?'selected':''} ${vide(q)?'disabled':''}>${esc(s.zones[q][0])}${vide(q)?' (aucun récepteur)':''}</option>`).join('')}</select></label><label class="f">Mesure<select data-q="k">${Object.entries(SM).map(([q,x])=>`<option value="${q}" ${q==k?'selected':''}>${x[0]}</option>`).join('')}</select></label><label class="f">Période<select data-q="d">${[[28,'4 semaines'],[90,'3 mois'],[0,'Tout l’historique']].map(([q,n])=>`<option value="${q}" ${q==SV.d?'selected':''}>${n}</option>`).join('')}</select></label></div>
  <h3>${tn} par jour, ${esc(nm)}</h3><div class="gr" id="avgr">${svgC}<div id="avtip" hidden></div></div>
  <p class="mut">Bande grise : niveau attendu. Rond plein : écart inhabituel. Rond vide : données incomplètes.${ev.length?' Triangle : un de vos événements.':' Vos événements datés apparaîtront ici.'} Un jour va de 3 h à 3 h, heure de Riyad.</p>
  <h3>Jours à regarder de près</h3>${ec.length?`<ul class="ecarts">${ec.slice(0,6).map(li).join('')}</ul>${ec.length>6?`<details><summary>Voir les ${ec.length-6} autres</summary><ul class="ecarts">${ec.slice(6).map(li).join('')}</ul></details>`:''}`:'<p>Aucun écart inhabituel sur cette période.</p>'}
  <p class="avert" style="margin-top:10px">Un écart est une piste à vérifier, pas une preuve. Ces chiffres comptent les avions captés, pas tous les avions présents, et une date proche ne prouve pas un lien.</p>
  <h3>Au fil de la journée : avions captés par heure, en moyenne (heure de Riyad)</h3>${svgH}
  <details><summary>Voir les chiffres</summary><div class="tab"><table><thead><tr><th>Jour</th><th class="n">${tn}</th><th class="n">Attendu</th><th class="n">Temps couvert</th></tr></thead><tbody>${[...D].reverse().map(x=>`<tr><td>${fr(x.d)}</td><td class="n">${nf(x.v,dec)}</td><td class="n">${x.e==null?'–':nf(x.e,dec)}</td><td class="n">${nf(100*x.c/144)} %</td></tr>`).join('')}</tbody></table></div></details>
  <p class="mut" style="margin-top:12px">Source : <a href="https://www.adsb.lol" target="_blank" rel="noopener">adsb.lol</a> et ses contributeurs, licence ODbL.</p><div class="row"><button class="btn" data-q="csv">Exporter en tableur (CSV)</button><button class="pri" data-q="x">Fermer</button></div>`;
  const g=$('avgr'),tip=$('avtip');g.onpointermove=e=>{const R=g.getBoundingClientRect(),q=(e.clientX-R.left)/R.width*w,x=D.reduce((a,c)=>Math.abs(X(c.d)-q)<Math.abs(X(a.d)-q)?c:a),px=X(x.d)/w*R.width,ne=ev.filter(v=>v.d==x.d);$('avx').setAttribute('d',`M${X(x.d)} ${t}V${h-b}`);tip.hidden=false;tip.innerHTML=`<b>${fr(x.d)}</b><br>${nf(x.v,dec)} ${un}${x.e!=null?`<br>Attendu : ${nf(x.e,dec)}`:''}${ne.slice(0,3).map(v=>'<br>▼ '+esc(v.t.slice(0,50))).join('')}`;tip.style.top='28px';tip.style.left=px>R.width/2?'':px+10+'px';tip.style.right=px>R.width/2?R.width-px+10+'px':''};g.onpointerleave=()=>{tip.hidden=true;$('avx').removeAttribute('d')}}
$('avdlg').onchange=e=>{const q=e.target.dataset.q;if(!q)return;SV[q]=q=='d'?+e.target.value:e.target.value;statDraw();$('avdlg').querySelector(`[data-q=${q}]`).focus()};
$('avdlg').onclick=e=>{const q=e.target.dataset.q;if(q=='x')$('avdlg').close();if(q=='csv')avCsv()};
function avCsv(){const s=avS,L0=[['jour','zone','avions','heures_de_vol','avions_militaires','temps_couvert_pct','avions_monde']];for(const[d,x]of Object.entries(s.jours))for(const z in s.zones){const q=x.z[z];L0.push([d,s.zones[z][0],q.n,String(q.h).replace('.',','),q.m,Math.round(100*q.c/144),x.w])}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+L0.map(l=>l.join(';')).join('\r\n')],{type:'text/csv'}));a.download=`trafic-${ago(0)}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4e3)}
avUI();if(V.on)avStart();
