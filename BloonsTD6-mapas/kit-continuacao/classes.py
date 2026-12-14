import UnityPy,sys,glob,collections
F='/mnt/user-data/uploads/Full/'
MS=F+'7d0f77627d54516d3b1c058210a64df4_monoscripts_56eeb46c6cc66cd94c47715229a24250.bundle'
for b in sys.argv[1:]:
    env=UnityPy.load(glob.glob(F+f'map_{b}_scenes_all_*.bundle')[0],MS)
    c=collections.Counter()
    for o in env.objects:
        if o.type.name=='MonoBehaviour':
            try: c[o.read().m_Script.read().m_ClassName]+=1
            except Exception as e: c['?']+=1
    print(b,dict(c))
