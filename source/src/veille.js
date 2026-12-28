
// ───────── Veille automatique : titres de presse relevés par source/veille/collecte.py
// Un titre n'est pas un événement. Il reste « à trier » jusqu'à ce qu'il soit rattaché à un événement de la base (par son lien) ou écarté.
const VURL='https://raw.githubusercontent.com/sol-67stras/carte-veille/veille-donnees/',VKEY=KEY+'-veille-ecartes',VMAX=62;
const ve={vu:true,flou:true,idx:VEILLE?.index||null,jours:new Map(Object.entries(VEILLE?.jours||{})),ecartes:new Set(),essai:false,charge:false},veG=L.layerGroup().addTo(map);
pane('veille',605,1);
try{ve.ecartes=new Set(JSON.parse(localStorage.getItem(VKEY))||[])}catch{}
const saveVe=()=>{try{localStorage.setItem(VKEY,JSON.stringify([...ve.ecartes].slice(-20000)))}catch{msg('Le navigateur refuse de garder les titres écartés.')}};
addEventListener('storage',e=>{if(e.key==VKEY){try{ve.ecartes=new Set(JSON.parse(e.newValue)||[])}catch{}veUI()}});

// Contrôle de ce qui arrive du réseau
function cleanVe(i){if(!i||typeof i.t!='string'||!lien(i.u)||!isFinite(i.la)||!isFinite(i.lo)||isNaN(Date.parse(i.q)))return null;
  return{id:String(i.id||i.u).slice(0,60),t:i.t.slice(0,300),u:lien(i.u),s:String(i.s||'').slice(0,60),q:i.q,l:String(i.l||'').slice(0,80),la:+i.la,lo:+i.lo,p:i.p,y:Object.hasOwn(EVT,i.y)?i.y:'autre',v:Object.hasOwn(DIT,i.v)?i.v:'',g:i.g,n:Math.min(999,+i.n||0),a:(Array.isArray(i.a)?i.a:[]).slice(0,8).filter(x=>Array.isArray(x)&&lien(x[1])).map(x=>[String(x[0]).slice(0,60),lien(x[1])])}}
for(const[j,l]of ve.jours)ve.jours.set(j,l.map(cleanVe).filter(Boolean));

// Sans date choisie dans les filtres : hier et aujourd'hui
const vePer=()=>evF.du||evF.au?[evF.du||'0000',evF.au||'9999']:[ago(1),ago(0)];
const veDispo=()=>{const[a,b]=vePer();return Object.keys(ve.idx?.jours||{}).filter(j=>j>=a&&j<=b).sort().slice(-VMAX)};
async function veGet(f){const r=await fetch(VURL+f,{cache:'no-cache',referrerPolicy:'no-referrer'});if(!r.ok)throw r.status;return r.json()}
async function veLoad(neuf){if(ve.charge)return;ve.charge=true;
  try{if(neuf||!ve.essai){ve.essai=true;try{const x=await veGet('index.json');if(x?.jours){if(ve.idx&&x.maj!=ve.idx.maj)for(const j of Object.keys(x.jours))if(x.jours[j]!=ve.idx.jours?.[j])ve.jours.delete(j);ve.idx=x;ve.ligne=true}}catch{ve.ligne=false}}
    if(ve.ligne)await Promise.all(veDispo().filter(j=>!ve.jours.has(j)).map(async j=>{try{ve.jours.set(j,(await veGet(j+'.json')).map(cleanVe).filter(Boolean))}catch{}}))
  }finally{ve.charge=false;veUI()}}
const okType=y=>!evF.type||evF.type==y||evF.type=='f:'+EVT[y][1];
const veLiens=()=>new Set(E.liste.flatMap(e=>e.sources.map(q=>q.lien)));
const vePer1=()=>veDispo().flatMap(j=>ve.jours.get(j)||[]).filter(i=>okType(i.y)&&(ve.flou||i.p!='pays'));
const veShown=()=>{const g=veLiens();return vePer1().filter(i=>!ve.ecartes.has(i.id)&&!g.has(i.u))};

// ───────── Pastilles : le chiffre est le nombre de titres, pas d'attaques
function drawVe(){veG.clearLayers();if(!ve.vu)return;const par=new Map;
  for(const i of veShown()){const k=i.l+'|'+(i.p=='pays');(par.get(k)||par.set(k,{ll:[i.la,i.lo],pays:i.p=='pays',xs:[]}).get(k)).xs.push(i)}
  const gs=[];for(const o of[...par.values()].sort((a,b)=>b.xs.length-a.xs.length)){const p=map.project(o.ll),r=11+Math.min(15,Math.log2(o.xs.length)*2),g=gs.find(g=>g.pays==o.pays&&g.p.distanceTo(p)<(g.r+r)*.8);if(g)g.xs.push(...o.xs);else gs.push({...o,p,r,xs:[...o.xs]})}
  for(const g of gs){const n=g.xs.length,r=Math.round(11+Math.min(15,Math.log2(n)*2)),c=FAM[mode(g.xs.map(i=>EVT[i.y][1]))][1],ns=[...new Set(g.xs.map(i=>i.l))].join(', ');
    L.marker(g.ll,{pane:'veille',title:`${ns}${g.pays?' (lieu non précisé)':''} : ${plur(n,'titre')}`,riseOnHover:true,icon:L.divIcon({className:'vem'+(g.pays?' pays':''),iconSize:[2*r,2*r],html:`<i style="--c:${c}"></i><b>${n}</b>`})}).on('click',v=>{if(tool!='select'||zone||pickRow>=0)return;L.DomEvent.stopPropagation(v);veList(g.xs,g.ll,g.pays?ns+', lieu non précisé':ns)}).addTo(veG)}}
function mode(a){const m={};let b=a[0];for(const x of a)if((m[x]=(m[x]||0)+1)>(m[b]||0))b=x;return b}
map.on('zoomend',drawVe);

const veH=q=>new Date(q).toLocaleString('fr-FR',{timeZone:'Asia/Riyadh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const trad=i=>i.g=='fr'?'':` · <a href="https://translate.google.com/?sl=${i.g=='ar'?'ar':'en'}&amp;tl=fr&amp;op=translate&amp;text=${encodeURIComponent(i.t)}" target="_blank" rel="noopener noreferrer">Traduire</a>`;
function veList(xs,ll,nom){xs=[...xs].sort((a,b)=>b.q.localeCompare(a.q));const x=document.createElement('div');x.className='vel';
  x.innerHTML=`<b>${esc(nom)}</b><p class="mut">${plur(xs.length,'titre')} à trier. Plusieurs titres peuvent parler du même événement : cochez-les pour les réunir.</p>
  <label class="opt"><input type="checkbox" data-all><span>Tout cocher</span></label><ul>${xs.slice(0,300).map((i,k)=>`<li><input type="checkbox" data-i="${k}" id="vei${k}" aria-label="Sélectionner ce titre"><div><a href="${esc(i.u)}" target="_blank" rel="noopener noreferrer" dir="auto">${esc(i.t)}</a>
  <small>${esc(i.s)} · ${veH(i.q)} · ${EVT[i.y][0]}${i.v?' · '+DIT[i.v].toLowerCase():''}${i.p=='article'?' · lieu déduit de l’article':''}${trad(i)}${i.n?`<br>Même titre sur ${plur(i.n,'autre site')}`+(i.a.length?' : '+i.a.map(a=>`<a href="${esc(a[1])}" target="_blank" rel="noopener noreferrer">${esc(a[0])}</a>`).join(', '):''):''}</small></div></li>`).join('')}</ul>
  <div class="row"><button class="pri" data-ok disabled>Créer un événement</button><button class="btn" data-no disabled>Écarter</button></div>`;
  const sel=()=>[...x.querySelectorAll('[data-i]:checked')].map(c=>xs[c.dataset.i]);
  x.onchange=e=>{if('all' in e.target.dataset)x.querySelectorAll('[data-i]').forEach(c=>c.checked=e.target.checked);const n=sel().length;x.querySelector('[data-ok]').disabled=x.querySelector('[data-no]').disabled=!n;x.querySelector('[data-ok]').textContent='Créer un événement'+(n>1?` avec ces ${n} titres`:'')};
  x.onclick=e=>{const d=e.target.dataset;if('ok' in d){const s=sel();map.closePopup();veEvent(s)}
    if('no' in d){const s=sel();map.closePopup();for(const i of s)ve.ecartes.add(i.id);saveVe();veUI();msg(`${plur(s.length,'titre')} écarté${s.length>1?'s':''}.`,'Annuler',()=>{for(const i of s)ve.ecartes.delete(i.id);saveVe();veUI()})}};
  L.popup({maxWidth:360,minWidth:Math.min(330,map.getSize().x-60),maxHeight:Math.max(200,map.getSize().y-110),autoPanPaddingTopLeft:[10,75],autoPanPaddingBottomRight:[10,10]}).setLatLng(ll).setContent(x).openOn(map)}
// Le formulaire habituel, prérempli : rien n'entre dans la base sans validation
function veEvent(s){const type=mode(s.map(i=>i.y)),pr=s.filter(i=>i.p!='pays'),ls=new Map((pr.length?pr:s).map(i=>[i.l,i])),t=s.find(i=>i.g=='fr')||s.find(i=>i.g=='en')||s[0];
  openEv({origine:'veille',type,titre:t.t,date:s.map(i=>new Date(Date.parse(i.q)+108e5).toISOString().slice(0,10)).sort()[0],heure:'',auteur:'',dit:mode(s.map(i=>i.v)),etabli:'non',materiel:'',materiels:null,note:'',
    lieux:[...ls.values()].map(i=>({nom:i.l,lat:i.la,lon:i.lo,position:'ville',attaques:EVT[type][2],min:null,max:null})),sources:s.map(i=>({genre:'article',titre:`${i.s} : ${i.t}`.slice(0,300),lien:i.u}))});
  const p=document.createElement('p');p.className='mut';p.textContent='Prérempli à partir des titres. Vérifiez surtout la date (c’est celle de la parution), le lieu et le nombre d’attaques.';$('evdlg').querySelector('h2').after(p)}

// ───────── Panneau, dans la section Événements : les filtres de date et de type servent aux deux
{const d=document.createElement('div');d.id='ve';d.innerHTML=`<h3>Titres de presse à trier</h3>
<label class="opt"><input type="checkbox" id="vevu" checked><span>Afficher les pastilles<small>Le chiffre est le nombre de titres, pas d’attaques</small></span></label>
<label class="opt"><input type="checkbox" id="vefl" checked><span>Inclure les titres sans lieu précis<small>Pastilles en pointillé, au milieu du pays</small></span></label>
<p id="venb" role="status"></p><div class="row" id="velx"></div><p class="mut" id="vemaj"></p><button class="btn" id="veraz" hidden>Remettre les titres écartés</button><h3>Ma base</h3>`;$('evty').closest('label').after(d)}
$('vevu').onchange=e=>{ve.vu=e.target.checked;drawVe()};$('vefl').onchange=e=>{ve.flou=e.target.checked;veUI()};
$('veraz').onclick=()=>{ve.ecartes.clear();saveVe();veUI()};
function veUI(){const xs=veShown(),[a,b]=vePer(),lx={};for(const i of xs)if(i.p!='pays')(lx[i.l]??=[]).push(i);
  const per=!evF.du&&!evF.au?'hier et aujourd’hui':a==b?`le ${fr(a)}`:evF.du&&evF.au?`du ${fr(a)} au ${fr(b)}`:evF.du?`depuis le ${fr(a)}`:`jusqu’au ${fr(b)}`;
  const js=Object.keys(ve.idx?.jours||{}).sort();
  $('venb').innerHTML=xs.length?`<b>${plur(xs.length,'titre')}</b> ${per}`:ve.charge?'Chargement des titres…':!js.length?'La veille automatique n’a pas encore de données.':vePer1().length?`Tous les titres sont triés (${per}).`:`Aucun titre ${per}. La veille couvre du ${fr(js[0])} au ${fr(js.at(-1))}.`;
  $('velx').innerHTML=Object.entries(lx).sort((p,q)=>q[1].length-p[1].length).slice(0,8).map(([l,v])=>`<button class="btn" data-l="${esc(l)}">${esc(l)} <b>${v.length}</b></button>`).join('');
  $('vemaj').textContent=ve.idx?.maj?`Dernier relevé le ${veH(ve.idx.maj).replace(' ',' à ').replace(',','')}, heure du Yémen.${ve.ligne?'':' Relevé enregistré dans ce fichier.'}`:'';
  $('veraz').hidden=!ve.ecartes.size;drawVe()}
$('velx').onclick=e=>{const b=e.target.closest('[data-l]');if(!b)return;const xs=veShown().filter(i=>i.l==b.dataset.l&&i.p!='pays');if(!xs.length)return;if(tool!='select')setTool('select');const ll=[xs[0].la,xs[0].lo];if(!ve.vu)$('vevu').checked=ve.vu=true;map.setView(ll,Math.max(map.getZoom(),8),{animate:false});drawVe();veList(xs,ll,b.dataset.l)};
document.addEventListener('evts',()=>{veUI();veLoad()});
setInterval(()=>{if(!document.hidden&&!map._popup?.isOpen())veLoad(true)},9e5);
veUI();veLoad();
