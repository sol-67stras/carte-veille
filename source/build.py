import base64,glob,os,sys
R=os.path.dirname(os.path.abspath(__file__))+'/'
rd=lambda p:open(glob.glob(R+p)[0],encoding='utf8').read()
b6=lambda p:base64.b64encode(open(glob.glob(R+p)[0],'rb').read()).decode()
css=rd('vendor/x_leaflet*/package/dist/leaflet.css')
css=css.replace('url(images/','url(data:,')
css+=''.join('@font-face{font-family:"IBM Plex Sans";font-weight:%d;src:url(data:font/woff2;base64,%s)format("woff2")}'%(w,b6(f'vendor/x_font*/package/files/ibm-plex-sans-latin-{w}-normal.woff2')) for w in(400,600))+rd('src/style.css')+rd('src/evenements.css')
libs='\n'.join(rd(p) for p in('vendor/x_leaflet*/package/dist/leaflet.js','vendor/x_geographiclib-g*/package/geographiclib-geodesic.min.js','vendor/x_mgrs*/package/dist/mgrs.min.js')).replace('</script','<\\/script').replace('//# sourceMappingURL','//')
h=rd('src/index.html')
for k,v in {'/*CSS*/':css,'/*LIBS*/':libs,'/*GEO*/':rd('data/geo.json'),'/*RELIEF*/':'data:image/webp;base64,'+b6('data/relief.webp'),'/*RB*/':rd('data/relief_bounds.json'),'/*RAMP*/':rd('data/ramp.json').strip(),'/*HEAT*/':rd('data/heat.json'),'/*APP*/':rd('src/app.js')+rd('src/evenements.js')}.items(): h=h.replace(k,v,1)
os.makedirs(R+'dist',exist_ok=True); open(R+'dist/carte.html','w',encoding='utf8').write(h); print(len(h)//1024,'Ko')
