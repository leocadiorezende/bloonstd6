import UnityPy,sys,glob,collections,json,os
F='/mnt/user-data/uploads/Full/'
MS=F+'7d0f77627d54516d3b1c058210a64df4_monoscripts_56eeb46c6cc66cd94c47715229a24250.bundle'
res={}
for b in sorted(glob.glob(F+'map_*.bundle')):
    k=os.path.basename(b).split('_scenes')[0][4:]
    env=UnityPy.load(b,MS); c=collections.Counter()
    for o in env.objects:
        if o.type.name=='MonoBehaviour':
            try: c[o.read().m_Script.read().m_ClassName]+=1
            except Exception: c['?']+=1
    res[k]=dict(c); print(k,flush=True)
json.dump(res,open('survey.json','w'),indent=0)
