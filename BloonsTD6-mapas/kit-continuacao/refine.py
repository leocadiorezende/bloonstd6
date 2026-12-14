import json,sys,numpy as np,cv2
from scipy.optimize import minimize
import os
def polys_of(o,types=None):
    types=types or tuple(int(t) for t in os.environ.get('TYPES','0').split(','))
    return [p for a in o['areas'] if a['type'] in types and not a['disabled'] and a['active'] for p in a['polys']]
def score_fn(o,img,W=768):
    h,w=img.shape[:2]; s=W/w
    sm=cv2.resize(img,(W,int(h*s)),interpolation=cv2.INTER_AREA).astype(np.float32)
    P=polys_of(o)
    def masks(p):
        sx,ox,sz,oz=p
        M=np.zeros(sm.shape[:2],np.uint8)
        for poly in P:
            q=np.array([[s*(sx*x+ox),s*(sz*z+oz)] for x,z in poly],np.float32)
            cv2.fillPoly(M,[np.round(q*4).astype(np.int32)],1,shift=2)
        return M
    k=np.ones((7,7),np.uint8)
    def score(p):
        M=masks(p)
        if M.sum()<50: return 0
        inner=cv2.erode(M,k)
        ring=cv2.dilate(M,k)-M
        band_in=M-inner
        if ring.sum()<10 or band_in.sum()<10: return 0
        a=sm[band_in>0]; b=sm[ring>0]
        d=np.linalg.norm(a.mean(0)-b.mean(0))
        sd=np.sqrt((a.var(0).sum()+b.var(0).sum())/2)+1
        return -d/sd
    return score
def refine(o,img,init):
    f=score_fn(o,img)
    best=(f(init),list(init))
    # coarse grid on offsets
    for dox in range(-60,61,20):
        for doz in range(-60,61,20):
            p=[init[0],init[1]+dox,init[2],init[3]+doz]; v=f(p)
            if v<best[0]: best=(v,p)
    r=minimize(f,best[1],method='Nelder-Mead',options={'xatol':0.05,'fatol':1e-4,'maxiter':400,'initial_simplex':np.array(best[1])+np.array([[0,0,0,0],[0.15,0,0,0],[0,15,0,0],[0,0,0.15,0],[0,0,0,15]])})
    return list(r.x),-r.fun,-f(init)
if __name__=='__main__':
    key=sys.argv[1]; o=json.load(open(f'out/{key}.json')); info=json.load(open(f'out/{key}_info.json'))
    img=cv2.imread(info['tex'])[:,:,::-1]
    init=[float(v) for v in sys.argv[2:6]] if len(sys.argv)>5 else info['fit']
    print(refine(o,img,init))
