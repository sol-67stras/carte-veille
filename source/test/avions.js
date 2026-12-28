// Tests du trafic aérien : node avions.js DOSSIER, où DOSSIER est une copie de la branche « trafic-donnees ».
// La source en direct est simulée.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'),R=require('path').resolve(process.argv[2])+'/';(async()=>{
const b=await chromium.launch(),c=await b.newContext({viewport:{width:1400,height:860},acceptDownloads:true}),p=await c.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message+(e.stack||'').slice(0,300)));
let n=0,bad=0,vus=[],code=200;const T=(l,ok,x='')=>{n++;if(!ok)bad++;console.log(ok?'ok ':'ECHEC',l,x)},ev=(f,a)=>p.evaluate(f,a);
await c.route(/^https?:/,r=>r.abort());
await c.route('https://raw.githubusercontent.com/**',r=>{const f=R+r.request().url().split('/trafic-donnees/')[1];return fs.existsSync(f)?r.fulfill({path:f,contentType:'application/json',headers:{'access-control-allow-origin':'*'}}):r.fulfill({status:404,body:''})});
let pas=0;await c.route('https://api.flyitalyadsb.com/**',r=>{const q=r.request(),u=q.url(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};if(q.method()=='OPTIONS')return r.fulfill({status:204,headers:h});vus.push([Date.now(),u,q.headers()['x-api-key']]);
  if(code!=200)return r.fulfill({status:code,headers:h,body:'{}'});const now=Date.now()/1e3;
  if(u.includes('/history/')){const jour=u.split('/').pop(),auj=new Date().toISOString().slice(0,10);return jour==auj?r.fulfill({headers:h,json:{icao:'abc123',timestamp:now-3000,trace:Array.from({length:50},(_,i)=>[i*60,22+i*.05,46+i*.02,30000,400,20])}}):r.fulfill({status:404,headers:h,body:'{}'})}
  pas++;r.fulfill({headers:h,json:{now,ac:[{hex:'abc123',flight:'TEST1 <b>',r:'HZ-1',t:'A320',lat:24.5+pas*.05,lon:47+pas*.02,alt_baro:33000,gs:420,track:20,seen_pos:1},{hex:'ae0001',flight:'MIL1',lat:21+pas*.05,lon:45,alt_baro:'ground',gs:0,track:90,seen_pos:2,dbFlags:1},{hex:'~zz',lat:1,lon:1},{hex:'000bad'}]}})});
await p.goto('file://'+__dirname+'/../dist/carte.html');await p.waitForTimeout(1500);
T('éteint au départ, aucune demande',await ev(()=>!V.on&&!avG.getLayers().length)&&!vus.length);
await p.check('[data-v=on]');await p.waitForFunction(()=>jourD,null,{timeout:15000});
T('toute la journée par défaut : des lignes, sans avion figé',await ev(()=>!avG.getLayers().length&&avT.getLayers().length>1000),await p.textContent('#avinfo'));
T('trajets supposés : vitesse plausible, traversent l’Arabie',await ev(()=>jourD.sup.length>100&&jourD.sup.some(v=>v.p.some(c=>c[0]>26&&c[0]<29&&c[1]>41&&c[1]<44))&&jourD.sup.every(v=>{const a=v.p[0],b=v.p.at(-1),k=inv(a,b).d/(b[2]-a[2])*3.6;return k>540&&k<1160})));
T('trajet supposé refusé si trop lent ou au sol',await ev(()=>{const v=(la,t,al)=>({cs:'X',p:[[la,45,t,al]]});return relie(v(20,0,300),v(25,2400,300))&&!relie(v(20,0,300),v(25,9000,300))&&!relie(v(20,0,-1),v(25,2400,300))&&!relie({...v(20,0,300),cs:''},v(25,2400,300))}));
await p.waitForTimeout(500);await p.screenshot({path:'av0.png'});
{const q=await ev(()=>{const v=jourD.filter(v=>v.p.length>1)[0],m=v.p[0];map.setView([m[0],m[1]],10,{animate:false});return 0});await p.waitForTimeout(500);await ev(()=>{const l=avT.getLayers().at(-1),c=l.getLatLngs()[0];l.fire('click',{latlng:c,originalEvent:{stopPropagation(){}}})});T('clic sur une ligne : fiche et ligne mise en avant',/Code OACI/.test(await p.textContent('.leaflet-popup-content'))&&await ev(()=>avT.getLayers().some(l=>l.options.weight==3.5)));await ev(()=>{map.closePopup();map.setView([20.5,46.5],5.5,{animate:false})})}
await p.uncheck('[data-v=sup]');T('sans trajets supposés',await ev(()=>!avT.getLayers().some(l=>l.options.dashArray)));await p.check('[data-v=sup]');await p.click('[data-vt="0"]');
T('jour passé : avions et trajectoires',await ev(()=>avG.getLayers().length>20&&avT.getLayers().length>20),await p.textContent('#avinfo'));
T('zones sans récepteur : Djeddah et Yémen oui, Dammam non',await ev(()=>{const f=(la,lo)=>avA.getLayers()[0].getLatLngs().some(r=>L.latLngBounds(r[0]).pad(-.001).contains([la,lo]));return f(21.5,39.5)&&f(15.4,44.2)&&!f(26.4,49.8)}));
T('Riyad signalé comme capté par moments',await ev(()=>avA.getLayers()[1].getLatLngs().some(r=>L.latLngBounds(r[0]).pad(-.001).contains([24.7,46.7]))));
await p.waitForTimeout(500);await p.screenshot({path:'av1.png'});
const h0=await p.textContent('#avh'),n0=await ev(()=>avG.getLayers().length);await ev(()=>{const r=document.querySelector('[data-v=min]');r.value=1300;r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))});
T('changer l’heure, jour suivant à Riyad',await p.textContent('#avh')!=h0&&/00:40|à 00:4/.test(await p.textContent('#avh')),h0+' → '+await p.textContent('#avh'));
T('position exacte entre deux points',await ev(()=>{const v=jourD.find(v=>v.p.length>2&&v.p[1][2]-v.p[0][2]>600&&v.p[1][3]>=0);V.min=Math.ceil(v.p[0][2]/60)+2;jourDraw();const T=V.min*60,k=(T-v.p[0][2])/(v.p[1][2]-v.p[0][2]),la=v.p[0][0]+k*(v.p[1][0]-v.p[0][0]);return avG.getLayers().some(l=>Math.abs(l.getLatLng().lat-la)<1e-9)}));
await p.uncheck('[data-v=fil]');T('trajectoires masquées, avions gardés',await ev(()=>!avT.getLayers().length&&avG.getLayers().length>5));
await p.check('[data-v=mil]');T('militaires seulement',await ev(()=>avG.getLayers().every(l=>l.options.fillColor==ACOL[1])),await p.textContent('#avinfo'));await p.uncheck('[data-v=mil]');await p.check('[data-v=fil]');
// Clic réel sur un avion
await ev(()=>{map.setView(avG.getLayers()[0].getLatLng(),9,{animate:false})});await p.waitForTimeout(700);const q=await ev(()=>{const l=avG.getLayers()[0],a=map.latLngToContainerPoint(l.getLatLng()),r=document.getElementById('map').getBoundingClientRect();return[a.x+r.left,a.y+r.top]});
await p.mouse.move(...q);await p.mouse.click(...q);await p.waitForTimeout(300);T('clic : fiche de l’avion',/Code OACI/.test(await p.textContent('.leaflet-popup-content').catch(()=>'')),(await p.textContent('.leaflet-popup-content').catch(()=>'rien')).slice(0,120));
await p.screenshot({path:'av2.png'});await p.click('.leaflet-popup-content button');T('trajectoire gardée comme ligne datée',await ev(()=>{const e=P.entities.at(-1);return e?.type=='line'&&e.coords.length>1&&!!e.start}));
// En direct
await p.click('[data-vm=direct]');T('direct sans clé : aucune demande',!vus.length&&/clé/.test(await p.textContent('#avinfo')));
await ev(()=>{map.setView([23,46],6,{animate:false})});await p.fill('[data-v=cle]','CLE');await p.press('[data-v=cle]','Tab');await p.waitForFunction(()=>avG.getLayers().length==2,null,{timeout:9000});
T('direct : 2 avions, clé dans l’en-tête',vus[0][2]=='CLE'&&!vus[0][1].includes('CLE'),await p.textContent('#avinfo'));
await p.waitForFunction(()=>liveFil.get('abc123')?.length>1,null,{timeout:15000});T('la trajectoire se construit',await ev(()=>avT.getLayers().length>=2));
await ev(()=>{avG.getLayers().find(l=>l.options.fillColor==ACOL[0]).fire('click',{originalEvent:{stopPropagation(){}}})});await p.waitForFunction(()=>liveFil.get('abc123').length>45,null,{timeout:5000});T('vol entier au clic, texte échappé',/Trajectoire depuis/.test(await p.textContent('#avtr'))&&await ev(()=>!document.querySelector('.leaflet-popup-content b b')));
await p.screenshot({path:'av3.png'});await p.waitForTimeout(12000);const pos=vus.filter(v=>v[1].includes('/lat/')),dt=pos.slice(1).map((v,i)=>v[0]-pos[i][0]);T('au plus 20 demandes par minute',Math.min(...dt)>=2900,Math.min(...dt));
T('les cercles couvrent la région',await ev(()=>{for(let la=12;la<=36;la+=.5)for(let lo=35;lo<=59.5;lo+=.5)if(!CERCLES.some(c=>map.distance(c,[la,lo])<=5e5))return false;return true}),await ev(()=>CERCLES.length));
code=401;await p.waitForFunction(()=>/refusée/.test(avInfo),null,{timeout:12000});const k=vus.length;await p.waitForTimeout(4000);T('clé refusée : arrêt',vus.length==k);code=200;
await p.uncheck('[data-v=on]');await p.waitForTimeout(300);T('décoché : tout disparaît',await ev(()=>!map.hasLayer(avG)&&!map.hasLayer(avT)&&!map.hasLayer(avA)));
// Statistiques
await ev(()=>{const d=Object.keys(avS.jours).slice(-3)[0];add('point',[[24.7,46.7]],{name:'Essai <i>',start:d})});await p.click('[data-vb=stat]');await p.waitForSelector('#avgr svg');
T('zones vides désactivées',await ev(()=>['djeddah','yemen','sud'].every(z=>document.querySelector(`#avdlg option[value=${z}]`).disabled)));T('événement daté sur la courbe',await ev(()=>document.querySelectorAll('#avgr path[fill="#17211f"]').length==1));
await p.hover('#avgr');T('bulle au survol',/avions/.test(await p.textContent('#avtip')),await p.textContent('#avtip'));await p.screenshot({path:'av4.png'});
T('détection : chute locale, panne mondiale',await ev(()=>{const J=Array.from({length:70},(_,i)=>[new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),i==65?40:100+i%3]),a=attendu(J,x=>x[1]);return a[65].k==-1&&a.filter(x=>x.k).length==1&&a[10].e==null}));
for(const z of['riyad','est'])for(const m of['h','m','n']){await p.selectOption('[data-q=z]',z);await p.selectOption('[data-q=k]',m)}await p.selectOption('[data-q=d]','0');
const[dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-q=csv]')]);T('export CSV',fs.readFileSync(await dl.path(),'utf8').split('\r\n').length>50);await p.click('[data-q=x]');
await p.check('[data-v=on]');await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);await p.click('[data-vb=stat]');await p.waitForTimeout(400);T('téléphone : fenêtre sans débordement',await ev(()=>{const d=$('avdlg');return d.scrollWidth<=d.clientWidth+1}));await p.screenshot({path:'av5.png'});await p.click('[data-q=x]');
await p.reload();await p.waitForTimeout(1500);T('réglages gardés',await ev(()=>V.on==1&&V.cle=='CLE'));
T('aucune erreur',!errs.length,errs.join('|'));console.log(n-bad+'/'+n);await b.close();process.exit(bad?1:0)})();
