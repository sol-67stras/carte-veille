// Dates futures : la page, ouverte le 31/12/2026 puis laissée ouverte, doit accepter 2027, 2028 et 2040. Réseau simulé.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1300,height:850}}),p=await c.newPage();
let bad=0,stats=['2026-12-30'];const T=(l,o,x='')=>{if(!o)bad++;console.log(o?'ok ':'ECHEC',l,x)},ev=(f,a)=>p.evaluate(f,a);p.on('pageerror',e=>T('erreur JS',0,e.message));
await c.route(/^https?:/,r=>{const u=r.request().url(),json=x=>r.fulfill({json:x,headers:{'access-control-allow-origin':'*'}});
  if(u.endsWith('stats.json'))return json({region:[11,38,34,60],zones:{},trajectoires:stats,jours:{}});if(/jours\/.*json/.test(u))return json({jour:'x',pas:10,avions:[]});
  if(u.endsWith('index.json'))return json({maj:'2027-01-02T06:00Z',jours:{'2027-01-02':1}});
  if(u.endsWith('2027-01-02.json'))return json([{id:'a',t:'Titre 2027',u:'https://exemple.org/1',s:'x',q:'2027-01-02T05:00Z',l:'Taëz',la:13.58,lo:44.02,p:'titre',y:'drone'}]);r.abort()});
await p.clock.install({time:new Date('2026-12-31T12:00:00Z')});await p.goto('file://'+__dirname+'/../dist/carte.html');await p.waitForTimeout(500);
await p.check('[data-o=feux]');await p.check('input[name=base][value=jour]');await p.check('#cmp');await p.check('[data-v=on]');await p.waitForSelector('[data-v=jour]');
T('aucun champ de date plafonné',await ev(()=>[...document.querySelectorAll('input[type=date]')].every(i=>i.max=='9999-12-31')));
await p.clock.setFixedTime(new Date('2027-01-02T06:30:00Z'));
// Saisie au clavier, comme une personne (ordre anglais du navigateur de test : mois, jour, année)
for(const[id,lu]of[['#jrd',()=>evF.du],['#d1',()=>U.date],['#d3',()=>U.date],['#d2',()=>U.date2],['#evau',()=>evF.au]]){await p.locator(id).click({position:{x:14,y:12}});await p.keyboard.type('01022027',{delay:20});await p.waitForTimeout(1700);T('02/01/2027 au clavier '+id,await ev(lu)=='2027-01-02',await ev(lu))}
await p.fill('#jrd','2026-12-31');await p.locator('#jrd').click({position:{x:14,y:12}});await p.keyboard.type('01022027',{delay:20});await p.keyboard.press('Enter');T('Entrée valide tout de suite',await ev(()=>evF.du)=='2027-01-02');
await ev(()=>veLoad(true));await p.waitForTimeout(200);T('titres de 2027 affichables',/Titre|titre/.test(await p.textContent('#jrt'))&&await ev(()=>veReste('2027-01-02').length)==1);
for(const d of['2028-02-29','2040-06-15']){await p.fill('#jrd',d);T('journée '+d,await ev(()=>evF.du)==d);await p.click('#jr [data-p="1"]');T('jour suivant',await ev(()=>evF.du)>d)}
await p.fill('#d1','2040-06-15');T('satellite futur : message clair',/Pas encore d’image/.test(await p.textContent('#msg')),await p.textContent('#msg'));T('chaleur future : message clair',/Pas encore de données/.test(await p.textContent('#hinfo')));
await p.fill('[data-v=jour]','2027-06-01');await p.waitForTimeout(300);T('trafic pas encore publié',/pas encore publié.*30\/12\/2026/.test(await p.textContent('#msg')),await p.textContent('#msg'));
stats=['2026-12-30','2027-01-01'];await p.fill('[data-v=jour]','2027-01-01');await p.waitForTimeout(300);T('trafic paru depuis l’ouverture de la page',await ev(()=>V.jour)=='2027-01-01');
await p.click('#evadd');await p.fill('#evdlg [data-f=date]','2028-03-01');await p.fill('#evdlg [data-i="0"] [data-l=nom]','Sanaa');await p.click('#evdlg form>.row:last-child .pri');T('événement en 2028',await ev(()=>E.liste.at(-1)?.date)=='2028-03-01');
console.log(bad?'ECHECS '+bad:'tout est bon');await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
