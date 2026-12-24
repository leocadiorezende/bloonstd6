import UnityPy,sys,glob,json,os
F='/mnt/user-data/uploads/Full/'
MS=F+'7d0f77627d54516d3b1c058210a64df4_monoscripts_56eeb46c6cc66cd94c47715229a24250.bundle'
SKIP={'LodGroup','PlayableAnimatorSimple','PlayInteractableClip','CustomRotationAnimator','PlayInteractableEffect','QualityPurge','PlayInteractableAudio','AnimationProperties','PathPointInfo','CustomColorAnimator','CustomMoveAnimator','CustomScaleAnimator','AnimatorRandomStartFrame','CustomRotationSimple','OffsetTowardsCamera','AnimationAudio','PropAnimationController','AnimatorRandomIdleSelector','ScrollTexture','EyesBlink','NK_TextMeshPro','TMP_FontAsset','Image','GraphicRaycaster','CanvasScaler','MusicItem','PlayMusicUnityAction','PlaySoundUnityAction','PlaySoundOnMapInteractableClick','PlaySoundOnRemoveableSold','PlayEffectOnRemoveableSold','PlayEffectOnClick','PlayEffectAction','AnimationEventAudio','AnimationEventHandler','MapGizmo','GizmoTimeDisplay','BezierLineNodes','PolyLineNodes','CurvedLineNodes','LeakPoint'}
def load(key):
    env=UnityPy.load(glob.glob(F+f'map_{key}_scenes_all_*.bundle')[0],MS)
    tr={};gos={};mbs={};cls={}
    for o in env.objects:
        t=o.type.name
        if t=='Transform': tr[o.path_id]=o.read_typetree()
        elif t=='GameObject': gos[o.path_id]=o.read_typetree()
        elif t=='MonoBehaviour':
            try:
                mb=o.read(); c=mb.m_Script.read().m_ClassName; d=o.read_typetree()
            except Exception: continue
            mbs[o.path_id]=d; cls[o.path_id]=c
    return tr,gos,mbs,cls
def gpath(gid,tr,gos):
    names=[]
    g=gos.get(gid)
    if not g: return '?'
    names.append(g['m_Name'])
    # find transform
    t=None
    for c in g['m_Component']:
        pid=c['component']['m_PathID']
        if pid in tr: t=pid;break
    while t:
        f=tr[t]['m_Father']['m_PathID']
        if not f: break
        names.append(gos[tr[f]['m_GameObject']['m_PathID']]['m_Name']); t=f
    return '/'.join(reversed(names))
def resolve(x,ctx):
    tr,gos,mbs,cls=ctx
    if isinstance(x,dict):
        if set(x.keys())=={'m_FileID','m_PathID'}:
            p=x['m_PathID']
            if p==0: return None
            if p in mbs: return f"<{cls[p]}#{p}@{gpath(mbs[p]['m_GameObject']['m_PathID'],tr,gos)}>"
            if p in gos: return f"<GO {gpath(p,tr,gos)}>"
            if p in tr: return f"<TR {gpath(tr[p]['m_GameObject']['m_PathID'],tr,gos)}>"
            return f'<ref {x["m_FileID"]}:{p}>'
        return {k:resolve(v,ctx) for k,v in x.items() if k not in('m_Script','m_Enabled','m_Name','m_EditorHideFlags','m_EditorClassIdentifier')}
    if isinstance(x,list):
        if len(x)>40 and all(isinstance(i,(int,float)) for i in x): return f'[{len(x)} nums]'
        return [resolve(i,ctx) for i in x]
    return x
if __name__=='__main__':
    key=sys.argv[1]; ctx=load(key); tr,gos,mbs,cls=ctx
    out=[]
    for p,d in mbs.items():
        c=cls[p]
        if c in SKIP: continue
        r=resolve(d,ctx); go=r.pop('m_GameObject',None)
        if c=='Area': r={k:r[k] for k in ('type','isBlocker','isDisabled','filterInTowerSets') if k in r}; r['npoly']=len(d.get('polygons',[]))
        if c=='Path': r={k:v for k,v in r.items()}
        out.append((c,p,go,r))
    for c,p,go,r in sorted(out,key=lambda x:x[0]):
        print(f'### {c} #{p} {go}'); print(json.dumps(r,ensure_ascii=False,default=str)[:1500])
