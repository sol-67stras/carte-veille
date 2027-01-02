
// ───────── Film et frise chronologique
// Le film montre, jour par jour, les dessins (dates start et end) et les événements validés. La même fonction peint la carte à l'écran et les images de la vidéo.
// Une ligne de front qui bouge est une « série » : plusieurs entités de même champ serie, chacune valable jusqu'au début de la suivante.
const FKEY=KEY+'-film',VITS=[2,1,.5,.25,.1,.04],GARDE={fin:'Jusqu’à la fin du film',sept:'Pendant 7 jours',jour:'Le jour même seulement'},FUC='#4a5552',IPS=25,POLICE='"IBM Plex Sans",Arial,sans-serif';
let F={on:false,du:'',au:'',t:0,garde:'fin',vit:1,trace:true,glisse:false,titres:true,ucdp:false,ch:{}},fRun=0,fMem={},fGr=[],fCl=[];
try{const f=JSON.parse(localStorage.getItem(FKEY));if(f){for(const k of['trace','glisse','titres'])if(typeof f[k]=='boolean')F[k]=f[k];if(Object.hasOwn(GARDE,f.garde))F.garde=f.garde}}catch{}
const fKeep=()=>{try{localStorage.setItem(FKEY,JSON.stringify({trace:F.trace,glisse:F.glisse,titres:F.titres,garde:F.garde}))}catch{}};
const jn=j=>Date.parse(j)/864e5,fNb=()=>jn(F.au)-jn(F.du)+1,fJour=t=>jPlus(F.du,Math.floor(t)),bon=j=>/^\d{4}-\d\d-\d\d$/.test(j)&&!isNaN(Date.parse(j))&&j>='1900';
// Contenu choisi : sans choix explicite, les calques visibles et tous les événements validés
const inL=l=>F.ch[l.id]??l.visible,inE=e=>inL(lay(e.layer))&&(F.ch[e.id]??true),inF=f=>F.ch['f:'+f]??true;
const memo=(k,f)=>fMem[k]??=f();
const fEnts=()=>memo('ents',()=>P.entities.filter(inE));
const fEv=()=>memo('ev',()=>[...E.liste.filter(e=>inF(EVT[e.type][1])).map(e=>({e,d:e.date,h:e.heure,f:EVT[e.type][1],c:FAM[EVT[e.type][1]][1],et:e.etabli,ti:evTitle(e),li:e.lieux[0].nom,p:e.lieux.map(l=>[l.lat,l.lon])})),
  ...(F.ucdp?uc.ev.map(u=>({u,d:u.d,h:'',f:'ucdp',c:FUC,et:'ucdp',ti:`${u.l} : ${u.m>0?plur(+u.m,'mort'):'bilan inconnu'} (UCDP)`,li:'',p:[[+u.la,+u.lo]]})):[])].sort((a,b)=>(a.d+a.h).localeCompare(b.d+b.h)));
const fEvP=()=>memo('evp',()=>fEv().filter(v=>v.d>=F.du&&v.d<=F.au));
// Pour chaque entité : la position suivante de sa série, et le dernier jour où elle est valable
const fSuite=()=>memo('suite',()=>{const m=new Map,s={};for(const e of fEnts()){m.set(e.id,{fin:e.end});if(e.serie&&e.start)(s[e.serie]??=[]).push(e)}
  for(const es of Object.values(s)){es.sort((a,b)=>a.start.localeCompare(b.start));es.forEach((e,i)=>{const n=es.slice(i+1).find(x=>x.start>e.start);if(!n)return;const v=jPlus(n.start,-1),coupe=e.end&&e.end<v;m.set(e.id,{fin:coupe?e.end:v,n:coupe||n.type!=e.type?null:n,suiv:n})})}return m});
const fVue=(e,j)=>{const f=fSuite().get(e.id).fin;return(!e.start||e.start<=j)&&(!f||f>=j)};

// ───────── Glissement entre deux positions connues (option) : ce sont des positions estimées, et le film le dit
const NP=240,plat=c=>[c[0],c[1]*Math.cos(c[0]*Math.PI/180)],ec=(a,b)=>{const p=plat(a),q=plat(b);return Math.hypot(p[0]-q[0],p[1]-q[1])};
function pas(c,ferme){const s=ferme?[...c,c[0]]:c,L=[0];for(let i=1;i<s.length;i++)L.push(L[i-1]+ec(s[i-1],s[i]));const T=L.at(-1)||1,o=[];
  for(let k=0,i=1;k<NP;k++){const d=T*k/(ferme?NP:NP-1);while(i<s.length-1&&L[i]<d)i++;const r=Math.min(1,(d-L[i-1])/(L[i]-L[i-1]||1));o.push([s[i-1][0]+(s[i][0]-s[i-1][0])*r,s[i-1][1]+(s[i][1]-s[i-1][1])*r])}return o}
const sens=c=>c.reduce((s,p,i)=>{const q=c[(i+1)%c.length];return s+p[1]*q[0]-q[1]*p[0]},0)>0;
const paire=(e,n)=>memo('p'+e.id+n.id,()=>{const f=e.type=='polygon',A=pas(e.coords,f);let B=pas(n.coords,f);
  if(!f){if(ec(A[0],B[0])+ec(A[NP-1],B[NP-1])>ec(A[0],B[NP-1])+ec(A[NP-1],B[0]))B.reverse();return[A,B]}
  if(sens(A)!=sens(B))B.reverse();let m=1/0,r=0;for(let k=0;k<NP;k++){let s=0;for(let i=0;i<NP&&s<m;i+=4)s+=ec(A[i],B[(i+k)%NP])**2;if(s<m){m=s;r=k}}return[A,[...B.slice(r),...B.slice(0,r)]]});
const mel=(a,b,k)=>a.map((p,i)=>[p[0]+(b[i][0]-p[0])*k,p[1]+(b[i][1]-p[1])*k]);
const fNext=e=>F.glisse?fSuite().get(e.id).n:null;
function fForme(e,t){const n=fNext(e);if(!n)return{e,g:memo('g'+e.id,()=>e.type=='point'?e.coords:geom(e))};
  const a=jn(e.start)-jn(F.du),b=jn(n.start)-jn(F.du),k=Math.min(1,Math.max(0,(t-a)/(b-a)));
  if(e.type=='line'||e.type=='polygon'){const c=mel(...paire(e,n),k);return{e,g:c}}
  const x={...e,coords:mel(e.coords,n.coords,k),...(e.radius?{radius:e.radius+(n.radius-e.radius)*k}:{})};return{e:x,g:x.type=='point'?x.coords:geom(x)}}

// ───────── Peinture. o : pr (position → pixels), k (échelle), t (jour, avec décimales), s (secondes depuis le début, infini à l'arrêt)
const FORMES={rond:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z',carre:'M4 4h16v16H4Z',triangle:'M12 3 22 20H2Z',losange:'M12 2 22 12 12 22 2 12Z',croix:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',etoile:'m12 2 3 7 7 .6-5.4 4.7L18.3 22 12 17.8 5.7 22l1.7-7.7L2 9.6 9 9Z'};
const police=(x,g,t)=>x.font=`${g} ${t}px ${POLICE}`;
function court(x,s,w){if(x.measureText(s).width<=w)return s;let a=0,b=s.length;while(a<b){const m=a+b+1>>1;x.measureText(s.slice(0,m)+'…').width<=w?a=m:b=m-1}return s.slice(0,a).trimEnd()+'…'}
function fTrait(x,c,ferme){x.beginPath();c.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));if(ferme)x.closePath()}
function fSym(x,p,z,forme,c,op,rot){x.save();x.translate(...p);if(rot)x.rotate(rot);x.scale(z/24,z/24);x.translate(-12,-12);const q=new Path2D(forme),a=x.globalAlpha;x.fillStyle=c;x.globalAlpha=a*op;x.fill(q);x.globalAlpha=a;x.lineWidth=1.8;x.lineJoin='round';x.strokeStyle=c.toLowerCase()=='#ffffff'?'#222':'#fff';x.stroke(q);x.restore()}
function fEtiq(x,txt,p,k,mode){police(x,600,13*k);const w=Math.min(x.measureText(txt).width,320*k),h=20*k,l=mode=='droite'?p[0]:p[0]-w/2-6*k;x.fillStyle='#fffffff0';x.beginPath();x.roundRect(l,p[1]-h/2,w+12*k,h,4*k);x.fill();x.fillStyle='#17211f';x.textAlign='left';x.textBaseline='middle';x.fillText(court(x,txt,w+1),l+6*k,p[1]+k)}
const clair=c=>'#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*.45+140).toString(16).padStart(2,'0')).join('');
function fMarque(x,p,r,c,et,n){x.save();x.translate(...p);const car=et=='ucdp';x.beginPath();if(car)x.rect(-r*.85,-r*.85,r*1.7,r*1.7);else{x.rotate(Math.PI/4);x.roundRect(-r*.78,-r*.78,r*1.56,r*1.56,r*.25)}
  x.lineWidth=r*.55;x.strokeStyle='#fff';x.stroke();x.fillStyle=et=='confirme'||car?c:et=='probable'?clair(c):'#fff';x.fill();x.lineWidth=r*.26;x.strokeStyle=c;x.stroke();x.restore();
  if(n>1){police(x,600,r*(n>99?.85:1.1));x.textAlign='center';x.textBaseline='middle';x.fillStyle=et=='confirme'||car?'#fff':'#17211f';x.fillText(n,p[0],p[1]+r*.07)}}
// Événements visibles ce jour-là, réunis en pastilles quand ils se touchent à l'écran
function fGroupes(o,j){return memo('gr'+j+o.cle,()=>{for(const k in fMem)if(k.startsWith('gr'))delete fMem[k];const lim=F.garde=='jour'?j:F.garde=='sept'?jPlus(j,-6):'',gs=[];
  for(const v of fEvP()){if(v.d>j)break;if(v.d<lim)continue;for(const ll of v.p){const p=o.pr(ll);let g=gs.find(g=>g.u==!!v.u&&Math.hypot(g.p[0]-p[0],g.p[1]-p[1])<22*o.k);if(!g)gs.push(g={p,ll,u:!!v.u,vs:new Set});g.vs.add(v)}}
  for(const g of gs){const vs=[...g.vs],fs=new Set(vs.map(v=>v.c));g.n=vs.length;g.c=fs.size>1?'#17211f':vs[0].c;g.et=g.u?'ucdp':['confirme','probable'].find(e=>vs.some(v=>v.et==e))||'non';g.neuf=vs.some(v=>v.d==j)}
  return gs.sort((a,b)=>b.u-a.u||a.neuf-b.neuf)})}
function fPeindre(x,o){const j=fJour(o.t),k=o.k,age=d=>o.s-(jn(d)-jn(F.du))*F.vit,noms=[];
  for(const l of[...P.layers].reverse()){const es=fEnts().filter(e=>e.layer==l.id).sort((a,b)=>(a.type=='point')-(b.type=='point'));
    // Position précédente d'une série, en tirets fins
    if(F.trace)for(const e of es){const q=fSuite().get(e.id),n=q.suiv;if(!n||e.type=='point'||n.start>j||!fVue(n,j)||q.fin<F.du)continue;x.globalAlpha=.55*l.opacity;x.strokeStyle=e.style.color;x.lineWidth=Math.max(1,1.5*k);x.setLineDash([4*k,4*k]);fTrait(x,memo('g'+e.id,()=>geom(e)).map(o.pr),e.type=='polygon'||e.type=='circle');x.stroke();x.setLineDash([])}
    for(const e0 of es){if(!fVue(e0,j))continue;const{e,g}=fForme(e0,o.t),s=e.style,c=g.map(o.pr),ap=e.start>F.du&&!(e.serie&&F.glisse)?Math.min(1,Math.max(0,age(e.start)/.4)):1;x.globalAlpha=l.opacity*ap;let at=c[0],mode='centre';
      if(e.type=='point'){fSym(x,c[0],s.size*k,FORMES[s.symbol],s.color,s.opacity,s.symbol=='croix'?Math.PI/4:0);at=[c[0][0]+(s.size/2+3)*k,c[0][1]];mode='droite'}
      else{const f=e.type=='polygon'||e.type=='circle';fTrait(x,c,f);if(f){const a=x.globalAlpha;x.globalAlpha=a*s.opacity;x.fillStyle=s.fill;x.fill();x.globalAlpha=a}
        x.strokeStyle=s.color;x.lineWidth=s.weight*k;x.lineJoin=x.lineCap='round';if(s.dash){x.lineCap='butt';x.setLineDash([s.weight*3*k,s.weight*2.5*k])}x.stroke();x.setLineDash([]);
        if(e.type=='azimuth'){x.save();x.translate(...c.at(-1));x.rotate(arrive(e)*Math.PI/180);x.scale(k*.75,k*.75);const q=new Path2D('M0 0 7 14 0 10-7 14Z');x.fillStyle=s.color;x.strokeStyle='#fff';x.fill(q);x.stroke(q);x.restore()}
        if(f){const X=c.map(p=>p[0]),Y=c.map(p=>p[1]);at=[(Math.min(...X)+Math.max(...X))/2,(Math.min(...Y)+Math.max(...Y))/2]}else{const b=c[0][0]>c.at(-1)[0]?c[0]:c.at(-1);at=[b[0]+(s.weight/2+4)*k,b[1]];mode='droite'}}
      const t=s.label?[e.name,e.type=='azimuth'?fAz(inv(...e.coords).az):''].filter(Boolean).join(' · '):'';if(t)noms.push([t,at,mode,x.globalAlpha])}}
  for(const[t,p,m,a]of noms){x.globalAlpha=a;fEtiq(x,t,p,k,m)}
  const gs=fGroupes(o,j);for(const g of gs){const a=g.neuf?age(j):9;if(a<.8&&a>=0){x.globalAlpha=1-a/.8;x.strokeStyle=g.c;x.lineWidth=3*k;x.beginPath();x.arc(...g.p,(11+34*a)*k,0,7);x.stroke()}
    x.globalAlpha=1;fMarque(x,g.p,(g.neuf?13.5:10)*k,g.c,g.et,g.n)}
  x.globalAlpha=1;return gs}
const estime=()=>F.glisse&&fEnts().some(e=>{const n=fNext(e);return n&&n.start>F.du&&e.start<=F.au});
// Cartouche : date, titres du jour, et mention des positions estimées
function fCartouche(x,X,Y,s,j,titre){const L=[];if(titre)L.push([titre,600,20,'#17211f']);L.push([jLong(j).replace(/^./,c=>c.toUpperCase()),600,26,'#17211f']);
  if(F.titres){const vs=fEvP().filter(v=>v.d==j);for(const v of vs.slice(0,4))L.push([v.ti+(v.li?' · '+v.li:'')+({non:' (non vérifié)',probable:' (probable)'}[v.et]||''),400,16,'#17211f',v]);if(vs.length>4)L.push([`et ${plur(vs.length-4,'autre')}`,400,15,'#5a6764'])}
  if(estime())L.push(['Entre deux dates connues, les positions sont estimées',400,14,'#5a6764']);
  const max=500*s;let w=0,h=0;for(const l of L){police(x,l[1],l[2]*s);l.i=l[4]?22*s:0;l[0]=court(x,l[0],max-l.i);w=Math.max(w,x.measureText(l[0]).width+l.i);h+=l[2]*1.42*s}
  x.fillStyle='#fff';x.beginPath();x.roundRect(X,Y,w+28*s,h+18*s,8*s);x.fill();let y=Y+9*s;x.textAlign='left';x.textBaseline='middle';
  for(const l of L){const m=y+l[2]*.71*s;if(l[4])fMarque(x,[X+22*s,m],6*s,l[4].c,l[4].et,1);police(x,l[1],l[2]*s);x.textAlign='left';x.fillStyle=l[3];x.fillText(l[0],X+14*s+l.i,m);y+=l[2]*1.42*s}}

// ───────── À l'écran : une toile posée sur la carte, avec le cadre du film
const VW=1920,VH=1080,VB=126,MH=VH-VB;
pane('film',612);const fT=document.createElement('canvas');map.getPane('film').append(fT);
const fCadre=()=>{const s=map.getSize(),w=Math.min(s.x-16,(s.y-16)*VW/MH),h=w*MH/VW;return{x:(s.x-w)/2,y:(s.y-h)/2,w,h}};
let fS=1/0;
function fEcran(){if(!F.on||!F.du)return;const s=map.getSize(),d=devicePixelRatio||1,x=fT.getContext('2d');if(fT.width!=Math.round(s.x*d)||fT.height!=Math.round(s.y*d)){fT.width=Math.round(s.x*d);fT.height=Math.round(s.y*d);fT.style.width=s.x+'px';fT.style.height=s.y+'px'}
  L.DomUtil.setPosition(fT,map.containerPointToLayerPoint([0,0]));x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,s.x,s.y);const c=fCadre(),q=map.containerPointToLayerPoint([0,0]);
  fGr=fPeindre(x,{pr:ll=>{const p=map.latLngToContainerPoint(ll);return[p.x,p.y]},k:1,t:F.t,s:fS,cle:[map.getZoom(),q.x,q.y,s.x,s.y,map.getPixelOrigin()].join()});
  x.fillStyle='#17211f55';x.beginPath();x.rect(0,0,s.x,s.y);x.rect(c.x,c.y,c.w,c.h);x.fill('evenodd');x.strokeStyle='#fff';x.lineWidth=2;x.strokeRect(c.x,c.y,c.w,c.h);
  fCartouche(x,c.x+10,c.y+10,Math.min(1,Math.max(.62,c.w/1280)),fJour(F.t))}
map.on('move zoomend resize',fEcran).on('zoomstart',()=>fT.style.visibility='hidden').on('zoomend',()=>fT.style.visibility='');
map.on('click',e=>{if(!F.on||tool!='select'||zone||pickRow>=0)return;const p=e.containerPoint,g=[...fGr].reverse().find(g=>Math.hypot(g.p[0]-p.x,g.p[1]-p.y)<15);if(g){fPause();fFiche([...g.vs],g.ll)}});
const fFiche=(vs,ll)=>vs[0].u?uList(vs.map(v=>v.u),ll):showEv(vs.map(v=>v.e),ll);

// ───────── Frise. Même dessin pour le panneau et pour l'image à joindre à un dossier (grand = tous les titres)
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
function fReperes(px){const n=fNb(),o=[];for(const s of[1,2,7,14])if(px*s>=62||n<=2){for(let i=0;i<n;i+=s)o.push([i,fJour(i).slice(8)+'/'+fJour(i).slice(5,7)]);return o}
  const s=[1,2,3,6,12,24,60,120].find(s=>px*30.4*s>=76)||240;for(let i=0;i<n;i++){const j=fJour(i);if(j.endsWith('-01')&&((+j.slice(0,4))*12+ +j.slice(5,7)-1)%s==0)o.push([i,MOIS[+j.slice(5,7)-1]+' '+j.slice(0,4)])}return o}
function friseSvg(W,grand){const n=fNb(),G=grand?210:parseInt(getComputedStyle($('filmp')).getPropertyValue('--g')),px=(W-G-16)/Math.max(1,n-1),X=i=>n==1?G+(W-G)/2:G+8+px*i,I=j=>jn(j)-jn(F.du),H=grand?22:24,o=[],lanes=[];let y=0;fCl=[];
  const ch=6.9,tx=(s,w)=>s.length*ch<=w?s:s.slice(0,Math.max(0,Math.floor(w/ch)-1)).trimEnd()+'…',T=(X,Y,s,a='')=>`<text x="${X}" y="${Y}" dominant-baseline="central" ${a}>${esc(s)}</text>`;
  const forme=(x,y,r,v,m)=>{const f=v.et=='confirme'||v.et=='ucdp'?v.c:v.et=='probable'?clair(v.c):'#fff',a=`fill="${f}" stroke="${v.c}" stroke-width="2.5"`;return(v.et=='ucdp'?`<rect x="${x-r*.85}" y="${y-r*.85}" width="${r*1.7}" height="${r*1.7}" ${a}/>`:`<rect x="${x-r*.75}" y="${y-r*.75}" width="${r*1.5}" height="${r*1.5}" rx="2" transform="rotate(45 ${x} ${y})" ${a}/>`)+(m>1?T(x,y,m,`text-anchor="middle" font-size="11" font-weight="600" fill="${f==v.c?'#fff':'#17211f'}"`):'')};
  // Range des intervalles [début, fin] en pixels sur le moins de lignes possible
  const ranger=()=>{const L=[];return(a,b)=>{let i=L.findIndex(f=>f<=a);if(i<0)i=L.push(0)-1;L[i]=b;return i}};
  for(const[f,nom]of[...Object.entries(FAM).map(([f,v])=>[f,v[0]]),['ucdp','Vérifiés UCDP']]){const vs=fEvP().filter(v=>v.f==f);if(!vs.length)continue;let s='',h=1;
    if(grand&&vs.length<=150){const r=ranger();for(const v of vs){const t=`${v.d.slice(8)}/${v.d.slice(5,7)} ${v.ti}${v.li?' · '+v.li:''}`.slice(0,80),w=Math.min(t.length*ch,W-G-60),x=X(I(v.d)),g=x+14+w>W,i=r(g?x-14-w:x-9,g?x+12:x+18+w);h=Math.max(h,i+1);s+=forme(x,y+H*(i+.5),6,v)+T(g?x-12:x+12,y+H*(i+.5),tx(t,w+ch),g?'text-anchor="end"':'')}}
    else{const gs=[];for(const v of vs){const x=X(I(v.d)),g=gs.at(-1);if(g&&x-g.x<(g.vs.length>8?24:18))g.vs.push(v);else gs.push({x,vs:[v]})}
      gs.forEach((g,i)=>{const v=g.vs[0],m=g.vs.length,cs=new Set(g.vs.map(v=>v.et)),et=['confirme','probable','ucdp'].find(e=>cs.has(e))||'non',libre=(gs[i+1]?.x??W)-g.x-26,t=m>1?plur(m,'événement'):v.ti,k=fCl.push(g.vs)-1;
        s+=`<g ${grand?'':`data-g="${k}" role="button" tabindex="0" aria-label="${esc(`${fr(v.d)}, ${t}`)}"`}><title>${esc(g.vs.slice(0,12).map(v=>fr(v.d)+' · '+v.ti).join('\n')+(m>12?'\n…':''))}</title>${forme(g.x,y+H/2,m>1?10:7,{...v,et},m)}${m==1&&libre>60?T(g.x+13,y+H/2,tx(t,libre)):''}</g>`})}
    lanes.push([nom,y,h,s]);y+=h*H+4}
  for(const l of P.layers){const es=fEnts().filter(e=>e.layer==l.id&&(e.start||fSuite().get(e.id).fin)).map(e=>({e,a:e.start||F.du,b:fSuite().get(e.id).fin||F.au})).filter(q=>q.a<=F.au&&q.b>=F.du&&q.b>=q.a).sort((p,q)=>p.a.localeCompare(q.a));if(!es.length)continue;let s='',h=1;const r=ranger();
    for(const{e,a,b}of es){const pt=n==1?W/4:Math.min(px,40),x0=Math.max(G,X(Math.max(0,I(a)))-(e.start<F.du?8:0)),x1=Math.max(x0+6,Math.min(W,X(Math.min(n-1,I(b)))+(I(b)>=n-1?8:Math.max(0,px-2)))),i=r(x0,x1);h=Math.max(h,i+1);const c=e.type=='polygon'||e.type=='circle'?e.style.fill:e.style.color,yy=y+H*i+3;
      s+=`<g ${grand?'':`data-en="${e.id}" role="button" tabindex="0" aria-label="${esc(title(e))}"`}><title>${esc(title(e))} : ${e.start?'du '+fr(a):'sans date de début'}${fSuite().get(e.id).fin?' au '+fr(b):''}</title><rect x="${x0}" y="${yy}" width="${x1-x0}" height="${H-6}" rx="3" fill="${c}" fill-opacity=".28" stroke="${c.toLowerCase()=='#ffffff'?'#889':c}"/>${x1-x0>34?T(x0+6,yy+(H-6)/2,tx(title(e),x1-x0-10)):''}</g>`}
    lanes.push([l.name,y,h,s]);y+=h*H+4}
  const top=grand?78:18,h=top+y+(grand?34:4),R=fReperes(px),sd=P.entities.filter(e=>inE(e)&&!e.start&&!e.end).length;
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" font-family='${grand?'Arial, sans-serif':POLICE}' font-size="13" fill="#17211f">`);
  if(grand)o.push(`<rect width="100%" height="100%" fill="#fff"/>`,T(16,24,F.du==F.au?'Frise du '+fr(F.du):`Frise chronologique du ${fr(F.du)} au ${fr(F.au)}`,'font-size="20" font-weight="700"'));
  for(const[i,t]of R){const x=X(i);o.push(`<path d="M${x} ${top-4}V${top+y}" stroke="#d9dfdc"/>`,T(Math.min(x,W-4),top-11,t,`text-anchor="${x>W-30?'end':'middle'}" font-size="12" fill="#5a6764"`))}
  lanes.forEach(([nom,yy,hh,s],i)=>o.push(`<g transform="translate(0 ${top})">${i?`<path d="M0 ${yy-2}H${W}" stroke="#e6ebe8"/>`:''}${T(grand?16:0,yy+H/2,tx(nom,G-(grand?26:10)),'font-weight="600"')}${s}</g>`));
  if(grand){let x=16;const yy=top+y+16;for(const[et,t]of[['non','non vérifié'],['probable','probable'],['confirme','confirmé'],...(F.ucdp?[['ucdp','UCDP Candidate Events, Hegre et al. 2020, CC BY 4.0']]:[])]){o.push(forme(x+8,yy,6,{c:FUC,et}),T(x+22,yy,t,'fill="#5a6764"'));x+=t.length*7+50}}
  else o.push(`<path id="fcur" d="M0 0V${h}" stroke="#0b6e69" stroke-width="2" pointer-events="none"/>`);
  o.push('</svg>');return{svg:o.join(''),h,X,vide:!lanes.length,sd}}

// ───────── Panneau
$('filmp').innerHTML=`<div class="row"><button class="pri" id="fpl">Lire</button><button class="btn" data-pas="-1" aria-label="Jour précédent">‹</button><button class="btn" data-pas="1" aria-label="Jour suivant">›</button><b id="fj" aria-live="off"></b>
<button class="btn" id="fc" aria-expanded="false">Choisir le contenu</button><button class="pri" id="fe">Créer le film…</button><button class="btn" id="fx">Fermer</button></div>
<div class="row"><label>Du<input type="date" id="fdu" max="${DMAX}"></label><label>Au<input type="date" id="fau" max="${DMAX}"></label><button class="btn" id="fto">Toutes les dates</button><label>Vitesse<select id="fv">${VITS.map(v=>`<option value="${v}">1 jour = ${nf(v,v<.1?2:v<1&&v!=.5&&v!=.1?2:v<1?1:0)} s</option>`).join('')}</select></label><button class="btn" id="fi">Image de la frise</button><span class="mut" id="fn"></span></div>
<div class="fl"><span>Période</span><div class="duo"><i id="fdi"></i><input type="range" id="fra" aria-label="Début de la période"><input type="range" id="frb" aria-label="Fin de la période"></div></div>
<div class="fl"><span>Jour affiché</span><input type="range" id="fr" min="0" step="1" aria-label="Jour affiché"></div><div id="ff"></div><div id="fq" hidden></div>`;
const fDates=()=>[...E.liste.map(e=>e.date),...P.entities.flatMap(e=>[e.start,e.end]),...(F.ucdp?uc.ev.map(u=>u.d):[])].filter(bon).sort();
function fBornes(){const d=fDates();return[[d[0],F.du].filter(Boolean).sort()[0],[d.at(-1),F.au].filter(Boolean).sort().at(-1)]}
function fTout(){const d=fDates();fPeriode(d[0]||jy(30),d.length?d.at(-1):jy(0))}
function fPeriode(a,b,garde){if(!bon(a)||!bon(b))return fUI();if(a>b)[a,b]=[b,a];if(jn(b)-jn(a)>36525)return msg('Choisissez une période plus courte.');const j=garde&&F.du?fJour(F.t):a;fPause();F.du=a;F.au=b;F.t=Math.min(fNb()-1,Math.max(0,jn(j)-jn(a)));if(!garde)F.vit=VITS.find(v=>v*fNb()<=60)||VITS.at(-1);fMaj()}
function fMaj(){fMem={};if(F.on&&F.du)fUI()}
let fX=null;
function fUI(){const[a,b]=fBornes(),n=jn(b)-jn(a);$('fdu').value=F.du;$('fau').value=F.au;$('fv').value=F.vit;
  for(const[i,v]of[['fra',F.du],['frb',F.au]]){$(i).min=0;$(i).max=n;$(i).value=jn(v)-jn(a);$(i).disabled=!n;$(i).setAttribute('aria-valuetext',fr(v))}
  const p=v=>n?(jn(v)-jn(a))/n:+(v==b),L=q=>`calc(8px + (100% - 16px)*${q})`;$('fdi').style.left=L(p(F.du));$('fdi').style.right=L(1-p(F.au));if(!n)$('fdi').style.left='8px';
  // Les deux curseurs se superposent : celui du début passe devant quand il est à droite, pour rester saisissable
  $('fra').style.zIndex=$('fra').value>n/2?1:0;
  $('fr').max=fNb()-1;$('fr').disabled=fNb()<2;fFrise();fTemps();fEcran();if(!$('fq').hidden)fChoix()}
function fFrise(){const f=friseSvg(Math.max(300,$('ff').clientWidth),false);fX=f.X;$('ff').innerHTML=(f.vide?`<p class="fvide">Rien n’est daté sur cette période. Donnez une date de début à vos dessins dans leur fiche, ou ajoutez un événement.${!F.ucdp&&uc.ev.length?' <button class="btn" data-uc>Montrer les événements vérifiés UCDP</button>':''}</p>`:'')+f.svg;
  const e=fEvP().length;$('fn').title=$('fn').textContent=`${fDuree(fNb()*F.vit)}, ${plur(e,'événement')}${f.sd?`, ${plur(f.sd,'dessin')} sans date (${f.sd>1?'visibles':'visible'} tout le film)`:''}`}
const fDuree=s=>s<60?`${nf(Math.ceil(s))} s`:`${Math.floor(Math.round(s)/60)} min ${String(Math.round(s)%60).padStart(2,'0')}`;
function fTemps(){const j=fJour(F.t);insUI();if($('fj').textContent!=jLong(j)){$('fj').textContent=jLong(j);$('fr').setAttribute('aria-valuetext',jLong(j))}$('fr').value=Math.floor(F.t);const c=$('fcur');if(c&&fX)c.setAttribute('transform',`translate(${fX(Math.min(fNb()-1,F.t))} 0)`)}
function fAller(t){fPause();F.t=Math.min(fNb()-1,Math.max(0,Math.floor(t)));fTemps();fEcran()}
function fPause(){if(fRun){cancelAnimationFrame(fRun);fRun=0;F.t=Math.floor(F.t);fTemps()}fS=1/0;$('fpl').textContent='Lire'}
function fLire(){if(F.t>=fNb()-1)F.t=0;map.closePopup();$('fpl').textContent='Pause';let t0=performance.now()-F.t*F.vit*1e3;
  const pas=t=>{fS=Math.max(0,(t-t0)/1e3);F.t=fS/F.vit;if(F.t>=fNb()){F.t=fNb()-1;fPause();fTemps();return fEcran()}fTemps();fEcran();fRun=requestAnimationFrame(pas)};fRun=requestAnimationFrame(pas)}
function fOuvrir(){if(tool!='select')setTool('select');if(D&&pickRow>=0)return;F.on=true;$('filmp').hidden=false;document.querySelector('main').classList.add('film');$('filmb').setAttribute('aria-pressed',true);map.closePopup();map.invalidateSize({animate:false});
  if(!F.du){if(evF.du&&evF.au&&evF.du<evF.au)fPeriode(evF.du,evF.au);else fTout()}else fMaj()}
function fFermer(){if(!F.on)return;fPause();F.on=false;$('filmp').hidden=$('fq').hidden=true;$('fc').setAttribute('aria-expanded',false);document.querySelector('main').classList.remove('film');$('filmb').setAttribute('aria-pressed',false);fT.width=fT.height=0;map.closePopup();map.invalidateSize({animate:false});insUI()}
$('filmb').onclick=()=>F.on?fFermer():fOuvrir();$('fx').onclick=fFermer;
$('rail').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(F.on&&b&&b.dataset.t!='select')fFermer()},true);
$('fpl').onclick=()=>fRun?(fPause(),fEcran()):fLire();
$('fr').oninput=e=>fAller(+e.target.value);
$('fdu').onchange=$('fau').onchange=()=>fPeriode($('fdu').value,$('fau').value);$('fto').onclick=fTout;
$('fra').oninput=$('frb').oninput=e=>{const a=fBornes()[0],i=e.target.id,o=i=='fra'?Math.min(+$('fra').value,+$('frb').value):Math.max(+$('fra').value,+$('frb').value);e.target.value=o;$(i=='fra'?'fdu':'fau').value=jPlus(a,o);const n=+$('fra').max,L=v=>`calc(8px + (100% - 16px)*${v/n})`;$('fdi').style.left=L(+$('fra').value);$('fdi').style.right=L(n-$('frb').value)};
$('fra').onchange=$('frb').onchange=()=>fPeriode($('fdu').value,$('fau').value);
$('fv').onchange=e=>{fPause();F.vit=+e.target.value;fUI()};
$('filmp').addEventListener('click',e=>{const d=e.target.dataset;if(d.pas)fAller(Math.floor(F.t)+ +d.pas);if('uc' in d)fUcdp(true)});
function fUcdp(v){F.ucdp=v;fMem={};if(v&&!fEv().some(x=>x.u&&x.d>=F.du&&x.d<=F.au))fTout();else fMaj()}
// Clic sur la frise : on va au jour, et la fiche s'ouvre sur la carte
function fClic(e){const g=e.target.closest('[data-g]'),en=e.target.closest('[data-en]');
  if(g){const vs=fCl[g.dataset.g],v=vs[0],ll=v.p[0];fAller(jn(v.d)-jn(F.du));if(!vs.every(v=>v.p.every(p=>map.getBounds().contains(p))))map.fitBounds(vs.flatMap(v=>v.p),{maxZoom:8,padding:[60,60],animate:false});fFiche(vs,ll)}
  else if(en){const x=ent(en.dataset.en);if(!x)return;fAller(Math.max(0,x.start?jn(x.start)-jn(F.du):0));if(!lay(x.layer).visible)return;pick(x.id);if(!map.getBounds().intersects(L.latLngBounds(geom(x))))fit([x])}
  else if(e.type=='click'&&fX){const x=e.clientX-$('ff').getBoundingClientRect().left;if(x>=fX(0)-8&&fNb()>1)fAller(Math.round((x-fX(0))/(fX(1)-fX(0))))}}
$('ff').onclick=fClic;$('ff').onkeydown=e=>{if((e.key=='Enter'||e.key==' ')&&e.target.closest('[data-g],[data-en]')){e.preventDefault();fClic(e)}};

// Choix du contenu
$('fc').onclick=()=>{const v=$('fq').hidden;$('fq').hidden=!v;$('fc').setAttribute('aria-expanded',v);if(v)fChoix()};
function fChoix(){const q=$('fq'),y=q.scrollTop,ou=new Set([...q.querySelectorAll('details[open]')].map(d=>d.dataset.k)),foc=document.activeElement?.dataset?.c,box=(c,on,t,s='')=>`<label class="opt"><input type="checkbox" data-c="${c}" ${on?'checked':''}><span>${t}${s?`<small>${s}</small>`:''}</span></label>`,dt=e=>e.start||e.end?`${e.start?fr(e.start):'…'} – ${fSuite().get(e.id)?.fin?fr(fSuite().get(e.id).fin):'…'}`:'sans date';
  const nb={};for(const e of E.liste)if(e.date>=F.du&&e.date<=F.au)nb[EVT[e.type][1]]=(nb[EVT[e.type][1]]||0)+1;
  q.innerHTML=`<h3>Mes dessins</h3>${P.layers.map(l=>{const es=P.entities.filter(e=>e.layer==l.id);return box(l.id,inL(l),esc(l.name),es.length?'':'Calque vide')+(es.length&&inL(l)?`<details data-k="${l.id}" ${ou.has(l.id)?'open':''}><summary>${es.length>1?`Choisir parmi ${es.length} dessins`:'Voir le dessin'}</summary>${es.slice(0,400).map(e=>box(e.id,F.ch[e.id]??true,esc(title(e)),dt(e))).join('')}</details>`:'')}).join('')}
  <h3>Événements validés</h3>${Object.entries(FAM).map(([f,[n]])=>box('f:'+f,inF(f),n,nb[f]?plur(nb[f],'événement')+' sur la période':'Aucun sur la période')).join('')}
  ${box('ucdp',F.ucdp,'Événements vérifiés UCDP','Université d’Uppsala. Placés à leur date de début')}
  <h3>Affichage</h3><label class="f">Un événement reste visible<select data-c="garde">${opts(GARDE,F.garde)}</select></label>
  ${box('titres',F.titres,'Écrire les titres des événements du jour')}${box('trace',F.trace,'Garder la trace de la position précédente','En tirets, pour les lignes et surfaces qui bougent')}
  ${box('glisse',F.glisse,'Faire glisser entre deux positions','Les positions intermédiaires sont estimées, et le film le précise')}`;q.scrollTop=y;if(foc)q.querySelector(`[data-c="${foc}"]`)?.focus({preventScroll:true})}
$('fq').onchange=e=>{const k=e.target.dataset.c,v=e.target.type=='checkbox'?e.target.checked:e.target.value;if(!k)return;fPause();if(k=='ucdp')return fUcdp(v);if(['titres','trace','glisse','garde'].includes(k)){F[k]=v;fKeep()}else F.ch[k]=v;fMaj()};
document.addEventListener('rendu',fMaj);document.addEventListener('evts',fMaj);document.addEventListener('veille',()=>{if(F.ucdp)fMaj()});
addEventListener('resize',()=>{if(F.on){map.invalidateSize({animate:false});fUI()}});

// ───────── Nouvelle position d'une entité à une autre date
$('props').addEventListener('click',v=>{if(v.target.dataset.p!='suite')return;const e=ent([...sel][0]);if(!e)return;const d=$('dlg');
  d.innerHTML=`<form novalidate><h2>Nouvelle position</h2><p>La position actuelle est gardée. Une copie est créée à la nouvelle date : déplacez ensuite ses ronds blancs.</p><div class="row" style="justify-content:flex-start"><label class="f">Date de la position actuelle<input type="date" max="${DMAX}" id="sua" value="${e.start}"></label><label class="f">Date de la nouvelle position<input type="date" max="${DMAX}" id="sub"></label></div><p class="everr" role="alert"></p><div class="row"><button type="button" class="btn">Annuler</button><button class="pri">Créer la nouvelle position</button></div></form>`;
  d.querySelector('.btn').onclick=()=>d.close();d.querySelector('form').onsubmit=s=>{s.preventDefault();const a=$('sua').value,b=$('sub').value,ko=t=>d.querySelector('.everr').textContent=t;
    if(!bon(a)||!bon(b))return ko('Indiquez les deux dates.');if(b<=a)return ko('La nouvelle position doit avoir une date plus récente.');
    if(e.serie&&P.entities.some(x=>x!=e&&x.serie==e.serie&&(x.start==b||x.start==a)))return ko('Une position existe déjà à l’une de ces dates.');
    e.start=a;e.serie??=uid();const x=structuredClone(e);x.id=uid();x.start=b;if(x.end&&x.end<b)x.end='';if(F.ch[e.id]!=null)F.ch[x.id]=F.ch[e.id];P.entities.push(x);sel=new Set([x.id]);d.close();commit();
    if(F.on){if(b<F.du||b>F.au)fPeriode(a<F.du?a:F.du,b>F.au?b:F.au,true);fAller(jn(b)-jn(F.du))}msg(`Position du ${fr(b)} créée. Déplacez ses ronds blancs pour la modifier.`)};d.showModal()});

// ───────── Image de la frise
$('fi').onclick=async()=>{fPause();try{const f=friseSvg(1600,true),im=new Image;if(f.vide){fFrise();return msg('Rien n’est daté sur cette période.')}im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(f.svg);await im.decode();const e=Math.min(2,16000/f.h),c=document.createElement('canvas');c.width=1600*e;c.height=Math.floor(f.h*e);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const b=await new Promise(r=>c.toBlob(r,'image/png'));if(!b)throw 0;fDescendre(b,`frise-${F.du}-${F.au}.png`);msg('L’image de la frise est dans vos téléchargements. Elle contient les titres de vos événements.')}catch{msg('L’image n’a pas pu être créée. Réduisez la période ou le contenu.')}};
function fDescendre(b,nom){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}

// ───────── Vidéo : fond peint une fois, puis une image tous les 1/25 s, encodées dans le navigateur
const FONDS={clair:['Relief clair','Relief : Terrain Tiles (Mapzen, SRTM, GMTED2010, ETOPO1). Frontières et villes : Natural Earth'],relief:['Relief en couleurs','Relief : Terrain Tiles (Mapzen, SRTM, GMTED2010, ETOPO1). Frontières et villes : Natural Earth'],
  s2:['Satellite sans nuages 2025','EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025), CC BY-NC-SA 4.0. Frontières et villes : Natural Earth']};
function fCam(){const c=fCadre(),k=VW/c.w,z=map.getZoom()+Math.log2(k),m=map.project(map.containerPointToLatLng([c.x+c.w/2,c.y+c.h/2]),z);return{z,zl:map.getZoom(),k:Math.min(k,2.4),ox:m.x-VW/2,oy:m.y-MH/2,cle:'film'+z+m}}
const versPx=v=>ll=>{const p=map.project(ll,v.z);return[p.x-v.ox,p.y-v.oy]};
const charger=(u,anon)=>new Promise((ok,ko)=>{const i=new Image;if(anon)i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=ko;setTimeout(ko,2e4);i.src=u});
async function fFond(g,v){const c=document.createElement('canvas');c.width=VW;c.height=MH;const x=c.getContext('2d'),pr=versPx(v),k=v.k;let ko=0;x.fillStyle='#dfe5e6';x.fillRect(0,0,VW,MH);
  const a=pr([RB[1][0],RB[0][1]]),b=pr([RB[0][0],RB[1][1]]);x.drawImage(await charger(RELIEF),a[0],a[1],b[0]-a[0],b[1]-a[1]);
  const tz=Math.max(0,Math.min(g=='s2'?14:13,Math.round(v.z))),e=2**(v.z-tz)*256,R=new Relief(),J=[];
  for(let X=Math.floor(v.ox/e);X*e<v.ox+VW;X++)for(let Y=Math.floor(v.oy/e);Y*e<v.oy+MH;Y++){if(X<0||Y<0||X>=2**tz||Y>=2**tz)continue;
    J.push((g=='s2'?charger(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/${tz}/${Y}/${X}.jpg`,1):new Promise((ok,no)=>{const R2=R.createTile({x:X,y:Y,z:tz},()=>ok(R2));R.once('tileerror',no);setTimeout(no,2e4)})).then(i=>{const l=Math.round(X*e-v.ox),t=Math.round(Y*e-v.oy);x.drawImage(i,l,t,Math.round((X+1)*e-v.ox)-l,Math.round((Y+1)*e-v.oy)-t)}).catch(()=>ko++))}
  await Promise.all(J);if(g=='clair'){x.fillStyle='#ffffff8c';x.fillRect(0,0,VW,MH)}
  const traits=(L,c,w,d=[])=>{x.strokeStyle=c;x.lineWidth=w*k;x.setLineDash(d.map(n=>n*k));x.lineJoin='round';for(const l of L){fTrait(x,l.map(p=>pr([p[1],p[0]])));x.stroke()}x.setLineDash([])};
  if(U.overs.prov){traits(GEO.prov,'#ffffff80',2.6);traits(GEO.prov,'#6d4a85',1,[4,3])}
  if(U.overs.bord){traits(GEO.bord,'#ffffffb3',4);traits(GEO.bord,'#3a1f4d',1.8);traits(GEO.disp,'#ffffff99',4);traits(GEO.disp,'#3a1f4d',1.8,[6,5])}
  if(U.overs.noms){const z=v.zl,m=z<5.5?-1:z<6.5?3:z<7.5?6:z<8.5?8:99,ecrit=(t,p,al)=>{x.textAlign=al;x.textBaseline='middle';x.strokeStyle='#ffffffd9';x.lineWidth=3.5*k;x.lineJoin='round';x.strokeText(t,...p);x.fillStyle='#1b1b1b';x.fillText(t,...p)};
    for(const w of GEO.villes)if(w[3]<=m||(w[4]&&z>=5.5)){const p=pr([w[2],w[1]]);if(p[0]<0||p[1]<0||p[0]>VW||p[1]>MH)continue;police(x,400,13*k);ecrit(w[0],[p[0]+7*k,p[1]],'left');const r=(w[4]?4:3)*k;x.beginPath();w[4]?x.rect(p[0]-r,p[1]-r,2*r,2*r):x.arc(...p,r,0,7);x.strokeStyle='#fff';x.lineWidth=3*k;x.stroke();x.fill()}
    if(z<8)for(const w of GEO.pays)if(z>=7||!['Koweït','Qatar','Bahreïn','Djibouti','Liban','Palestine'].includes(w[0])){police(x,600,15*k);ecrit(w[0],pr([w[2],w[1]]),'center')}}
  return{c,ko}}
// Bandeau du bas : légende, avancée dans la période, sources
function fBandeau(x,g,j){const y=MH,s=1.5,fs=Object.entries(FAM).filter(([f])=>fEvP().some(v=>v.f==f)),it=[...fs.map(([,f])=>[f[0],f[1],'confirme']),...(fs.length?[['non vérifié',FUC,'non'],['probable',FUC,'probable'],['confirmé',FUC,'confirme']]:[]),...(F.ucdp?[['UCDP, université d’Uppsala',FUC,'ucdp']]:[])];
  x.fillStyle='#fff';x.fillRect(0,y,VW,VB);let t=15*s;const larg=()=>{police(x,400,t);return it.reduce((a,i)=>a+x.measureText(i[0]).width+t*2.6,0)};while(larg()>VW-60&&t>12)t--;
  let X=30;for(const[n,c,et]of it){fMarque(x,[X+t*.5,y+27],t*.42,c,et,1);police(x,400,t);x.textAlign='left';x.textBaseline='middle';x.fillStyle='#17211f';x.fillText(n,X+t*1.25,y+28);X+=x.measureText(n).width+t*2.6}
  const n=fNb(),i=jn(j)-jn(F.du),a=200,l=VW-400,by=y+68;police(x,600,21);x.fillStyle='#17211f';x.textAlign='left';x.fillText(fr(F.du),30,by);x.textAlign='right';x.fillText(fr(F.au),VW-30,by);x.fillStyle='#d9dfdc';x.fillRect(a,by-4,l,8);x.fillStyle='#0b6e69';x.fillRect(a,by-4,l*(i+1)/n,8);
  x.fillStyle='#17211f';for(const d of new Set(fEvP().map(v=>v.d)))x.fillRect(a+l*(jn(d)-jn(F.du)+.5)/n-1,by-11,2,22);x.beginPath();x.arc(a+l*(i+1)/n,by,9,0,7);x.fillStyle='#0b6e69';x.fill();
  let m=FONDS[g][1]+(F.ucdp?'. UCDP Candidate Events, Hegre et al. 2020, CC BY 4.0':'')+(g=='s2'?'. Film sous CC BY-NC-SA 4.0, usage non commercial':'');let q=17;do police(x,400,q);while(x.measureText(m).width>VW-60&&q-->11);x.textAlign='left';x.fillStyle='#5a6764';x.fillText(m,30,y+106)}
function fImage(x,fond,cam,g,titre,s){const t=Math.min(fNb()-1e-4,s/F.vit);x.drawImage(fond,0,0);x.save();x.beginPath();x.rect(0,0,VW,MH);x.clip();fPeindre(x,{pr:cam.pr,k:cam.k,t,s,cle:cam.cle});fCartouche(x,24,24,1.5,fJour(t),titre);x.restore();fBandeau(x,g,fJour(t))}
// H.264 en priorité : c'est le format lu partout. VP9 sinon.
async function fCodec(){if(!window.VideoEncoder)return null;for(const[n,c]of[['avc','avc1.640028'],['avc','avc1.4d0028'],['avc','avc1.420028'],['vp9','vp09.00.40.08']]){const cfg={codec:c,width:VW,height:VH,bitrate:4e6,framerate:IPS};try{if((await VideoEncoder.isConfigSupported(cfg)).supported)return[n,cfg]}catch{}}return null}
async function fVideo(peindre,duree,[nom,cfg],prog,arret){const c=document.createElement('canvas');c.width=VW;c.height=VH;const x=c.getContext('2d',{alpha:false}),m=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget,video:{codec:nom,width:VW,height:VH,frameRate:IPS},fastStart:'in-memory'}),n=Math.ceil(duree*IPS);let err=null;
  const enc=new VideoEncoder({output:(k,d)=>m.addVideoChunk(k,d),error:e=>err=e});enc.configure(cfg);
  try{for(let i=0;i<n;i++){if(arret())return null;if(err)throw err;peindre(x,i/IPS);const f=new VideoFrame(c,{timestamp:Math.round(i*1e6/IPS),duration:Math.round(1e6/IPS)});enc.encode(f,{keyFrame:i%(IPS*4)==0});f.close();
      while(enc.encodeQueueSize>6&&!err&&!arret())await new Promise(r=>{const t=setTimeout(r,200);enc.addEventListener('dequeue',()=>{clearTimeout(t);r()},{once:true})});
      if(i%5==0){prog(i/n);await new Promise(r=>{const c=new MessageChannel;c.port1.onmessage=()=>{c.port1.close();r()};c.port2.postMessage(0)})}}
    await enc.flush();if(err)throw err;m.finalize();return new Blob([m.target.buffer],{type:'video/mp4'})}finally{if(enc.state!='closed')enc.close()}}
let fJob=0,fUrl='';
$('fe').onclick=async()=>{fPause();fEcran();if(fNb()*F.vit>600)return msg('Le film durerait plus de 10 minutes. Réduisez la période ou choisissez une vitesse plus rapide.');
  const d=$('filmd'),cam=fCam(),j0=F.t;cam.pr=versPx(cam);let g=U.base=='s2'?'s2':U.base=='relief'?'relief':'clair',titre='',fond=null,job=++fJob;await document.fonts.load('600 20px "IBM Plex Sans"');
  const n=fEvP().filter(v=>v.e),tem=n.filter(v=>v.e.sources.length&&v.e.sources.every(q=>q.genre=='temoin'||q.genre=='tiers')).length,des=fEnts().filter(e=>(!e.start||e.start<=F.au)&&(!fSuite().get(e.id).fin||fSuite().get(e.id).fin>=F.du)).length,dur=fNb()*F.vit+2;
  d.innerHTML=`<h2 id="filmt">Créer le film</h2><canvas width="${VW}" height="${VH}" aria-label="Aperçu du film"></canvas>
  <div class="row" style="justify-content:flex-start"><label class="f" style="flex:2 1 220px">Titre du film (facultatif)<input id="fti" maxlength="80" autocomplete="off"></label><label class="f">Fond de carte<select id="ffo">${Object.entries(FONDS).map(([k,f])=>`<option value="${k}" ${k==g?'selected':''}>${f[0]}</option>`).join('')}</select></label></div>
  <p>Du ${fr(F.du)} au ${fr(F.au)}, ${fDuree(dur)}. Le film montre le cadre visible sur la carte, avec ${plur(des,'dessin')} et ${plur(n.length,'événement')} de votre base${tem?`, <b>dont ${tem} qui ${tem>1?'reposent':'repose'} seulement sur des témoignages</b>`:''}.</p>
  <p class="mut">${F.titres?'Les titres et lieux de ces événements y sont écrits. ':''}Vos notes, vos liens et vos témoins n’y figurent pas. Le film est fabriqué dans votre navigateur et n’est envoyé nulle part : c’est vous qui choisissez à qui le donner.</p>
  ${ins.vu?'<p class="mut">Les zones de l’INSS affichées sur la carte ne sont pas reprises dans le film.</p>':''}<p class="mut" id="fli"></p><div id="fet" role="status"></div><div class="row"><button class="btn" data-x>Annuler</button><button class="pri" data-go disabled>Créer le film</button></div>`;
  const cv=d.querySelector('canvas'),go=d.querySelector('[data-go]'),et=t=>$('fet').textContent=t,ap=()=>fond&&fImage(cv.getContext('2d'),fond,cam,g,titre,F.vit*Math.min(fNb()-1,j0)+Math.min(F.vit*.99,.9)),vif=()=>job==fJob&&d.open;
  const base=async()=>{const h=g;go.disabled=true;et('Préparation du fond de carte…');$('fli').textContent=g=='s2'?'Image satellite EOX : le film garde sa licence CC BY-NC-SA 4.0. Il peut être partagé pour un usage non commercial, avec la mention inscrite en bas.':'';
    let r;try{r=await fFond(h,cam)}catch{if(vif())et('Le fond de carte n’a pas pu être préparé. Choisissez-en un autre.');return}if(!vif()||h!=g)return;fond=r.c;ap();et(r.ko?'Une partie du fond détaillé n’a pas répondu : ces zones sont moins précises.':'');go.disabled=false};
  d.querySelector('[data-x]').onclick=()=>d.close();d.onclose=()=>{fJob++;if(fUrl){URL.revokeObjectURL(fUrl);fUrl=''}d.innerHTML='';fMaj()};
  $('fti').oninput=e=>{titre=e.target.value.trim();ap()};$('ffo').onchange=e=>{g=e.target.value;base()};
  go.onclick=async()=>{const co=await fCodec();if(!vif())return;if(!co)return et('Ce navigateur ne sait pas fabriquer de vidéo. Ouvrez la carte dans une version récente de Chrome ou Edge.');
    go.disabled=$('fti').disabled=$('ffo').disabled=true;$('fet').innerHTML='<p id="fpt">Création du film… Gardez cette page ouverte.</p><progress max="1" value="0" aria-label="Avancement"></progress>';const pg=$('fet').querySelector('progress');
    try{const b=await fVideo((x,s)=>fImage(x,fond,cam,g,titre,s),dur,co,v=>{pg.value=v},()=>!vif());if(!b||!vif())return;const nom=`film-${F.du}-${F.au}.mp4`;fUrl=URL.createObjectURL(b);const v=document.createElement('video');v.src=fUrl;v.controls=v.muted=v.playsInline=true;cv.replaceWith(v);
      et(`Le film est prêt (${nf(b.size/1e6,1)} Mo). Regardez-le, puis enregistrez-le.${co[0]=='vp9'?' Ce navigateur n’a pas pu utiliser le format le plus courant : pour un film lisible partout, refaites-le avec Chrome ou Edge.':''}`);d.querySelector('[data-x]').textContent='Fermer';go.textContent='Enregistrer le film';go.disabled=false;go.onclick=()=>fDescendre(b,nom)}
    catch(e){console.error(e);if(vif()){et('Le film n’a pas pu être créé. Essayez avec Chrome ou Edge, ou une période plus courte.');go.disabled=$('fti').disabled=$('ffo').disabled=false}}};
  d.showModal();base()};
