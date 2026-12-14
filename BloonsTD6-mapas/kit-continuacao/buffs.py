"""dados-buffs.json: buffs que macacos e heróis dão pros outros (e efeitos de zona), montagem por montagem."""
import json, os, re, sys, glob
sys.path.insert(0, '/home/claude/w')
from loc import pt, en

Z = '/home/claude/z1/Towers'
G = json.load(open('/home/claude/bloonstd6/BloonsTD6-mapas/dados-gerais.json'))['macacos_e_herois']
V = '58.2.12456'

def T(x): return x.get('$type', '').split(',')[0].split('.')[-1] if isinstance(x, dict) else ''
def num(v):
    if isinstance(v, float):
        v = round(v, 4)
        if v == int(v): return int(v)
    return v

import os as _os
BUFF0 = re.compile(r'CallToArms|Support|Zone|Buff|Brew|Mutator|Discount|GrowBlock|Overclock|Totem|Tactics|CashIncrease|FreeUpgrade|Pyrotechnics|SubCommander|DroneSupport|PrinceOfDarkness|Temple')
NAO0 = re.compile(r'Reference|Indicator|Icon|ShowCash|LoadAlchemist|CanBuff|RemoveMutatorOnUpgrade|IgnoreAllMutators|BrewTargetting|BrewCheck|Display|Effect|Sound|SlowBloonsZone|DamageOverTimeZone|CollectCashZone|SpikeParagonDamageZone|MoabShoveZone|CamoBlockZone|WindyZone|BountyHunterZone|NecromancerZone|SupportStackCounter|RemovePermaBrew|AddBehaviorToBloonInZone')

RENDA = re.compile(r'Cash|Bank|Income|EmissionsPerRound|BananaCentral|CentralMarket|TradeEmpire|Banker|ImfLoan|Imf|Merchant|Salvage|SellValue|Bounty')
ZONA = re.compile(r'SlowBloonsZone|DamageOverTimeZone|MoabShoveZone|CamoBlockZone|WindyZone|BountyHunterZone|SpikeParagonDamageZone|AddBehaviorToBloonInZone|RemoveMutatorsFromBloon|GrowBlock')
MODO = _os.environ.get('MODO', 'buffs')
if MODO == 'renda':
    BUFF = re.compile(RENDA.pattern + '|' + ZONA.pattern); NAO = re.compile(r'Reference|Indicator|Icon|ShowCash|Display|Effect|Sound|Animation')
else:
    BUFF = BUFF0; NAO = NAO0

def campos(x, dep=0):
    o = {}
    for k, v in x.items():
        if k in ('$type', 'name') or k.endswith('Frames') or k[0].isupper() or 'Icon' in k or k in ('icon',): continue
        if isinstance(v, bool):
            if v: o[k] = True
        elif isinstance(v, (int, float)): o[k] = num(v)
        elif isinstance(v, str):
            if v: o[k] = v
        elif isinstance(v, list):
            if v and isinstance(v[0], dict):
                if dep < 3:
                    sub = [dict({'tipo': T(e).replace('Model', '')}, **campos(e, dep + 1)) for e in v if not NAO.search(T(e))]
                    if sub: o[k] = sub
            elif v: o[k] = v
        elif isinstance(v, dict) and dep < 3:
            t = T(v)
            if t and not NAO.search(t) and t not in ('ProjectileModel', 'AttackModel', 'TowerModel'):
                sub = campos(v, dep + 1)
                if sub: o[k] = dict({'tipo': t.replace('Model', '')}, **sub)
            elif t in ('ProjectileModel', 'AttackModel', 'TowerModel'):
                o[k] = f'({t}: ver dados-macacos.json)'
    return o

def filtros_txt(c):
    """Resumo de em quem vale, a partir dos filtros de torre."""
    out = []
    for f in c.get('filters', []) + c.get('towerFilters', []) if isinstance(c.get('filters', []), list) else []:
        t = f.get('tipo', '')
        if 'BaseTowerId' in t or 'TowerId' in t: out.append('só ' + ', '.join(f.get('baseIds') or f.get('towerIds') or [str(f)]))
        elif 'InSet' in t or 'Set' in t:
            SETS = {1: 'Primários', 2: 'Militares', 4: 'Mágicos', 8: 'Suporte', 16: 'Heróis', 32: 'Paragon'}
            vals = f.get('towerSets') or [f.get('towerSet')]
            nomes = []
            for v in vals:
                if isinstance(v, int): nomes += [n for b, n in SETS.items() if v & b] or [str(v)]
                else: nomes.append(str(v))
            out.append(('NÃO vale pra ' if f.get('inclusive') is False and False else 'só ') + 'a categoria ' + ', '.join(nomes) + (' (filtro invertido: inclusive=false)' if f.get('inclusive') is False else ''))
        elif 'Tier' in t: out.append('filtro de tier ' + json.dumps({k: v for k, v in f.items() if k != 'tipo'}))
        elif t: out.append(t + ' ' + json.dumps({k: v for k, v in f.items() if k != 'tipo'}, ensure_ascii=False))
    return out

def txt(t, c):
    g = c.get
    alc = 'no mapa todo' if g('isGlobal') else 'no alcance do macaco'
    if t == 'RangeSupportModel': return f"alcance +{num((g('multiplier') or 0) * 100)}%" + (f" e +{g('additive')}" if g('additive') else '') + f" ({alc})"
    if t == 'RateSupportModel': return f"recarga x{g('multiplier')} ({alc})"
    if t == 'PierceSupportModel': return f"perfuração +{g('pierce')} ({alc})"
    if t == 'DamageSupportModel': return f"dano +{g('increase')} ({alc})"
    if t == 'VisibilitySupportModel': return f"dá detecção de Camo ({alc})"
    if t == 'DamageTypeSupportModel': return f"muda o tipo de dano (imunidade vira {g('immuneBloonProperties', 0)}: 0 = estoura tudo) ({alc})"
    if t == 'DiscountZoneModel': return f"desconto de {num((g('discountMultiplier') or 0) * 100)}% em macacos e upgrades" + (f" até o tier {g('tierCap')}" if g('tierCap') else '') + (f", acumula até {g('stackLimit')}" if g('stackLimit') else '')
    if t == 'ProjectileSpeedSupportModel': return f"velocidade do projétil x{g('multiplier')} ({alc})"
    if t == 'ProjectileRadiusSupportModel': return f"tamanho do projétil x{g('multiplier')} ({alc})"
    if t == 'AbilityCooldownScaleSupportModel': return f"habilidades recarregam x{g('abilityCooldownSpeedScale')} mais rápido ({alc})"
    if t == 'SupportRemoveFilterOutTagModel': return f"tira o filtro \"{g('tag')}\" dos ataques (passa a acertar esse tipo) ({alc})"
    if t == 'FreezeDurationSupportModel': return f"congelamento dura +{g('increase')} s"
    if t == 'GrowBlockModel': return 'impede balões de regenerar (Regrow) enquanto estão no alcance'
    if t == 'CashIncreaseModel': return f"dinheiro por estouro +{g('increase') or 0} / x{g('multiplier') or 1}"
    if t == 'FreeUpgradeSupportModel': return 'dá upgrades grátis (Treinamento/Monitoria/Experiência Primária)'
    if t == 'AddBerserkerBrewToProjectileModel':
        d = 'pra sempre' if (g('lifespan') or 0) < 0 else f"{g('lifespan')} s ou {g('cap')} tiros (o que acabar primeiro)"
        return (f"poção no macaco alvo: dano +{g('damageUp')}, perfuração +{g('pierceUp')}, velocidade de ataque +{num((g('rateUp') or 0)*100)}%, alcance +{num((g('rangeUp') or 0)*100)}%; dura {d}; "
                f"o mesmo macaco só pode receber de novo depois de {g('rebuffBlockTime')} s; não vale em {g('ignoreList')}; poções diferentes não somam (vale a mais forte, ver ignoreMutationsByOrder)")
    if t == 'CallToArmsModel':
        return f"(habilidade) macacos no alcance ganham velocidade de ataque e perfuração x{g('multiplier')} por {g('lifespan')} s" if g('multiplier') else None
    nums = ', '.join(f'{k}={v}' for k, v in c.items() if isinstance(v, (int, float, bool)) and k not in ('customRadius', 'maxStackSize', 'collisionPass', 'priority', 'lifespan', 'isUnique', 'isGlobal', 'onlyShowBuffIfMutated', 'useTowerPosition'))
    if t.startswith('Activate') and 'Zone' in t:
        return f"(habilidade) zona de buff {t.replace('Activate','').replace('SupportZoneModel','').replace('ZoneModel','')} por {g('lifespan')} s ({alc}): {nums}"
    return ('valores: ' + nums) if nums else None

def montagem(f, base, heroi):
    n = os.path.basename(f)[:-5]
    if n == base: return '0-0-0' if not heroi else 'nivel 1'
    if heroi:
        m = re.match(rf'{re.escape(base)} (\d+)$', n)
        return f'nivel {m.group(1)}' if m else n
    m = re.match(rf'{re.escape(base)}-(\d)(\d)(\d)$', n)
    if m: return '-'.join(m.groups())
    return n.replace(base + '-', '')

def walk(x, ctx, out):
    if isinstance(x, dict):
        t = T(x)
        if t == 'AbilityModel':
            ctx = 'habilidade: ' + (x.get('displayName') or '?')
        elif t == 'ProjectileModel' and not ctx.startswith('habilidade'):
            ctx = 'aplicado por um projétil (no alvo)'
        if t and BUFF.search(t) and not NAO.search(t):
            out.append((ctx, t, x)); return
        for k, v in x.items():
            if k != '$type': walk(v, ctx, out)
    elif isinstance(x, list):
        for e in x: walk(e, ctx, out)

def ordem(m):
    if m.startswith('nivel'): return (0, int(m.split()[1]))
    if re.match(r'\d-\d-\d', m): return (0, *map(int, m.split('-')))
    return (1, m)

def main(out_path):
    res = []
    for m in G:
        b = m['id']; heroi = m['categoria'] == 'heroi'
        files = sorted(glob.glob(f'{Z}/{b}/*.json'))
        grupos = {}
        for f in files:
            d = json.load(open(f)); mont = montagem(f, b, heroi)
            found = []
            walk({'behaviors': d.get('behaviors')}, 'passivo (o tempo todo)', found)
            for ctx, t, x in found:
                c = campos(x)
                key = (ctx, t, json.dumps(c, sort_keys=True, ensure_ascii=False))
                grupos.setdefault(key, {'onde': ctx, 'tipo': t.replace('Model', ''), 'texto': txt(t, c), 'em_quem': filtros_txt(c) or None,
                                        'valores': c, 'montagens': []})['montagens'].append(mont)
        if not grupos: continue
        buffs = sorted(grupos.values(), key=lambda g: (g['tipo'], ordem(sorted(g['montagens'], key=ordem)[0])))
        for g in buffs: g['montagens'] = sorted(set(g['montagens']), key=ordem)
        alc = {}
        for f in files:
            d = json.load(open(f)); alc[montagem(f, b, heroi)] = num(d.get('range'))
        res.append({'alcance_do_macaco_por_montagem': dict(sorted(alc.items(), key=lambda kv: ordem(kv[0]))), 'id': b, 'nome': {'pt': m['nome_pt'], 'en': m['nome_en']}, 'categoria': m['categoria'], 'buffs': buffs})
    como = {
        'origem': f'Towers/ do zip 1 (versão {V}), TODOS os arquivos de cada macaco (todas as montagens com 2 caminhos e o Paragon) e todos os níveis dos heróis.',
        'o_que_entra': 'Comportamentos que dão buff a outros macacos ou mudam o que está em volta: *SupportModel (alcance, recarga, perfuração, dano, Camo, tipo de dano, velocidade do projétil), DiscountZone (desconto), Activate*SupportZone (buff de habilidade), BerserkerBrew/AddBerserkerBrewToProjectile (poções do Alquimista), mutadores do Templo, Overclock, buffs de herói (HeatItUp, Pyrotechnics, RateSupportBombExpert...). Efeitos que vão NO BALÃO (ácido, lentidão, dano contínuo) estão no dados-macacos.json, nos "efeitos" do projétil.',
        'grupos': 'Cada item é um buff com os MESMOS valores; "montagens" lista todas as montagens (ou níveis) em que ele aparece exatamente assim. Se o valor muda numa montagem, aparece outro item do mesmo tipo com os valores novos.',
        'onde': '"passivo (o tempo todo)" = buff fixo do macaco; "habilidade: X" = só enquanto a habilidade X está ativa (a duração está em lifespan); "aplicado por um projétil (no alvo)" = o macaco joga o buff no alvo (poções do Alquimista: ver valores; lifespan = duração em s, e campos de quantos tiros quando existem).',
        'valores': 'Números como estão no jogo. Leitura dos mais comuns: multiplier no RangeSupport = alcance extra (0,1 = +10%); multiplier no RateSupport = recarga vezes esse número (0,85 = 15% mais rápido); pierce = perfuração a mais; increase = dano a mais; isGlobal = vale no mapa todo (senão, no alcance do macaco que dá o buff); filters = em quem vale (baseIds = só esses macacos; towerSets = só a categoria). isUnique / maxStackSize / mutatorId / buffLocsName = regras de acúmulo: buffs com o mesmo mutatorId não somam entre si (vale um só), e maxStackSize diz quantos somam quando é maior que 0. O jeito exato de acumular fica no código do jogo; essa leitura é a mais provável.',
        'alcance_do_macaco_por_montagem': 'Raio do macaco em cada montagem/nível (o raio dos buffs "no alcance do macaco").',
        'texto': 'Tradução automática dos tipos mais comuns. null = ver "valores".',
        'nao_esta_nos_arquivos': 'A ordem em que buffs são aplicados e se um buff de porcentagem soma ou multiplica com outro não estão nos arquivos (ficam no código).',
    }
    json.dump({'versao_jogo': V, 'como_ler': como, 'macacos': res}, open(out_path, 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'dados-buffs.json')
