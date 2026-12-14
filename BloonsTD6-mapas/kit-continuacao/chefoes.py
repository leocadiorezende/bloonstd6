"""Parte 6: gera dados-chefoes.json (Bosses/ do zip 2 + Bloons/ do zip 1)."""
import json, os, sys, glob, re
sys.path.insert(0, '/home/claude/w')
from loc import pt, en

Z1 = '/home/claude/z1'; Z2 = '/home/claude/z2'
V = '58.2.12456'
B = f'{Z1}/Bloons'

def T(x): return x.get('$type', '').split(',')[0].split('.')[-1] if isinstance(x, dict) else ''
def num(v):
    if isinstance(v, float):
        v = round(v, 4)
        if v == int(v): return int(v)
    return v
def pc(x): return f'{num(x * 100)}%'
def load(i):
    f = glob.glob(f'{B}/*/{i}.json')
    return json.load(open(f[0])) if f else None

SKIP = ('Sound', 'Effect', 'Display', 'Reference', 'Prefab', 'Sprite', 'AnimDamageState', 'ShowDamageText', 'SpawnDeathAnim')
def campos(x, dep=0):
    o = {}
    for k, v in x.items():
        if k in ('$type', 'name', 'actionId') or k.endswith('Frames') or k[0].isupper() or 'Anim' in k or 'anim' in k or k in ('sounds', 'bossName'): continue
        if isinstance(v, dict):
            t = T(v)
            if any(s in t for s in SKIP) or dep >= 2: continue
            sub = campos(v, dep + 1)
            if sub: o[k] = dict({'tipo': t}, **sub)
        elif isinstance(v, list):
            if v and isinstance(v[0], dict):
                if dep < 2: o[k] = [dict({'tipo': T(e)}, **campos(e, dep + 1)) for e in v if not any(s in T(e) for s in SKIP)]
            elif v: o[k] = v
        elif v is not None and v != '': o[k] = num(v)
    return o

# ---------- nomes de balões ----------
def nome_balao(bid):
    d = load(bid)
    base = d['baseId'] if d else re.sub(r'(Elite)?\d+$', '', bid)
    p = []
    if d:
        if d.get('isCamo'): p.append('Camo')
        if d.get('isGrow'): p.append('Regrow')
        if d.get('isFortified'): p.append('Fortificado')
    n = pt(base) or base
    return n + (f" ({', '.join(p)})" if p else '')

TORRE_SET = {1: 'Primários', 2: 'Militares', 4: 'Mágicos', 8: 'Suporte', 16: 'Heróis'}
ALVOS = {'Close': 'o mais perto', 'Far': 'o mais longe', 'Expensive': 'o mais caro'}

# ---------- texto de cada ação ----------
def acao_txt(a, acts, dep=0):
    t = T(a); g = a.get
    if 'Effect' in t or 'Sound' in t: return None
    if t == 'SpawnBloonsActionModel':
        onde = (f"à frente dele ({num(g('spawnDistAhead'))} unidades)" if g('spawnDistAhead') else
                f"espalhados na pista entre {pc(g('spawnTrackMin'))} e {pc(g('spawnTrackMax'))} do caminho" if g('spawnTrackMax') else 'onde ele está')
        s = f"solta {g('spawnCount')} {nome_balao(g('bloonType'))} {onde}"
        if g('spawnOverTime'): s += f", ao longo de {num(g('spawnOverTime'))} s"
        if g('healthOverride'): s += f", com {num(g('healthOverride'))} de vida cada"
        if g('healthPercentOfSelf'): s += f", cada um com {pc(g('healthPercentOfSelf'))} da vida dele"
        if g('invulnerableWhileAnimating') and g('animationLength'): s += f"; fica invulnerável por {num(g('animationLength'))} s enquanto solta"
        return s
    if t == 'PlayAnimTriggerActionModel':
        return f"para de andar por {num(g('pauseMovementDuration'))} s" if g('pauseMovementDuration') else None
    if t == 'SetSpeedPercentActionModel':
        if g('distance'): return f"é jogado {num(abs(g('distance')))} unidades pra {'trás' if g('distance') < 0 else 'frente'} em {num(g('time'))} s"
        if g('revert'): return 'volta à velocidade normal'
        if g('percent') == 0: return 'para de andar'
        return f"anda a {pc(g('percent'))} da velocidade" + (f" por {num(g('time'))} s" if g('time') else '')
    if t == 'SetInvulnerableActionModel': return 'fica invulnerável' if g('set') else 'deixa de ser invulnerável'
    if t == 'WaitForSecondsActionModel':
        sub = [x for i in g('actionIds') or [] for x in resolve(i, acts, dep + 1)]
        return f"espera {num(g('delayTime'))} s e então: " + '; '.join(sub) if sub else f"espera {num(g('delayTime'))} s"
    if t == 'StunTowersInRadiusActionModel':
        return f"atordoa os macacos num raio de {num(g('radius'))} por {num(g('stunDuration'))} s" + (' (e não deixa vender eles)' if g('blockTowerSelling') else '')
    if t == 'DestroyProjectilesInRadiusActionModel': return f"destrói os projéteis num raio de {num(g('radius'))}" + (' (menos os de poderes)' if g('ignorePowerProjectiles') else '')
    if t == 'ReflectProjectilesInRadiusActionModel':
        return f"reflete projéteis entre os raios {num(g('innerRadius'))} e {num(g('outerRadius'))} por {num(g('lifespan'))} s (o projétil refletido fica com {pc(g('reflectionDamper'))} da força)"
    if t == 'GenerateArmourActionModel':
        return f"ganha uma armadura de Cerâmica com {num(g('amount'))} de vida e anda a {pc(g('speedMultiplier'))} da velocidade enquanto tem armadura"
    if t == 'ApplyTowerSetImmunityModel':
        fs = [f"fase {i+1}: imune a {TORRE_SET.get(x['towerType'], x['towerType'])}" for i, x in enumerate(g('immunities') or [])]
        return 'fica imune a uma categoria de macacos de cada vez (' + '; '.join(fs) + ')'
    if t == 'SpawnBloonsUntilArmourBreaksActionModel':
        return f"solta {g('initialSpawnPackSize')} {nome_balao(g('bloonType'))} e mais 1 a cada {num(g('timeBetweenSpawns'))} s até a armadura quebrar" + (' (eles herdam a imunidade dele)' if g('inheritImmunityFromParent') else '')
    if t == 'GenerateShieldActionModel': return f"ganha um escudo com {num(g('amount'))} de vida"
    if t == 'RedirectBloonSpawnActionModel': return 'abre um portal: os balões da rodada passam a nascer saindo dele'
    if t == 'DashForwardsActionModel':
        sub = [x for i in g('actionIds') or [] for x in resolve(i, acts, dep + 1)]
        return f"dá um salto pra frente ({pc(g('dashDistance'))} do caminho, {num(g('speedMultiplier'))}x mais rápido)" + ('; depois: ' + '; '.join(sub) if sub else '')
    if t == 'ThrowBloonsActionModel': return 'joga balões que estão na pista pra outros lugares do caminho' + (' e deixa eles Camo' if g('addCamo') else '')
    if t == 'PhayzeTimerActionModel': return 'volta os efeitos do relógio ao normal' if g('restore') else 'liga os efeitos do relógio do Phayze'
    if t == 'FireballActionModel':
        alv = ', '.join(ALVOS.get(x, x) for x in g('fireballTargetting') or [])
        return (f"joga bolas de fogo nos macacos ({alv}): atordoa {num(g('stunDuration'))} s e deixa uma poça de magma de raio {num(g('magmaPoolRadius'))} por {num(g('magmaPoolDuration'))} s "
                f"(macaco na poça: recarga x{num(g('rateMultiplier'))} e alcance {pc(g('rangeMultiplier'))})")
    if t == 'CreatePropsOnBloonActionModel': return f"cria {g('rockAmount')} rochas em volta dele (raio {num(g('rockCircleRadius'))}) por {num(g('rockDuration'))} s, que bloqueiam a visão dos macacos"
    if t == 'AddHeatActionModel': return f"ganha {pc(g('heatPercent'))} de calor"
    if t == 'RemoveAllDotActionModel': return 'apaga todo dano contínuo nele (fogo, ácido, veneno...)'
    if t == 'HealSelfActionModel':
        s = f"se cura em {pc(g('healPercent'))} da vida" if g('healPercent') else f"se cura em {num(g('healAmount'))}"
        return s + (f" e a próxima caveira sobe {pc(g('bossSkullIncreasePercent'))}" if g('bossSkullIncreasePercent') else '')
    if t == 'RemoveAllMutatorsActionModel': return 'tira dele todos os efeitos aplicados pelos macacos (lentidão, marcas, buffs...)'
    if t == 'AbsorbTowerBuffsActionModel': return f"rouba os buffs dos macacos num raio de {num(g('radius'))} e congela esses macacos por {num(g('towerFreezeDuration'))} s"
    if t == 'LychTombstoneSpawnActionModel': return f"cria uma lápide ({g('bloonType')}) atrás dele"
    if t == 'SpawnTombstoneBloonsActionModel': return f"solta {g('spawnCount')} {', '.join(sorted(set(g('bloonTypePerTombstoneTier') or [])))}"
    if t == 'DestroySelfActionModel': return f"se destrói depois de {num(g('destroyDelay'))} s"
    return t.replace('Model', '') + ' ' + json.dumps(campos(a), ensure_ascii=False)

def resolve(aid, acts, dep=0):
    if dep > 4: return []
    out = []
    for a in acts.get(aid, []):
        s = acao_txt(a, acts, dep)
        if s: out.append(s)
    return out

def acoes_detalhe(ids, acts):
    out = []
    for i in ids or []:
        for a in acts.get(i, []):
            s = acao_txt(a, acts)
            if s: out.append({'acao': T(a).replace('ActionModel', '').replace('Model', ''), 'texto': s, 'valores': campos(a)})
    return out

PASSIVOS = {
    'BuffBloonSpeedModel': lambda g: f"balões num raio de {num(g('debuffInRadius'))} em volta dele ficam {num(g('speedBoost'))}x mais rápidos",
    'DamageReductionModel': lambda g: f"todo dano que ele recebe diminui {num(g('amount'))}" if g('amount') else 'redução de dano (0 neste tier)',
    'RangeReductionZoneModel': lambda g: f"enquanto ele está no mapa, os macacos e heróis têm {pc(g('rangeMultiplier'))} de alcance",
    'AbilityCooldownZoneModel': lambda g: f"enquanto ele está no mapa, as habilidades recarregam {pc(-g('multiplier'))} mais devagar",
    'WorthReductionModel': lambda g: f"balões que ele cria valem {pc(g('worthMultiplier'))} do dinheiro normal",
    'BadImmunityModel': lambda g: 'tem as imunidades do BAD (não pode ser desacelerado, empurrado nem estourado de uma vez)',
    'IncreasePierceConsumptionModel': lambda g: f"cada acerto nele gasta {num(g('addition'))} de perfuração a mais",
    'CapReceivedDamageModel': lambda g: f"recebe no máximo {num(g('cap'))} de dano por acerto",
    'MinibossImmunityModel': lambda g: 'imunidades de mini-chefe',
    'DistributeCashModel': None, 'SpawnChildrenModel': None,
}

def gatilhos(d):
    beh = d['behaviors']
    acts = {}
    for b in beh:
        if b.get('actionId') and not T(b).endswith('TriggerModel'): acts.setdefault(b['actionId'], []).append(b)
    caveiras = []; hab = []; pas = []; extra = {}
    for b in beh:
        t = T(b); g = b.get
        if any(s in t for s in SKIP): continue
        if t == 'HealthPercentTriggerModel':
            if g('repeatFirst'):
                hab.append({'quando': f"a cada {pc(g('percentageValues')[0])} de vida que perde", 'acoes': acoes_detalhe(g('actionIds'), acts)})
            else:
                for p in g('percentageValues'):
                    caveiras.append({'porcentagem_da_vida': num(p * 100), 'acoes': acoes_detalhe(g('actionIds'), acts)})
        elif t == 'TimeTriggerModel':
            hab.append({'quando': f"a cada {num(g('interval'))} s" + (' (a primeira vez logo que entra)' if g('triggerImmediately') else ''), 'acoes': acoes_detalhe(g('actionIds'), acts)})
        elif t == 'DamageTakenTriggerModel':
            hab.append({'quando': 'toda vez que leva dano' + (f" (chance {pc(g('chance'))})" if g('chance') else ''), 'acoes': acoes_detalhe([g('actionId')], acts)})
        elif t == 'SellTriggerModel':
            hab.append({'quando': 'quando um macaco é vendido', 'acoes': acoes_detalhe(g('actionIds'), acts)})
        elif t == 'LychBossSuperScriptModel':
            hab.append({'quando': f"a cada {num(g('drainInterval'))} s (primeira vez {num(g('drainInitialInterval'))} s depois de entrar)", 'acoes': acoes_detalhe(g('drainActionIds'), acts)})
            hab.append({'quando': f"a cada {num(g('regrowInterval'))} s (primeira vez {num(g('regrowInitialInterval'))} s depois de entrar)", 'acoes': acoes_detalhe(g('regrowActionIds'), acts)})
            hab.append({'quando': f"a cada {num(g('tombstoneInterval'))} s (primeira vez {num(g('tombstoneInitialInterval'))} s depois de entrar)",
                        'acoes': acoes_detalhe(g('tombstoneActionIds'), acts),
                        'vida_dos_balões_da_lapide': {'lapide': num(g('tombstoneHealthOverride')), 'moab': num(g('tombstoneMoabHealthOverride')),
                                                      'bfb': num(g('tombstoneBfbHealthOverride')), 'zomg': num(g('tombstoneZomgHealthOverride'))}})
            for p in g('etherealHealthPercentageValues') or []:
                caveiras.append({'porcentagem_da_vida': num(p * 100), 'acoes': acoes_detalhe(g('etherealEnterActionIds'), acts),
                                 'obs': 'Fica etéreo (não leva dano) até as almas (MiniLych) serem estouradas; depois: ' + '; '.join(resolve_all(g('etherealExitActionIds'), acts))})
        elif t == 'TombstoneSpawnerModel':
            hab.append({'quando': f"a cada {num(g('spawnInterval'))} s (primeira vez {num(g('spawnInitialInterval'))} s depois de aparecer)", 'acoes': acoes_detalhe(g('spawnActionIds'), acts)})
            hab.append({'quando': f"na corrida da lápide (rushTier {g('rushTier')} do jogo)", 'acoes': acoes_detalhe(g('rushActionIds'), acts)})
        elif t == 'OverheatTriggerModel':
            extra['calor'] = {'texto': (f"Barra de calor: enche quando os macacos acertam ele (+{num(g('damagedHeat'))} por acerto, +{num(g('immuneHeat'))} quando o acerto não faz dano) e esvazia sozinha. "
                                        f"Cheia ({num(g('maxHeatLevel'))}): superaquece por {num(g('heatEffectDuration'))} s, atordoa os macacos {num(g('stunDuration'))} s e as habilidades ganham +{num(g('abilityCooldownAddition'))} s de recarga. "
                                        f"Ataques de gelo tiram {num(g('iceHeatReduction'))} de calor; {', '.join(g('abilityTowerFilter') or [])} ajudam a esfriar com habilidades."),
                              'valores': campos(b)}
        elif t == 'PhayzeBehaviorModel':
            extra['phayze'] = {'texto': f"Com o escudo de realidade ligado anda {num(g('shieldSpeedBoost'))}x mais rápido; níveis de poder do relógio: {', '.join(str(num(x)) + 'x' for x in g('powerLevels') or [])}.", 'valores': campos(b)}
        elif t == 'DiamondbackBehaviorModel':
            extra['segmentos'] = {'texto': (f"Corpo em segmentos: cabeça ({g('headSegmentBloonId')}), {g('numOfMiddleSegments')} segmentos do meio ({g('middleSegmentBloonId')}) e cauda ({g('tailSegmentBloonId')}). "
                                            f"A cauda tem escudo de {pc(g('tailShieldMaxHealthPercent'))} da vida, leva {num(g('tailDamageMultiplier'))}x dano e o escudo volta depois de {num(g('tailShieldRegenerateTime'))} s. "
                                            f"Em cada caveira fica invulnerável {num(g('skullInvulnerableTime'))} s. Solta balões a cada {pc(g('bloonBleedHealthPercent'))} de vida perdida."),
                                  'valores': campos(b)}
            hab.append({'quando': 'quando o escudo da cauda quebra', 'acoes': acoes_detalhe([g('tailShieldBrokenActionId')], acts)})
            hab.append({'quando': f"balões que ele solta enquanto perde vida (grupo SmallSpawn; o arquivo diz bloonBleedHealthPercent = {pc(g('bloonBleedHealthPercent'))}, ou seja, provavelmente a cada {pc(g('bloonBleedHealthPercent'))} de vida perdida)", 'acoes': acoes_detalhe(['SmallSpawn'], acts)})
            hab.append({'quando': 'balões maiores que ele solta (grupo LargeSpawn; o arquivo não diz quando sai cada grupo)', 'acoes': acoes_detalhe(['LargeSpawn'], acts)})
            head = load(g('headSegmentBloonId'))
            if head:
                hacts = {}
                for x in head['behaviors']:
                    if x.get('actionId') and not T(x).endswith('TriggerModel'): hacts.setdefault(x['actionId'], []).append(x)
                extra['_skull'] = acoes_detalhe([g('skullActionId')], hacts) + [{'acao': 'SetInvulnerable', 'texto': f"fica invulnerável por {num(g('skullInvulnerableTime'))} s", 'valores': {'skullInvulnerableTime': num(g('skullInvulnerableTime'))}}]
                hab.append({'quando': 'toda vez que a cabeça leva dano', 'acoes': acoes_detalhe(['HeadBloonSpit'], hacts)})
        elif t in PASSIVOS:
            if PASSIVOS[t]: pas.append({'efeito': t.replace('Model', ''), 'texto': PASSIVOS[t](g), 'valores': campos(b)})
        elif t in ('ApplyTowerSetImmunityModel',):
            pass
        elif not b.get('actionId'):
            pas.append({'efeito': t.replace('Model', ''), 'texto': None, 'valores': campos(b)})
    hab = [h for h in hab if h['acoes']]
    if '_skull' in extra:
        for c in caveiras:
            if not c['acoes']: c['acoes'] = extra['_skull']
        del extra['_skull']
    return caveiras, hab, pas, extra

def resolve_all(ids, acts):
    return [x for i in ids or [] for x in resolve(i, acts)]

BITS = [(1, 'chumbo'), (2, 'preto'), (4, 'branco'), (8, 'roxo'), (16, 'congelado'), (64, 'vidro')]
TIPOS = {'Normal': 0, 'Shatter': 1, 'Explosion': 2, 'Glacier': 4, 'Cold': 5, 'Fire': 8, 'Frigid': 12, 'Sharp': 17, 'Acid': 64, 'Plasma': 72, 'Energy': 73}

def ficha(d):
    props = d.get('bloonProperties', 0)
    o = {'id_jogo': d['id'], 'vida': d['maxHealth'], 'velocidade': num(d['speed']), 'velocidade_x_vermelho': num(d['speed'] / 25),
         'raio': num(d['radius']), 'camo': bool(d.get('isCamo')), 'fortificado': bool(d.get('isFortified')),
         'propriedades': [n for b, n in BITS if props & b], 'tags': d.get('tags'),
         'invulneravel_de_inicio': bool(d.get('isInvulnerable')), 'imune_a_lentidao': bool(d.get('isImmuneToSlow')),
         'vidas_que_tira_se_vazar': num(d.get('leakDamage')) or None,
         'tipos_de_dano_que_estouram': [t for t, m in TIPOS.items() if not (m & props)],
         'tipos_de_dano_que_nao_estouram': [t for t, m in TIPOS.items() if (m & props)]}
    cash = next((b for b in d['behaviors'] if T(b) == 'DistributeCashModel'), None)
    o['dinheiro_por_estouro'] = num(cash['cash']) if cash else None
    cav, hab, pas, extra = gatilhos(d)
    o['caveiras'] = {'quantidade': len(cav), 'lista': cav}
    o['habilidades'] = hab
    o['passivos'] = pas
    o.update(extra)
    return o

def lacaios(boss):
    """Balões que só o chefe cria (almas, lápides, rochas, diamantes, segmentos)."""
    pref = {'Lych': ['MiniLych', 'Tombstone'], 'Dreadbloon': ['DreadRockBloonStandard', 'DreadRockBloonElite'],
            'Diamondback': ['DiamondbackHead', 'DiamondbackMiddle', 'DiamondbackTail', 'DiamondbackDiamondBloon']}.get(boss, [])
    out = []
    for p in pref:
        for el in (False, True):
            for tier in range(1, 6):
                cands = [f'{p}{"Elite" if el else ""}{tier}'] if not p.endswith(('Standard', 'Elite')) else [f'{p}{tier}']
                if p.endswith('Elite') and not el: continue
                if p.endswith('Standard') and el: continue
                for c in cands:
                    d = load(c)
                    if d:
                        f = ficha(d); f['elite'] = el or p.endswith('Elite'); f['tier'] = tier; f['nome'] = p
                        out.append(f)
    return out

def diff_elite(n, e):
    out = []
    for k in ('vida', 'velocidade', 'raio'):
        if n[k] != e[k]: out.append(f"{k}: {n[k]} → {e[k]}")
    if n['caveiras']['quantidade'] != e['caveiras']['quantidade']: out.append(f"caveiras: {n['caveiras']['quantidade']} → {e['caveiras']['quantidade']}")
    if n['propriedades'] != e['propriedades']: out.append(f"propriedades: {n['propriedades']} → {e['propriedades']}")
    tn = json.dumps([h['acoes'] for h in n['habilidades']] + [c['acoes'] for c in n['caveiras']['lista']], ensure_ascii=False)
    te = json.dumps([h['acoes'] for h in e['habilidades']] + [c['acoes'] for c in e['caveiras']['lista']], ensure_ascii=False)
    def textos(f):
        r = []
        for h in f['habilidades']: r += [h['quando'] + ': ' + a['texto'] for a in h['acoes']]
        for c in f['caveiras']['lista']: r += ['caveira: ' + a['texto'] for a in c['acoes']]
        r += [p['texto'] for p in f['passivos'] if p['texto']]
        return r
    a, b = textos(n), textos(e)
    so_n = [x for x in dict.fromkeys(a) if x not in b]; so_e = [x for x in dict.fromkeys(b) if x not in a]
    if so_n: out.append({'so_no_normal': so_n})
    if so_e: out.append({'so_no_elite': so_e})
    return out

COMO_LER = {
    'origem': f'Arquivos do jogo (versão {V}): Bosses/ do zip 2 (lista dos chefões e chave dos textos), Bloons/<Chefe>/<Chefe>N.json e <Chefe>EliteN.json do zip 1 (vida, velocidade, gatilhos e ações), textos PT/EN oficiais. Rounds/ do zip 1 NÃO tem lista de rodadas de evento de chefe.',
    'tiers': 'Cada chefe tem normal e elite, tier 1 a 5. id_jogo = nome do balão no jogo (ex.: Bloonarius3, BloonariusElite3).',
    'vida_velocidade': 'vida = vida no jogo solo (o jogo cooperativo aumenta, ver regras_do_evento). velocidade = unidades do mapa por segundo em 1x, na mesma unidade dos outros balões (vermelho = 25); velocidade_x_vermelho = velocidade / 25. Os multiplicadores de velocidade da dificuldade valem por cima (ver dados-rodadas.json).',
    'propriedades': 'Propriedades de balão que o chefe tem (chumbo, roxo...). tipos_de_dano_que_nao_estouram = tipos de dano bloqueados por essas propriedades (mesmos nomes do dados-macacos.json: Sharp, Explosion, Energy...). Ex.: Dreadbloon tem chumbo, Blastapopoulos tem roxo.',
    'caveiras': 'Marcas na barra de vida. porcentagem_da_vida = quando acontece (75 = ao chegar em 75% da vida). acoes = o que acontece, em português (texto) e com os números do jogo (valores).',
    'habilidades': 'Coisas que acontecem por tempo ("a cada X s"), por vida perdida ("a cada 1% de vida"), por dano recebido ou quando um macaco é vendido. Cada uma com as ações (texto + valores).',
    'passivos': 'Efeitos que valem o tempo todo (ex.: Vortex acelera balões perto; Blastapopoulos diminui alcance e aumenta recarga das habilidades; imunidades do BAD).',
    'calor_phayze_segmentos': 'Mecânicas próprias: "calor" (Blastapopoulos), "phayze" (escudo/relógio do Phayze), "segmentos" (Diamondback).',
    'lacaios': 'Balões que o chefe cria e que só existem nos eventos de chefe (almas e lápides do Lych, rochas do Dreadbloon, segmentos e Diamantes do Diamondback), com a mesma ficha.',
    'diferencas_elite': 'Resumo automático do que muda do normal pro Elite em cada tier (vida, velocidade, caveiras, números das habilidades). Os detalhes estão nas fichas.',
    'dinheiro_e_xp': 'dinheiro_por_estouro vem do DistributeCashModel do chefe: 0 em todos (o chefe não dá dinheiro ao levar dano). Recompensas por derrotar cada tier (troféus, Dinheiro Macaco, caixas, XP) NÃO estão nos arquivos: vêm do servidor do evento.',
    'regras_do_evento': 'Ver o campo "regras_do_evento". O que não está nos arquivos está marcado com "nos_arquivos": false.',
}

def main(out):
    chefes = []
    for f in sorted(glob.glob(f'{Z2}/Bosses/*.json'), key=lambda p: json.load(open(p))['id']):
        bd = json.load(open(f)); key = bd['LocsKey']
        o = {'id': key, 'ordem_no_jogo': bd['id'], 'nome': {'pt': pt(key), 'en': en(key)},
             'titulo': {'pt': ' '.join(x for x in (pt(key + 'TagLine'), pt(key + 'TagLine2')) if x), 'en': ' '.join(x for x in (en(key + 'TagLine'), en(key + 'TagLine2')) if x)},
             'descricao': {'pt': (pt(key + 'InfoPanelDescription') or '').replace('\\n', '\n'), 'en': (en(key + 'InfoPanelDescription') or '').replace('\\n', '\n')},
             'normal': [], 'elite': [], 'diferencas_elite': []}
        for tier in range(1, 6):
            n = load(f'{key}{tier}'); e = load(f'{key}Elite{tier}')
            fn = ficha(n) if n else None; fe = ficha(e) if e else None
            if fn: fn['tier'] = tier; o['normal'].append(fn)
            if fe: fe['tier'] = tier; o['elite'].append(fe)
            if fn and fe: o['diferencas_elite'].append({'tier': tier, 'muda': diff_elite(fn, fe)})
        lc = lacaios(key)
        if lc: o['lacaios'] = lc
        chefes.append(o)
    regras = {
        'texto_oficial': {'pt': (pt('BossInfoPanelDescription') or '').replace('\\n', '\n'), 'en': (en('BossInfoPanelDescription') or '').replace('\\n', '\n'),
                          'nos_arquivos': True, 'resumo': '5 tiers por modo; o Elite libera depois de vencer o Normal; cada tier tem que ser derrotado em até 20 rodadas, senão perde; o chefe não pode ser desacelerado e não há pausa entre rodadas com chefe na tela.'},
        'rodada_de_cada_tier': {'nos_arquivos': False, 'wiki': 'O chefe aparece pela primeira vez na rodada 40 e depois a cada 20 rodadas (tier 1 na 40, tier 2 na 60, tier 3 na 80, tier 4 na 100, tier 5 na 120), com a vida subindo a cada vez.'},
        'rodadas': {'nos_arquivos': False, 'obs': 'Não existe lista de rodadas de evento de chefe em Rounds/ (só as listas normais, ABR, missões e Rogue). O evento usa as rodadas definidas pelo servidor; pelo jogo, são as rodadas normais (ver dados-rodadas.json) com o chefe entrando nas rodadas acima.'},
        'dinheiro_inicial_vidas_modos': {'nos_arquivos': False, 'obs': 'Dinheiro inicial, vidas, dificuldade, mapa e regras extras de cada evento vêm do servidor (mudam a cada evento). Não há Mods de chefe em Mods/.'},
        'cooperativo': {'nos_arquivos': False, 'wiki': 'Vida do chefe no cooperativo: +20% por jogador a mais (ex.: Bloonarius tier 1: 20.000 solo, 24.000 com 2, 28.000 com 3, 32.000 com 4).'},
        'recompensas': {'nos_arquivos': False, 'obs': 'Troféus, Dinheiro Macaco, insta-macacos e XP por tier vêm do servidor do evento.'},
    }
    json.dump({'versao_jogo': V, 'como_ler': COMO_LER, 'regras_do_evento': regras, 'chefoes': chefes}, open(out, 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'dados-chefoes.json')
