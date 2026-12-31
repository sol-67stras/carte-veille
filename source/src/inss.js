
// ───────── Carte de l'INSS : affichée telle quelle, avec l'accord écrit de son auteur et le crédit demandé.
// Il ne partage pas ses données : ne pas lire les tracés depuis son service. Rien n'est chargé avant le clic.
const INSS='https://experience.arcgis.com/experience/1d8cf31ed7de4dfbabdc3fd3eb5735d7';
$('insb').onclick=()=>{const d=$('insd');d.innerHTML=`<div class="row"><h2 id="inst">Zones de contrôle au Yémen, carte de l’INSS</h2><a class="btn" href="${INSS}" target="_blank" rel="noopener noreferrer" style="padding:6px 10px;border-radius:6px;border:1px solid var(--line)">Ouvrir dans un onglet</a><button class="pri">Fermer</button></div>
  <p class="mut">Carte : Stéphane Cohen, <a href="https://www.inss.org.il/publication/map-houthi-yemen/" target="_blank" rel="noopener noreferrer">INSS, Institute for National Security Studies</a>. Sa date de mise à jour est écrite dans son titre. Cette carte est indépendante de la vôtre : elle n’entre ni dans vos calques, ni dans vos films.</p>
  <iframe src="${INSS}" title="Carte Yemen Conflict de l’INSS" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  d.querySelector('button').onclick=()=>d.close();d.onclose=()=>{d.innerHTML=''};d.showModal()};
