"""Parte 3: gera dados-macacos.json a partir de Towers/ e Upgrades/ (zip 1).
Uso: python3 macacos.py [saida.json]
"""
import json, os, sys, re
sys.path.insert(0, '/home/claude/w')
from loc import pt, en, table

Z1 = '/home/claude/z1'
GERAIS = '/home/claude/bloonstd6/BloonsTD6-mapas/dados-gerais.json'
V = '58.2.12456'

def rnd5(x):
    q = x / 5; r = round(q)  # arredondamento do jogo (empate vai pro par)
    return int(r * 5)
MULT = {'facil': 0.85, 'medio': 1.0, 'dificil': 1.08, 'impoppable': round(1.08 * 1.12, 6)}
def precos(c): return {k: rnd5(c * m) for k, m in MULT.items()}

def T(x): return x.get('$type', '').split(',')[0].split('.')[-1] if isinstance(x, dict) else ''
def num(v):
    if isinstance(v, float):
        v = round(v, 4)
        if v == int(v): return int(v)
    return v

# ---------- textos ----------
_rev = None
def key_by_en(text):
    global _rev
    if _rev is None:
        _rev = {}
        for k, v in table('English').items():
            _rev.setdefault(v.strip().lower(), k)
    return _rev.get((text or '').strip().lower())
def nome(key, fallback_en=None):
    p, e = pt(key), en(key)
    if p is None and fallback_en:
        k2 = key_by_en(fallback_en)
        if k2: p, e = pt(k2), en(k2)
    return {'pt': p, 'en': e or fallback_en or key}

# ---------- dano ----------
BITS = [(1, 'chumbo'), (2, 'preto'), (4, 'branco'), (8, 'roxo'), (16, 'congelado'), (64, 'vidro')]
TIPOS = {0: 'Normal', 1: 'Shatter', 2: 'Explosion', 4: 'Glacier', 5: 'Cold', 8: 'Fire', 12: 'Frigid',
         17: 'Sharp', 64: 'Acid', 72: 'Plasma', 73: 'Energy'}
def nao_estoura(mask): return [n for b, n in BITS if mask & b]

TAGS_PT = {'Moabs': 'MOABs (dirigíveis)', 'Moab': 'MOAB', 'Bfb': 'BFB', 'Zomg': 'ZOMG', 'Ddt': 'DDT', 'Bad': 'BAD',
           'Ceramic': 'Cerâmica', 'Fortified': 'Fortificado', 'Camo': 'Camo', 'Lead': 'Chumbo', 'Boss': 'Chefões',
           'Grow': 'Regenerante', 'Purple': 'Roxo', 'Black': 'Preto', 'White': 'Branco', 'Zebra': 'Zebra',
           'Rainbow': 'Arco-íris', 'Red': 'Vermelho', 'Blue': 'Azul', 'Green': 'Verde', 'Yellow': 'Amarelo', 'Pink': 'Rosa'}
def tag_pt(t): return TAGS_PT.get(t, t)

def filtros(fl):
    """Lê filtros de alvo/projétil. Devolve (vê_camo, nao_acerta, so_acerta)."""
    camo = True; fora = []; so = []
    for f in fl or []:
        t = T(f)
        if t in ('FilterInvisibleModel', 'FilterInvisibleSubIntelModel') and f.get('isActive', True): camo = False
        elif t == 'FilterOutTagModel': fora.append(tag_pt(f['tag']))
        elif t == 'FilterWithTagModel':
            (fora if f.get('inclusive') else so).append(tag_pt(f['tag']))
        elif t == 'FilterWithTagsModel':
            (fora if f.get('inclusive') else so).extend(tag_pt(x) for x in f.get('tags') or [])
        elif t == 'FilterMoabModel':
            (so if not f.get('flip') else fora).append('MOABs (dirigíveis)')
        elif t == 'FilterOnlyCamoInModel': so.append('Camo')
        elif t == 'FilterFrozenBloonsModel': fora.append('balões já congelados')
        elif t == 'FilterOutBloonModel': fora.append(tag_pt(f.get('bloonId')))
        elif t == 'FilterGlueLevelModel': fora.append('balões já com cola')
    return camo, sorted(set(fora)), sorted(set(so))

def emissao_det(e):
    """Campos numéricos da emissão quando ela não é a simples (ex.: zumbis do Necromante)."""
    if not isinstance(e, dict): return None
    t = T(e)
    if t in ('SingleEmissionModel', 'InstantDamageEmissionModel'): return None
    c = {k: num(v) for k, v in e.items() if isinstance(v, (int, float)) and not isinstance(v, bool) and not k.endswith('Frames') and k[0].islower()}
    c.update({k: v for k, v in e.items() if isinstance(v, bool) and v and k[0].islower()})
    for k, v in e.items():
        if isinstance(v, dict) and T(v) == 'ProjectileModel': c[k] = '(projétil, ver sub_projeteis/projeteis_extras)'
    return dict({'tipo': t.replace('Model', '')}, **c) if c else None

def emissao(e):
    if not isinstance(e, dict): return 1
    for k in ('count', 'Count', 'projectileCount'):
        if k in e and isinstance(e[k], (int, float)) and e[k] > 0: return int(e[k])
    return 1

SUBPROJ = {'CreateProjectileOnContactModel': 'ao acertar um balão',
           'CreateProjectileOnExhaustFractionModel': 'quando o projétil acaba',
           'CreateProjectileOnExhaustPierceModel': 'quando a perfuração acaba',
           'CreateProjectileOnExpireModel': 'quando o projétil some',
           'CreateProjectileOnIntervalModel': 'de tempos em tempos',
           'CreateProjectileOnBlockerCollideModel': 'ao bater num obstáculo',
           'CreateProjectilesInAreaModel': 'espalhados na área'}

QUANDO = {'EmitOnDamageModel': 'ao causar dano (estilhaços)', 'EmitOnPopModel': 'ao estourar um balão', 'EmitOnDestroyModel': 'quando é destruído',
          'EmitOnDamageWithStateModel': 'ao causar dano em balão com estado', 'SilasApplyRimeModel': 'explosão da geada (Rime)'}

def projetil(p, depth=0, seen=None):
    seen = seen if seen is not None else set()
    o = {'id': p.get('id') or None, 'perfuracao': num(p.get('pierce', 0))}
    cam, fora, so = filtros(p.get('filters'))
    dano = None; ef = []; subs = []
    for b in p.get('behaviors') or []:
        t = T(b)
        if t == 'DamageModel':
            dano = b
        elif t in ('DamageModifierForTagModel',):
            tags = b.get('tags') or [b.get('tag')]
            o.setdefault('bonus', []).append({'contra': [tag_pt(x) for x in tags if x],
                                              'soma': num(b.get('damageAddative', 0)),
                                              'multiplica': num(b.get('damageMultiplier', 1))})
        elif t == 'DamageModifierForBloonStateModel':
            o.setdefault('bonus', []).append({'contra_estado': b.get('bloonStates') or [b.get('bloonState')],
                                              'soma': num(b.get('damageAdditive', 0)),
                                              'multiplica': num(b.get('damageMultiplier', 1))})
        elif t == 'DamageModifierForBloonTypeModel':
            o.setdefault('bonus', []).append({'contra': [b.get('bloonId')], 'soma': num(b.get('damageAdditive', 0)),
                                              'multiplica': num(b.get('damageMultiplier', 1))})
        elif t in SUBPROJ and depth < 4 and isinstance(b.get('projectile'), dict):
            sp = b['projectile']
            subs.append({'quando': SUBPROJ[t], 'quantidade': emissao(b.get('emission')),
                         'projetil': projetil(sp, depth + 1, seen)})
        elif t == 'AddBehaviorToBloonModel':
            for bb in b.get('behaviors') or []:
                if T(bb) == 'DamageOverTimeModel':
                    ef.append({'efeito': 'dano contínuo', 'dano': num(bb['damage']), 'a_cada_s': num(bb.get('interval')),
                               'dura_s': num(b.get('lifespan')), 'nao_estoura': nao_estoura(bb.get('immuneBloonProperties', 0)),
                               'id': b.get('mutationId')})
            if not any(T(bb) == 'DamageOverTimeModel' for bb in b.get('behaviors') or []):
                ef.append({'efeito': 'marca/efeito no balão', 'id': b.get('mutationId'), 'dura_s': num(b.get('lifespan'))})
        elif t == 'DamageOverTimeModel':
            ef.append({'efeito': 'dano contínuo', 'dano': num(b['damage']), 'a_cada_s': num(b.get('interval')),
                       'nao_estoura': nao_estoura(b.get('immuneBloonProperties', 0))})
        elif t == 'SlowModel':
            m = b.get('multiplier', 1)
            if (b.get('overlayType') == 'Stun') or (b.get('mutationId') or '').startswith('Stun') or m == 0:
                ef.append({'efeito': 'atordoa (para o balão)', 'dura_s': num(b.get('lifespan')), 'camadas': num(b.get('layers'))})
            else:
                ef.append({'efeito': 'deixa lento', 'velocidade_vira': num(m), 'dura_s': num(b.get('lifespan')),
                           'camadas': num(b.get('layers')), 'id': b.get('mutationId')})
        elif t == 'SlowModifierForTagModel':
            ef.append({'efeito': 'lentidão diferente em', 'contra': tag_pt(b.get('tag')), 'multiplicador': num(b.get('slowMultiplier')),
                       'dura_s': num(b.get('lifespanOverride')) or None})
        elif t == 'FreezeModel':
            ef.append({'efeito': 'congela', 'dura_s': num(b.get('lifespan')), 'camadas': num(b.get('layers')),
                       'congela_moab': bool(b.get('canFreezeMoabs'))})
        elif t == 'KnockbackModel':
            ef.append({'efeito': 'empurra pra trás', 'leves': num(b.get('lightMultiplier')), 'pesados': num(b.get('heavyMultiplier')),
                       'moab': num(b.get('moabMultiplier'))})
        elif t == 'WindModel':
            ef.append({'efeito': 'sopra pra trás', 'distancia_min': num(b.get('distanceMin')), 'distancia_max': num(b.get('distanceMax')),
                       'chance': num(b.get('chance'))})
        elif t == 'RemoveBloonModifiersModel':
            r = [k for k, lab in (('cleanseCamo', 'camo'), ('cleanseRegen', 'regeneração'), ('cleanseFortified', 'fortificado'), ('cleanseLead', 'chumbo')) if b.get(k)]
            if r: ef.append({'efeito': 'remove propriedade', 'remove': r})
        elif t == 'AgeModel':
            o['dura_s'] = num(b.get('lifespan'))
            if b.get('rounds') and b.get('rounds') > 1: o['dura_rodadas'] = b['rounds']
            if b.get('useRoundTime'): o['dura_conta_tempo_da_rodada'] = True
        elif t == 'TravelAlongPathModel':
            o['anda_pela_pista'] = {'velocidade': num(b.get('speed')), 'dura_s': num(b.get('lifespan')), 'contra_mao': bool(b.get('reverse'))}
        elif t == 'TravelStraitModel':
            o['velocidade'] = num(b.get('speed')); o.setdefault('dura_s', num(b.get('lifespan')))
        elif t == 'CashModel':
            ef.append({'efeito': 'dá dinheiro', 'min': num(b.get('minimum')), 'max': num(b.get('maximum'))})
        elif t == 'CreateTowerModel' and isinstance(b.get('tower'), dict):
            tw = b['tower']
            ats = [ataque(y) for y in tw.get('behaviors') or [] if T(y) in ATTACKS] if depth < 2 else []
            ats = [a for a in ats if a['armas']]
            vida = next((num(y.get('lifespan')) for y in tw.get('behaviors') or [] if T(y) == 'TowerExpireModel'), None)
            vida_r = next((y.get('rounds') for y in tw.get('behaviors') or [] if T(y) == 'TowerExpireModel' and y.get('rounds')), None)
            ef.append({'efeito': 'cria torre', 'torre': tw.get('name'), 'alcance': num(tw.get('range')), 'dura_s': vida, 'dura_rodadas': vida_r,
                       **({'ataques': ats} if ats else {})})
        if t not in SUBPROJ and depth < 4:
            for kk, vv in b.items():
                if isinstance(vv, dict) and T(vv) == 'ProjectileModel':
                    subs.append({'quando': QUANDO.get(t, t.replace('Model', '')) + ('' if kk in ('projectile', 'projectileModel') else f' ({kk})'),
                                 'quantidade': emissao(b.get('emission')), 'projetil': projetil(vv, depth + 1, seen)})
                elif isinstance(vv, dict) and T(vv) == 'DamageModel' and t != 'DamageModel':
                    ef.append({'efeito': 'dano extra (' + t.replace('Model', '') + ')', 'dano': num(vv.get('damage')), 'nao_estoura': nao_estoura(vv.get('immuneBloonProperties', 0))})
    if o.get('bonus'):
        o['bonus'] = [x for x in o['bonus'] if x.get('soma') or x.get('multiplica', 1) != 1] or None
        if not o['bonus']: del o['bonus']
    if dano is not None:
        o['dano'] = num(dano.get('damage', 0))
        m = dano.get('immuneBloonProperties', 0)
        o['tipo_dano'] = TIPOS.get(m, f'personalizado ({m})')
        o['nao_estoura'] = nao_estoura(m)
    else:
        o['dano'] = 0
    o['acerta_camo'] = cam
    if fora: o['nao_acerta'] = fora
    if so: o['so_acerta'] = so
    if ef: o['efeitos'] = ef
    if subs: o['sub_projeteis'] = subs
    return o

def ataque(a):
    cam, fora, so = filtros([f for b in a.get('behaviors') or [] if T(b) == 'AttackFilterModel' for f in b.get('filters') or []])
    o = {'nome': (a.get('name') or '').replace('AttackModel_', '').replace('AttackAirUnitModel_', '').strip('_') or None,
         'alcance': num(a.get('range')), 'mira_camo': cam, 'atravessa_paredes': bool(a.get('attackThroughWalls'))}
    if fora: o['nao_mira'] = fora
    if so: o['so_mira'] = so
    if T(a) == 'AttackAirUnitModel': o['de_aeronave'] = True
    if any(re.search(r'TargetTrack|TrackTarget|RandomPosition|TargetSelectedPoint|TargetPointer', T(b)) for b in a.get('behaviors') or []):
        o['solta_na_pista'] = True
    ws = []
    for w in a.get('weapons') or []:
        if not isinstance(w, dict): continue
        p = w.get('projectile')
        wo = {'recarga_s': num(w.get('rate')), 'projeteis_por_tiro': emissao(w.get('emission')), **({'emissao': emissao_det(w.get('emission'))} if emissao_det(w.get('emission')) else {}),
              'projetil': projetil(p) if isinstance(p, dict) else None}
        ex = []
        for wb in w.get('behaviors') or []:
            tt = T(wb)
            if tt == 'CritMultiplierModel':
                ex.append({'critico': {'dano': num(wb.get('damage')), 'a_cada_tiros': f"{wb.get('lower')}-{wb.get('upper')}" if wb.get('lower') != wb.get('upper') else wb.get('lower')}})
            elif tt and not SKIP.search(tt):
                ex.append(tt.replace('Model', ''))
            for kk, vv in (wb.items() if isinstance(wb, dict) else []):
                if isinstance(vv, dict) and T(vv) == 'ProjectileModel':
                    wo.setdefault('projeteis_extras', []).append({'origem': tt.replace('Model', ''), 'projetil': projetil(vv)})
        em = w.get('emission') or {}
        for kk, vv in (em.items() if isinstance(em, dict) else []):
            if isinstance(vv, dict) and T(vv) == 'ProjectileModel':
                wo.setdefault('projeteis_extras', []).append({'origem': T(em).replace('Model', '') + '.' + kk, 'projetil': projetil(vv)})
        if ex: wo['extras'] = ex
        ws.append(wo)
    o['armas'] = ws
    if not ws:
        # ataques sem arma (ex.: Gerifalte do Domador): o dano fica no padrão de alvo
        de = []
        for b in (a.get('behaviors') or []) + ([a['targetProvider']] if isinstance(a.get('targetProvider'), dict) else []):
            tb = T(b)
            if tb in ('AttackFilterModel',) or any(x.get('origem') == tb for x in de): continue
            nf = {k: num(v) for k, v in b.items() if isinstance(v, (int, float)) and not isinstance(v, bool) and v and not k.endswith('Frames') and k[0].islower()}
            for k, v in b.items():
                if isinstance(v, dict) and T(v) == 'DamageModel':
                    de.append({'origem': tb.replace('Model', ''), 'campo': k, 'dano': num(v.get('damage')), 'tipo_dano': TIPOS.get(v.get('immuneBloonProperties', 0), 'personalizado'),
                               'nao_estoura': nao_estoura(v.get('immuneBloonProperties', 0))})
                elif isinstance(v, dict) and T(v) == 'ProjectileModel':
                    de.append({'origem': tb.replace('Model', ''), 'campo': k, 'projetil': projetil(v)})
            if de and nf and not any('valores' in x for x in de): de[0]['valores_do_comportamento'] = nf
        if de: o['dano_sem_arma'] = de
    return o

ATTACKS = ('AttackModel', 'AttackAirUnitModel')

SUPORTE = {
    'RangeSupportModel': lambda b: {'buff': 'alcance', 'multiplicador_extra': num(b.get('multiplier')), 'soma': num(b.get('additive')), 'global': b.get('isGlobal')},
    'RateSupportModel': lambda b: {'buff': 'velocidade de ataque', 'recarga_vira_x': num(b.get('multiplier')), 'global': b.get('isGlobal')},
    'PierceSupportModel': lambda b: {'buff': 'perfuração', 'soma': num(b.get('pierce')), 'global': b.get('isGlobal')},
    'DamageSupportModel': lambda b: {'buff': 'dano', 'soma': num(b.get('increase')), 'global': b.get('isGlobal')},
    'VisibilitySupportModel': lambda b: {'buff': 'detecção de Camo', 'global': b.get('isGlobal')},
    'DiscountZoneModel': lambda b: {'buff': 'desconto', 'desconto': num(b.get('discountMultiplier')), 'acumula_ate': b.get('stackLimit'),
                                    'ate_tier': b.get('tierCap'), 'so_para': b.get('towerBaseIds') or None},
    'ProjectileSpeedSupportModel': lambda b: {'buff': 'velocidade do projétil', 'multiplicador': num(b.get('multiplier'))},
    'ProjectileRadiusSupportModel': lambda b: {'buff': 'tamanho do projétil', 'multiplicador': num(b.get('multiplier'))},
    'FreezeDurationSupportModel': lambda b: {'buff': 'duração do congelamento', 'soma_s': num(b.get('increase'))},
    'AbilityCooldownScaleSupportModel': lambda b: {'buff': 'recarga das habilidades', 'multiplicador': num(b.get('abilityCooldownSpeedScale'))},
    'BananaCashIncreaseSupportModel': lambda b: {'buff': 'renda das fazendas', 'multiplicador_extra': num(b.get('multiplier')), 'soma': num(b.get('increase'))},
    'MonkeyCityIncomeSupportModel': lambda b: {'buff': 'renda da cidade (Monkey City)', 'multiplicador_extra': num(b.get('incomeModifier'))},
    'DamageTypeSupportModel': lambda b: {'buff': 'tipo de dano', 'imune_vira': nao_estoura(b.get('immuneBloonProperties', 0))},
    'SupportRemoveFilterOutTagModel': lambda b: {'buff': 'passa a acertar', 'tag': tag_pt(b.get('tag'))},
}
RENDA = {
    'PerRoundCashBonusTowerModel': lambda b: {'renda': 'dinheiro por rodada', 'valor': num(b.get('cashPerRound')), 'multiplicador_bonus': num(b.get('cashRoundBonusMultiplier'))},
    'BankModel': lambda b: {'renda': 'banco', 'capacidade': num(b.get('capacity')), 'juros_por_rodada': num(b.get('interest'))},
    'CashIncreaseModel': lambda b: {'renda': 'aumento de dinheiro', 'soma': num(b.get('increase')), 'multiplicador': num(b.get('multiplier'))},
    'IncreaseBloonWorthWithTierModel': lambda b: {'renda': 'balões valem mais'},
    'GiveCashOnPopModel': lambda b: {'renda': 'dinheiro por estouro'},
}
SKIP = re.compile(r'Sound|Effect|Display|Animation|Animate|Target|RotateTo|ApplyMod|Footprint|Emote|Icon|Placement|SavedSubTower|'
                  r'SyncTargetPriority|Indicator|ZeroRotation|DartlingMaintain|ThrowMarker|AssetPath|HeroModel|UpgradePath|'
                  r'Brew|TowerExpire|SubTowerFilter|MapBased|Redeploy|DelayedShutoff|BeastHandler|Skin|ChangeTowerSet|ParagonTower')

def resumo_outros(beh):
    out = []
    for b in beh:
        t = T(b)
        if not t or t in ATTACKS or t == 'AbilityModel' or t in SUPORTE or t in RENDA or SKIP.search(t): continue
        out.append(t.replace('Model', ''))
    return sorted(set(out))

def habilidade(b):
    dn = b.get('displayName') or ''
    k = key_by_en(dn) if dn else None
    o = {'nome': {'pt': pt(k) if k else None, 'en': dn or None}, 'recarga_s': num(b.get('cooldown')),
         'passiva': bool(b.get('IsPassive'))}
    if b.get('maxActivationsPerGame'): o['usos_por_jogo'] = b['maxActivationsPerGame']
    if b.get('livesCost'): o['custa_vidas'] = b['livesCost']
    dur = None; atk = []
    def walk(x):
        nonlocal dur
        if isinstance(x, dict):
            t = T(x)
            if t in ATTACKS: atk.append(ataque(x)); return
            if dur is None and t in ('ActivateAttackModel', 'TurboModel', 'ActivateRateSupportZoneModel', 'ActivateTowerDamageSupportZoneModel',
                                     'ActivatePierceSupportZoneModel', 'ActivateVisibilitySupportZoneModel', 'MutateProjectileOnAbilityModel'):
                for kk in ('lifespan', 'Lifespan'):
                    if isinstance(x.get(kk), (int, float)) and x[kk] > 0: dur = num(x[kk]); break
            for v in x.values(): walk(v)
        elif isinstance(x, list):
            for e in x: walk(e)
    walk(b.get('behaviors'))
    if dur: o['dura_s'] = dur
    if atk: o['ataques'] = atk
    return o

def footprint(t):
    f = t.get('footprint') or {}
    if T(f) == 'RectangleFootprintModel': return {'formato': 'retangulo', 'largura_x': num(f['xWidth']), 'largura_z': num(f['yWidth'])}
    if 'radius' in f: return {'formato': 'circulo', 'raio': num(f['radius'])}
    return None

def pode(ataques):
    """Junta o que o macaco consegue estourar com os ataques normais (sem habilidades)."""
    r = {'camo': False, 'chumbo': False, 'preto': False, 'branco': False, 'roxo': False, 'congelado': False, 'moab': False}
    MOABTAGS = ('MOAB', 'BFB', 'ZOMG', 'DDT', 'BAD', 'Chefões')
    so_moab = [False]
    def proj(p):
        if not p: return
        so = p.get('so_acerta', [])
        if so and all(any(t in x for t in MOABTAGS) for x in so):
            if (p.get('dano') or 0) > 0: r['moab'] = True
            for s_ in p.get('sub_projeteis', []): proj(s_['projetil'])
            return
        dmg = (p.get('dano') or 0) > 0 or any(e.get('efeito') == 'dano contínuo' and (e.get('dano') or 0) > 0 for e in p.get('efeitos', []))
        if dmg:
            ne = set(p.get('nao_estoura', []))
            for e in p.get('efeitos', []):
                if e.get('efeito') == 'dano contínuo' and (p.get('dano') or 0) == 0: ne = set(e.get('nao_estoura', []))
            for k in ('chumbo', 'preto', 'branco', 'roxo', 'congelado'):
                if k not in ne: r[k] = True
            if not any('MOAB' in x for x in p.get('nao_acerta', [])): r['moab'] = True
        for s in p.get('sub_projeteis', []): proj(s['projetil'])
    for a in ataques:
        if a.get('mira_camo') and any((w.get('projetil') or {}).get('acerta_camo') for w in a['armas']): r['camo'] = True
        if a.get('solta_na_pista') and any((w.get('projetil') or {}).get('acerta_camo') and (w['projetil'].get('dano') or w['projetil'].get('sub_projeteis')) for w in a['armas']): r['camo'] = True
        som = a.get('so_mira', [])
        if som and all(any(t in x for t in MOABTAGS) for x in som):
            for w in a['armas']:
                pr = w.get('projetil') or {}
                if (pr.get('dano') or 0) > 0 or pr.get('sub_projeteis'): r['moab'] = True
            continue
        for w in a['armas']: proj(w.get('projetil'))
        for x in a.get('dano_sem_arma', []):
            if 'projetil' in x: proj(x['projetil'])
            elif (x.get('dano') or 0) > 0:
                proj({'dano': x['dano'], 'nao_estoura': x['nao_estoura'], 'nao_acerta': [y for y in a.get('nao_mira', []) if 'MOAB' in y]})
                if a.get('mira_camo'): r['camo'] = True
    return r

ORIGEM_PT = {'BeastHandlerLeashModel': 'fera do Domador', 'DroneSupportModel': 'drone', 'EchoModel': 'espírito duplicado (Eco)',
             'TowerCreateTowerModel': 'torre criada', 'SpearModel': 'lança', 'SilasIceFragmentsModel': 'fragmentos de gelo',
             'BloonscrapperModel': 'trituração do Sucateiro', 'TrampleModel': 'magia do Corvus: pisoteio', 'RepelModel': 'magia do Corvus: repelir', 'FrostboundModel': 'magia do Corvus: Frostbound',
             'TempleTowerMutatorGroupTierOneModel': 'Templo: ataque extra que depende do sacrifício (grupo 1)',
             'TempleTowerMutatorGroupTierTwoModel': 'Templo: ataque extra que depende do sacrifício (grupo 2)',
             'EmberModel': 'magia do Corvus: Ember', 'MalevolenceModel': 'magia do Corvus: Malevolence', 'AncestralMightModel': 'magia do Corvus: Ancestral Might',
             'StormModel': 'magia do Corvus: Storm', 'OverloadModel': 'magia do Corvus: Overload', 'SubmergeModel': 'submerso',
             'LinkProjectileRadiusToTowerRangeModel': 'aura no alcance do macaco', 'AddBehaviorToTowerTypeSupportModel': 'buff que dá ataque a outros macacos'}

def escondidos(beh, depth=0):
    """Ataques, projéteis e sub-torres guardados dentro de comportamentos que não são AttackModel."""
    esp = []; subt = []
    def num_fields(b):
        return {k: num(v) for k, v in b.items() if isinstance(v, (int, float)) and not isinstance(v, bool) and v and k[0].islower()
                and not k.endswith('Frames')}
    def walk(x, origem, b0, lvl):
        if lvl > 3: return
        if isinstance(x, dict):
            for k, v in x.items():
                tv = T(v) if isinstance(v, dict) else ''
                lab = ORIGEM_PT.get(T(b0), T(b0).replace('Model', '')) + ('' if lvl == 0 and k in ('attack', 'projectile', 'projectileModel', 'towerModel', 'droneModel', 'tower') else f' / {k}')
                if tv in ATTACKS:
                    a = ataque(v)
                    if a['armas']:
                        esp.append({'origem': lab, 'ataque': a})
                        if 'Temple' in T(b0): esp[-1]['condicional'] = True
                elif tv == 'TowerModel' and depth < 2:
                    vb = v.get('behaviors') or []
                    ats = [a for a in (ataque(y) for y in vb if T(y) in ATTACKS) if a['armas'] or a.get('dano_sem_arma')]
                    e2, s2 = escondidos(vb, depth + 1)
                    ats += [z['ataque'] for z in e2 if 'ataque' in z]
                    subt.append({'origem': lab, 'nome': v.get('name'), 'alcance': num(v.get('range')), 'ataques': ats,
                                 **({'projeteis': [z for z in e2 if 'projetil' in z]} if any('projetil' in z for z in e2) else {}),
                                 **({'sub_torres': s2} if s2 else {})})
                elif tv == 'ProjectileModel':
                    p = projetil(v)
                    if p.get('dano') or p.get('sub_projeteis') or p.get('efeitos'):
                        item = {'origem': lab, 'projetil': p}
                        if T(b0) == 'AddBehaviorToTowerTypeSupportModel': item['para_outros_macacos'] = True
                        if lvl == 0:
                            nf = num_fields(b0)
                            if nf: item['valores_do_comportamento'] = nf
                        esp.append(item)
                elif tv and tv not in ('AbilityModel',):
                    walk(v, origem, b0, lvl + 1)
                elif isinstance(v, list):
                    for e in v:
                        if isinstance(e, dict): walk({'item': e}, origem, b0, lvl + 1)
    for b in beh:
        t = T(b)
        if not t or t in ATTACKS or t == 'AbilityModel' or SKIP.search(t) and t not in ORIGEM_PT: continue
        walk(b, t, b, 0)
    return esp, subt

def estado(t):
    beh = t.get('behaviors') or []
    atk = [a for a in (ataque(b) for b in beh if T(b) in ATTACKS) if a['armas'] or a.get('dano_sem_arma')]
    o = {'alcance': num(t.get('range')), 'tamanho_no_chao': footprint(t)}
    if any(T(b) == 'OverrideCamoDetectionModel' and b.get('detectCamo') for b in beh): o['detecta_camo_sempre'] = True
    o['pode_estourar'] = pode(atk)
    if o.get('detecta_camo_sempre'): o['pode_estourar']['camo'] = True
    o['ataques'] = atk
    hab = [habilidade(b) for b in beh if T(b) == 'AbilityModel']
    if hab: o['habilidades'] = hab
    sup = [dict(SUPORTE[T(b)](b), id=b.get('mutatorId') or None) for b in beh if T(b) in SUPORTE]
    if sup: o['suporte'] = sup
    ren = [RENDA[T(b)](b) for b in beh if T(b) in RENDA]
    # fazenda: dinheiro vem de projéteis com CashModel
    if ren: o['renda'] = ren
    esp, subt = escondidos(beh)
    if esp: o['ataques_especiais'] = esp
    if subt: o['sub_torres'] = subt
    if esp or subt:
        o['pode_estourar_com_especiais'] = pode(atk + [x['ataque'] for x in esp if 'ataque' in x and not x.get('condicional')]
                                                + [a for st in subt for a in st['ataques']]
                                                + [{'mira_camo': True, 'armas': [{'projetil': x['projetil']}]} for x in esp if 'projetil' in x and not x.get('para_outros_macacos')])
        if o.get('detecta_camo_sempre'): o['pode_estourar_com_especiais']['camo'] = True
    outros = resumo_outros(beh)
    if outros: o['outros_comportamentos'] = outros
    return o

_UPS = None
def upgrade_info(name):
    global _UPS
    if _UPS is None:
        _UPS = {}
        for fn in os.listdir(f'{Z1}/Upgrades'):
            u = json.load(open(f'{Z1}/Upgrades/{fn}'))
            _UPS[u.get('name') or fn[:-5]] = u
    return _UPS.get(name)

def macaco(m):
    b = m['id']; d = f'{Z1}/Towers/{b}'
    base = json.load(open(f'{d}/{b}.json'))
    o = {'id': b, 'nome': {'pt': m['nome_pt'], 'en': m['nome_en']}, 'categoria': m['categoria'],
         'descricao': {'pt': pt(f'{b} Description'), 'en': en(f'{b} Description')},
         'preco_base': num(base['cost']), 'preco_por_dificuldade': precos(base['cost']),
         'onde_pode_colocar': m.get('onde_pode_colocar'), 'classe_tamanho': m.get('classe_tamanho'),
         'arquivo': f'Towers/{b}/{b}.json'}
    o['montagem_0_0_0'] = dict({'montagem': '0-0-0'}, **estado(base))
    caminhos = []
    total = {k: 0 for k in MULT}
    for p in range(3):
        ups = []; prev_applied = set(base.get('appliedUpgrades') or [])
        acum = dict(o['preco_por_dificuldade'])
        for tier in range(1, 6):
            c = [0, 0, 0]; c[p] = tier; code = ''.join(map(str, c))
            f = f'{d}/{b}-{code}.json'
            if not os.path.exists(f): ups.append({'tier': tier, 'faltando_no_arquivo': True}); continue
            t = json.load(open(f))
            applied = t.get('appliedUpgrades') or []
            new = [u for u in applied if u not in prev_applied]; prev_applied = set(applied)
            un = new[-1] if new else None
            ui = upgrade_info(un) if un else None
            cost = ui['cost'] if ui else None
            pr = precos(cost) if cost is not None else None
            if pr:
                for k in acum: acum[k] += pr[k]
            loc_key = (ui or {}).get('LocsKey') or un
            u = {'tier': tier, 'montagem': f'{c[0]}-{c[1]}-{c[2]}', 'id_upgrade': un,
                 'nome': nome(loc_key, un), 'descricao': {'pt': pt(f'{loc_key} Description'), 'en': en(f'{loc_key} Description')},
                 'preco_base': cost, 'preco_por_dificuldade': pr, 'preco_total_da_montagem': dict(acum),
                 'xp_para_desbloquear': (ui or {}).get('xpCost'), 'arquivo': f'Towers/{b}/{b}-{code}.json'}
            u.update(estado(t))
            ups.append(u)
        caminhos.append({'caminho': ['cima', 'meio', 'baixo'][p], 'upgrades': ups})
    o['caminhos'] = caminhos
    pf = f'{d}/{b}-Paragon.json'
    if os.path.exists(pf):
        pj = json.load(open(pf)); pu = base.get('paragonUpgrade') or {}
        pn = (pu.get('upgrade') if isinstance(pu, dict) else None) or f'{b} Paragon'
        ui = upgrade_info(pn) if pn else None
        o['paragon'] = {'id_upgrade': pn, 'nome': nome(pn, pn) if pn else None,
                        'preco_base': (ui or {}).get('cost'), 'preco_por_dificuldade': precos(ui['cost']) if ui else None,
                        'arquivo': f'Towers/{b}/{b}-Paragon.json', 'obs': 'Só nome e preço. Os ataques do Paragon não foram extraídos nesta parte.'}
    return o

def heroi(m):
    b = m['id']; d = f'{Z1}/Towers/{b}'
    base = json.load(open(f'{d}/{b}.json'))
    xpscale = next((x.get('xpScale', 1) for x in base['behaviors'] if T(x) == 'HeroModel'), 1)
    o = {'id': b, 'nome': {'pt': m['nome_pt'], 'en': m['nome_en']}, 'categoria': 'heroi',
         'descricao': {'pt': pt(f'{b} Description') or pt(f'{b} Short Description'), 'en': en(f'{b} Description') or en(f'{b} Short Description')},
         'preco_base': num(base['cost']), 'preco_por_dificuldade': precos(base['cost']),
         'onde_pode_colocar': m.get('onde_pode_colocar'), 'classe_tamanho': m.get('classe_tamanho'),
         'multiplicador_xp': num(xpscale)}
    niveis = []; total = 0; prev = set(base.get('appliedUpgrades') or [])
    for lv in range(1, 21):
        f = f'{d}/{b}.json' if lv == 1 else f'{d}/{b} {lv}.json'
        if not os.path.exists(f):
            niveis.append({'nivel': lv, 'faltando_no_arquivo': True}); continue
        t = json.load(open(f))
        applied = t.get('appliedUpgrades') or []
        new = [u for u in applied if u not in prev]; prev = set(applied)
        un = new[-1] if new else None
        ui = upgrade_info(un) if un else None
        xp = round((ui or {}).get('xpCost', 0) * xpscale) if lv > 1 else 0
        total += xp
        dk = f'{b} Level {lv} Description'
        n = {'nivel': lv, 'id_upgrade': un, 'xp_deste_nivel': xp, 'xp_total': total,
             'descricao': {'pt': pt(dk), 'en': en(dk)}, 'arquivo': f'Towers/{b}/' + os.path.basename(f)}
        n.update(estado(t))
        niveis.append(n)
    o['niveis'] = niveis
    if any(x.get('faltando_no_arquivo') for x in niveis):
        o['obs'] = 'Os arquivos exportados não têm todos os níveis deste herói (provavelmente ainda não foi lançado ou é de teste).'
    return o

COMO_LER = {
    'origem': f'Tudo tirado dos arquivos do jogo (versão {V}): Towers/ e Upgrades/ da exportação do GameModel (BTD6 Mod Helper) + textos oficiais PT/EN da localização do jogo.',
    'montagens': 'Cada macaco tem a montagem 0-0-0 e os 15 upgrades de um caminho só (1-0-0 até 5-0-0, 0-1-0 até 0-5-0, 0-0-1 até 0-0-5). Os valores de cada upgrade são do macaco inteiro naquela montagem (não é a diferença pro anterior). Montagens com dois caminhos (ex.: 2-0-3) não estão aqui.',
    'sem_conhecimento': 'Valores sem Conhecimento Símio (Monkey Knowledge), sem buff de outros macacos e sem heróis por perto.',
    'precos': 'preco_base = Médio. preco_por_dificuldade = base x 0,85 (Fácil) / 1 (Médio) / 1,08 (Difícil) / 1,2096 (Impoppable), arredondado pro múltiplo de 5 mais próximo (empate vai pro par), igual no dados-gerais.json. preco_total_da_montagem = macaco + todos os upgrades até ali, por dificuldade.',
    'xp_para_desbloquear': 'XP do macaco que precisa pra liberar o upgrade (fora da partida).',
    'alcance': 'Raio em unidades do mapa (as mesmas do dados-mapas.json). Cada ataque tem o seu alcance; "alcance" do macaco é o que aparece no círculo.',
    'ataques': 'Lista de ataques (AttackModel). Cada ataque tem armas; cada arma tem recarga_s (segundos entre tiros, em 1x, sem buffs), projeteis_por_tiro e o projetil.',
    'projetil': 'dano = dano por acerto; perfuracao = quantos balões o projétil acerta antes de sumir; tipo_dano = nome do tipo de dano no jogo (Sharp, Explosion, Cold, Energy...); nao_estoura = propriedades que esse dano não estoura (chumbo, preto, branco, roxo, congelado, vidro); acerta_camo = o projétil consegue acertar Camo; bonus = dano extra contra tipos (soma e multiplica); nao_acerta / so_acerta = filtros (ex.: MOABs); efeitos = lentidão, congelamento, atordoamento, dano contínuo, empurrão...; sub_projeteis = projéteis criados pelo projétil (ex.: a explosão da bomba). O dano da explosão fica no sub-projétil.',
    'tipos_de_dano': {'Normal': 'estoura tudo', 'Sharp': 'não estoura chumbo nem congelado', 'Shatter': 'não estoura chumbo', 'Explosion': 'não estoura preto (nem zebra)',
                      'Glacier': 'não estoura branco', 'Cold': 'não estoura chumbo nem branco', 'Fire': 'não estoura roxo', 'Frigid': 'não estoura branco nem roxo',
                      'Acid': 'estoura tudo (só bloqueia vidro)', 'Plasma': 'não estoura roxo', 'Energy': 'não estoura chumbo nem roxo',
                      'fonte': 'bits do jogo: chumbo 1, preto 2, branco 4, roxo 8, congelado 16, vidro 64'},
    'mira_camo': 'O ataque consegue MIRAR em balão Camo (sem precisar de outro macaco). solta_na_pista = o ataque joga coisas na pista em vez de mirar num balão (Usina de Espinhos, por exemplo); aí o que vale pra Camo é o acerta_camo do projétil.',
    'pode_estourar': 'Resumo do macaco com os ataques normais (sem habilidades): true se pelo menos um ataque que causa dano consegue estourar aquele tipo. camo = algum ataque mira Camo. moab = algum projétil com dano não filtra MOABs (não quer dizer que é forte contra MOAB).',
    'habilidades': 'Nome PT/EN, recarga_s, dura_s (quando os dados dizem) e os ataques que a habilidade solta.',
    'suporte': 'Buffs que o macaco dá pros outros (alcance, velocidade, perfuração, dano, Camo, desconto...). Valores como estão no jogo: recarga_vira_x 0,85 = recarga x0,85 (15% mais rápido); multiplicador_extra 0,1 = +10%.',
    'renda': 'Dinheiro que o macaco gera fora dos estouros (fazenda, banco...). A fazenda de bananas comum solta bananas: aparece como projétil com efeito "dá dinheiro".',
    'outros_comportamentos': 'Nomes internos de outros comportamentos que o macaco tem e que não foram traduzidos em números (pra saber que existem). Alguns macacos novos guardam o dano principal num comportamento próprio (ex.: Sucateiro de balões tem "Bloonscrapper"); nesses, pode_estourar pode vir tudo false mesmo o macaco causando dano.',
    'herois': 'Heróis têm "niveis" 1 a 20 em vez de caminhos. xp_deste_nivel = XP pra subir do nível anterior pra este (os arquivos de upgrade de cada herói já trazem o XP dele, por isso heróis "caros" como o Brickell somam mais; multiplicador_xp é o xpScale do jogo, hoje 1 em todos, e já está aplicado); xp_total = soma desde o nível 1. Cada nível traz o estado completo do herói naquele nível (alcance, ataques, habilidades...).',
    'correcao_filtros': 'Correção de 13/12: os filtros de MOAB e de tags estavam invertidos. Agora: so_acerta/so_mira ["MOABs"] = só MOAB (Bomba Grudenta, Concoção Instável...); nao_acerta/nao_mira = não acerta. pode_estourar não conta mais ataques só-MOAB pra chumbo/preto/branco/roxo/congelado.',
    'paragon': 'Só nome e preço (os ataques do Paragon ficam pra depois, se precisar).',
    'numeros_gigantes': '9999999 (ou 2000 em alcance de submarino/avião) é o jeito do jogo dizer "infinito": alcance no mapa todo, perfuração ilimitada.',
    'emissao': 'Como a arma solta os projéteis, quando não é 1 tiro simples (leque, rajada, zumbis do Necromante etc.), com os números do jogo. Ex.: NecromancerEmission maxRbeStored = tamanho do "cemitério" (RBE de balões estourados guardado), maxRbeSpawnedPerSecond = quanto RBE vira zumbi por segundo, maxPiercePerBloon = perfuração máxima de cada zumbi, roundsBeforeDecay = rodadas antes do cemitério esvaziar.',
    'dura_s': 'Projétil: quanto tempo ele existe (AgeModel/TravelStraitModel lifespan, em s). dura_rodadas = quantas rodadas fica (espinhos, minas). velocidade = velocidade do projétil.',
    'extras': 'Comportamentos da arma: critico = dano do tiro crítico e a cada quantos tiros ele sai; os outros são nomes internos (ex.: BurstWeaponBehavior = rajada).',
    'heroi_sheriff': 'Sheriff aparece nos arquivos só com o nível 1 (sem os níveis 2 a 20 e sem textos). Deve ser herói ainda não lançado.',
}

def main(out):
    G = json.load(open(GERAIS))['macacos_e_herois']
    res = []
    for m in G:
        res.append(heroi(m) if m['categoria'] == 'heroi' else macaco(m))
        print(m['id'], file=sys.stderr)
    json.dump({'versao_jogo': V, 'como_ler': COMO_LER, 'macacos': [x for x in res if x['categoria'] != 'heroi'],
               'herois': [x for x in res if x['categoria'] == 'heroi']}, open(out, 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'dados-macacos.json')
