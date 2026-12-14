import sys,json
from dump import load,gpath
COSM={'PlayAnimationAction','PlaySoundUnityAction','PlayEffectAction','PlayMusicUnityAction','AdjustShaderAction','EnableGameObjectAction','CycleAnimationsAction','RotateModelAction','SwapEventTexture','ScrollTextureChangeAction'}
def ctxnames(ctx):
    tr,gos,mbs,cls=ctx
    def nm(ref):
        if not ref: return None
        p=ref['m_PathID']
        if p==0: return None
        if p in mbs:
            path=gpath(mbs[p]['m_GameObject']['m_PathID'],tr,gos)
            return f"{cls[p]}:{path.replace('Map/Data/','').replace('Map/','')}"
        if p in gos: return 'GO:'+gpath(p,tr,gos).replace('Map/Data/','').replace('Map/','')
        return f'ref{p}'
    return nm
def short(d,nm,depth=0):
    if isinstance(d,dict):
        if set(d)=={'m_FileID','m_PathID'}: return nm(d)
        return {k:short(v,nm,depth) for k,v in d.items() if k not in('m_GameObject','m_Script','m_Enabled','m_Name','m_EditorHideFlags','m_EditorClassIdentifier')}
    if isinstance(d,list): return [short(x,nm,depth) for x in d]
    return d
def summary(key):
    ctx=load(key); tr,gos,mbs,cls=ctx; nm=ctxnames(ctx)
    L=[]
    byc={}
    for p,c in cls.items(): byc.setdefault(c,[]).append(p)
    for p in byc.get('BaseArea',[]): L.append(f"BASE {mbs[p]['type']}")
    for p in byc.get('Path',[]):
        d=mbs[p]; L.append(f"PATH {nm({'m_PathID':p,'m_FileID':0})} active={d['isActive']} hidden={d['isHidden']} entry={nm(d['entrySplitter'])} exit={nm(d['exitSplitter'])}")
    for p in byc.get('PathSpawner',[]):
        d=mbs[p]; L.append(f"SPAWNER fwd={nm(d['forwardSplitter'])} rev={nm(d['reverseSplitter'])}")
    for c,ps in byc.items():
        if 'Splitter' in c or c.startswith('Rule'):
            for p in ps: L.append(f"{c}#{p} @{gpath(mbs[p]['m_GameObject']['m_PathID'],tr,gos)} {json.dumps(short(mbs[p],nm),ensure_ascii=False)}")
    for p in byc.get('Removeable',[])+byc.get('RegenRemovable',[])+byc.get('RoundRemoveable',[])+byc.get('CustomMushroomGrottoRemoveable',[]):
        d=short(mbs[p],nm); keep={k:v for k,v in d.items() if v not in('',None,0,0.0) or k in('isActive','removealCost')}
        L.append(f"{cls[p]}#{p} @{gpath(mbs[p]['m_GameObject']['m_PathID'],tr,gos)} {json.dumps(keep,ensure_ascii=False)}")
    for p in byc.get('MapEvent',[]):
        d=mbs[p]
        trg=[(nm(t),short(mbs[t['m_PathID']],nm) if t['m_PathID'] in mbs else None) for t in d['triggers']]
        act=[]
        for a in d['actions']:
            if a['m_PathID'] in mbs:
                c=cls[a['m_PathID']]
                if c in COSM: continue
                act.append((c,short(mbs[a['m_PathID']],nm)))
        flags=[k for k in('oneTimeEvent','allTriggersRequired','inactiveByDefault') if d[k]]
        L.append(f"EVENT {gpath(d['m_GameObject']['m_PathID'],tr,gos).replace('Map/Data/','')} {flags}")
        for t in trg: L.append(f"   WHEN {t[0].split(':')[0]} {json.dumps({k:v for k,v in (t[1] or {}).items()},ensure_ascii=False)[:400]}")
        for a in act: L.append(f"   DO {a[0]} {json.dumps(a[1],ensure_ascii=False)[:500]}")
    for p in byc.get('MapActions',[]):
        d=mbs[p]
        act=[(cls[a['m_PathID']],short(mbs[a['m_PathID']],nm)) for a in d['actions'] if a['m_PathID'] in mbs and cls[a['m_PathID']] not in COSM]
        if act: L.append(f"MAPACTIONS {gpath(d['m_GameObject']['m_PathID'],tr,gos)}: "+json.dumps(act,ensure_ascii=False)[:800])
    other=[c for c in byc if c.endswith('AreaBuff') or c in('Projectile','EmitProjectileAction','CreateTowerAction','RateAreaBuff','SuspendTowersOnAreaAction','MovingPlatformAction','ShipCaptureController','TrickyTracksTrainController','WorkshopPowerCore','EncryptedTrigger','DarkDungeonsStatue','CandyFallsOompaChecker','MapMods','NightModeSettings','FogOfWarInfluence','Lightbox','DamageModifierForBloonType','DamageModifierForRound','SlowModifierForTag','ApplyTowerFreeze')]
    for c in other:
        for p in byc[c][:6]: L.append(f"{c} @{gpath(mbs[p]['m_GameObject']['m_PathID'],tr,gos)} {json.dumps(short(mbs[p],nm),ensure_ascii=False)[:500]}")
    for p in byc.get('Area',[]):
        d=mbs[p]
        if d['isDisabled'] or d['type'] in(5,) : L.append(f"AREA-OFF/SPECIAL {nm({'m_PathID':p,'m_FileID':0})} type={d['type']} disabled={d['isDisabled']} blocker={d['isBlocker']} filter={d['filterInTowerSets']}")
        elif d['filterInTowerSets']: L.append(f"AREA-FILTER {nm({'m_PathID':p,'m_FileID':0})} type={d['type']} filter={d['filterInTowerSets']}")
    return '\n'.join(L)
if __name__=='__main__':
    for k in sys.argv[1:]: print('########',k); print(summary(k))
