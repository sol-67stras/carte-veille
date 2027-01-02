
// ───────── Veille automatique : titres de presse relevés par source/veille/collecte.py
// Un titre n'est pas un événement. Il reste « à trier » jusqu'à ce qu'il soit rattaché à un événement de la base (par son lien) ou écarté.
const VURL='https://raw.githubusercontent.com/sol-67stras/carte-veille/veille-donnees/',VKEY=KEY+'-veille-ecartes',VMAX=62,VRET=31;
const ve={vu:true,flou:true,idx:VEILLE?.index||null,jours:new Map(Object.entries(VEILLE?.jours||{})),ecartes:new Set(),essai:false,charge:false,cours:new Set(),rates:new Set(),vieux:new Set()},veG=L.layerGroup().addTo(map);
pane('veille',605,1);
try{ve.ecartes=new Set(JSON.parse(localStorage.getItem(VKEY))||[])}catch{}
const saveVe=()=>{try{localStorage.setItem(VKEY,JSON.stringify([...ve.ecartes].slice(-20000)))}catch{msg('Le navigateur refuse de garder les titres écartés.')}};
addEventListener('storage',e=>{if(e.key==VKEY){try{ve.ecartes=new Set(JSON.parse(e.newValue)||[])}catch{}veUI()}});

// Contrôle de ce qui arrive du réseau
function cleanVe(i){if(!i||typeof i.t!='string'||!lien(i.u)||!isFinite(i.la)||!isFinite(i.lo)||isNaN(Date.parse(i.q)))return null;
  return{id:String(i.id||i.u).slice(0,60),t:i.t.slice(0,300),f:typeof i.f=='string'&&i.g!='fr'?i.f.slice(0,400):'',u:lien(i.u),s:String(i.s||'').slice(0,60),q:i.q,l:String(i.l||'').slice(0,80),la:+i.la,lo:+i.lo,p:i.p,y:Object.hasOwn(EVT,i.y)?i.y:'autre',v:Object.hasOwn(DIT,i.v)?i.v:'',g:i.g,n:Math.min(999,+i.n||0),a:(Array.isArray(i.a)?i.a:[]).slice(0,8).filter(x=>Array.isArray(x)&&lien(x[1])).map(x=>[String(x[0]).slice(0,60),lien(x[1])])}}
for(const[j,l]of ve.jours)ve.jours.set(j,l.map(cleanVe).filter(Boolean));

// Les journées sont celles du Yémen (UTC+3), comme dans le relevé. Sans date choisie dans les filtres : hier et aujourd'hui
const jy=n=>new Date(Date.now()+108e5-n*864e5).toISOString().slice(0,10);
const vePer=()=>evF.du||evF.au?[evF.du||'0000',evF.au||'9999']:[jy(1),jy(0)];
const veDispo=()=>{const[a,b]=vePer();return Object.keys(ve.idx?.jours||{}).filter(j=>j>=a&&j<=b).sort().slice(-VMAX)};
async function veGet(f){const r=await fetch(VURL+f,{cache:'no-cache',referrerPolicy:'no-referrer'});if(!r.ok)throw r.status;return r.json()}
async function veLoad(neuf){if(ve.charge)return;ve.charge=true;
  try{if(neuf||!ve.essai){ve.essai=true;try{const x=await veGet('index.json');if(x?.jours){if(ve.idx&&x.maj!=ve.idx.maj)for(const j of Object.keys(x.jours))if(x.jours[j]!=ve.idx.jours?.[j])ve.vieux.add(j);ve.idx=x;ve.ligne=true}}catch{ve.ligne=false}}
  }finally{ve.charge=false}
  await veJours(veDispo());veUI();await veJours(veAnciens());veUI()}
// Un jour déjà lu reste affiché pendant sa mise à jour, ou si elle échoue
async function veJours(js){if(ve.ligne)await Promise.all(js.filter(j=>(!ve.jours.has(j)||ve.vieux.has(j))&&!ve.cours.has(j)).map(async j=>{ve.cours.add(j);
  try{ve.jours.set(j,(await veGet(j+'.json')).map(cleanVe).filter(Boolean));ve.vieux.delete(j);ve.rates.delete(j)}catch{ve.rates.add(j)}finally{ve.cours.delete(j)}}))}
const okType=y=>!evF.type||evF.type==y||evF.type=='f:'+EVT[y][1];
const veLiens=()=>new Set(E.liste.flatMap(e=>e.sources.map(q=>q.lien)));
const vePer1=()=>veDispo().flatMap(j=>ve.jours.get(j)||[]).filter(i=>okType(i.y)&&(ve.flou||i.p!='pays'));
const veShown=()=>{const g=veLiens();return vePer1().filter(i=>!ve.ecartes.has(i.id)&&!g.has(i.u))};
// Journées affichées mais pas encore lues : en cours, ou en échec
const veManque=cours=>!!ve.ligne&&veDispo().some(j=>!ve.jours.has(j)&&ve.rates.has(j)!=cours);
// Tous les titres d'une journée encore à trier, sans tenir compte des filtres
const veReste=(j,g=veLiens())=>(ve.jours.get(j)||[]).filter(i=>!ve.ecartes.has(i.id)&&!g.has(i.u));
// Journées d'avant-hier et plus anciennes, relues pour que leurs titres non triés restent signalés
const veAnciens=()=>Object.keys(ve.idx?.jours||{}).filter(j=>j<jy(1)&&j>=jy(VRET)).sort().reverse();

// ───────── Pastilles : le chiffre est le nombre de titres, pas d'attaques
function drawVe(){veG.clearLayers();if(!ve.vu)return;const par=new Map;
  for(const i of veShown()){const k=i.l+'|'+(i.p=='pays');(par.get(k)||par.set(k,{ll:[i.la,i.lo],pays:i.p=='pays',xs:[]}).get(k)).xs.push(i)}
  const gs=[];for(const o of[...par.values()].sort((a,b)=>b.xs.length-a.xs.length)){const p=map.project(o.ll),r=11+Math.min(15,Math.log2(o.xs.length)*2),g=gs.find(g=>g.pays==o.pays&&g.p.distanceTo(p)<(g.r+r)*.8);if(g)g.xs.push(...o.xs);else gs.push({...o,p,r,xs:[...o.xs]})}
  for(const g of gs){const n=g.xs.length,r=Math.round(11+Math.min(15,Math.log2(n)*2)),c=FAM[mode(g.xs.map(i=>EVT[i.y][1]))][1],ns=[...new Set(g.xs.map(i=>i.l))].join(', ');
    L.marker(g.ll,{pane:'veille',title:`${ns}${g.pays?' (lieu non précisé)':''} : ${plur(n,'titre')}`,riseOnHover:true,icon:L.divIcon({className:'vem'+(g.pays?' pays':''),iconSize:[2*r,2*r],html:`<i style="--c:${c}"></i><b>${n}</b>`})}).on('click',v=>{if(tool!='select'||zone||pickRow>=0)return;L.DomEvent.stopPropagation(v);veList(g.xs,g.ll,g.pays?ns+', lieu non précisé':ns)}).addTo(veG)}}
function mode(a){const m={};let b=a[0];for(const x of a)if((m[x]=(m[x]||0)+1)>(m[b]||0))b=x;return b}
map.on('zoomend',drawVe);

const veH=q=>new Date(q).toLocaleString('fr-FR',{timeZone:'Asia/Riyadh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const veHa=q=>veH(q).replace(/,? /,' à ');
const LGV={ar:'arabe',en:'anglais'},trad=i=>i.g=='fr'?'':`<a href="https://translate.google.com/?sl=${i.g=='ar'?'ar':'en'}&amp;tl=fr&amp;op=translate&amp;text=${encodeURIComponent(i.t)}" target="_blank" rel="noopener noreferrer">${i.f?'Comparer avec Google Traduction':'Traduire'}</a>`;
const veTitre=i=>`<a href="${esc(i.u)}" target="_blank" rel="noopener noreferrer" dir="auto">${esc(i.f||i.t)}</a>
  <small>${esc(i.s)} · ${veH(i.q)} · ${EVT[i.y][0]}${i.v?' · '+DIT[i.v].toLowerCase():''}${i.p=='article'?' · lieu déduit de l’article':''}${i.f||i.g=='fr'?'':' · '+trad(i)}${i.n?`<br>Même titre sur ${i.n+(i.n>1?' autres sites':' autre site')}`+(i.a.length?' : '+i.a.map(a=>`<a href="${esc(a[1])}" target="_blank" rel="noopener noreferrer">${esc(a[0])}</a>`).join(', '):''):''}</small>${i.f?`<details class="vor" data-k="t${esc(i.id)}"><summary>Traduction automatique, voir le titre en ${LGV[i.g]||'langue d’origine'}</summary><p lang="${i.g=='ar'?'ar':'en'}" dir="auto">${esc(i.t)}</p>${trad(i)}</details>`:''}`;
function veList(xs,ll,nom){xs=[...xs].sort((a,b)=>b.q.localeCompare(a.q));const x=document.createElement('div');x.className='vel';
  x.innerHTML=`<b>${esc(nom)}</b><p class="mut">${plur(xs.length,'titre')} à trier. Plusieurs titres peuvent parler du même événement : cochez-les pour les réunir.</p>
  <label class="opt"><input type="checkbox" data-all><span>Tout cocher</span></label><ul>${xs.slice(0,300).map((i,k)=>`<li><input type="checkbox" data-i="${k}" id="vei${k}" aria-label="Sélectionner ce titre"><div>${veTitre(i)}</div></li>`).join('')}</ul>
  <div class="row"><button class="pri" data-ok disabled>Créer un événement</button><button class="btn" data-no disabled>Écarter</button></div>`;
  const sel=()=>[...x.querySelectorAll('[data-i]:checked')].map(c=>xs[c.dataset.i]);
  x.onchange=e=>{if('all' in e.target.dataset)x.querySelectorAll('[data-i]').forEach(c=>c.checked=e.target.checked);const n=sel().length;x.querySelector('[data-ok]').disabled=x.querySelector('[data-no]').disabled=!n;x.querySelector('[data-ok]').textContent='Créer un événement'+(n>1?` avec ces ${n} titres`:'')};
  x.onclick=e=>{const d=e.target.dataset;if('ok' in d){const s=sel();map.closePopup();veEvent(s)}
    if('no' in d){const s=sel();map.closePopup();for(const i of s)ve.ecartes.add(i.id);saveVe();veUI();msg(`${plur(s.length,'titre')} écarté${s.length>1?'s':''}.`,'Annuler',()=>{for(const i of s)ve.ecartes.delete(i.id);saveVe();veUI()})}};
  L.popup({maxWidth:360,minWidth:Math.min(330,map.getSize().x-60),maxHeight:Math.max(200,map.getSize().y-110),autoPanPaddingTopLeft:[10,75],autoPanPaddingBottomRight:[10,10]}).setLatLng(ll).setContent(x).openOn(map)}
// Le formulaire habituel, prérempli : rien n'entre dans la base sans validation
function veEvent(s){const type=mode(s.map(i=>i.y)),pr=s.filter(i=>i.p!='pays'),ls=new Map((pr.length?pr:s).map(i=>[i.l,i])),t=s.find(i=>i.g=='fr')||s.find(i=>i.g=='en')||s[0];
  openEv({origine:'veille',type,titre:t.f||t.t,date:s.map(i=>new Date(Date.parse(i.q)+108e5).toISOString().slice(0,10)).sort()[0],heure:'',auteur:'',dit:mode(s.map(i=>i.v)),etabli:'non',materiel:'',materiels:null,note:'',
    lieux:[...ls.values()].map(i=>({nom:i.l,lat:i.la,lon:i.lo,position:'ville',attaques:EVT[type][2],min:null,max:null})),sources:s.map(i=>({genre:'article',titre:`${i.s} : ${i.t}`.slice(0,300),lien:i.u}))});
  const p=document.createElement('p');p.className='mut';p.textContent='Prérempli à partir des titres. Vérifiez surtout la date (c’est celle de la parution), le lieu et le nombre d’attaques.'+(t.f?' Le titre est une traduction automatique : relisez-le.':'');$('evdlg').querySelector('h2').after(p)}

// ───────── Panneau, dans la section Événements : les filtres de date et de type servent aux deux
{const d=document.createElement('div');d.id='ve';d.innerHTML=`<h3>Titres de presse à trier</h3>
<label class="opt"><input type="checkbox" id="vevu" checked><span>Afficher les pastilles<small>Le chiffre est le nombre de titres, pas d’attaques</small></span></label>
<label class="opt"><input type="checkbox" id="vefl" checked><span>Inclure les titres sans lieu précis<small>Pastilles en pointillé, au milieu du pays</small></span></label>
<p id="venb" role="status"></p><div class="row" id="velx"></div><details id="vevx" hidden><summary></summary><div class="row"></div><p class="mut"></p><button class="btn" id="vetout">Tout écarter</button></details><p class="mut" id="vemaj"></p><button class="btn" id="veraz" hidden>Remettre les titres écartés</button><h3>Ma base</h3>`;$('evty').closest('label').after(d)}
$('vevu').onchange=e=>{ve.vu=e.target.checked;veUI()};$('vefl').onchange=e=>{ve.flou=e.target.checked;veUI()};
const veEcarter=(ids,oui)=>{for(const i of ids)oui?ve.ecartes.add(i):ve.ecartes.delete(i);saveVe();veUI()};
const veRemis=()=>vePer1().filter(i=>ve.ecartes.has(i.id)).map(i=>i.id);
$('veraz').onclick=()=>{const ids=veRemis();veEcarter(ids,false);msg(`${plur(ids.length,'titre')} de nouveau à trier.`,'Annuler',()=>veEcarter(ids,true))};
$('vetout').onclick=()=>{const g=veLiens(),ids=veAnciens().flatMap(j=>veReste(j,g)).map(i=>i.id);ask('Écarter les titres plus anciens ?',`${plur(ids.length,'titre')} d’avant hier ne seront plus signalés. Vos événements ne changent pas.`,'Écarter',()=>{veEcarter(ids,true);msg(`${plur(ids.length,'titre')} écarté${ids.length>1?'s':''}.`,'Annuler',()=>veEcarter(ids,false))})};
$('vevx').onclick=e=>{const j=e.target.closest('[data-j]')?.dataset.j;if(j)voirJour(j,true)};
function veUI(){const xs=veShown(),[a,b]=vePer(),lx={};for(const i of xs)if(i.p!='pays')(lx[i.l]??=[]).push(i);
  const per=!evF.du&&!evF.au?'hier et aujourd’hui':a==b?`le ${fr(a)}`:evF.du&&evF.au?`du ${fr(a)} au ${fr(b)}`:evF.du?`depuis le ${fr(a)}`:`jusqu’au ${fr(b)}`;
  const js=Object.keys(ve.idx?.jours||{}).sort();
  $('venb').innerHTML=xs.length?`<b>${plur(xs.length,'titre')}</b> ${per}`:(ve.charge||veManque(true))?'Chargement des titres…':veManque(false)?'Des titres n’ont pas pu être chargés. Rechargez la page pour réessayer.':!js.length?'La veille automatique n’a pas encore de données.':vePer1().length?`Tous les titres sont triés (${per}).`:`Aucun titre ${per}. La veille couvre du ${fr(js[0])} au ${fr(js.at(-1))}.`;
  $('velx').innerHTML=Object.entries(lx).sort((p,q)=>q[1].length-p[1].length).slice(0,8).map(([l,v])=>`<button class="btn" data-l="${esc(l)}">${esc(l)} <b>${v.length}</b></button>`).join('');
  $('vemaj').textContent=ve.idx?.maj?`Dernier relevé le ${veHa(ve.idx.maj)}, heure du Yémen.${ve.ligne?'':' Relevé enregistré dans ce fichier.'}`:'';
  const g=veLiens(),an=veAnciens(),vx=an.map(j=>[j,veReste(j,g).length]).filter(v=>v[1]),nv=vx.reduce((s,v)=>s+v[1],0),d=$('vevx');d.hidden=!nv;
  d.querySelector('summary').textContent=`${plur(nv,'titre')} plus ancien${nv>1?'s':''} encore à trier`;d.querySelector('div').innerHTML=vx.map(([j,n])=>`<button class="btn" data-j="${j}">${fr(j).slice(0,5)} <b>${n}</b></button>`).join('');
  d.querySelector('p').textContent='Cliquez sur une date pour voir cette journée.'+(js[0]<jy(VRET)?` Les titres de plus de ${VRET} jours sont gardés aussi, mais pas comptés ici : choisissez leur date.`:'');
  const nr=veRemis().length;$('veraz').hidden=!nr;$('veraz').textContent=nr>1?`Remettre les ${nr} titres écartés`:'Remettre le titre écarté';drawVe();document.dispatchEvent(new Event('veille'))}
$('velx').onclick=e=>{const b=e.target.closest('[data-l]');if(b)veLieu(veShown().filter(i=>i.l==b.dataset.l&&i.p!='pays'),b.dataset.l)};
function veLieu(xs,nom){if(!xs.length)return;if(tool!='select')setTool('select');const ll=[xs[0].la,xs[0].lo];if(!ve.vu)$('vevu').checked=ve.vu=true;map.setView(ll,xs[0].p=='pays'?6:Math.max(map.getZoom(),8),{animate:false});drawVe();veList(xs,ll,nom)}
document.addEventListener('evts',()=>{veUI();veLoad()});
setInterval(()=>{if(!document.hidden&&!map._popup?.isOpen())veLoad(true)},9e5);
veUI();veLoad();
