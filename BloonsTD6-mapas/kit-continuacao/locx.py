import UnityPy
F='/mnt/user-data/uploads/Full/'
env=UnityPy.load(F+'localization_assets_all_4775b079f4df9c6613fc8adb59b9b48c.bundle')
for o in env.objects:
    if o.type.name=='TextAsset':
        d=o.read(); n=d.m_Name
        if n in('English','Portuguese (Brazil)'):
            s=d.m_Script; s=s.encode('utf-8','surrogateescape') if isinstance(s,str) else s
            open('/home/claude/exp/'+('English' if n=='English' else 'Portuguese')+'.txt','wb').write(s); print(n,len(s))
