import base64,glob,json,os,sys
R=os.path.dirname(os.path.abspath(__file__))+'/'
rd=lambda p:open(glob.glob(R+p)[0],encoding='utf8').read()
b6=lambda p:base64.b64encode(open(glob.glob(R+p)[0],'rb').read()).decode()
css=rd('vendor/x_leaflet*/package/dist/leaflet.css')
css=css.replace('url(images/','url(data:,')
css+=''.join('@font-face{font-family:"IBM Plex Sans";font-weight:%d;src:url(data:font/woff2;base64,%s)format("woff2")}'%(w,b6(f'vendor/x_font*/package/files/ibm-plex-sans-latin-{w}-normal.woff2')) for w in(400,600))+rd('src/style.css')+rd('src/evenements.css')+rd('src/veille.css')+rd('src/ucdp.css')+rd('src/bulletin.css')+rd('src/avions.css')+rd('src/film.css')+rd('src/inss.css')
libs='\n'.join(rd(p) for p in('vendor/x_leaflet*/package/dist/leaflet.js','vendor/x_geographiclib-g*/package/geographiclib-geodesic.min.js','vendor/x_mgrs*/package/dist/mgrs.min.js','vendor/x_mp4-muxer*/package/build/mp4-muxer.js')).replace('</script','<\\/script').replace('//# sourceMappingURL','//')
h=rd('src/index.html')
# La page publiée charge la veille en ligne. « build.py DOSSIER » joint un relevé à la page, pour un essai hors ligne.
veille='null'
if len(sys.argv)>1:
    lj=lambda f:json.load(open(os.path.join(sys.argv[1],f),encoding='utf8'))
    idx=lj('index.json'); veille=json.dumps({'index':{k:idx[k] for k in('maj','jours')},'jours':{j:lj(j+'.json') for j in idx['jours']},'ucdp':lj('ucdp.json') if os.path.exists(os.path.join(sys.argv[1],'ucdp.json')) else None},ensure_ascii=False).replace('<','\\u003c')
for k,v in {'/*CSS*/':css,'/*LIBS*/':libs,'/*GEO*/':rd('data/geo.json'),'/*RELIEF*/':'data:image/webp;base64,'+b6('data/relief.webp'),'/*RB*/':rd('data/relief_bounds.json'),'/*RAMP*/':rd('data/ramp.json').strip(),'/*HEAT*/':rd('data/heat.json'),'/*APP*/':rd('src/app.js')+rd('src/evenements.js')+rd('src/veille.js')+rd('src/ucdp.js')+rd('src/bulletin.js')+rd('src/avions.js')+rd('src/film.js')+rd('src/inss.js'),'/*INSS*/':rd('data/inss.json').strip(),'/*VEILLE*/':veille}.items(): h=h.replace(k,v,1)
# Les scripts partagent le même espace de noms : une fonction en double écraserait l'autre sans erreur
import re,collections; dbl=[k for k,n in collections.Counter(re.findall(r'^(?:async )?function\*? *(\w+)',''.join(open(p,encoding='utf8').read()+'\n' for p in glob.glob(R+'src/*.js')),re.M)).items() if n>1]
if dbl: raise SystemExit('Fonctions définies deux fois : '+', '.join(dbl))
os.makedirs(R+'dist',exist_ok=True); open(R+'dist/carte.html','w',encoding='utf8').write(h); print(len(h)//1024,'Ko')
