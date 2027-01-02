// Veille : à lancer après « build.py DOSSIER » (relevé joint à la page)
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1300,height:850}});
let bad=0;const T=(l,o,x='')=>{if(!o)bad++;console.log(o?'ok ':'ECHEC',l,x)},ev=(f,a)=>p.evaluate(f,a);p.on('pageerror',e=>T('erreur JS',0,e.message));
await p.goto('file://'+__dirname+'/../dist/carte.html');await p.waitForTimeout(1500);
// Fige « hier et aujourd'hui » sur les deux derniers jours du relevé
const js=await ev(()=>Object.keys(ve.idx.jours).sort());await p.fill('#evdu',js.at(-2));await p.fill('#evau',js.at(-1));await p.waitForTimeout(200);
const n0=await ev(()=>veShown().length);T('des titres sur deux jours',n0>0,await p.textContent('#venb'));
T('pastilles = titres',await ev(()=>[...document.querySelectorAll('.vem b')].reduce((s,b)=>s+ +b.textContent,0))==n0);await p.screenshot({path:'v1.png'});
await p.click('#velx button');await p.waitForTimeout(300);await p.screenshot({path:'v2.png'});T('liens sûrs',await ev(()=>[...document.querySelectorAll('.vel a')].every(a=>/^https?:/.test(a.href)&&a.rel.includes('noopener'))));
await p.locator('.vel li input').nth(0).check();await p.locator('.vel li input').nth(1).check();await p.click('.vel [data-ok]');T('formulaire prérempli',await ev(()=>D.sources.length==2&&D.lieux[0].lat!=null&&D.origine=='veille'));await p.screenshot({path:'v3.png'});
await p.click('#evdlg form>.row:last-child .pri');await p.waitForTimeout(200);T('deux titres, un événement',await ev(()=>E.liste.length==1&&E.liste[0].origine=='veille'&&E.liste[0].sources.length==2));T('titres rattachés retirés',await ev(()=>veShown().length)==n0-2);
await ev(()=>dropEv(E.liste[0].id));T('supprimer l’événement rend les titres',await ev(()=>veShown().length)==n0);
await p.click('#velx button');await p.locator('.vel li input').nth(0).check();await p.click('.vel [data-no]');T('écarter',await ev(()=>veShown().length)==n0-1);await p.click('#msg button');T('annuler',await ev(()=>veShown().length)==n0);
await p.uncheck('#vefl');T('sans lieu précis masqués',await ev(()=>!document.querySelector('.vem.pays')));await p.check('#vefl');
await p.selectOption('#evty','f:frappe');T('filtre par type',await ev(()=>veShown().every(i=>EVT[i.y][1]=='frappe'))&&await ev(()=>veShown().length)<n0);await p.selectOption('#evty','');
await p.uncheck('#vevu');T('masquer',await ev(()=>!document.querySelector('.vem')));await p.check('#vevu');
// Titres traduits : le français en lien, l'original dans le volet
const tf=await ev(()=>{const i=veShown().find(i=>i.g=='ar'&&i.f);if(!i)return null;const d=document.createElement('div');d.innerHTML=veTitre(i);const r=[d.querySelector('a').textContent==i.f,d.querySelector('.vor p').textContent==i.t,d.querySelector('.vor a').href.includes(encodeURIComponent(i.t))];veEvent([i]);r.push(D.titre==i.f,D.sources[0].titre.includes(i.t.slice(0,40)));$('evdlg').close();return r});T('titre en français, original gardé',tf?.every(Boolean),tf);
T('sans traduction, titre original et lien Traduire',await ev(()=>{const i={...veShown().find(i=>i.g=='ar'),f:''};const h=veTitre(i);return h.includes(esc(i.t))&&h.includes('>Traduire<')&&!h.includes('vor')}));
T('traduction douteuse neutralisée',await ev(()=>{const i=cleanVe({t:'x',f:'<img src=x onerror=alert(1)>',u:'https://a.b',la:1,lo:1,g:'ar',q:'2026-12-01'});return!veTitre(i).includes('<img')&&cleanVe({t:'x',f:{},u:'https://a.b',la:1,lo:1,g:'ar',q:'2026-12-01'}).f===''}));
T('donnée douteuse refusée',await ev(()=>cleanVe({t:'x',u:'javascript:alert(1)',la:1,lo:1,q:'2026-12-01'})===null&&cleanVe({t:'x',u:'https://a.b',la:'z',lo:1,q:'2026-12-01'})===null));
await p.fill('#evdu','2026-11-01');await p.fill('#evau','2026-11-30');await p.waitForTimeout(200);const nu=await ev(()=>uShown().length);T('UCDP en novembre',nu>0&&await ev(()=>[...document.querySelectorAll('.uem b')].reduce((s,b)=>s+ +b.textContent,0))==nu,nu);await ev(()=>{const e=uShown();uList(e.slice(0,9),[e[0].la,e[0].lo])});await p.waitForTimeout(300);await p.screenshot({path:'v5.png'});await p.click('.vel [data-u]');T('UCDP vers le formulaire',await ev(()=>/UCDP/.test(D.note)));await p.click('[data-k=no]');
await p.setViewportSize({width:390,height:800});await p.waitForTimeout(300);await p.screenshot({path:'v4.png'});
console.log(bad?'ECHECS '+bad:'tout est bon');await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)})
