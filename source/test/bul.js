// Journée et bulletin : à lancer après « build.py » sans dossier. La branche veille-donnees est simulée.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1300,height:850},timezoneId:'Europe/Paris'}),p=await c.newPage();
let bad=0;const T=(l,o,x='')=>{if(!o)bad++;console.log(o?'ok ':'ECHEC',l,x)},ev=(f,a)=>p.evaluate(f,a);p.on('pageerror',e=>T('erreur JS',0,e.message));
const J=n=>new Date(Date.now()+108e5-n*864e5).toISOString().slice(0,10),lieux=[['Taëz',13.58,44.02],['Riyad',24.7,46.7],['Yémen',15.5,47.5]];
const tit=(j,k)=>({id:j+k,t:k==1?'<img src=x onerror=alert(1)> titre piégé '+j:`Titre ${k} du ${j}`,u:`https://exemple.org/${j}/${k}`,s:'exemple.org',q:j+'T0'+k%10+':00Z',l:lieux[k%3][0],la:lieux[k%3][1],lo:lieux[k%3][2],p:k%3==2?'pays':'titre',y:k%2?'drone':'politique',v:'',g:'fr',n:k==6?5:0,a:[]});
const nb={0:4,1:20,3:18,5:7,40:6},jours={};for(const n in nb)jours[J(+n)]=nb[n];let panne=J(5),maj=J(0)+'T06:00Z';
await p.route('https://raw.githubusercontent.com/**',r=>{const f=r.request().url().split('/').pop(),j=f.slice(0,-5);if(f=='index.json')return r.fulfill({json:{maj,jours}});if(j==panne||!jours[j])return r.abort();r.fulfill({json:Array.from({length:jours[j]},(_,k)=>tit(j,k+1))})});
await p.goto('file://'+__dirname+'/../dist/carte.html');await p.waitForFunction(()=>ve.jours.size>=3);await p.waitForTimeout(400);
T('sans date : hier et aujourd’hui',await ev(()=>veShown().length)==24);
T('titres plus anciens signalés',/^18 titres plus anciens/.test(await p.textContent('#vevx summary')),await p.textContent('#vevx summary'));T('au-delà de 31 jours annoncé',/plus de 31 jours/.test(await p.textContent('#vevx p')));
panne='';await ev(()=>veLoad());await p.waitForTimeout(300);T('jour en échec relu',/^25 titres/.test(await p.textContent('#vevx summary')));
await p.click('#vevx summary');await p.screenshot({path:'b1.png'});await p.click(`#vevx [data-j="${J(3)}"]`);await p.waitForTimeout(200);
T('un jour : carte et dates suivent',await ev(()=>veShown().length)==18&&await p.inputValue('#evdu')==J(3)&&await p.inputValue('#evau')==J(3)&&await p.inputValue('#jrd')==J(3));
// Deux événements ce jour-là, un la veille
await ev(([j,k])=>{const m=(id,date,heure,titre,type,x)=>cleanEv({id,date,heure,titre,type,etabli:'non',lieux:[{nom:'Marib',lat:15.46,lon:45.32,attaques:2,...x}],sources:[{genre:'temoin'}]});E.liste=[m('aaaaaa1',j,'','Sans heure','manif',{attaques:0}),m('aaaaaa2',j,'04:10','<b>Tir</b>','missile'),m('aaaaaa3',k,'','Autre jour','drone')];saveEv()},[J(3),J(4)]);
await p.selectOption('#evty','f:mer');await p.click('#jrb');const t=()=>p.textContent('#bul');
T('bulletin : deux événements, malgré le filtre de type',/2 événements, 2 attaques/.test((await t()).replace(/\s+/g,' '))&&!/Autre jour/.test(await t()));
T('ordre horaire, texte échappé',await ev(()=>{const a=[...document.querySelectorAll('#bul article>b:first-child')].map(x=>x.textContent);return a.join('|')=='<b>Tir</b>|Sans heure'&&!document.querySelector('#bul img')}));
T('titres à part, tous présents',await p.locator('#bul li').count()==18&&/18 titres sur 18, 3 lieux/.test(await t())&&/non vérifiés/.test(await t()));T('le plus repris en premier',/Titre 6 /.test(await p.textContent('#bul section:has-text("Taëz") li')));
await p.screenshot({path:'b2.png'});await p.pdf({path:'bulletin.pdf'});
await p.click('#bul [data-ec]');T('écarter le reste',await ev(j=>veReste(j).length,J(3))==0&&/sont triés/.test(await t()));await p.click('#bul [data-an]');T('annuler',await ev(j=>veReste(j).length,J(3))==18);
await p.click('#bul [data-p="-1"]');T('jour précédent',/Autre jour/.test(await t())&&/Aucun titre relevé/.test(await t())&&await p.inputValue('#evdu')==J(4));
await ev(j=>voirJour(j),J(41));T('avant la veille',/La veille a commencé/.test(await t()));
await ev(j=>voirJour(j),J(40));await p.waitForTimeout(300);T('jour de plus de 31 jours toujours lisible',/6 titres/.test(await t()));
await ev(j=>voirJour(j),J(0));T('journée en cours',/Journée en cours/.test(await t()));await p.click('#bul [data-p="1"]');T('jour à venir',/à venir/.test(await t())&&await p.inputValue('#evdu')==J(-1));
await ev(j=>voirJour(j),J(3));await p.click('#bul article [data-ev]');T('événement montré sur la carte',!await p.isVisible('#bul')&&/Tir/.test(await p.textContent('.leaflet-popup')));
await p.click('#jrb');await p.click('#bul section [data-g]');T('trier un lieu',await p.locator('.vel li').count()==6);
await p.locator('.vel li input').nth(0).check();await p.click('.vel [data-ok]');await p.click('#evdlg form>.row:last-child .pri');await p.waitForTimeout(200);T('titre validé : événement, plus à trier',await ev(j=>veReste(j).length==17&&E.liste.filter(e=>e.date==j).length==3,J(3)));
await p.selectOption('#evty','');await p.click('#jrx');T('les titres reviennent',await ev(()=>ve.vu));await p.click('#jr [data-v="1"]');T('journée : événements seuls, titres à la demande',/Aucun événement validé/.test(await p.textContent('#jrn'))&&await p.locator('.vem').count()==0);await p.click('#jrt');T('titres montrés',await p.locator('.vem').count()>0);await p.click('#jrx');await ev(()=>map.setView([24,40],9,{animate:false}));await ev(j=>voirJour(j),J(3));T('carte cadrée sur les événements du jour',await p.locator('.evm').count()>0&&await ev(()=>evShown().every(e=>map.getBounds().contains([e.lieux[0].lat,e.lieux[0].lon]))));await p.screenshot({path:'b5.png'});await p.click('#jrx');T('toutes les dates',await p.inputValue('#evdu')==''&&await ev(()=>evShown().length)==4);
// Nouveau relevé d'un jour déjà lu
jours[J(1)]=22;maj=J(0)+'T07:00Z';await ev(()=>veLoad(true));await p.waitForTimeout(300);T('nouveau relevé pris en compte',await ev(()=>veShown().length)==26);
await p.click('#vetout');await p.click('#dlg [data-y]');T('tout écarter, sauf hier et aujourd’hui',!await p.isVisible('#vevx')&&await ev(()=>veShown().length)==26);await p.click('#msg button');T('annuler tout',/^24 titres/.test(await p.textContent('#vevx summary')));
await p.reload();await p.waitForTimeout(800);T('toujours signalés après rechargement',/^24 titres/.test(await p.textContent('#vevx summary')));
await p.setViewportSize({width:390,height:800});await ev(j=>voirJour(j),J(3));await p.waitForTimeout(200);await p.locator('#jr').scrollIntoViewIfNeeded();await p.screenshot({path:'b3.png'});await p.locator('#jrb').click();await p.screenshot({path:'b4.png'});T('pas de défilement horizontal au téléphone',await ev(()=>{const d=$('bul');return d.scrollWidth<=d.clientWidth}));
console.log(bad?'ECHECS '+bad:'tout est bon');await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
