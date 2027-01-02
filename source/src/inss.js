
// ───────── Carte de l'INSS : affichée telle quelle, avec l'accord écrit de son auteur et le crédit demandé.
// Il ne partage pas ses données : ne pas lire les tracés depuis son service. Rien n'est chargé avant le clic.
const INSS='https://experience.arcgis.com/experience/1d8cf31ed7de4dfbabdc3fd3eb5735d7';
const insDirect=()=>{const d=$('insd');d.innerHTML=`<div class="row"><h2 id="inst">Zones de contrôle au Yémen, carte de l’INSS</h2><a class="btn" href="${INSS}" target="_blank" rel="noopener noreferrer" style="padding:6px 10px;border-radius:6px;border:1px solid var(--line)">Ouvrir dans un onglet</a><button class="pri">Fermer</button></div>
  <p class="mut">Carte : Stéphane Cohen, <a href="https://www.inss.org.il/publication/map-houthi-yemen/" target="_blank" rel="noopener noreferrer">INSS, Institute for National Security Studies</a>. Sa date de mise à jour est écrite dans son titre.</p>
  <iframe src="${INSS}" title="Carte Yemen Conflict de l’INSS" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  d.querySelector('button').onclick=()=>d.close();d.onclose=()=>{d.innerHTML=''};d.showModal()};

// Images datées de la carte, posées sous les calques. Pour un jour choisi : la dernière version parue à cette date, avec sa vraie date.
// Le jour suit celui du film ou de « Voir une journée » ; sinon, c'est la date choisie ici.
const ins={vu:false,j:'',op:.85,l:null,v:null},INSU=(location.protocol=='file:'?'https://sol-67stras.github.io/carte-veille/':'')+'inss/';
const INSA='Zones de contrôle : Stéphane Cohen, <a href="https://www.inss.org.il/publication/map-houthi-yemen/">INSS</a> (fond Esri, © OpenStreetMap, TomTom, Garmin, USGS, FAO, NOAA)';
pane('inss',240);
const insJour=()=>F.on&&F.du?fJour(F.t):jourVu()||ins.j||jy(0),insVer=j=>INSSV.filter(v=>v.date<=j).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
$('ins').innerHTML=`<label class="opt"><input type="checkbox" id="insv"><span>Zones de l’INSS sous mes calques<small>Houthis en rouge, forces pro-saoudiennes en bleu</small></span></label>
<div class="sub" id="inso" hidden><label class="f">Jour voulu<input type="date" id="insj"></label><p class="mut" id="insn" role="status"></p><label class="f">Opacité<input type="range" id="insp" min=".2" max="1" step=".05" value="${ins.op}"></label></div>
<button class="btn" id="insb">Voir la carte de l’INSS en direct</button>`;
function insUI(){const j=insJour(),v=ins.vu?insVer(j):null,suit=F.on||!!jourVu(),p0=INSSV.map(v=>v.date).sort()[0],n=v&&Math.round((Date.parse(j)-Date.parse(v.date))/864e5);
  $('inso').hidden=!ins.vu;$('insj').value=j;$('insj').max=jy(0);$('insj').disabled=suit;
  if(v!==ins.v){ins.l?.remove();ins.l=null;ins.v=v;if(v){ins.l=L.imageOverlay(v.image.startsWith('data:')?v.image:INSU+v.image,v.bornes,{pane:'inss',opacity:ins.op,attribution:INSA,className:'insi'}).on('error',()=>{if(ins.v==v)$('insn').textContent='L’image de la carte de l’INSS n’a pas pu être chargée. Vérifiez votre connexion.'}).addTo(map)}}
  $('insn').innerHTML=(v?`Version du <b>${fr(v.date)}</b>, la dernière gardée à cette date${n>7?`. Elle avait ${n} jours : le front a pu bouger depuis`:''}.`:`Aucune version gardée pour ce jour. La première est du ${fr(p0)}.`)+(F.on?' Le jour suit celui du film.':suit?' Le jour suit « Voir une journée ».':'');
  $('insc').hidden=!v;if(v)$('insc').innerHTML=`<i style="background:#f6b9b9"></i>Houthis <i style="background:#a9d9e8"></i>Forces pro-saoudiennes <b>Carte INSS, Stéphane Cohen, version du ${fr(v.date)}</b>`;
  insMel()}
// Sur un fond clair, l'image teinte la carte sans la cacher ; sur un fond sombre, elle se pose simplement dessus
const insMel=()=>{map.getPane('inss').style.mixBlendMode=['relief','plan'].includes(U.base)?'multiply':'normal'};
$('insv').onchange=e=>{ins.vu=e.target.checked;insUI()};
$('insj').onchange=e=>{ins.j=bon(e.target.value)&&e.target.value<=jy(0)?e.target.value:'';insUI()};
$('insb').onclick=insDirect;$('insp').oninput=e=>{ins.op=+e.target.value;ins.l?.setOpacity(ins.op)};
$('bases').addEventListener('change',insMel);document.addEventListener('evts',insUI);insUI();
