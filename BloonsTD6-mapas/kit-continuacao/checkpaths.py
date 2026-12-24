import json,sys,numpy as np
sys.path.insert(0,'/home/claude/w')
from pathpts import path_points
from gen import pip
for k in sys.argv[1:]:
    o=json.load(open(f'/home/claude/w/out/{k}.json'))
    T=[q for a in o['areas'] if a['type']==0 and not a['disabled'] for q in a['polys']]
    for p in o['paths']:
        pts=path_points(p); P=np.array(pts)
        L=np.sum(np.linalg.norm(np.diff(P,axis=0),axis=1)) if len(P)>1 else 0
        ins=np.mean([any(pip(q,t) for t in T) for q in pts[::3]]) if T else 0
        print(f'{k:16s} {p["name"][:18]:18s} n={len(pts):4d} L={L:6.0f} na_pista={ins:.0%}')
