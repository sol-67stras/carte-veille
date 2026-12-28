
// ───────── Événements : base personnelle et saisie à la main
// La base est séparée des dessins. Elle reste dans ce navigateur (localStorage) et n'est jamais envoyée ni ajoutée au fichier « Enregistrer ».
// Structure décrite dans EVENEMENTS.md. Un événement = un ou plusieurs lieux, chacun avec son nombre d'attaques, et une ou plusieurs sources.
const FAM={frappe:['Frappes et tirs','#c4281c'],combat:['Combats et forces au sol','#a85a00'],mer:['Attaques en mer','#1f5fae'],incident:['Explosions et incidents','#7b3fa0'],societe:['Politique et société','#2a7a4b']};
// Pour chaque type : nom, famille, nombre d'attaques proposé
const EVT={missile:['Tir de missile','frappe',1],drone:['Attaque de drone','frappe',1],aerien:['Frappe aérienne','frappe',1],artillerie:['Artillerie ou roquettes','frappe',1],combat:['Combat au sol','combat',1],attentat:['Attentat ou embuscade','combat',1],mouvement:['Mouvement militaire','combat',0],navire:['Attaque contre un navire','mer',1],explosion:['Explosion de cause inconnue','incident',0],accident:['Incendie ou accident','incident',0],coupure:['Coupure d’électricité ou de réseau','incident',0],manif:['Manifestation','societe',0],politique:['Événement politique','societe',0],autre:['Autre','societe',0]};
const DIT={'':'Rien de particulier',revendiquee:'Attaque revendiquée',interceptee:'Annoncée comme interceptée',rapportee:'Rapportée par un tiers'},ETABLI={non:'Non vérifié',probable:'Probable',confirme:'Confirmé'};
const SRC={temoin:'J’en suis témoin',tiers:'On me l’a raconté',article:'Article ou site',reseau:'Réseau social',officiel:'Communiqué officiel'};
const EKEY=KEY+'-evenements',FORMAT='carte-veille-evenements';
let E={liste:[],modifs:0,copie:''},evF={du:'',au:'',type:'',vu:true},evG=L.layerGroup().addTo(map),D=null,dirty=false,pickRow=-1;
pane('evt',610,1);

// Contrôle de tout ce qui vient d'un fichier ou du navigateur
function cleanEv(x){
  if(!x||typeof x!='object')return null;
  const s=(v,n)=>String(v??'').slice(0,n),one=(v,o,d)=>Object.hasOwn(o,v)?v:d,int=v=>v!==''&&v!=null&&isFinite(v)?Math.min(9999,Math.max(0,Math.round(v))):null;
  const lieux=(Array.isArray(x.lieux)?x.lieux:[]).filter(l=>l&&l.lat!=null&&l.lon!=null&&Math.abs(l.lat)<=90&&Math.abs(l.lon)<=180).slice(0,50).map(l=>{const n=int(l.attaques)??0,a=int(l.min),b=int(l.max);return{nom:s(l.nom,200),lat:+l.lat,lon:+l.lon,position:one(l.position,{ville:1,point:1},'point'),attaques:n,min:a==null?null:Math.min(a,n),max:b==null?null:Math.max(b,n)}});
  if(!lieux.length||!/^\d{4}-\d\d-\d\d$/.test(x.date)||isNaN(Date.parse(x.date)))return null;
  return{id:/^[\w-]{6,40}$/.test(x.id)?x.id:uid(),origine:one(x.origine,{manuel:1,veille:1},'manuel'),type:one(x.type,EVT,'autre'),titre:s(x.titre,300),date:x.date,heure:/^([01]\d|2[0-3]):[0-5]\d$/.test(x.heure)?x.heure:'',fuseau:'+03:00',lieux,auteur:s(x.auteur,200),dit:one(x.dit,DIT,''),etabli:one(x.etabli,ETABLI,'non'),materiel:s(x.materiel,200),materiels:int(x.materiels),
    sources:(Array.isArray(x.sources)?x.sources:[]).filter(Boolean).slice(0,300).map(q=>({genre:one(q.genre,SRC,'article'),titre:s(q.titre,300),lien:lien(q.lien)})),note:s(x.note,5000),cree:s(x.cree,30),modifie:s(x.modifie,30)}}
function lien(v){try{const u=new URL(String(v||'').trim());return/^https?:$/.test(u.protocol)?u.href.slice(0,2000):''}catch{return''}}
function loadEv(){try{const j=JSON.parse(localStorage.getItem(EKEY));if(j)E={liste:(j.evenements||[]).map(cleanEv).filter(Boolean),modifs:+j.modifs||0,copie:String(j.copie||'')}}catch{}}
function saveEv(){let ok=true;try{localStorage.setItem(EKEY,JSON.stringify({evenements:E.liste,modifs:E.modifs,copie:E.copie}))}catch{ok=false}evUI();return ok}
const NOSAVE='Le navigateur refuse de garder la base. Cliquez tout de suite sur Sauvegarder la base pour ne rien perdre.';
addEventListener('storage',e=>{if(e.key==EKEY){loadEv();evUI()}});

// Comptes : on additionne les attaques des lieux, jamais les sources
const evSum=es=>es.flatMap(e=>e.lieux).reduce((s,l)=>[s[0]+l.attaques,s[1]+(l.min??l.attaques),s[2]+(l.max??l.attaques)],[0,0,0]);
const fSum=s=>plur(s[0],'attaque')+(s[1]!=s[2]?` (de ${s[1]} à ${s[2]} selon les sources)`:'');
const evTitle=e=>e.titre||EVT[e.type][0];
const evShown=()=>E.liste.filter(e=>(!evF.du||e.date>=evF.du)&&(!evF.au||e.date<=evF.au)&&(!evF.type||evF.type==e.type||evF.type=='f:'+EVT[e.type][1])).sort((a,b)=>(b.date+b.heure).localeCompare(a.date+a.heure));

// ───────── Affichage sur la carte
// Les lieux trop proches à l'écran sont réunis dans une pastille, dont le chiffre est le nombre d'événements
function drawEv(){evG.clearLayers();if(!evF.vu)return;const gs=[];
  for(const e of evShown())for(const l of e.lieux){const p=map.project([l.lat,l.lon]),g=gs.find(g=>g.p.distanceTo(p)<22);if(g)g.es.add(e);else gs.push({p,ll:[l.lat,l.lon],es:new Set([e])})}
  for(const g of gs){const es=[...g.es],fs=new Set(es.map(e=>EVT[e.type][1])),c=fs.size>1?'#17211f':FAM[[...fs][0]][1],et=es.some(e=>e.etabli=='confirme')?'confirme':es.some(e=>e.etabli=='probable')?'probable':'non',n=es.length;
    L.marker(g.ll,{pane:'evt',title:n>1?plur(n,'événement'):evTitle(es[0]),riseOnHover:true,icon:L.divIcon({className:'evm '+et,iconSize:[24,24],html:`<i style="--c:${c}"></i><b>${n>1?n:''}</b>`})}).on('click',v=>{if(tool!='select'||zone)return;L.DomEvent.stopPropagation(v);showEv(es,g.ll)}).addTo(evG)}}
map.on('zoomend',drawEv);
function corps(e){const s=evSum([e]),r=[];
  r.push(`${fr(e.date)}${e.heure?` à ${e.heure} (heure du Yémen)`:''}`);if(e.titre)r.push(EVT[e.type][0]);
  if(s[2])r.push(`<b>${fSum(s)}</b>`);if(e.materiels!=null||e.materiel)r.push('Matériel : '+[e.materiels,esc(e.materiel)].filter(x=>x!=null&&x!=='').join(' '));
  r.push(...e.lieux.map(l=>`${esc(l.nom)||fLL([l.lat,l.lon])}${l.position=='ville'?' (centre de la localité)':''}${e.lieux.length>1&&l.attaques?` : ${plur(l.attaques,'attaque')}`:''}`));
  if(e.dit)r.push(DIT[e.dit]+(e.auteur?', '+esc(e.auteur):''));else if(e.auteur)r.push('Auteur présumé : '+esc(e.auteur));
  r.push('État : '+ETABLI[e.etabli].toLowerCase());
  for(const q of e.sources)r.push('Source : '+(q.lien?`<a href="${esc(q.lien)}" target="_blank" rel="noopener noreferrer">${esc(q.titre)||SRC[q.genre]}</a>`:({temoin:'témoin direct',tiers:'récit d’un tiers'}[q.genre]||SRC[q.genre])+(q.titre?', '+esc(q.titre):'')));
  if(e.note)r.push(`<span class="evn">${esc(e.note)}</span>`);
  return`<b>${esc(evTitle(e))}</b><br>${r.join('<br>')}`}
const card=e=>`<div class="evc">${corps(e)}<div class="row"><button class="btn" data-ed="${e.id}">Modifier</button><button class="btn bad" data-rm="${e.id}">Supprimer</button></div></div>`;
function showEv(es,ll){const x=document.createElement('div');x.innerHTML=es.map(card).join('');
  x.onclick=v=>{const d=v.target.dataset;if(d.ed){map.closePopup();openEv(E.liste.find(e=>e.id==d.ed))}if(d.rm){map.closePopup();dropEv(d.rm)}};
  L.popup({maxWidth:300,minWidth:220,maxHeight:Math.max(160,map.getSize().y-120)}).setLatLng(ll).setContent(x).openOn(map)}
function dropEv(id){const e=E.liste.find(x=>x.id==id);if(!e)return;E.liste=E.liste.filter(x=>x!=e);E.modifs++;const ok=saveEv();msg(ok?`« ${evTitle(e)} » supprimé de la base.`:NOSAVE,'Annuler',()=>{E.liste.push(e);E.modifs++;if(!saveEv())msg(NOSAVE)})}

// ───────── Panneau de gauche
const typeOpts=(v,fam)=>Object.entries(FAM).map(([f,[n]])=>`<optgroup label="${n}">${fam?`<option value="f:${f}" ${v=='f:'+f?'selected':''}>Tout : ${n.toLowerCase()}</option>`:''}${Object.entries(EVT).filter(t=>t[1][1]==f).map(([k,t])=>`<option value="${k}" ${v==k?'selected':''}>${t[0]}</option>`).join('')}</optgroup>`).join('');
$('evts').innerHTML=`<button class="pri" id="evadd">Ajouter un événement</button>
<label class="opt"><input type="checkbox" id="evvu" checked><span>Afficher sur la carte</span></label>
<div class="row"><label class="f">Du<input type="date" id="evdu"></label><label class="f">Au<input type="date" id="evau"></label></div>
<label class="f">Type<select id="evty"><option value="">Tous les types</option>${typeOpts('',1)}</select></label>
<p id="evnb" role="status"></p><ul id="evls"></ul><p class="mut" id="evsv"></p>
<div class="row"><button class="btn" id="evex">Sauvegarder la base</button><button class="btn" id="evim">Charger une base</button></div>
<input type="file" id="evfile" accept=".json" hidden>`;
function evUI(){drawEv();document.dispatchEvent(new Event('evts'));const es=evShown(),n=E.liste.length,filtre=evF.du||evF.au||evF.type;
  $('evnb').innerHTML=!n?'Aucun événement pour l’instant.':!es.length?'Aucun événement avec ces filtres.':`<b>${plur(es.length,'événement')}</b>${filtre?` sur ${n}`:''}, ${fSum(evSum(es))}`;
  $('evls').innerHTML=es.slice(0,200).map(e=>`<li><button data-ev="${e.id}"><i style="background:${FAM[EVT[e.type][1]][1]}"></i><span>${fr(e.date)} · ${esc(evTitle(e))}</span></button></li>`).join('')+(es.length>200?'<li class="mut">Affinez les filtres pour voir la suite.</li>':'');
  $('evsv').textContent='Visible par vous seul, dans ce navigateur. '+(E.modifs?`${plur(E.modifs,'changement')} à sauvegarder dans un fichier.`:E.copie?`Dernière sauvegarde le ${fr(E.copie)}.`:'');
  $('evex').disabled=!n}
$('evadd').onclick=()=>openEv();
$('evvu').onchange=e=>{evF.vu=e.target.checked;drawEv()};
for(const[i,k]of[['evdu','du'],['evau','au'],['evty','type']])$(i).onchange=e=>{evF[k]=e.target.value;evUI()};
$('evls').onclick=v=>{const b=v.target.closest('[data-ev]');if(!b)return;const e=E.liste.find(x=>x.id==b.dataset.ev);seeEv(e);showEv([e],[e.lieux[0].lat,e.lieux[0].lon])};
function seeEv(e){if(tool!='select')setTool('select');if(!evF.vu)$('evvu').checked=evF.vu=true;const ps=e.lieux.map(l=>[l.lat,l.lon]);if(!ps.every(p=>map.getBounds().contains(p)))map.fitBounds(ps,{maxZoom:9,padding:[60,60],animate:false});drawEv()}

// ───────── Formulaire
const plain=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,"'").trim().toLowerCase(),cities=new Map(GEO.villes.map(v=>[plain(v[0]),v]));
$('evcity').innerHTML=GEO.villes.map(v=>`<option value="${esc(v[0])}">`).join('');
const near=p=>{let b=null,m=1e5;for(const v of GEO.villes){if(Math.abs(v[2]-p[0])>1.2)continue;const d=inv(p,[v[2],v[1]]).d;if(d<m){m=d;b=v}}return b?(m<3000?b[0]:`À ${nf(m/1000)} km de ${b[0]}`):''};
const newPlace=()=>({nom:'',lat:null,lon:null,position:'',attaques:EVT[D?.type]?.[2]??1,min:null,max:null});
function openEv(e){if(tool!='select')setTool('select');dirty=false;
  if(e)D=structuredClone(e);else{D={type:'missile',titre:'',date:'',heure:'',auteur:'',dit:'',etabli:'non',materiel:'',materiels:null,sources:[{genre:'temoin',titre:'',lien:''}],note:''};D.lieux=[newPlace()]}
  formEv();$('evdlg').showModal()}
const opts=(o,v)=>Object.entries(o).map(([k,n])=>`<option value="${k}" ${k==v?'selected':''}>${n}</option>`).join('');
function formEv(){const d=D,more=$('evdlg').querySelector('details')?.open||d.auteur||d.dit||d.materiel||d.materiels!=null||d.note||d.lieux.some(l=>l.min!=null||l.max!=null);
  $('evdlg').innerHTML=`<form novalidate><h2>${d.id?'Modifier l’événement':'Ajouter un événement'}</h2>
  <label class="f">Que s’est-il passé ?<select data-f="type">${typeOpts(d.type)}</select></label>
  <label class="f">Titre (facultatif)<input data-f="titre" maxlength="300" value="${esc(d.titre)}" autocomplete="off"></label>
  <div class="row"><label class="f">Date<input type="date" data-f="date" max="${ago(-1)}" value="${d.date}"></label><label class="f">Heure du Yémen (facultatif)<input type="time" data-f="heure" value="${d.heure}"></label></div>
  <h3>Où ?</h3>${d.lieux.map((l,i)=>`<fieldset data-i="${i}"><label class="f">Localité ou coordonnées<input data-l="nom" list="evcity" maxlength="200" value="${esc(l.nom)}" autocomplete="off"></label>
  <div class="row"><button type="button" class="btn" data-k="map">Montrer sur la carte</button><button type="button" class="btn" data-k="gps">Ma position</button>${d.lieux.length>1?'<button type="button" class="btn bad" data-k="rml">Retirer ce lieu</button>':''}</div>
  <p class="mut" data-pos>${posTxt(l)}</p><label class="f">Nombre d’attaques à cet endroit (0 si ce n’en est pas une)<input type="number" min="0" max="9999" step="1" data-l="attaques" value="${l.attaques??''}"></label></fieldset>`).join('')}
  <button type="button" class="btn" data-k="addl">Ajouter un autre lieu</button>
  <h3>Comment le savez-vous ?</h3>${d.sources.map((q,i)=>`<fieldset data-i="${i}"><div class="row"><label class="f">Source<select data-q="genre">${opts(SRC,q.genre)}</select></label><label class="f">Précision (facultatif)<input data-q="titre" maxlength="300" value="${esc(q.titre)}" autocomplete="off"></label></div>${q.genre=='temoin'||q.genre=='tiers'?'':`<label class="f">Lien (facultatif)<input type="url" data-q="lien" value="${esc(q.lien)}" placeholder="https://" autocomplete="off"></label>`}${d.sources.length>1?'<button type="button" class="btn bad" data-k="rmq">Retirer cette source</button>':''}</fieldset>`).join('')}
  <button type="button" class="btn" data-k="addq">Ajouter une autre source</button>
  <label class="f">Est-ce établi ?<select data-f="etabli">${opts(ETABLI,d.etabli)}</select></label>
  <details ${more?'open':''}><summary>Plus de détails</summary>
  <div class="row"><label class="f">Ce qui est dit<select data-f="dit">${opts(DIT,d.dit)}</select></label><label class="f">Auteur présumé ou déclaré<input data-f="auteur" maxlength="200" value="${esc(d.auteur)}" autocomplete="off"></label></div>
  <div class="row"><label class="f">Nombre de matériels<input type="number" min="0" max="9999" step="1" data-f="materiels" value="${d.materiels??''}"></label><label class="f">Matériel utilisé<input data-f="materiel" maxlength="200" value="${esc(d.materiel)}" placeholder="drones, missiles…" autocomplete="off"></label></div>
  ${d.lieux.map((l,i)=>`<div class="row" data-i="${i}"><label class="f">Attaques au minimum${d.lieux.length>1?`, lieu ${i+1}`:''}<input type="number" min="0" max="9999" step="1" data-l="min" value="${l.min??''}"></label><label class="f">Au maximum<input type="number" min="0" max="9999" step="1" data-l="max" value="${l.max??''}"></label></div>`).join('')}
  <p class="mut">Minimum et maximum servent si les sources ne donnent pas le même chiffre.</p>
  <label class="f">Notes<textarea rows="3" data-f="note" maxlength="5000">${esc(d.note)}</textarea></label></details>
  <p class="mut">Cet événement reste dans ce navigateur. Il n’est ni envoyé, ni publié sur le site.</p>
  <p class="everr" role="alert"></p>
  <div class="row"><button type="button" class="btn" data-k="no">Annuler</button><button class="pri">${d.id?'Enregistrer':'Ajouter à la base'}</button></div></form>`}
function posTxt(l){return l.lat==null?'Choisissez une localité proposée, ou montrez l’endroit sur la carte.':`Position : ${fLL([l.lat,l.lon])}${l.position=='ville'?' (centre de la localité)':''}`}
const evErr=t=>{const p=$('evdlg').querySelector('.everr');p.textContent=t;if(t)p.scrollIntoView({block:'nearest'})};
const intOr=v=>v.trim()===''?null:Math.round(num(v));
// Une coordonnée saisie place toujours le lieu. Une localité connue le place aussi, sauf s'il a été montré sur la carte : le texte n'est alors que son nom.
function findPlace(l){const c=parseCoord(l.nom);if(c){Object.assign(l,{lat:c[0],lon:c[1],position:'point',nom:near(c)});return true}
  if(l.position=='point')return false;const v=cities.get(plain(l.nom));Object.assign(l,v?{lat:v[2],lon:v[1],position:'ville'}:{lat:null,lon:null,position:''});return false}
$('evdlg').oninput=e=>{const t=e.target,s=t.dataset,i=t.closest('[data-i]')?.dataset.i;dirty=true;
  if(s.f)D[s.f]=s.f=='materiels'?intOr(t.value):t.value;if(s.q)D.sources[i][s.q]=t.value;
  if(s.l){const l=D.lieux[i];if(s.l=='nom'){l.nom=t.value;if(!parseCoord(t.value)){findPlace(l);t.closest('fieldset').querySelector('[data-pos]').textContent=posTxt(l)}}else l[s.l]=intOr(t.value)}};
$('evdlg').onchange=e=>{const t=e.target,s=t.dataset,i=t.closest('[data-i]')?.dataset.i;
  if(s.f=='type'){const a=EVT[t.value][2];if(!D.id&&D.lieux.every(l=>l.attaques===0||l.attaques===1))D.lieux.forEach(l=>l.attaques=a);refocus('[data-f=type]')}
  if(s.q=='genre')refocus(`fieldset[data-i="${i}"] [data-q=genre]`);
  if(s.l=='nom'&&findPlace(D.lieux[i])){const f=t.closest('fieldset');t.value=D.lieux[i].nom;f.querySelector('[data-pos]').textContent=posTxt(D.lieux[i])}};
function refocus(q){const y=$('evdlg').scrollTop;formEv();$('evdlg').scrollTop=y;if(q)$('evdlg').querySelector(q)?.focus({preventScroll:true})}
$('evdlg').onclick=e=>{const k=e.target.dataset.k,i=+e.target.closest('[data-i]')?.dataset.i;if(!k)return;if(k!='no'&&k!='map')dirty=true;
  if(k=='addl'){D.lieux.push(newPlace());refocus(`fieldset[data-i="${D.lieux.length-1}"] [data-l=nom]`)}if(k=='rml'){D.lieux.splice(i,1);refocus('[data-k=addl]')}
  if(k=='addq'){D.sources.push({genre:'article',titre:'',lien:''});refocus(`fieldset[data-i="${D.sources.length-1}"] [data-q=genre]`)}if(k=='rmq'){D.sources.splice(i,1);refocus('[data-k=addq]')}
  if(k=='map')pickEv(i);if(k=='gps')gpsEv(i,e.target);if(k=='no')quitEv()};
function quitEv(){if(dirty)ask('Abandonner la saisie ?','Ce que vous avez saisi sera perdu.','Abandonner',()=>$('evdlg').close(),'bad');else $('evdlg').close()}
$('evdlg').addEventListener('cancel',e=>{e.preventDefault();quitEv()});
function setPlace(i,p){const l=D.lieux[i];Object.assign(l,{lat:+p[0].toFixed(6),lon:+p[1].toFixed(6),position:'point',nom:near(p)});dirty=true}
function pickEv(i){pickRow=i;$('evdlg').close();document.body.classList.add('drawing');$('bar').innerHTML='<div class="hint">Cliquez à l’endroit de l’événement.</div><div class="row"><button class="btn" id="evback">Revenir au formulaire</button></div>';$('evback').onclick=()=>endPick()}
function endPick(p){const i=pickRow;pickRow=-1;document.body.classList.remove('drawing');bar();if(p)setPlace(i,p);formEv();$('evdlg').showModal();$('evdlg').querySelector(`fieldset[data-i="${i}"]`)?.scrollIntoView({block:'center'})}
map.on('click',e=>{if(pickRow>=0)endPick([e.latlng.lat,e.latlng.lng])});
addEventListener('keydown',e=>{if(pickRow>=0&&e.key=='Escape'){e.stopImmediatePropagation();endPick()}},true);
// Un autre outil choisi pendant qu'on montre un lieu : on revient d'abord au formulaire
$('rail').addEventListener('click',e=>{if(pickRow>=0){e.stopImmediatePropagation();endPick()}},true);
function gpsEv(i,b){const d=D;if(!navigator.geolocation)return evErr('Ce navigateur ne donne pas la position. Montrez l’endroit sur la carte.');b.disabled=true;b.textContent='Recherche…';
  const fin=()=>{if(D===d&&$('evdlg').open)refocus()};
  navigator.geolocation.getCurrentPosition(p=>{if(D!==d||!d.lieux[i])return;setPlace(i,[p.coords.latitude,p.coords.longitude]);fin()},()=>{fin();if(D===d&&$('evdlg').open)evErr('Position non disponible ou refusée. Montrez l’endroit sur la carte.')},{enableHighAccuracy:true,timeout:15000})}
$('evdlg').onsubmit=e=>{e.preventDefault();const d=D;
  if(!d.date||d.date>ago(-1)){$('evdlg').querySelector('[data-f=date]').focus();return evErr('Indiquez la date de l’événement, au plus tard aujourd’hui.')}
  const k=d.lieux.findIndex(l=>l.lat==null);if(k>=0){$('evdlg').querySelector(`fieldset[data-i="${k}"] [data-l=nom]`).focus();return evErr('Ce lieu n’est pas reconnu. Choisissez une localité proposée, ou montrez l’endroit sur la carte.')}
  if(d.lieux.some(l=>!(l.attaques>=0)))return evErr('Indiquez un nombre d’attaques, ou 0.');
  if(d.lieux.some(l=>l.min!=null&&!(l.min<=l.attaques)||l.max!=null&&!(l.max>=l.attaques)))return evErr('Le nombre d’attaques doit être compris entre le minimum et le maximum.');
  for(const q of d.sources){if(q.genre=='temoin'||q.genre=='tiers')q.lien='';if(q.lien.trim()&&!lien(q.lien))return evErr('Un lien n’est pas valide. Il doit commencer par https://')}
  const now=new Date().toISOString(),neuf=!d.id,x=cleanEv({...d,id:d.id||crypto.randomUUID(),cree:d.cree||now,modifie:now}),i=E.liste.findIndex(o=>o.id==x.id);
  if(i<0)E.liste.push(x);else E.liste[i]=x;E.modifs++;$('evdlg').close();const ok=saveEv();seeEv(x);
  const cache=!evShown().includes(x);msg(!ok?NOSAVE:(neuf?'Événement ajouté à la base.':'Événement modifié.')+(cache?' Vos filtres le masquent pour l’instant.':''))};

// ───────── Sauvegarde et chargement de la base
$('evex').onclick=()=>{download({format:FORMAT,version:1,evenements:E.liste},`evenements-${ago(0)}.json`);E.modifs=0;E.copie=ago(0);saveEv();msg('La base entière est dans vos téléchargements. Ce fichier contient vos témoignages : ne le partagez que si vous le voulez.')};
$('evim').onclick=()=>$('evfile').click();
$('evfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{importEv(JSON.parse(await f.text()))}catch{msg('Ce fichier n’est pas une base d’événements.')}};
// Fusion : un même événement n'est jamais compté deux fois, la version modifiée en dernier est gardée
function importEv(j){if(j?.format!=FORMAT||!Array.isArray(j.evenements))throw 0;const avant=E.liste,m=new Map(avant.map(e=>[e.id,e]));let a=0,u=0;
  const xs=j.evenements.map(cleanEv),ko=xs.filter(x=>!x).length;for(const x of xs){if(!x)continue;const o=m.get(x.id);if(!o)a++;else if(x.modifie>o.modifie)u++;else continue;m.set(x.id,x)}
  E.liste=[...m.values()];if(a+u)E.modifs++;const ok=saveEv();msg(ok?`${plur(a,'événement')} ajouté${a>1?'s':''}, ${u} mis à jour.${ko?` ${ko} illisible${ko>1?'s':''}, non repris.`:''}`:NOSAVE,'Annuler',()=>{E.liste=avant;E.modifs++;saveEv()})}
loadEv();evUI();
