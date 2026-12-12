import sys,json,os,glob,numpy as np
sys.path.insert(0,'/home/claude/w')
from extract import extract
from tex import find
DEF=(10.905,2040.8,-10.582,2554.5)
def prep(key,outdir='/home/claude/w/out'):
    os.makedirs(outdir,exist_ok=True)
    b=os.path.basename(glob.glob(f'/mnt/user-data/uploads/Full/map_{key}_scenes_all_*.bundle')[0])
    o=extract(b); json.dump(o,open(f'{outdir}/{key}.json','w'))
    env,bytype,res,world=find(key)
    res=sorted(res,key=lambda r:('errain' not in r[0], r[5]!='_MainTex', r[3].read_typetree()['m_Mesh']['m_PathID'] not in bytype.get('Mesh',{})))
    info={'tex':None,'fit':list(DEF),'fit_src':'padrao'}
    if not res:
        texs=[(o2.read(),p) for p,o2 in bytype.get('Texture2D',{}).items() if 'errain' in o2.peek_name()]
        texs.sort(key=lambda t:-t[0].m_Width)
        tex=texs[0][0] if texs else None
    else:
        name,tn,tp,mf,t,prop,sc,off=res[0]
        tex=bytype['Texture2D'][tp].read(); info['obj']=name
        mid=mf.read_typetree()['m_Mesh']['m_PathID']
        if mid in bytype.get('Mesh',{}):
            mesh=bytype['Mesh'][mid].read(); vs=[];us=[]
            for line in mesh.export().splitlines():
                if line.startswith('v '): vs.append([float(x) for x in line.split()[1:4]])
                elif line.startswith('vt '): us.append([float(x) for x in line.split()[1:3]])
            V=np.array(vs);U=np.array(us)
            if len(V)==len(U) and len(V)>=3:
                V[:,0]*=-1
                P=(world(t)@np.c_[V,np.ones(len(V))].T).T[:,:3]
                S=tex.m_Width
                U=U*np.array([sc['x'],sc['y']])+np.array([off['x'],off['y']])
                px=U[:,0]*S; py=(1-U[:,1])*S
                ax=np.polyfit(P[:,0],px,1); az=np.polyfit(P[:,2]+0.5774*P[:,1],py,1)
                info.update(fit=[ax[0],ax[1],az[0],az[1]],fit_src='malha',nverts=len(V),yr=[float(P[:,1].min()),float(P[:,1].max())])
    if tex is not None:
        img=tex.image; 
        if tex.m_Width!=4096:
            k=tex.m_Width/4096; info['fit']=[v*k for v in info['fit']] if info['fit_src']=='padrao' else info['fit']
        img.convert('RGB').save(f'{outdir}/{key}_tex.png'); info['tex']=f'{outdir}/{key}_tex.png'; info['texname']=tex.m_Name; info['texsize']=tex.m_Width
    else:
        from PIL import Image
        Image.new('RGB',(4096,4096),(70,70,70)).save(f'{outdir}/{key}_tex.png'); info['tex']=f'{outdir}/{key}_tex.png'; info['texname']=None; info['texsize']=4096; info['sem_textura']=True
    json.dump(info,open(f'{outdir}/{key}_info.json','w'))
    return info
if __name__=='__main__':
    for k in sys.argv[1:]:
        i=prep(k); print(k,i.get('texname'),i.get('texsize'),i['fit_src'],np.round(i['fit'],3).tolist(),i.get('obj'))
