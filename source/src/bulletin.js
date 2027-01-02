// ───────── Une journée : choix du jour (carte et panneau) et bulletin
// Le jour choisi n'est pas un filtre de plus : il règle les dates « Du » et « Au », donc la carte, la liste et la veille suivent.
const jourVu=()=>evF.du&&evF.du==evF.au?evF.du:'';
const jLong=j=>new Date(j+'T12:00Z').toLocaleDateString('fr-FR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
const jPlus=(j,n)=>new Date(Date.parse(j)+n*864e5).toISOString().slice(0,10);
function voirJour(j,titres=false){if(j&&(j<'2000'||j>DMAX)){$('jrd').value=jourVu();msg('Choisissez une date à partir de l’an 2000.');return}
  // Une journée montre d'abord les événements validés : les titres à trier s'ajoutent à la demande
  if(!j)veVoir(true);else if(titres||!jourVu())veVoir(titres);
  evF.du=evF.au=$('evdu').value=$('evau').value=j;map.closePopup();evUI();
  const ps=j&&evF.vu?evShown().flatMap(e=>e.lieux.map(l=>[l.lat,l.lon])):[];if(ps.length&&!ps.every(p=>map.getBounds().contains(p)))map.fitBounds(ps,{maxZoom:8,padding:[60,60],animate:false})}
const veVoir=v=>{$('vevu').checked=ve.vu=v};

{const d=document.createElement('div');d.id='jr';d.innerHTML=`<h3>Voir une journée</h3>
<div class="row"><button class="btn" data-p="-1" aria-label="Jour précédent">‹</button><input type="date" id="jrd" max="${DMAX}" aria-label="Jour à afficher"><button class="btn" data-p="1" aria-label="Jour suivant">›</button></div>
<div class="row"><button class="btn" data-v="0">Aujourd’hui</button><button class="btn" data-v="1">Hier</button><button class="btn" id="jrx" data-v="">Toutes les dates</button></div>
<p id="jrn" role="status" hidden></p><button class="btn" id="jrt" hidden></button><button class="pri" id="jrb"></button>`;$('evadd').after(d)}
$('jr').onclick=e=>{const d=e.target.dataset;if(d.p)voirJour(jPlus(jourVu()||jy(0),+d.p));if(d.v!=null)voirJour(d.v&&jy(+d.v))};
$('jrd').onchange=e=>voirJour(e.target.value);
$('jrb').onclick=()=>{if(!jourVu())voirJour(jy(0));bulN=null;bulUI(true);$('bul').showModal();$('bul').scrollTop=0};
$('jrt').onclick=()=>{veVoir(!ve.vu);veUI()};
function jrUI(){const j=jourVu(),h=jy(0);if($('jrd').value!=j)$('jrd').value=j;$('jrx').hidden=!evF.du&&!evF.au;
  for(const n of[0,1])$('jr').querySelector(`[data-v="${n}"]`).setAttribute('aria-pressed',j==jy(n));
  const n=evShown().length,m=E.liste.filter(e=>e.date==j).length,t=j?veShown().length:0;$('jrn').hidden=!j;$('jrt').hidden=!t;
  $('jrn').innerHTML=!m?'Aucun événement validé ce jour-là.':`<b>${plur(m,'événement')} validé${m>1?'s':''}</b>${n<m?`, dont ${n} avec le type choisi`:''}`;
  $('jrt').textContent=ve.vu?'Masquer les titres à trier':`Montrer aussi ${t>1?`les ${t} titres`:'le titre'} à trier`;
  $('jrb').textContent=j&&j!=h?`Lire le bulletin du ${fr(j)}`:'Lire le bulletin d’aujourd’hui'}

// ───────── Bulletin : les événements de la base d'abord ; les titres de presse à part, car ils ne sont pas vérifiés
let bulN=null,bulH='';
const parLieu=xs=>{const m=new Map;for(const i of xs){const k=i.l+(i.p=='pays'?', lieu non précisé':'');(m.get(k)||m.set(k,[]).get(k)).push(i)}
  return[...m].map(([k,v])=>[k,v.sort((a,b)=>b.n-a.n||b.q.localeCompare(a.q))]).sort((a,b)=>b[1].length-a[1].length)};
function bulEtat(j,js){
  if(ve.jours.has(j))return'';
  if(j>jy(0))return'Cette journée est à venir : aucun titre n’a encore été relevé.';
  if(!js.length)return ve.charge?'Chargement des titres…':ve.ligne===false?'La veille automatique ne répond pas, ou n’a pas encore de données.':'La veille automatique n’a pas encore de données.';
  if(!ve.idx.jours[j])return j<js[0]?`La veille a commencé le ${fr(js[0])} : aucun titre n’a été relevé avant.`:'Aucun titre relevé pour cette journée.';
  return ve.rates.has(j)&&!ve.cours.has(j)?'Les titres de cette journée n’ont pas pu être chargés. <button class="btn" data-re>Réessayer</button>':ve.ligne===false?'Les titres de cette journée ne sont pas disponibles hors ligne.':'Chargement des titres…'}
function bulUI(force){const b=$('bul'),j=jourVu();if(!j||!force&&!b.open)return;
  const es=E.liste.filter(e=>e.date==j).sort((a,b)=>(a.heure||'99').localeCompare(b.heure||'99')),js=Object.keys(ve.idx?.jours||{}).sort(),xs=veReste(j),tot=(ve.jours.get(j)||[]).length,gs=parLieu(xs),etat=bulEtat(j,js),fam={};
  for(const e of es){const f=FAM[EVT[e.type][1]][0];fam[f]=(fam[f]||0)+1}
  const notes=[j==jy(0)?`Journée en cours${ve.idx?.maj&&ve.jours.has(j)?`, titres relevés le ${veHa(ve.idx.maj)} (heure du Yémen)`:''}.`:'',j==js[0]?'Premier jour de la veille : les titres peuvent être incomplets.':''].filter(Boolean).join(' ');
  const h=`<div class="row bnav"><button class="btn" data-p="-1">‹ Jour précédent</button><button class="btn" data-p="1">Jour suivant ›</button><button class="btn" data-pr>Imprimer ou PDF</button><button class="pri" data-x>Voir la carte</button></div>
  <h2 id="bult">Bulletin du ${jLong(j)}</h2>${notes?`<p class="mut">${notes}</p>`:''}
  <h3>Événements validés</h3>${es.length?`<p><b>${plur(es.length,'événement')}</b>, ${fSum(evSum(es))}. ${Object.entries(fam).map(([f,n])=>`${f} : ${n}`).join(' · ')}</p>
  ${es.map(e=>`<article style="--c:${FAM[EVT[e.type][1]][1]}">${corps(e)}<div class="row"><button class="btn" data-ev="${e.id}">Voir sur la carte</button></div></article>`).join('')}`:'<p>Aucun événement validé pour cette journée.</p>'}
  <h3>Titres de presse à trier</h3>${etat?`<p>${etat}</p>`:!tot?'<p>Aucun titre relevé pour cette journée.</p>':!xs.length?`<p>Tous les titres de cette journée sont triés (${tot}).</p>`:`<p><b>${plur(xs.length,'titre')}</b> sur ${tot}, ${plur(gs.length,'lieu').replace(/lieus$/,'lieux')}.</p>
  <p class="mut">Relevés automatiquement et non vérifiés : ce ne sont pas des faits confirmés. Plusieurs titres peuvent parler du même événement, et la date est celle de la parution. Les plus repris sont en premier.</p>
  ${gs.map(([k,v],n)=>{const li=v.map(i=>`<li>${veTitre(i)}</li>`);return`<section><div class="row"><h4>${esc(k)} <span>${plur(v.length,'titre')}</span></h4><button class="btn" data-g="${n}">Trier</button></div><ul>${li.slice(0,3).join('')}</ul>${li.length>3?`<details data-k="${esc(k)}"><summary>${li.length>4?`Voir les ${li.length-3} autres`:'Voir l’autre titre'}</summary><ul>${li.slice(3).join('')}</ul></details>`:''}</section>`}).join('')}
  <div class="row bfin"><button class="btn" data-ec>${xs.length>1?`Écarter les ${xs.length} titres restants`:'Écarter le titre restant'}</button></div>`}
  ${bulN?.j==j?`<p role="status">${plur(bulN.ids.length,'titre')} écarté${bulN.ids.length>1?'s':''}. <button class="btn" data-an>Annuler</button></p>`:''}
  <p class="mut">Ce bulletin est composé dans votre navigateur et n’est pas publié. Il peut contenir vos témoignages : relisez-le avant de le partager.</p>`;
  if(h==bulH&&!force)return;bulH=h;const y=b.scrollTop,ou=new Set([...b.querySelectorAll('details[open]')].map(d=>d.dataset.k));b.innerHTML=h;if(!force)b.querySelectorAll('details').forEach(d=>d.open=ou.has(d.dataset.k));b.scrollTop=y;
  b.onclick=v=>{const t=v.target.closest('button'),d=t?.dataset;if(!d)return;
    if('x' in d)b.close();if('pr' in d)print();if(d.p){voirJour(jPlus(j,+d.p));b.scrollTop=0}
    if('re' in d)veLoad();if('ec' in d){bulN={j,ids:xs.map(i=>i.id)};veEcarter(bulN.ids,true)}if('an' in d){const ids=bulN.ids;bulN=null;veEcarter(ids,false)}
    if(d.g){b.close();veLieu(gs[d.g][1],gs[d.g][0])}
    if(d.ev){const e=E.liste.find(e=>e.id==d.ev);b.close();if(e){seeEv(e);showEv([e],[e.lieux[0].lat,e.lieux[0].lon])}}}}
document.addEventListener('veille',()=>{jrUI();bulUI()});
jrUI();
