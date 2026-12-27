import json,glob,numpy as np,collections,sys,random
NT=int(sys.argv[1]) if len(sys.argv)>1 else 10
P=[]
for f in sorted(glob.glob('raw/*.json')):
    d=f[4:14]
    for r in json.load(open(f)): P.append((d,*r))
days=sorted({p[0] for p in P}); di={d:i for i,d in enumerate(days)}
cell=lambda la,lo:(int(np.floor(la*100)),int(np.floor(lo*100)))
C=collections.defaultdict(dict)   # cellule -> jour -> puissance max du jour
for d,la,lo,f,*_ in P:
    c=C[cell(la,lo)]; i=di[d]; c[i]=max(c.get(i,0),f)
def hood(a,b):
    o={}
    for y in(-1,0,1):
        for x in(-1,0,1):
            for i,f in C.get((a+y,b+x),{}).items(): o[i]=max(o.get(i,0),f)
    return o
cand={(a+y,b+x) for a,b in C for y in(-1,0,1) for x in(-1,0,1)}
T={}
for c in cand:
    h=hood(*c)
    if len(h)>=NT and len({days[i][:7] for i in h})>=4: T[c]=(len(h),float(np.percentile(list(h.values()),95)))
if __name__=='__main__':
    print('jours',len(days),'points',len(P),'cellules habituelles',len(T))
    in_=lambda la,lo:12<=la<=32.5 and 34.5<=lo<=60
    a=collections.Counter(); per=collections.defaultdict(collections.Counter)
    for d,la,lo,f,*_ in P:
        if not in_(la,lo): continue
        t=T.get(cell(la,lo)); k='inhab' if not t else('fort' if f>2*t[1] and f>t[1]+20 else 'hab'); a[k]+=1; per[d][k]+=1
    print(a); print([(d,dict(per[d])) for d in days[-6:]])
    json.dump([[a,b,n,round(p,1)] for (a,b),(n,p) in sorted(T.items())],open(f'base_{NT}.json','w'))
