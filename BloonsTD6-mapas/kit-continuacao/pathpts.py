import numpy as np
def catmull(P, n_per_unit=0.5):
    P=[np.array(p,float) for p in P]
    if len(P)<3: return [tuple(p) for p in P]
    Q=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]
    out=[]
    for i in range(1,len(Q)-2):
        p0,p1,p2,p3=Q[i-1],Q[i],Q[i+1],Q[i+2]
        L=np.linalg.norm(p2-p1); n=max(2,int(L*n_per_unit)+1)
        for t in np.linspace(0,1,n,endpoint=False):
            t2,t3=t*t,t*t*t
            out.append(tuple(0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3)))
    out.append(tuple(P[-1])); return out
def bez(a,b,c,d,n=24):
    a,b,c,d=map(np.array,(a,b,c,d)); return [tuple((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d) for t in np.linspace(0,1,n)]
def flat(t):
    kids=[c for c in t['c'] if c['a']]
    k=t['k']
    if k is None and not kids: return [tuple(t['p'])]
    parts=[]
    for c in kids:
        parts.append(flat(c) if (c['k'] or c['c']) else [tuple(c['p'])])
    pts=[p for part in parts for p in part]
    if k=='CurvedLineNodes': return catmull(pts)
    if k=='BezierLineNodes':
        out=[]
        for i in range(0,len(pts)-3,3): out+=bez(*pts[i:i+4])
        return out or pts
    return pts
def resample(pts,step=2.0):
    P=np.array(pts,float)
    keep=[P[0]]
    for p in P[1:]:
        if np.linalg.norm(p-keep[-1])>1e-6: keep.append(p)
    P=np.array(keep)
    if len(P)<2: return [list(map(float,P[0]))]
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    n=max(2,int(round(d[-1]/step))+1); s=np.linspace(0,d[-1],n)
    return [[float(np.interp(v,d,P[:,0])),float(np.interp(v,d,P[:,1]))] for v in s]
def path_points(p): return resample(flat(p['tree']))
