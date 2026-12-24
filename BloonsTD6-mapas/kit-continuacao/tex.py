import UnityPy,sys,glob,numpy as np,json
from extract import qmat,COT
F='/mnt/user-data/uploads/Full/'
MS=F+'7d0f77627d54516d3b1c058210a64df4_monoscripts_56eeb46c6cc66cd94c47715229a24250.bundle'
def find(key,save=None):
    env=UnityPy.load(glob.glob(F+f'map_{key}_scenes_all_*.bundle')[0],MS)
    objs={o.path_id:o for o in env.objects}
    bytype={}
    for o in env.objects: bytype.setdefault(o.type.name,{})[o.path_id]=o
    tr={};gos={}
    for o in env.objects:
        if o.type.name=='Transform': tr[o.path_id]=o.read_typetree()
        elif o.type.name=='GameObject': gos[o.path_id]=o.read_typetree()
    def world(tid):
        d=tr[tid];M=np.eye(4);R=qmat(d['m_LocalRotation']);s=d['m_LocalScale']
        M[:3,:3]=R@np.diag([s['x'],s['y'],s['z']]);p=d['m_LocalPosition'];M[:3,3]=[p['x'],p['y'],p['z']]
        f=d['m_Father']['m_PathID']; return world(f)@M if f else M
    texs={}
    for o in env.objects:
        if o.type.name=='Texture2D':
            n=o.peek_name() if hasattr(o,'peek_name') else o.read().m_Name
            texs[o.path_id]=n
    res=[]
    for gid,g in gos.items():
        comps=[c['component']['m_PathID'] for c in g['m_Component']]
        mr=[bytype['MeshRenderer'][c] for c in comps if c in bytype['MeshRenderer']]
        mf=[bytype['MeshFilter'][c] for c in comps if c in bytype['MeshFilter']]
        t=[c for c in comps if c in tr]
        if not mr or not mf: continue
        r=mr[0].read_typetree()
        for m in r['m_Materials']:
            if m['m_PathID'] not in bytype['Material']: continue
            mat=bytype['Material'][m['m_PathID']].read_typetree()
            for name,te in mat['m_SavedProperties']['m_TexEnvs']:
                tp=te['m_Texture']['m_PathID']
                if tp in texs and 'TerrainTexture' in texs[tp]:
                    res.append((g['m_Name'],texs[tp],tp,mf[0],t[0],name,te['m_Scale'],te['m_Offset']))
    return env,bytype,res,world
if __name__=='__main__':
    key=sys.argv[1]
    env,bytype,res,world=find(key)
    for r in res: print(r[:3],r[5:])
    res=[r for r in res if r[3].read_typetree()['m_Mesh']['m_PathID'] in bytype.get('Mesh',{})] or res
    res=sorted(res,key=lambda r:('errain' not in r[0], r[5]!='_MainTex'))
    name,tn,tp,mf,t,prop,sc,off=res[0]; print('using',name)
    mesh=bytype['Mesh'][mf.read_typetree()['m_Mesh']['m_PathID']].read()
    V=np.array(mesh.m_Vertices).reshape(-1,3) if not hasattr(mesh,'export') else None
    try:
        import io
        objtxt=mesh.export()
        vs=[];us=[]
        for line in objtxt.splitlines():
            if line.startswith('v '): vs.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '): us.append([float(x) for x in line.split()[1:3]])
        V=np.array(vs);U=np.array(us)
    except Exception as e: print('ERR',e);raise
    print(V.shape,U.shape)
    W=world(t)
    import os
    if os.environ.get('FLIP','1')=='1': V[:,0]*=-1
    P=(W@np.c_[V,np.ones(len(V))].T).T[:,:3]
    vis=np.c_[P[:,0],P[:,2]+COT*P[:,1]]
    tex=bytype['Texture2D'][tp].read(); S=tex.m_Width
    U=U*np.array([sc['x'],sc['y']])+np.array([off['x'],off['y']])
    px=U[:,0]*S; py=(1-U[:,1])*S
    A=np.c_[vis[:,0],np.ones(len(V))]; ax=np.linalg.lstsq(A,px,rcond=None)
    B=np.c_[vis[:,1],np.ones(len(V))]; bz=np.linalg.lstsq(B,py,rcond=None)
    print('fit',ax[0],bz[0],'resid',np.sqrt(ax[1]/len(V)),np.sqrt(bz[1]/len(V)), 'yrange',P[:,1].min(),P[:,1].max())
