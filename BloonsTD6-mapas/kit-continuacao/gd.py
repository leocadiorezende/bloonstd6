import UnityPy,json
F='/mnt/user-data/uploads/Full/'
env=UnityPy.load(F+'game_data_assets_all_aa96bd46673191ea4f8308489e00146f.bundle',F+'7d0f77627d54516d3b1c058210a64df4_monoscripts_56eeb46c6cc66cd94c47715229a24250.bundle')
objs={}
for o in env.objects:
    if o.type.name=='MonoBehaviour':
        try: d=o.read_typetree()
        except Exception: continue
        objs[o.path_id]=d
        if 'Maps' in d or 'maps' in d or d.get('m_Name','').lower().startswith('mapset'):
            print(o.path_id,d.get('m_Name'),list(d.keys())[:20])
gd=[ (k,d) for k,d in objs.items() if 'mapSet' in d][0][1]
ms=objs.get(gd['mapSet']['m_PathID']); print('MS',ms and list(ms.keys()))
json.dump(ms,open('mapset.json','w'),default=str,indent=1)
