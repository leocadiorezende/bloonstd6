import sys,glob,os,json,io,contextlib
import numpy as np
sys.path.insert(0,'/home/claude/w')
from extract_y import extract
from gen import pip
def inside(a,p):
    if a['blocker'] and a['circles']:
        return any((p[0]-cx)**2+(p[1]-cz)**2<=r*r for cx,cz,r in a['circles'])
    return any(pip(p,q) for q in a['polys'])
def rule_old(p,base,A):
    t=base
    for typ in (2,1):
        for a in A:
            if a['type']==typ and inside(a,p): t=typ
    for a in A:
        if a['type']==3 and inside(a,p): t=3
    for a in A:
        if a['type']==0 and inside(a,p): t=0
    return t
def rule_h(p,base,A):
    if any(a['type']==0 and inside(a,p) for a in A): return 0
    best=(-1e9,-1,base)
    for a in A:
        if a['type'] in (1,2,3) and inside(a,p):
            key=(a['ymax'], 1 if a['type']==3 else 0)
            if key>best[:2]: best=(key[0],key[1],a['type'])
    return best[2]
keys=sys.argv[1:]
for k in keys:
    b=os.path.basename(glob.glob(f'/mnt/user-data/uploads/Full/map_{k}_scenes_all_*.bundle')[0])
    with contextlib.redirect_stdout(io.StringIO()): o=extract(b)
    A=[a for a in o['areas'] if not a['disabled'] and a['active']]
    base=o.get('base',2); diff={}; n=0
    for x in np.arange(-150,151,6):
        for z in np.arange(-112,113,6):
            t1=rule_old((x,z),base,A); t2=rule_h((x,z),base,A); n+=1
            if t1!=t2: diff[(t1,t2)]=diff.get((t1,t2),0)+1
    print(k, n, {f'{a}->{b}':c for (a,b),c in diff.items()})

def rule_h3(p,base,A):
    best=(-1e9,-1,base)
    for a in A:
        if a['type'] in (0,1,2,3) and inside(a,p):
            pr={2:0,1:1,3:2,0:3}[a['type']]
            key=(round(a['ymax'],1), pr)
            if key>best[:2]: best=(key[0],key[1],a['type'])
    return best[2]
