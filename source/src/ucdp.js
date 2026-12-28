
// ───────── UCDP : événements vérifiés par l'université d'Uppsala, avec environ un mois de retard. Relevés par source/veille/collecte.py
const uc={vu:true,ev:cleanU(VEILLE?.ucdp),maj:''},uG=L.layerGroup().addTo(map);
function cleanU(j){return(Array.isArray(j?.ev)?j.ev:[]).filter(e=>e&&isFinite(e.la)&&isFinite(e.lo)&&/^\d{4}-\d\d-\d\d$/.test(e.d)&&/^\d{4}-\d\d-\d\d$/.test(e.f))}
const uShown=()=>{const[a,b]=vePer();return uc.ev.filter(e=>e.f>=a&&e.d<=b)};
// Une lecture par relevé en ligne ; sans réseau, on garde ce qui est déjà affiché
async function uLoad(){if(!ve.ligne||uc.maj==ve.idx.maj)return;uc.maj=ve.idx.maj;try{uc.ev=cleanU(await veGet('ucdp.json'));uUI()}catch{}}
function drawU(){uG.clearLayers();if(!uc.vu)return;const gs=[];
  for(const e of uShown()){const p=map.project([e.la,e.lo]),g=gs.find(g=>g.p.distanceTo(p)<26);if(g)g.xs.push(e);else gs.push({p,ll:[e.la,e.lo],xs:[e]})}
  for(const g of gs){const n=g.xs.length;L.marker(g.ll,{pane:'veille',title:`UCDP : ${plur(n,'événement')}`,riseOnHover:true,icon:L.divIcon({className:'uem',iconSize:[n>99?34:24,22],html:`<b>${n}</b>`})}).on('click',v=>{if(tool!='select'||zone||pickRow>=0)return;L.DomEvent.stopPropagation(v);uList(g.xs,g.ll)}).addTo(uG)}}
map.on('zoomend',drawU);
function uList(xs,ll){xs=[...xs].sort((a,b)=>b.d.localeCompare(a.d));const x=document.createElement('div');x.className='vel';
  x.innerHTML=`<b>${plur(xs.length,'événement')} UCDP</b><p class="mut">Données provisoires de l’université d’Uppsala, sur les violences ayant fait des morts.</p><ul>${xs.slice(0,200).map((e,k)=>`<li><div><b>${fr(e.d)}${e.f>e.d?' au '+fr(e.f):''} · ${esc(e.l)}</b><small>${esc(e.a)} / ${esc(e.b)}<br>Morts : ${+e.m||0}${e.mi!=e.ma?` (de ${+e.mi||0} à ${+e.ma||0})`:''}${e.p>=3?' · position approximative':''}<br>${esc(e.s)}${e.t?' : '+esc(e.t):''}</small><button class="btn" data-u="${k}">Ajouter à ma base</button></div></li>`).join('')}</ul>${xs.length>200?'<p class="mut">Zoomez ou réduisez la période pour voir la suite.</p>':''}`;
  x.onclick=v=>{const e=xs[v.target.dataset.u];if(!e)return;map.closePopup();
    openEv({origine:'veille',type:'combat',titre:String(e.t||'').slice(0,300),date:e.d,heure:'',auteur:'',dit:'',etabli:'probable',materiel:'',materiels:null,note:`UCDP n° ${e.id}. ${e.a} / ${e.b}. Morts : ${e.m} (de ${e.mi} à ${e.ma}).`,lieux:[{nom:String(e.l),lat:+e.la,lon:+e.lo,position:e.p>1?'ville':'point',attaques:1,min:null,max:null}],sources:[{genre:'article',titre:`UCDP n° ${e.id}, d’après ${e.s}`,lien:'https://ucdp.uu.se/downloads/'}]})};
  L.popup({maxWidth:360,minWidth:Math.min(330,map.getSize().x-60),maxHeight:Math.max(200,map.getSize().y-110),autoPanPaddingTopLeft:[10,75],autoPanPaddingBottomRight:[10,10]}).setLatLng(ll).setContent(x).openOn(map)}
{const d=document.createElement('div');d.innerHTML=`<label class="opt"><input type="checkbox" id="uvu" checked><span>Événements vérifiés UCDP<small id="unb"></small></span></label>
<small class="mut">Source : <a href="https://ucdp.uu.se/downloads/" target="_blank" rel="noopener noreferrer">UCDP Candidate Events</a>, Hegre et al. 2020, CC BY 4.0</small>`;$('ve').querySelector('h3:last-of-type').before(d)}
$('uvu').onchange=e=>{uc.vu=e.target.checked;drawU()};
function uUI(){const n=uShown().length;$('unb').textContent=!uc.ev.length?'Pas encore de données':n?`${plur(n,'événement')} sur cette période, en carrés gris. Le filtre par type ne s’y applique pas.`:`Aucun sur cette période. Ils vont du ${fr(uc.ev[0].d)} au ${fr(uc.ev.at(-1).d)}.`;drawU()}
document.addEventListener('veille',()=>{uUI();uLoad()});
uUI();uLoad();
