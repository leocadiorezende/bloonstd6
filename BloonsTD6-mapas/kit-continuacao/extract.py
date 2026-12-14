import UnityPy,sys,os,json,numpy as np
D='/mnt/user-data/uploads/Full'
def qmat(q):
    x,y,z,w=q['x'],q['y'],q['z'],q['w']
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
COT=0.5774
def vis(P): return [float(P[0]),float(P[2]+COT*P[1])]
def extract(bundle):
    env=UnityPy.load(os.path.join(D,bundle),os.path.join(D,'7d0f77627d54516d3b1c058210a64df4_monoscripts_56eeb46c6cc66cd94c47715229a24250.bundle'))
    tr={}; go_tr={}; gos={}
    for o in env.objects:
        if o.type.name=='Transform':
            d=o.read_typetree(); tr[o.path_id]=d; go_tr[d['m_GameObject']['m_PathID']]=o.path_id
        elif o.type.name=='GameObject':
            d=o.read_typetree(); gos[o.path_id]=d
    cache={}
    def world(tid):
        if tid in cache: return cache[tid]
        d=tr[tid]
        M=np.eye(4); R=qmat(d['m_LocalRotation']); s=d['m_LocalScale']
        M[:3,:3]=R@np.diag([s['x'],s['y'],s['z']]); p=d['m_LocalPosition']; M[:3,3]=[p['x'],p['y'],p['z']]
        par=d['m_Father']['m_PathID']
        W=(world(par)@M) if par else M
        cache[tid]=W; return W
    def active_chain(tid):
        while tid:
            g=gos[tr[tid]['m_GameObject']['m_PathID']]
            if not g.get('m_IsActive',1): return False
            tid=tr[tid]['m_Father']['m_PathID']
        return True
    def name(tid): return gos[tr[tid]['m_GameObject']['m_PathID']]['m_Name']
    def fullpath(tid):
        n=[]
        while tid:
            n.append(name(tid)); tid=tr[tid]['m_Father']['m_PathID']
        return '/'.join(reversed(n))
    out={'areas':[],'paths':[]}
    linekind={}
    for o in env.objects:
        if o.type.name=='MonoBehaviour':
            mb=o.read(); n=mb.m_Script.read().m_ClassName
            if n in('BezierLineNodes','PolyLineNodes','CurvedLineNodes') or n.endswith('LineNodes') or n.endswith('Nodes'): linekind[mb.m_GameObject.path_id]=n
            if n=='BaseArea': out['base']=o.read_typetree()['type']
    for o in env.objects:
        if o.type.name!='MonoBehaviour': continue
        mb=o.read(); n=mb.m_Script.read().m_ClassName
        if mb.m_GameObject.path_id not in go_tr: continue
        tid=go_tr[mb.m_GameObject.path_id]
        if n in('Removeable','RoundRemoveable','RegenRemovable','CustomMushroomGrottoRemoveable'):
            d=o.read_typetree(); d={k:v for k,v in d.items() if isinstance(v,(int,float,str))}
            out.setdefault('removeables',[]).append({'cls':n,'name':name(tid),'gopath':fullpath(tid),'cost':d.get('removealCost'),'active':d.get('isActive'),'text':d.get('textKey',''),'pid':o.path_id,'raw':d})
        if n=='Area':
            d=o.read_typetree(); W=world(tid)
            polys=[[ vis(W@np.array([p['x'],p['y'],p['z'],1])) for p in poly['points']] for poly in d['polygons']]
            ys=[float((W@np.array([p['x'],p['y'],p['z'],1]))[1]) for poly in d['polygons'] for p in poly['points']]
            hgt=d.get('height')
            out['areas'].append({'name':name(tid),'type':d['type'],'blocker':d['isBlocker'],'disabled':d['isDisabled'],'active':active_chain(tid),
              'circles':[[c['position']['x'],-c['position']['y'],c['radius']] for c in d.get('blockerCircles',[])],'pid':o.path_id,
              'filterSets':d['filterInTowerSets'],'sizes':d.get('filterInTowerSizes',''),'excl':d.get('filterOutSpecificTowers',''),'polys':polys,'gopath':fullpath(tid),'ymin':min(ys) if ys else 0,'ymax':max(ys) if ys else 0})
        elif n=='Path':
            d=o.read_typetree()
            # children transforms = nodes (recursively first level)
            kids=tr[tid]['m_Children']
            pts=[]
            def walk(t):
                for k in tr[t]['m_Children']:
                    kid=k['m_PathID']
                    pts.append((name(kid),vis(world(kid)[:,3]),[vis(world(g['m_PathID'])[:,3]) for g in tr[kid]['m_Children']]))
            walk(tid)
            comps=[]
            for c in gos[tr[tid]['m_GameObject']['m_PathID']]['m_Component']:
                pass
            def tree(t):
                g=tr[t]['m_GameObject']['m_PathID']
                return {'n':name(t),'k':linekind.get(g),'a':bool(gos[g].get('m_IsActive',1)),'p':vis(world(t)[:,3]),'c':[tree(k['m_PathID']) for k in tr[t]['m_Children']]}
            out['paths'].append({'kind':linekind.get(mb.m_GameObject.path_id,'?'),'pid':o.path_id,'name':name(tid),'active':d['isActive'] and active_chain(tid),'hidden':d['isHidden'],'nodes':pts,'tree':tree(tid)})
    return out
if __name__=='__main__':
    o=extract(sys.argv[1]); json.dump(o,open(sys.argv[2],'w'))
    for a in o['areas']: print(a['name'],a['type'],a['blocker'],a['disabled'],a['active'],len(a['polys']),a['filterSets'],a['circles'][:2])
    for p in o['paths']: print('PATH',p['name'],p['active'],len(p['nodes']),p['nodes'][:3])
