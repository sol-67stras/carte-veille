import json,io,math,base64,urllib.request,concurrent.futures as cf,numpy as np
from PIL import Image
from shapely.geometry import shape,box,mapping
from shapely.ops import linemerge,unary_union
D='/'.join(__file__.split('/')[:-1])+'/data/'
BB=box(28,5,68,42)
load=lambda n:json.load(open(D+n+'.geojson'))['features']
def rnd(c,n=3): return [round(c[0],n),round(c[1],n)]
def lines(g,tol):
    g=g.intersection(BB)
    if g.is_empty: return []
    if g.geom_type=='MultiLineString': g=linemerge(g)
    g=g.simplify(tol)
    gs=g.geoms if hasattr(g,'geoms') else [g]
    return [[rnd(c) for c in x.coords] for x in gs if x.geom_type=='LineString']
A3='SAU YEM OMN ARE QAT BHR KWT IRQ JOR ISR PSX LBN SYR IRN TUR EGY SDN ERI DJI ETH SOM SOL CYP'.split()
out={'bord':[],'disp':[],'prov':[],'pays':[],'villes':[],'pnoms':[]}
for f in load('ne_10m_admin_0_boundary_lines_land'):
    p={k.lower():v for k,v in f['properties'].items()}
    d=p.get('featurecla','')
    out['bord' if d.startswith('International') else 'disp']+=lines(shape(f['geometry']),.002)
for f in load('ne_10m_admin_1_states_provinces_lines'):
    p={k.lower():v for k,v in f['properties'].items()}
    if p.get('adm0_a3') in('SAU','YEM'): out['prov']+=lines(shape(f['geometry']),.004)
for f in load('ne_10m_admin_0_countries'):
    p=f['properties']
    if p['ADM0_A3'] in A3 and BB.contains(shape({'type':'Point','coordinates':[p['LABEL_X'],p['LABEL_Y']]})): out['pays'].append([p['NAME_FR'],*rnd([p['LABEL_X'],p['LABEL_Y']],2)])
for f in load('ne_10m_admin_1_states_provinces'):
    p=f['properties']
    if p['adm0_a3'] in('SAU','YEM') and p['name']!='Amanat Al Asimah':
        c=shape(f['geometry']).representative_point(); n=p['name_fr'] or p['name']
        out['pnoms'].append([{'la Mecque':'La Mecque'}.get(n,n),*rnd([c.x,c.y],2)])
for f in load('ne_10m_populated_places'):
    p={k.lower():v for k,v in f['properties'].items()}
    x,y=f['geometry']['coordinates']
    if p['adm0_a3'] in A3 and 28<x<68 and 5<y<42 and (p['adm0_a3'] in('SAU','YEM') or p['scalerank']<=7):
        out['villes'].append([p.get('name_fr') or p['name'],*rnd([x,y]),p['scalerank'],1 if 'Admin-0 capital' in p['featurecla'] else 0])
json.dump(out,open(D+'geo.json','w'),ensure_ascii=False,separators=(',',':'))
print({k:len(v) for k,v in out.items()})
# relief hors ligne
Z=7;n=2**Z
tx=lambda l:int((l+180)/360*n)
ty=lambda a:int((1-math.asinh(math.tan(math.radians(a)))/math.pi)/2*n)
x0,x1,y0,y1=tx(30),tx(64),ty(38),ty(8)
def get(t):
    x,y=t
    b=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',timeout=60).read()
    return x,y,np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype('f4')
H=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),'f4')
with cf.ThreadPoolExecutor(12) as ex:
    for x,y,a in ex.map(get,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):
        H[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
R=json.load(open(D+'ramp.json'))
rgb=np.stack([np.interp(H,[r[0] for r in R],[r[i] for r in R]) for i in(1,2,3)],-1)
gy,gx=np.gradient(H); k=2.2/1200
sh=(1+ (-gx*k*-.6 + -gy*k*-.6))/np.sqrt(1+(gx*k)**2+(gy*k)**2)
sh=np.clip(.62+.38*sh,.4,1.25)[...,None]; sh=np.where(H[...,None]<0,1,sh)
im=Image.fromarray(np.clip(rgb*sh,0,255).astype('u1')); im.save(D+'relief.webp',quality=62,method=5)
lon=lambda x:x/n*360-180; lat=lambda y:math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n))))
json.dump([[lat(y1+1),lon(x0)],[lat(y0),lon(x1+1)]],open(D+'relief_bounds.json','w')); print(im.size)
