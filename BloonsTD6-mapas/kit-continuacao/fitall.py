import json,sys,numpy as np,cv2
from refine import refine
def best_fit(key):
    o=json.load(open(f'out/{key}.json')); info=json.load(open(f'out/{key}_info.json'))
    if info.get('sem_textura'):
        info['fit_final']=[10.905,2040.8,-10.582,2554.5]; info['fit_score']=0; info['fit_from']='sem_textura'; info['fit_cands']=[]
        json.dump(info,open(f'out/{key}_info.json','w')); return info
    img=cv2.imread(info['tex'])[:,:,::-1]; H,Wd=img.shape[:2]; k=Wd/4096; kz=H/4096
    cands=[('padrao',[10.905*k,2040.8*k,-10.582*kz,2554.5*kz]),('dobro',[21.81*k,2048*k,-21.164*kz,3061*kz])]
    if H!=Wd: cands.append(('meia_altura',[10.905*k,2040.8*k,-10.582*k,2554.5*kz]))
    if info['fit_src']=='malha' and 9*k<abs(info['fit'][0])<12.5*k and 9*k<abs(info['fit'][2])<12.5*k: cands.insert(0,('malha',info['fit']))
    res=[]
    for n,c in cands:
        p,sc,sc0=refine(o,img,c); res.append((sc,n,p,sc0))
    res.sort(key=lambda r:-r[0])
    info['fit_final']=[float(v) for v in res[0][2]]; info['fit_score']=float(res[0][0]); info['fit_from']=res[0][1]
    info['fit_cands']=[(r[1],float(r[3]),float(r[0])) for r in res]
    json.dump(info,open(f'out/{key}_info.json','w'))
    return info
if __name__=='__main__':
    for k in sys.argv[1:]:
        i=best_fit(k); print(k,i['fit_from'],np.round(i['fit_final'],3).tolist(),round(i['fit_score'],3),i['fit_cands'])
