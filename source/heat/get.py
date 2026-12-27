import urllib.request,urllib.error,gzip,mapbox_vector_tile as m,sys,datetime as D,json,os,time
from concurrent.futures import ProcessPoolExecutor
S=('NOAA20','NOAA21')
def day(a):
    d,s=a; fn=f'raw/{d}_{s}.json'
    if os.path.exists(fn): return 0
    o={}
    for y in(1,2):
        for x in(5,6):
            u=f'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_{s}_Thermal_Anomalies_375m_All/default/{d}/500m/3/{y}/{x}.mvt'
            for k in range(4):
                try: b=urllib.request.urlopen(u,timeout=40).read(); break
                except urllib.error.HTTPError as e:
                    if e.code==404: b=b'';break
                    time.sleep(2**k)
                except Exception: time.sleep(2**k)
            else: return 1
            if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
            for l in (m.decode(b).values() if b else []):
                for f in l['features']:
                    p=f['properties'];la,lo=float(p['LATITUDE']),float(p['LONGITUDE'])
                    if 5<=la<=42 and 28<=lo<=68: o[(la,lo,p['ACQ_TIME'])]=[la,lo,float(p['FRP']),p['DAYNIGHT'],p['CONFIDENCE'][0],p['ACQ_TIME']]
    json.dump(list(o.values()),open(fn,'w')); return 0
if __name__=='__main__':
    os.makedirs('raw',exist_ok=True); e=D.date(2026,12,26)
    J=[((e-D.timedelta(i)).isoformat(),s) for i in range(365) for s in S]
    t=time.time()
    with ProcessPoolExecutor(10) as ex: print('echecs',sum(ex.map(day,J)),time.time()-t)
