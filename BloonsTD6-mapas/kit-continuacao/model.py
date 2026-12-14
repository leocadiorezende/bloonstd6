"""Lê a lógica de eventos de um mapa (bundle) e monta textos automáticos em PT."""
import sys, json
from dump import load, gpath

COSM = {'PlayAnimationAction','PlaySoundUnityAction','PlayEffectAction','PlayMusicUnityAction','AdjustShaderAction',
        'EnableGameObjectAction','CycleAnimationsAction','RotateModelAction','SwapEventTexture','ScrollTextureChangeAction'}
TOWERSET = {'Primary':'primários','Military':'militares','Magic':'mágicos','Support':'de suporte','Hero':'heróis'}

class M:
    def __init__(s, key):
        s.key = key
        s.tr, s.gos, s.mbs, s.cls = load(key)
        s.by = {}
        for p, c in s.cls.items(): s.by.setdefault(c, []).append(p)
    def goname(s, pid):
        d = s.mbs[pid]; return s.gos[d['m_GameObject']['m_PathID']]['m_Name']
    def gofull(s, pid):
        return gpath(s.mbs[pid]['m_GameObject']['m_PathID'], s.tr, s.gos)
    def gofull_go(s, gid):
        return gpath(gid, s.tr, s.gos)
    def ref(s, r):
        return r['m_PathID'] if r and r.get('m_PathID') else None

    # ---------- triggers ----------
    def trig_text(s, tp, once=False):
        c = s.cls.get(tp); d = s.mbs.get(tp, {})
        if c == 'AfterRoundTrigger':
            if d.get('usePrimeNumbers'): return 'depois de cada rodada de número primo (2, 3, 5, 7, 11...)'
            r, n = d['round'], d['everyNthRound']
            if n and n > 0 and not once:
                return f'depois da rodada {r} e de novo a cada {n} rodada(s)' if n > 1 else f'depois de cada rodada, a partir da rodada {r}'
            return f'depois da rodada {r}' + (' (se você começar depois dela, acontece logo no início)' if d.get('triggerOnceIfRoundMissed') else '')
        if c == 'StartRoundTrigger':
            if d.get('usePrimeNumbers'): return 'no começo de cada rodada de número primo'
            r, n = d['round'], d['everyNthRound']
            if n and n > 0: return f'no começo da rodada {r} e de novo a cada {n} rodada(s)'
            return f'quando a rodada {r} começa' if not (d.get('countFromStartRound') and r == 1) else 'quando a primeira rodada da partida começa'
        if c == 'RemoveableSoldTrigger':
            rp = s.ref(d['removeable']); return f'quando você remove (paga) o objeto "{s.goname(rp)}"' if rp else 'quando um removível é removido'
        if c == 'InteractableClickTrigger':
            ip = s.ref(d['interactableClick']); n = s.goname(ip) if ip else '?'
            cd = d.get('cooldownDuration') or 0
            return f'quando você clica no objeto do cenário "{n}"' + (f' (espera {cd:g} s entre cliques)' if cd else '')
        if c == 'InteractableClickSequenceTrigger':
            ip = s.ref(d['interactableClickSequence'])
            n = len(s.mbs[ip]['sequence']) if ip in s.mbs else '?'
            return f'quando você clica em {n} objetos do cenário na ordem certa (sequência secreta)'
        if c == 'SimTimeElapsedTrigger':
            t = d['time']; return f'depois de {t:g} segundos de rodada rodando' if d.get('useRoundTime') else f'depois de {t:g} segundos de jogo'
        if c == 'StartMapTrigger': return 'quando a partida começa'
        if c == 'OnMapCreatedTrigger': return 'quando o mapa é carregado'
        if c == 'OnMapLoadedWithActiveRegenRemovableTrigger': return 'quando o mapa é carregado (estado salvo do interruptor)'
        if c == 'ReverseModeTrigger': return 'quando o jogo está no modo Reverso'
        if c == 'TowerPlacedTrigger': return 'quando você coloca um macaco' + (f' ({json.dumps({k:v for k,v in d.items() if k not in("m_GameObject",)}, default=str)[:80]})' if False else '')
        if c == 'LivesLowerThanTrigger': return f'quando suas vidas ficam abaixo de {d.get("lives")}'
        if c == 'BloonsPoppedTrigger': return f'depois de estourar {d.get("count", d.get("bloonsPopped", "?"))} balões'
        if c == 'PreBloonSpawnTrigger': return {'Boss': 'quando vai nascer o primeiro chefão', 'Moabs': 'quando vai nascer o primeiro MOAB'}.get(d.get('bloonTag'), 'logo antes de nascer um balão')
        if c == 'RepeatableTrigger': return 'repetidamente'
        if c == 'TowerInAreaTrigger': return 'quando há macaco numa área específica'
        if c == 'OnProjectileHitTrigger': return 'quando um projétil acerta um objeto do mapa'
        return f'(gatilho {c})'

    def actions_of(s, pids, seen=None):
        out = []; seen = seen or set()
        for ap in pids:
            if ap is None or ap in seen or ap not in s.cls: continue
            seen.add(ap); c = s.cls[ap]
            if c in COSM: continue
            if c == 'TriggerMapActionsAction':
                mp = s.ref(s.mbs[ap]['mapActions'])
                if mp in s.mbs:
                    out += s.actions_of([s.ref(a) for a in s.mbs[mp]['actions']], seen)
                continue
            out.append((c, ap, s.mbs[ap]))
        return out

    def events(s):
        evs = []
        for ep in s.by.get('MapEvent', []):
            d = s.mbs[ep]
            trg = [s.ref(t) for t in d['triggers'] if s.ref(t) in s.cls]
            acts = s.actions_of([s.ref(a) for a in d['actions']])
            evs.append({'pid': ep, 'nome': s.gofull(ep).replace('Map/Data/', ''), 'triggers': trg, 'acts': acts,
                        'once': bool(d['oneTimeEvent']), 'all': bool(d['allTriggersRequired']), 'off': bool(d['inactiveByDefault'])})
        # quem liga/desliga quem
        for e in evs:
            e['ligado_por'] = []; e['desligado_por'] = []
        idx = {e['pid']: e for e in evs}
        for e in evs:
            for c, ap, d in e['acts']:
                if c == 'MapEventActiveAction':
                    t = s.ref(d['mapEvent'])
                    if t in idx: idx[t]['ligado_por' if d['setToActive'] else 'desligado_por'].append(e['pid'])
        # acoes vindas de MapActions disparadas por fora de eventos nao importam aqui
        return evs

    def when_text(s, e, idx):
        parts = [s.trig_text(t, e['once']) for t in e['triggers']]
        w = (' e '.join(parts) if e['all'] else ' ou '.join(parts)) or '(sem gatilho)'
        if e['off'] and e['ligado_por']:
            w += ' — mas só vale depois que outro evento libera (' + '; '.join(s.when_text(idx[p], idx) for p in e['ligado_por'][:1] if p != e['pid']) + ')'
        return w

    def act_text(s, c, ap, d, names):
        A = lambda r: names.get(s.ref(r), '?')
        if c == 'CreateAreaAction': return f'liga a área "{A(d["area"])}"'
        if c == 'DestroyAreaAction': return f'apaga a área "{A(d["area"])}"'
        if c == 'CreateAreasAction': return 'liga as áreas ' + ', '.join(f'"{A(a)}"' for a in d['areas'])
        if c == 'DestroyAreasAction': return 'apaga as áreas ' + ', '.join(f'"{A(a)}"' for a in d['areas'])
        if c == 'SetAreaActiveAction': return ('liga' if d['isActive'] else 'desliga') + f' a área "{A(d["area"])}"'
        if c == 'PathActiveAction': return f'liga a pista "{A(d["path"])}"'
        if c == 'ToggleSplitterAction':
            a = ', '.join(f'"{A(p)}"' for p in d['pathsToActivate']); b = ', '.join(f'"{A(p)}"' for p in d['pathsToDeactivate'])
            return f'troca as pistas: liga {a}' + (f' e desliga {b}' if b else '')
        if c == 'RemovableActiveAction': return f'faz aparecer o removível "{s.goname(s.ref(d["removeable"]))}"'
        if c == 'SellRemoveableAction': return f'remove sozinho o objeto "{s.goname(s.ref(d["removeable"]))}"'
        if c == 'MapEventActiveAction':
            t = s.ref(d['mapEvent']); return ('liga' if d['setToActive'] else 'desliga') + f' o evento "{s.gofull(t).replace("Map/Data/","")}"'
        if c == 'EmitProjectileAction': return 'dispara um projétil do mapa contra os balões'
        if c == 'CycleAreasAction': return 'alterna quais áreas valem: ' + ', '.join(f'"{A(a)}"' for a in d['areas']) + (f' (troca a cada {d["roundsPerRotate"]} rodadas)' if d.get('roundsPerRotate') else '')
        if c == 'RotateAreaAction': return f'gira a área "{A(d["area"])}" em {d["rotation"]:g}°'
        if c == 'EnablePathTargetZoneAction': return f'liga uma zona de alvo na pista (alcance {d["range"]:g})'
        if c == 'CreateTowerAction': return 'cria um macaco/objeto do mapa'
        if c == 'MovingPlatformAction': return 'move uma plataforma do mapa'
        if c == 'ChangeSimTimeElapsedTriggerAction': return 'muda o tempo de espera de outro evento'
        if c == 'ChangeEmitProjectileAction': return 'muda o projétil que o mapa dispara'
        return f'({c})'


def criadas(key):
    """áreas que só entram no mapa quando um evento cria/liga (CreateArea, CreateAreas, SetAreaActive ligado)"""
    import os, json
    f = f'/home/claude/w/out/{key}_criadas.json'
    if os.path.exists(f): return set(json.load(open(f)))
    mm = M(key); cr = set()
    for e in mm.events():
        for c, ap, d in e['acts']:
            if c == 'CreateAreaAction': cr.add(mm.ref(d['area']))
            if c == 'CreateAreasAction': cr |= {mm.ref(a) for a in d['areas']}
            if c == 'SetAreaActiveAction' and d['isActive']: cr.add(mm.ref(d['area']))
    cr.discard(None); json.dump(sorted(cr), open(f, 'w')); return cr
