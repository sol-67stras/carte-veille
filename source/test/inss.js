// Carte de l'INSS : chargée au clic seulement, créditée, retirée à la fermeture. Le site ArcGIS est simulé.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1300,height:850}});p.setDefaultTimeout(8000);let bad=0,n=0;const T=(l,o)=>{if(!o)bad++;console.log(o?'ok ':'ECHEC',l)};p.on('pageerror',e=>T('erreur JS '+e.message,0));
await p.route('https://experience.arcgis.com/**',r=>{n++;r.fulfill({contentType:'text/html',body:'<h1>Yemen Conflict</h1>'})});await p.goto('file://'+__dirname+'/../dist/carte.html');await p.waitForTimeout(500);T('rien avant le clic',n==0);
await p.click('#insb');await p.frameLocator('#insd iframe').locator('h1').waitFor();T('carte affichée et créditée',n==1&&/Stéphane Cohen/.test(await p.textContent('#insd')));await p.screenshot({path:'i1.png'});
await p.setViewportSize({width:390,height:800});T('téléphone',await p.evaluate(()=>$('insd').scrollWidth<=$('insd').clientWidth&&$('insd').querySelector('iframe').clientHeight>350));
await p.click('#insd .pri');T('retirée à la fermeture',await p.locator('iframe').count()==0);console.log(bad?'ECHECS '+bad:'tout est bon');await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
