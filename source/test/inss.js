// Carte de l'INSS : chargée au clic seulement, créditée, retirée à la fermeture. Le site ArcGIS est simulé.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1300,height:850}});p.setDefaultTimeout(8000);let bad=0,n=0;const T=(l,o)=>{if(!o)bad++;console.log(o?'ok ':'ECHEC',l)};p.on('pageerror',e=>T('erreur JS '+e.message,0));
await p.route('https://experience.arcgis.com/**',r=>{n++;r.fulfill({contentType:'text/html',body:'<h1>Yemen Conflict</h1>'})});await p.goto('file://'+__dirname+'/../dist/carte.html');await p.waitForTimeout(500);T('rien avant le clic',n==0);
await p.click('#insb');await p.frameLocator('#insd iframe').locator('h1').waitFor();T('carte affichée et créditée',n==1&&/Stéphane Cohen/.test(await p.textContent('#insd')));await p.screenshot({path:'i1.png'});
await p.setViewportSize({width:390,height:800});T('téléphone',await p.evaluate(()=>$('insd').scrollWidth<=$('insd').clientWidth&&$('insd').querySelector('iframe').clientHeight>350));
await p.click('#insd .pri');T('retirée à la fermeture',await p.locator('iframe').count()==0);
// Zones sous les calques, selon le jour. Une deuxième version fictive vérifie le choix.
await p.setViewportSize({width:1300,height:850});await p.route('https://sol-67stras.github.io/**',r=>r.fulfill({path:__dirname+'/../../inss/2026-11-23.webp'}));
await p.evaluate(()=>{INSSV.push({...INSSV[0],date:'2026-12-20'});add('polygon',[[14,43.6],[14,45],[15,45],[15,43.6]],{name:'Mon calque'});map.setView([15.3,46.5],6.5,{animate:false})});
await p.check('#insv');await p.waitForTimeout(900);const q=f=>p.evaluate(f),n_=()=>p.textContent('#insn'),c_=()=>p.textContent('#insc');
T('dernière version, créditée et datée',/20\/12\/2026/.test(await c_())&&/Stéphane Cohen/.test(await c_())&&/INSS/.test(await p.textContent('.leaflet-control-attribution')));
T('image aux proportions de ses coordonnées',await q(async()=>{for(const v of INSSV.slice(0,-1)){const i=new Image;i.src=INSU+v.image;await i.decode();const a=map.project(v.bornes[0],8),b=map.project(v.bornes[1],8);if(Math.abs(b.x-a.x-i.width)>1||Math.abs(a.y-b.y-i.height)>1)return false}return true}));
T('sous les calques',await q(()=>+map.getPane('inss').style.zIndex<+map.getPane('u'+P.layers[0].id).style.zIndex&&document.querySelectorAll('.insi').length==1));
await p.fill('#insj','2026-12-10');await p.dispatchEvent('#insj','change');T('jour choisi : version précédente, vraie date, âge',/23\/11\/2026/.test(await c_())&&/17 jours/.test(await n_()));await p.screenshot({path:'i2.png'});
await p.fill('#insj','2026-11-01');await p.dispatchEvent('#insj','change');T('avant la première version : rien d’affiché',await q(()=>$('insc').hidden&&!document.querySelector('.insi'))&&/Aucune version/.test(await n_()));
await q(()=>voirJour('2026-12-25'));T('suit « Voir une journée »',/20\/12\/2026/.test(await c_())&&await p.isDisabled('#insj'));await q(()=>voirJour(''));
await q(()=>{add('point',[[15,44]],{start:'2026-11-20',end:'2026-12-25'});fPeriode('2026-11-20','2026-12-25')});await p.click('#filmb');T('film, premier jour : aucune',await q(()=>$('insc').hidden));await q(()=>fAller(5));T('film : suit le jour',/23\/11/.test(await c_()));await p.waitForTimeout(600);await p.screenshot({path:'i3.png'});
await p.click('#fx');await p.click('#insv');T('retirée',await p.locator('.insi').count()==0);
console.log(bad?'ECHECS '+bad:'tout est bon');await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
