"""Gera dados-regras-modos.json: regras de cada modo/dificuldade que estão nos arquivos do jogo
(Mods/, IncomeSets/, Knowledge/, Towers/, Bloons/, Maps/, textTable.json) e o que fica no código.

Uso (dentro de /home/claude/m):  python3 regras_modos.py dados-regras-modos.json
Precisa de Z1 = /home/claude/z1 (arquivo 1.zip) e Z2 = /home/claude/z2 (arquivo 2.zip).
"""
import json, glob, os, sys, collections

Z1 = '/home/claude/z1'
Z2 = '/home/claude/z2'
V = '58.2.12456'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'dados-regras-modos.json'

TXT = json.load(open(f'{Z2}/textTable.json'))
def tx(k):
    v = TXT.get(k)
    return v.replace('\n', ' | ') if isinstance(v, str) else None

def T(o):
    return o.get('$type', '').split(',')[0].split('.')[-1]

def mod(nome):
    d = json.load(open(f'{Z2}/Mods/{nome}.json'))
    out = []
    for m in d['mutatorMods']:
        v = {k: x for k, x in m.items() if k not in ('$type', 'name')}
        out.append({'tipo': T(m), 'valores': v, 'o_que_faz': LEITURA.get(T(m), 'fica no código (o arquivo só tem o nome do modificador)')(v) if callable(LEITURA.get(T(m))) else LEITURA.get(T(m), 'fica no código (o arquivo só tem o nome do modificador)')})
    return out

CAT = {1: 'primario', 2: 'militar', 4: 'magico', 8: 'suporte'}
LEITURA = {
    'StartingCashModModel': lambda v: (f"dinheiro inicial = {v['changeBase']:g}" if v['multiplier'] == 0 else f"dinheiro inicial x{v['multiplier']:g}") + (f" + {v['addition']:g}" if v['addition'] else ''),
    'StartingHealthModModel': lambda v: f"vidas iniciais = {v['addition']:g}",
    'MaxHealthModModel': lambda v: f"vidas máximas fixas em {v['set']:g}",
    'SellMultiplierModModel': lambda v: f"vender devolve {v['addition']:g} do que gastou" if v['addition'] else 'vender devolve 0',
    'GlobalCostModModel': lambda v: f"preço de tudo x{v['multiplier']:g} (um multiplicador só, global; não existe um separado pra herói)",
    'GlobalSpeedModModel': lambda v: f"velocidade dos balões x{v['multiplier']:g}",
    'BonusCashPerRoundModModel': lambda v: f"bônus de fim de rodada = {v['baseCash']:g} + {v['roundMultiple']:g} x número da rodada",
    'StartingRoundModModel': lambda v: f"começa na rodada {v['round']}",
    'EndRoundModModel': lambda v: f"vence na rodada {v['round']}",
    'MonkeyMoneyModModel': lambda v: f"Dinheiro de Macaco da vitória: base {v['changeBase']:g}, x{v['multiplier']:g}",
    'SetHealthForBloonModModel': lambda v: f"{v['bloonId']} da rodada {v['round']} com vida x{v['healthMultiplier']:.4g}",
    'LockTowerModModel': lambda v: f"bloqueia {v['towerToLock']}",
    'LockTowerSetModModel': lambda v: f"bloqueia categoria {CAT.get(v['towerSetToLock'], v['towerSetToLock'])}",
    'ModifyAllCashModModel': lambda v: f"todo dinheiro ganho x{v['multiplier']:g}",
    'DisableSellTowerModModel': 'não pode vender',
    'DisableContinueModModel': 'não pode continuar depois de perder',
    'DisableMonkeyKnowledgeModModel': 'Conhecimento Símio desligado',
    'ChimpsModModel': 'marcador do CHIMPS, sem nenhum número; o que ele desliga fica no código',
    'ImpoppableModel': 'marcador do Inestourável, sem nenhum número; o que ele faz fica no código',
    'DeflationModel': 'marcador do Esvaziamento, sem nenhum número; o que ele faz fica no código',
    'ReverseModel': 'balões andam do fim pro começo da pista (como fica no código)',
    'RemoveManaShieldModModel': 'tira o Escudo de Mana (Conhecimento Símio ManaShield)',
    'BloonHealthModel': lambda v: f"vida dos balões com a tag {v['bloonTag']} x{v['healthMod']:g}",
    'RoundSetModModel': lambda v: f"usa as rodadas {v['roundsetName']}",
}

# ---------- modos (mesma composição do gerais.py) ----------
MODOS = [
    ('facil', 'padrao', ['Easy']), ('facil', 'so_primarios', ['Easy', 'PrimaryOnly']), ('facil', 'deflacao', ['Easy', 'Deflation']),
    ('medio', 'padrao', ['Medium']), ('medio', 'so_militares', ['Medium', 'MilitaryOnly']), ('medio', 'apopalypse', ['Medium', 'Apopalypse']), ('medio', 'reverso', ['Medium', 'Reverse']),
    ('dificil', 'padrao', ['Hard']), ('dificil', 'so_magicos', ['Hard', 'MagicOnly']), ('dificil', 'moab_vida_dobrada', ['Hard', 'DoubleMoabHealth']),
    ('dificil', 'meio_dinheiro', ['Hard', 'HalfCash']), ('dificil', 'abr', ['Hard', 'AlternateBloonsRounds']),
    ('dificil', 'impoppable', ['Hard', 'Impoppable']), ('dificil', 'chimps', ['Hard', 'Clicks']),
]
NOME_TXT = {'padrao': 'Mode Standard', 'so_primarios': 'Mode PrimaryOnly', 'deflacao': 'Mode Deflation', 'so_militares': 'Mode MilitaryOnly',
            'apopalypse': 'Mode Apopalypse', 'reverso': 'Mode Reverse', 'so_magicos': 'Mode MagicOnly', 'moab_vida_dobrada': 'Mode DoubleMoabHealth',
            'meio_dinheiro': 'Mode HalfCash', 'abr': 'Mode AlternateBloonsRounds', 'impoppable': 'Impoppable', 'chimps': 'Mode Clicks'}
DESC_TXT = {'deflacao': 'et_deflationdescription', 'apopalypse': 'et_apopalypsedescription', 'meio_dinheiro': 'et_halfcashdescription',
            'impoppable': 'Impoppable Description', 'chimps': 'et_clicksdescription'}
DIF_TXT = {'facil': 'Easy Description', 'medio': 'Medium Description', 'dificil': 'Hard Description'}

def tipos(arqs):
    d = {}
    for a in arqs:
        for m in json.load(open(f'{Z2}/Mods/{a}.json'))['mutatorMods']:
            d.setdefault(T(m), []).append(m)
    return d

ARQ = lambda a: f'arquivo (Mods/{a})'
COD = 'fica no código'

def regras_do_modo(dif, modo, arqs):
    t = tipos(arqs)
    quem = lambda tipo: next(a for a in arqs if any(T(m) == tipo for m in json.load(open(f'{Z2}/Mods/{a}.json'))['mutatorMods']))
    r = {}
    # Conhecimento Símio
    if 'DisableMonkeyKnowledgeModModel' in t:
        r['conhecimento_simio'] = {'ligado': False, 'fonte': ARQ('Clicks') + ': DisableMonkeyKnowledgeModModel'}
    else:
        r['conhecimento_simio'] = {'ligado': True, 'fonte': 'nenhum arquivo do modo desliga'}
    if 'RemoveManaShieldModModel' in t:
        r['conhecimento_simio']['obs'] = 'Escudo de Mana desligado (RemoveManaShieldModModel); o resto do Conhecimento vale.'
    # poderes
    if modo == 'chimps':
        r['poderes'] = {'ligado': False, 'fonte': f'texto do jogo (et_clicksdescription: "{tx("et_clicksdescription")}"); nenhum arquivo tem um modificador que desliga poderes, então o mecanismo fica no código (ChimpsModModel)'}
    else:
        r['poderes'] = {'ligado': True, 'fonte': 'nenhum arquivo do modo desliga poderes'}
    # vender
    if 'DisableSellTowerModModel' in t:
        r['vender'] = {'ligado': False, 'devolve': 0, 'fonte': ARQ('Clicks') + ': DisableSellTowerModModel + SellMultiplierModModel 0'}
    else:
        sm = t.get('SellMultiplierModModel')
        r['vender'] = {'ligado': True, 'devolve': sm[-1]['addition'] if sm else None, 'fonte': ARQ(arqs[0]) + ': SellMultiplierModModel'}
    # continuar
    if 'DisableContinueModModel' in t:
        r['continuar'] = {'ligado': False, 'fonte': ARQ(quem('DisableContinueModModel')) + ': DisableContinueModModel'}
    else:
        r['continuar'] = {'ligado': True, 'fonte': 'nenhum arquivo do modo desliga'}
        if modo == 'meio_dinheiro':
            r['continuar']['obs'] = 'texto do jogo (et_halfcashdescription): o Continuar também cai pela metade'
    # dinheiro: multiplicador geral
    mult = 1.0
    for m in t.get('ModifyAllCashModModel', []): mult *= m['multiplier']
    bonus = t.get('BonusCashPerRoundModModel')
    b_txt = f"{bonus[-1]['baseCash']:g} + rodada" if bonus else None
    if mult == 0:
        r['bonus_fim_de_rodada'] = {'valor': 0, 'fonte': ARQ(quem('ModifyAllCashModModel')) + ': ModifyAllCashModModel x0 (todo dinheiro ganho x0)'}
        r['dinheiro_de_estouro'] = {'multiplicador': 0, 'fonte': r['bonus_fim_de_rodada']['fonte']}
        r['renda_fazenda_e_vila'] = {'multiplicador': 0, 'fonte': r['bonus_fim_de_rodada']['fonte'] + '; e a Fazenda está bloqueada (LockTowerModModel BananaFarm)'}
    elif mult != 1:
        r['bonus_fim_de_rodada'] = {'valor': f'({b_txt}) x {mult:g}', 'fonte': ARQ(quem('ModifyAllCashModModel')) + f': ModifyAllCashModModel x{mult:g}; o texto do jogo confirma que vale pro dinheiro de fim de rodada'}
        r['dinheiro_de_estouro'] = {'multiplicador': mult, 'fonte': ARQ(quem('ModifyAllCashModModel')) + f': ModifyAllCashModModel x{mult:g}'}
        r['renda_fazenda_e_vila'] = {'multiplicador': mult, 'fonte': f'ModifyAllCashModModel x{mult:g}; texto do jogo (et_halfcashdescription): "{tx("et_halfcashdescription")}"'}
    elif modo == 'chimps':
        r['bonus_fim_de_rodada'] = {'valor': COD, 'fonte': 'O arquivo Clicks NÃO tem regra de bônus (então, somando só os arquivos, ficaria o do Difícil: 100 + rodada, que é o que o dados-gerais.json mostra). Mas o texto do jogo diz "sem renda" no CHIMPS; o que o ChimpsModModel desliga fica no código. Não use o "100 + rodada" do dados-gerais.json pro CHIMPS sem conferir no jogo.'}
        r['dinheiro_de_estouro'] = {'multiplicador': 1, 'fonte': 'nenhum arquivo muda: estourar balão dá dinheiro normal (tabela dinheiro_por_estouro)'}
        r['renda_fazenda_e_vila'] = {'multiplicador': COD, 'fonte': 'Fazenda bloqueada no arquivo (Clicks: LockTowerModModel BananaFarm). As outras fontes de renda (Vila, Bucaneiro, Engenheiro, Benjamin, Druida etc., lista em fontes_de_renda): o arquivo não diz; o texto do jogo diz "sem renda" e o resto fica no código.'}
    else:
        r['bonus_fim_de_rodada'] = {'valor': b_txt, 'fonte': ARQ(arqs[0]) + ': BonusCashPerRoundModModel'}
        r['dinheiro_de_estouro'] = {'multiplicador': 1, 'fonte': 'nenhum arquivo do modo muda'}
        r['renda_fazenda_e_vila'] = {'multiplicador': 1, 'fonte': 'nenhum arquivo do modo muda'}
    if 'LockTowerModModel' in t:
        r['bloqueados'] = [m['towerToLock'] for m in t['LockTowerModModel']]
    if 'LockTowerSetModModel' in t:
        r['categorias_bloqueadas'] = [CAT.get(m['towerSetToLock']) for m in t['LockTowerSetModModel']]
    # preço
    pm = 1.0
    for m in t.get('GlobalCostModModel', []): pm *= m['multiplier']
    r['multiplicador_preco'] = {'valor': round(pm, 6), 'fonte': ' x '.join(f"{a}: GlobalCostModModel {m['multiplier']:g}" for a in arqs for m in json.load(open(f'{Z2}/Mods/{a}.json'))['mutatorMods'] if T(m) == 'GlobalCostModModel') or 'nenhum arquivo muda (x1)'}
    if modo == 'chimps':
        r['multiplicador_preco']['obs'] = 'O arquivo Clicks não tem GlobalCostModModel; somando Hard + Clicks dá 1,08 (é o que o dados-gerais.json mostra). Se o jogo usa no CHIMPS o preço do Inestourável (1,08 x 1,12), isso fica no código: conferir num print do jogo.'
    return r

modos_out = []
for dif, modo, arqs in MODOS:
    modos_out.append({
        'dificuldade': dif, 'modo': modo,
        'nome_pt': tx(NOME_TXT[modo]), 'arquivos_do_jogo_usados': arqs,
        'texto_do_jogo': {'dificuldade': tx(DIF_TXT[dif]), 'modo': tx(DESC_TXT[modo]) if modo in DESC_TXT else None},
        'regras': regras_do_modo(dif, modo, arqs),
        'modificadores': {a: mod(a) for a in arqs},
    })

# ---------- dinheiro por estouro ----------
def faixas(nome):
    d = json.load(open(f'{Z2}/IncomeSets/{nome}.json'))
    out, ini = [], 1
    for t in d['thresholds']:
        out.append({'de': ini, 'ate': t['threshold'], 'multiplicador': t['multiplier']}); ini = t['threshold'] + 1
    out.append({'de': ini, 'ate': None, 'multiplicador': d['finalMultiplier']})
    return out

estouro = {
    'regra': 'Cada camada estourada vale $1 (DistributeCashModel cash 1 nos arquivos dos balões) x o multiplicador da faixa da rodada. Depois disso ainda entram o multiplicador do modo (Metade do Dinheiro x0,5, Esvaziamento x0) e o Dinheiro Dobrado.',
    'fonte': 'IncomeSets/DefaultIncomeSet.json (threshold = até qual rodada vale; depois da última vale finalMultiplier). Mesma leitura do rodadas.py.',
    'faixas_modos_normais': faixas('DefaultIncomeSet'),
    'obs': 'O pedido falava em "depois da 50 e depois da 85": pelo arquivo são 6 cortes (50, 60, 85, 100, 120, 140). Nenhum arquivo de modo troca o IncomeSet, então vale igual em todos os modos da lista (inclusive CHIMPS e ABR). Os chefões em si dão $0 por camada (DistributeCashModel cash 0 nos arquivos dos chefões).',
    'outros_conjuntos_nos_arquivos': {n.replace('IncomeSet', ''): faixas(n) for n in ['AcceleratedIncomeSet', 'EnduranceIncomeSet', 'MOABMadnessIncomeSet', 'FrontierIncomeSet', 'FrontierReducedIncomeSet', 'RogueIncomeSet']},
    'outros_conjuntos_obs': 'Existem nos arquivos mas não são usados pelos modos da lista. Qual modo/evento usa cada um fica no código (os nomes sugerem: rodadas aceleradas, resistência, Loucura MOAB, Fronteira e Rogue Legends).',
}

# ---------- fontes de renda (pro Dinheiro Dobrado e pro CHIMPS) ----------
W = {'CashModel', 'PerRoundCashBonusTowerModel', 'BankModel', 'CashIncreaseModel', 'GiveCashOnPopModel', 'CashPerTowerInRangeModel',
     'BananaCashIncreaseSupportModel', 'MonkeyCityIncomeSupportModel', 'ScrapToCashModel'}
fr = collections.defaultdict(lambda: collections.defaultdict(lambda: {'arquivos': set(), 'campo_dobra': set()}))
def walk(o, f, tw):
    if isinstance(o, dict):
        t = T(o)
        if t in W:
            e = fr[tw][t]; e['arquivos'].add(os.path.basename(f)[:-5])
            if 'isDoubleable' in o: e['campo_dobra'].add(('isDoubleable', o['isDoubleable']))
            if 'allowDoubleCash' in o: e['campo_dobra'].add(('allowDoubleCash', o['allowDoubleCash']))
        for v in o.values(): walk(v, f, tw)
    elif isinstance(o, list):
        for v in o: walk(v, f, tw)
for d in sorted(os.listdir(f'{Z1}/Towers')):
    for f in sorted(glob.glob(f'{Z1}/Towers/{d}/*.json')):
        walk(json.load(open(f)), f, d)
for f in sorted(glob.glob(f'{Z1}/Powers/*.json')):
    walk(json.load(open(f)), f, 'Poder ' + os.path.basename(f)[:-5])
fontes = []
for tw in sorted(fr):
    for t, e in sorted(fr[tw].items()):
        cd = sorted(e['campo_dobra'])
        fontes.append({'torre': tw, 'modelo': t, 'qtd_arquivos': len(e['arquivos']), 'primeiro_arquivo': sorted(e['arquivos'])[0],
                       'campo_dinheiro_dobrado': {k: v for k, v in cd} if cd else None})

# ---------- Conhecimento que mexe com dinheiro, vidas e XP ----------
KW = {'StartingCashModModel', 'StartingShieldModModel', 'LivesModModel', 'CashPerRoundModModel', 'CashIncreaseModModel', 'CashModModel',
      'HeroXPBonusModModel', 'HeroXpInjectionModModel', 'HeroCostToLevelModModel', 'MonkeyMoneyModModel', 'ImfLoanModModel',
      'BankModModel', 'BankDepositsModModel', 'HealthyBananasModModel', 'FreeTowerModModel'}
conh = []
def kwalk(o, f):
    if isinstance(o, dict):
        if T(o) in KW:
            nome = os.path.basename(f)[:-5]
            conh.append({'id': nome, 'nome_pt': tx(nome), 'arvore': f.split('/')[-2], 'modelo': T(o),
                         'valores': {k: v for k, v in o.items() if not isinstance(v, (dict, list)) and k not in ('$type', 'name')},
                         'descricao_jogo': tx(nome + ' Description')})
        for v in o.values(): kwalk(v, f)
    elif isinstance(o, list):
        for v in o: kwalk(v, f)
for f in sorted(glob.glob(f'{Z2}/Knowledge/**/*.json', recursive=True)):
    kwalk(json.load(open(f)), f)

# ---------- dificuldade dos mapas (pro XP) ----------
DIFM = {0: 'Iniciante', 1: 'Intermediario', 2: 'Avancado', 3: 'Expert'}
mapas_dif = collections.Counter()
for f in glob.glob(f'{Z2}/Maps/*/*.json'):
    mapas_dif[DIFM.get(json.load(open(f)).get('difficulty'), '?')] += 1

dados = {
    'versao_jogo': V,
    'como_ler': {
        'origem': f'Tirado dos arquivos do jogo (versão {V}, exportação do Mod Helper): Mods/ (regras de cada dificuldade e modo), IncomeSets/ (dinheiro por estouro), Towers/ e Powers/ (fontes de renda), Knowledge/, Maps/ e textTable.json (textos do jogo em PT). Gerado pelo kit-continuacao/regras_modos.py.',
        'como_o_modo_e_montado': 'Cada modo = arquivo da dificuldade + arquivo do modo (lista em arquivos_do_jogo_usados), igual ao dados-gerais.json. Inestourável e CHIMPS somam as regras do Difícil.',
        'fonte': '"arquivo (Mods/X)" = o número está no arquivo do jogo. "texto do jogo" = frase oficial do jogo (textTable.json), que diz O QUE acontece mas não traz número. "fica no código" = não está nos arquivos: o jogo faz isso no programa (ex.: ChimpsModModel, ImpoppableModel e DeflationModel são só marcadores, sem nenhum número). "wiki" = não está nos arquivos; veio do bloonswiki e está marcado como tal.',
        'modificadores': 'Lista crua de cada arquivo de modo, com o_que_faz em português. É a base de tudo; as "regras" de cada modo são um resumo disso.',
        'cuidado_chimps': 'O dados-gerais.json soma só os arquivos e por isso mostra no CHIMPS bônus "100 + rodada" e preço x1,08. O arquivo Clicks não tem regra de preço nem de bônus: o que o CHIMPS desliga além disso fica no código (ChimpsModModel). Ver regras do chimps aqui.',
    },
    'modos': modos_out,
    'dinheiro_por_estouro': estouro,
    'dinheiro_dobrado': {
        'nos_arquivos': {
            'texto_do_jogo': {'btd6_doublecashmode Description': tx('btd6_doublecashmode Description'), 'NoDoubleCash': tx('NoDoubleCash'),
                              'NoDoubleCashDescription': tx('NoDoubleCashDescription'), 'DoubleCashDisabled': tx('DoubleCashDisabled'),
                              'CoopDoubleCash': tx('CoopDoubleCash')},
            'regra_de_desafio': 'Existe a regra de desafio "Sem Dinheiro Dobrado" (NoDoubleCash): o Desafio do Dia/Avançado pode desligar o Dinheiro Dobrado. Quais desafios usam vem do servidor, não dos arquivos.',
            'campo_por_fonte': 'Cada fonte de renda tem um campo próprio: CashModel.isDoubleable e GiveCashOnPopModel/CashIncreaseModel.allowDoubleCash (lista em fontes_de_renda). Fazendas, Vila (005), Heli (04x/05x) e Atirador (04x/05x) têm isDoubleable=false; Engenheiro (armadilha), Obyn e Fazendeiro Pro têm true; Alquimista, Pistoleiro, Bucaneiro 05x, Vila e Supermacaco 4xx têm allowDoubleCash=true. O que o jogo faz com esse campo fica no código: o nome sugere "pode ser dobrado", mas o wiki diz que a Fazenda dobra com Dinheiro Dobrado, então NÃO dá pra concluir só pelo campo.',
            'modos': 'Nenhum arquivo de modo fala de Dinheiro Dobrado. Em quais modos ele fica desligado e se dobra o dinheiro inicial fica no código.',
        },
        'wiki': {
            'fonte': 'bloonswiki.com, página "Double Cash Mode (BTD6)" (não está nos arquivos)',
            'dobra': 'dinheiro inicial ($1.300 nos modos com $650; $40.000 no Esvaziamento), dinheiro por estouro (x2 sobre a faixa da rodada), dinheiro de completar rodada e renda de torres (Fazenda com todas as melhorias).',
            'desligado_em': 'CHIMPS, Corridas, Território Disputado, Evento de Chefão ranqueado, Desafio de Chefão no modo Batalha, Boss Rush, Legends e qualquer desafio com a regra "Sem Dinheiro Dobrado".',
            'metade_do_dinheiro': 'Com Dinheiro Dobrado, o Metade do Dinheiro vira praticamente um Difícil normal.',
            'cooperativo': 'Dobra depois de dividir o dinheiro, só pra quem tem o Dinheiro Dobrado.',
        },
    },
    'fontes_de_renda': {'como_ler': 'Torres e poderes que geram dinheiro, por modelo. primeiro_arquivo = primeiro upgrade (nome do arquivo, ex.: MonkeyVillage-003 = 0-0-3) que tem o modelo. campo_dinheiro_dobrado = valor do campo isDoubleable/allowDoubleCash (ver dinheiro_dobrado).', 'lista': fontes},
    'heroi': {
        'preco': 'Nos arquivos só existe um multiplicador de preço por modo (GlobalCostModModel), que vale pra tudo; não existe um separado pra herói. O dados-gerais.json já aplica o mesmo multiplicador nos heróis (ex.: Quincy 540 no Médio).',
        'xp_por_modo': 'Nenhum arquivo de modo (Mods/) tem regra de XP. Não está nos arquivos.',
        'xp_por_mapa': {'nos_arquivos': 'Os mapas só têm a dificuldade (Maps/*: difficulty 0 a 3 = Iniciante, Intermediário, Avançado, Expert). O multiplicador de XP por dificuldade do mapa não está nos arquivos.', 'mapas_por_dificuldade': dict(mapas_dif), 'wiki': 'x1 Iniciante, x1,1 Intermediário, x1,2 Avançado, x1,3 Expert (mesmo valor do dados-respostas-chimps.json).'},
        'xp_por_rodada': 'Não está nos arquivos (fórmula do wiki no dados-respostas-chimps.json e no campo xp_wiki do dados-rodadas.json).',
        'conhecimento': 'XP e preço de nível de herói mudam com Conhecimento Símio (ver conhecimento_que_mexe_em_dinheiro_vidas_xp: MonkeysTogetherStrong, EmpoweredHeroes, Scholarships). No CHIMPS o Conhecimento fica desligado.',
    },
    'conhecimento_que_mexe_em_dinheiro_vidas_xp': {'como_ler': 'Conhecimento Símio que mexe com dinheiro, vidas, bancos e XP. Desligado no CHIMPS (DisableMonkeyKnowledgeModModel). O Escudo de Mana (ManaShield) é tirado no Inestourável (RemoveManaShieldModModel).', 'lista': conh},
    'desafio_do_dia': {
        'como_juntam_as_regras': 'Fica no código / servidor. Os desafios vêm do servidor da Ninja Kiwi e não estão nos arquivos exportados. O editor de desafios escolhe Dificuldade e Modo de jogo (EditorDifficulty, EditorGameMode) e depois os valores da tela; o mais provável é que o modo escolhido traga os arquivos dele (ex.: Esvaziamento = ModifyAllCashModModel x0, não ganha dinheiro nenhum, só o inicial) e os valores da tela substituam os do modo, mas essa ordem não está nos arquivos.',
        'regras_da_tela_no_jogo': {k: tx(k) for k in ['EditorStartingCash', 'EditorStartingLives', 'EditorMaxLives', 'EditorStartRound', 'EditorEndRound', 'EditorMonkeysExcluded', 'EditorMaxMonkeys', 'EditorBloonSpeed', 'EditorMoabSpeed', 'EditorCeramicHealth', 'EditorMoabHealth', 'EditorRegrowSpeed', 'EditorPowers', 'EditorSelling', 'EditorMonkeyKnowledge', 'EditorContinues', 'EditorAllCamo', 'EditorAllRegrow', 'EditorAbilityCooldown', 'EditorRemovableCost', 'NoDoubleCash', 'No Insta Reward']},
        'sem_recompensa_na_rodada_100': f'É a regra "{tx("No Insta Reward")}" (chave No Insta Reward). Pelo nome interno, é sobre a recompensa de Macaco Insta ao vencer a rodada 100, NÃO sobre o bônus de fim de rodada. Nada nos arquivos mostra ela mudando o bônus de fim de rodada.',
        'esvaziamento': 'Esvaziamento = Deflation.json: ModifyAllCashModModel x0 (nenhum dinheiro: estouro, bônus e renda), Fazenda bloqueada, começa com 20000 na rodada 31 e vai até a 60, sem continuar. Texto do jogo: "' + (tx('et_deflationdescription') or '') + '"',
    },
    'evento_de_chefao': {
        'texto_do_jogo': tx('BossInfoPanelDescription'),
        'nos_arquivos': 'Não tem arquivo de Mods pro evento de chefão: as regras de dinheiro, bônus e Dinheiro Dobrado do evento ficam no código/servidor. Os chefões dão $0 por camada (DistributeCashModel cash 0). O resto (vida, rodadas, habilidades) está no dados-chefoes.json.',
        'regras_que_o_texto_diz': ['começa quando aperta Jogar', 'chefão não pode ser desacelerado', 'não tem pausa entre rodadas com chefão na tela', '5 níveis; vencer o Normal libera o Elite', 'perde se não derrotar um nível em 20 rodadas'],
        'wiki': 'Dinheiro Dobrado desligado no evento ranqueado (bloonswiki, página "Double Cash Mode (BTD6)").',
    },
    'outras_regras': [
        'Velocidade dos balões por dificuldade (GlobalSpeedModModel): Fácil x1 (sem modificador), Médio x1,1, Difícil x1,25 (Inestourável e CHIMPS somam o Difícil).',
        'Fácil: MOAB da rodada 40 com vida x0,6667 (SetHealthForBloonModModel).',
        'Vidas: Fácil 200, Médio 150, Difícil 100; Inestourável e CHIMPS: vidas máximas fixas em 1 (MaxHealthModModel set 1).',
        'Dinheiro de Macaco da vitória (MonkeyMoneyModModel): Fácil base 75, Médio 125, Difícil 200, Inestourável e CHIMPS x1,5 (base 0 no arquivo do modo; o que soma com a do Difícil fica no código).',
        'Estouralipse (Apopalypse.json): o arquivo só muda a rodada final (60). As rodadas sem pausa ficam no código. Texto do jogo: "' + (tx('et_apopalypsedescription') or '') + '"',
        'Reverso: ReverseModel (marcador, sem número).',
        'MOABs de Vida em Dobro: BloonHealthModel healthMod 2 na tag Moabs (MOAB, BFB, ZOMG, DDT, BAD).',
        'Rodadas Alternativas: RoundSetModModel AlternateRoundSet (dados-rodadas.json, parte ABR).',
        'Inestourável: ImpoppableModel é só marcador; o texto do jogo diz que "algumas regras livres e dificuldades se aplicarão nas últimas rodadas" (et_impoppabledescription), mas quais são fica no código.',
        'Cooperativo: dinheiro inicial muda pelo número de jogadores (CoopStandardCash2/3/4 = 1100/1500/1800; CoopDeflationCash2/3/4 = 24000/25500/28000). Texto do jogo: "' + (tx('CoopTriggerText') or '') + '"',
        'Sandbox: dinheiro 9999999 e vidas 999999.',
    ],
}

json.dump(dados, open(OUT, 'w'), ensure_ascii=False, indent=1)
print('ok', OUT, len(modos_out), 'modos,', len(fontes), 'fontes de renda,', len(conh), 'conhecimentos')
