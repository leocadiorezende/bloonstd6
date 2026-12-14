import json,sys
SKIP=('Sound','Effect','Display','Animation','Asset','Reference','Prefab','Sprite','Audio')
def T(x): return x.get('$type','').split(',')[0].split('.')[-1] if isinstance(x,dict) else ''
def walk(x,p=''):
    if isinstance(x,dict):
        for k,v in x.items():
            if k in('$type','name') : continue
            if isinstance(v,dict):
                t=T(v)
                if any(s in t for s in SKIP): continue
                print(p+k,'<'+t+'>',v.get('name','')); walk(v,p+'  ')
            elif isinstance(v,list):
                if not v: continue
                if isinstance(v[0],dict):
                    print(p+k,'[%d]'%len(v))
                    for e in v:
                        t=T(e)
                        if any(s in t for s in SKIP): continue
                        print(p+'  -','<'+t+'>',e.get('name','')); walk(e,p+'    ')
                else: print(p+k,'=',v[:8])
            else:
                if v in (None,False,0,0.0,'',) and k not in('damage','pierce','rate','range','count'): continue
                print(p+k,'=',str(v)[:70])
d=json.load(open(sys.argv[1]))
if len(sys.argv)>2: d=d
walk({'behaviors':d['behaviors']})
