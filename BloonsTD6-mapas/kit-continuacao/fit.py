import json,sys,numpy as np
from PIL import Image,ImageDraw
from scipy.optimize import minimize
def track_mask_world(o,T,size):
    m=Image.new('L',size,0);d=ImageDraw.Draw(m)
    for a in o['areas']:
        if a['type']==0 and not a['disabled']:
            for p in a['polys']: d.polygon([T(q) for q in p],fill=1)
    return np.array(m,bool)
def fit(jsonf,imgf,init,maskfn):
    o=json.load(open(jsonf)); im=Image.open(imgf).convert('RGB'); W=512; s=W/im.width
    sm=np.array(im.resize((W,int(im.height*s)))).astype(float)
    target=maskfn(sm)
    def score(p):
        sx,ox,sz,oz=p
        M=track_mask_world(o,lambda q:(s*(sx*q[0]+ox),s*(sz*q[1]+oz)),(W,sm.shape[0]))
        if M.sum()==0: return 1
        return -( (M&target).sum()/np.sqrt(M.sum()*target.sum()) )
    r=minimize(score,init,method='Nelder-Mead',options={'xatol':0.01,'fatol':1e-4,'maxiter':600,'initial_simplex':None})
    return r.x,-r.fun
