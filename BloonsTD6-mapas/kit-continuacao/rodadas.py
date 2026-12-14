"""Parte 4: gera dados-rodadas.json a partir de Rounds/, Bloons/, IncomeSets/ e Mods/ (zips 1 e 2)."""
import json, os, sys
sys.path.insert(0, '/home/claude/r'); sys.path.insert(0, '/home/claude/w')
from rbe import IDX, children, cashself, ramp
from loc import pt

Z1 = '/home/claude/z1'; Z2 = '/home/claude/z2'
V = '58.2.12456'
FPS = 60.0

INC = json.load(open(f'{Z2}/IncomeSets/DefaultIncomeSet.json'))
def mult_dinheiro(r):
    for t in INC['thresholds']:
        if r <= t['threshold']: return t['multiplier']
    return INC['finalMultiplier']

def faixas_dinheiro():
    out = []; ini = 1
    for t in INC['thresholds']:
        out.append({'de': ini, 'ate': t['threshold'], 'multiplicador': t['multiplier']}); ini = t['threshold'] + 1
    out.append({'de': ini, 'ate': None, 'multiplicador': INC['finalMultiplier']})
    return out

def r81(r): return r >= 81

def rbe(bid, r):
    b = IDX[bid]; h = b['maxHealth']; ch = children(b)
    if r81(r):
        if b['isMoab']: h = h * ramp(r)
        if b['baseId'] == 'Ceramic': h = h * 6
        if not b['isMoab']: ch = ch[:1]
    return h + sum(rbe(c, r) for c in ch)

def dinheiro(bid, r):
    """Dinheiro cheio (antes do multiplicador da rodada)."""
    b = IDX[bid]; ch = children(b)
    if r81(r) and not b['isMoab'] and b['baseId'] != 'Ceramic': ch = ch[:1]
    if r81(r) and b['baseId'] == 'Ceramic': return dinheiro_normal(bid)
    return cashself(b) + sum(dinheiro(c, r) for c in ch)

def dinheiro_normal(bid):
    b = IDX[bid]; return cashself(b) + sum(dinheiro_normal(c) for c in children(b))

def xp_wiki(r):
    if r <= 20: return 20 * r + 20
    if r <= 50: return 40 * r - 380
    return 90 * r - 2880

def n(v):
    v = round(v, 4)
    return int(v) if v == int(v) else v

def props(b):
    p = []
    if b['isCamo']: p.append('Camo')
    if b['isGrow']: p.append('Regrow')
    if b['isFortified']: p.append('Fortified')
    return p

def rodada(rs, r):
    d = json.load(open(f'{Z1}/Rounds/{rs}/{r}.json'))
    gs = sorted(d['groups'], key=lambda g: (g['start'], g['end']))
    grupos = []; tot_rbe = 0; tot_cash = 0; tot_rbe_base = 0
    for g in gs:
        b = IDX[g['bloon']]; c = g['count']
        ini, fim = g['start'] / FPS, g['end'] / FPS
        grupos.append({'balao': b['baseId'], 'id_jogo': g['bloon'], 'nome_pt': pt(b['baseId']), 'propriedades': props(b),
                       'quantidade': c, 'inicio_s': n(ini), 'fim_s': n(fim),
                       'espaco_s': n((fim - ini) / (c - 1)) if c > 1 else None,
                       'rbe_cada': n(rbe(g['bloon'], r))})
        tot_rbe += c * rbe(g['bloon'], r); tot_rbe_base += c * rbe(g['bloon'], 0)
        tot_cash += c * dinheiro(g['bloon'], r)
    m = mult_dinheiro(r)
    o = {'rodada': r, 'grupos': grupos, 'duracao_s': n(max(g['end'] for g in gs) / FPS),
         'rbe': n(tot_rbe), 'dinheiro_estouros': n(tot_cash * m), 'multiplicador_dinheiro': m,
         'bonus_fim_de_rodada': 100 + r, 'xp_wiki': xp_wiki(r)}
    if r81(r):
        o['rbe_sem_regras_81'] = n(tot_rbe_base)
        o['vida_moab_x'] = n(ramp(r))
    return o

def conjunto(rs):
    rs_dir = f'{Z1}/Rounds/{rs}'
    nums = sorted(int(f[:-5]) for f in os.listdir(rs_dir))
    return [rodada(rs, r) for r in nums]

def mods(name):
    d = json.load(open(f'{Z2}/Mods/{name}.json'))
    out = []
    for m in d.get('mutatorMods') or []:
        t = m['$type'].split(',')[0].split('.')[-1]
        out.append(dict({'regra': t}, **{k: v for k, v in m.items() if k not in ('$type', 'name') and not isinstance(v, (dict, list))}))
    return out

COMO_LER = {
    'origem': f'Tirado dos arquivos do jogo (versão {V}): Rounds/DefaultRoundSet (normais) e Rounds/AlternateRoundSet (ABR), Bloons/ (vida, filhos e dinheiro de cada balão), IncomeSets/DefaultIncomeSet (dinheiro por estouro) e Mods/ (regras de cada dificuldade e modo).',
    'grupos': 'Cada grupo é uma fila de balões iguais. balao = nome base do jogo em inglês (Red, Blue, ..., Ceramic, Moab, Bfb, Zomg, Ddt, Bad). id_jogo = nome completo com propriedades (ex.: CeramicRegrowFortifiedCamo). propriedades = Camo, Regrow, Fortified. inicio_s / fim_s = segundo em que sai o primeiro e o último balão do grupo (contando do começo da rodada, em 1x). espaco_s = tempo entre um balão e o próximo (null quando é 1 balão só). O jogo guarda isso em frames (60 por segundo).',
    'duracao_s': 'Segundo em que o último balão da rodada sai. Não é o tempo até a rodada acabar (isso depende de estourar tudo).',
    'rbe': 'Vida total da rodada contando os filhos (RBE = quantos balões vermelhos equivalem). Já conta as regras da rodada 81+ (Supercerâmica, 1 filho por balão, vida dos MOABs subindo). rbe_cada = RBE de 1 balão do grupo naquela rodada.',
    'rbe_sem_regras_81': 'Só nas rodadas 81+: a mesma conta sem as regras da 81+ (pra comparar).',
    'dinheiro_estouros': 'Dinheiro de estourar tudo, já com o multiplicador_dinheiro da rodada, SEM bônus de fim de rodada, sem Conhecimento Símio, em Fácil/Médio/Difícil normais. Cada camada estourada vale $1 (DistributeCashModel cash 1) antes do multiplicador.',
    'bonus_fim_de_rodada': '100 + número da rodada (Mods: BonusCashPerRoundModModel baseCash 100, roundMultiple 1, igual em Fácil, Médio e Difícil).',
    'xp_wiki': 'XP da rodada NÃO está nos arquivos exportados (fica no código do jogo). Este valor é a fórmula do bloonswiki: 20r+20 até a 20; 40r-380 da 21 à 50; 90r-2880 da 51 em diante. Mapas Intermediários x1,1, Avançados x1,2, Experts x1,3. No Jogo Livre o XP cai (30% até a 100 e 10% depois, segundo o wiki).',
    'vida_moab_x': 'Só nas rodadas 81+: multiplicador da vida dos MOABs naquela rodada (usado no rbe).',
    'abr': 'ABR (Rodadas Alternativas de Balões) usa outra lista de rodadas (AlternateRoundSet, 140 rodadas). O modo ABR é do Difícil: começa na rodada 3 e termina na 80 (regras StartingRoundModModel 3 e EndRoundModModel 80 do Difícil). As rodadas 81 a 140 da lista ABR aparecem se continuar no Jogo Livre.',
    'conferencia_com_o_wiki': 'Ver o campo "conferencia" no fim do arquivo.',
}

def regras():
    easy = mods('Easy'); med = mods('Medium'); hard = mods('Hard')
    return {
        'dinheiro_por_estouro': {
            'faixas': faixas_dinheiro(),
            'fonte': 'IncomeSets/DefaultIncomeSet.json (thresholds: até a rodada X vale o multiplicador Y; depois da última faixa vale finalMultiplier)',
            'obs': 'O arquivo do jogo tem uma faixa 121-140 com x0,04 e só depois da 140 cai pra x0,02. Alguns wikis ainda dizem x0,02 desde a 121.'},
        'bonus_fim_de_rodada': {'formula': '100 + rodada', 'fonte': 'Mods Easy/Medium/Hard: BonusCashPerRoundModModel baseCash 100, roundMultiple 1'},
        'moab_rodada_40_facil': {'confirmado': True, 'multiplicador_vida': 0.6666667, 'vida': round(200 * 0.6666667, 2),
                                 'fonte': 'Mods/Easy.json: SetHealthForBloonModModel round 40, bloonId Moab, healthMultiplier 0.6666667 (2/3 da vida, ~133)'},
        'dificuldades': {
            'facil': {'rodadas': '1 a 40', 'regras': easy},
            'medio': {'rodadas': '1 a 60', 'regras': med},
            'dificil': {'rodadas': '3 a 80', 'regras': hard},
            'impoppable': {'rodadas': '6 a 100', 'regras': mods('Impoppable'), 'obs': 'Soma as regras do Difícil.'},
            'chimps': {'rodadas': '6 a 100', 'regras': mods('Clicks'), 'obs': 'Soma as regras do Difícil. A regra ChimpsModModel fica no código; pelo wiki, o CHIMPS tira renda extra (fazendas, vendas etc.), mas os estouros e o bônus de fim de rodada continuam.'}},
        'modos': {
            'reverso': {'mesmas_rodadas': True, 'regras': mods('Reverse'), 'obs': 'Usa as rodadas normais; só inverte o caminho (os balões entram pela saída).'},
            'abr': {'mesmas_rodadas': False, 'lista': 'AlternateRoundSet', 'regras': mods('AlternateBloonsRounds'), 'rodada_inicial': 3, 'rodada_final': 80},
            'apopalypse': {'mesmas_rodadas': False, 'regras': mods('Apopalypse'),
                           'obs': 'Não existe lista de rodadas do Apopalypse nos arquivos: as rodadas são geradas pelo código do jogo, sem pausa entre elas. O arquivo só diz que acaba na rodada 60 (Médio).'},
            'deflacao': {'mesmas_rodadas': True, 'regras': mods('Deflation'), 'obs': 'Rodadas normais da 31 à 60. ModifyAllCashModModel x0: nenhum dinheiro (nem estouro nem bônus); começa com $20.000.'},
            'meio_dinheiro': {'mesmas_rodadas': True, 'regras': mods('HalfCash'), 'obs': 'Rodadas normais (Difícil). Todo dinheiro x0,5 (estouros e bônus) e começa com metade do dinheiro.'},
            'vida_dupla_moab': {'mesmas_rodadas': True, 'regras': mods('DoubleMoabHealth'), 'obs': 'Vida dos MOABs x2.'}},
        'jogo_livre_e_81_mais': {
            'quando': 'As regras abaixo valem a partir da rodada 81 em qualquer modo que chegue lá (Impoppable e CHIMPS vão até a 100 com elas). O Jogo Livre começa depois da última rodada do modo (41 no Fácil, 61 no Médio, 81 no Difícil, 101 no Impoppable/CHIMPS).',
            'nos_arquivos': False,
            'obs': 'Essas regras NÃO estão nos arquivos exportados (ficam no código do jogo). Valores do wiki, mas conferidos pelo RBE e pelo dinheiro das rodadas 81 a 140, que bateram exatos com o bloonswiki usando estas regras.',
            'supercerâmica': 'Da 81 em diante a Cerâmica vira Supercerâmica: vida da camada x6 (60; Fortificada 120). Dá o mesmo dinheiro de uma Cerâmica normal ($95 cheio, antes do multiplicador).',
            'filhos': 'Da 81 em diante todo balão que não é MOAB solta só 1 filho (o primeiro da lista: Cerâmica→1 Arco-Íris, Arco-Íris→1 Zebra, Zebra→1 Preto, Roxo→1 Rosa...). MOABs continuam soltando todos. Esses balões (fora a Supercerâmica) dão menos dinheiro, porque têm menos camadas.',
            'vida_moab': [{'de': 81, 'ate': 100, 'por_rodada': '+2%', 'na_primeira': 1.02, 'na_ultima': 1.4},
                          {'de': 101, 'ate': 124, 'por_rodada': '+5%', 'na_primeira': 1.45, 'na_ultima': 2.6},
                          {'de': 125, 'ate': 150, 'por_rodada': '+15%', 'na_primeira': 2.75, 'na_ultima': 6.5},
                          {'de': 151, 'ate': 250, 'por_rodada': '+35%'}, {'de': 251, 'ate': 300, 'por_rodada': '+100%'},
                          {'de': 301, 'ate': 400, 'por_rodada': '+150%'}, {'de': 401, 'ate': 500, 'por_rodada': '+250%'},
                          {'de': 501, 'ate': None, 'por_rodada': '+500%'}],
            'vida_moab_obs': 'Vale pra cada camada MOAB (MOAB, BFB, ZOMG, DDT, BAD e os filhos MOAB). Não muda as vidas perdidas quando vaza. Conferido até a 140; acima disso é só do wiki.',
            'velocidade': 'Do wiki (não conferido): todos os balões +2% de velocidade por rodada a partir da 81, com saltos extras na 101 (+18%), 151 (+40%), 201 (+50%) e 252 (+48%). Some com o multiplicador da dificuldade.',
            'rodadas_141_mais': 'Da 141 em diante as rodadas são geradas pelo código (aleatórias por orçamento de RBE), fora algumas fixas. Não estão nos arquivos.'},
    }

def main(out):
    normais = conjunto('DefaultRoundSet'); abr = conjunto('AlternateRoundSet')
    outros = sorted(x for x in os.listdir(f'{Z1}/Rounds') if x not in ('DefaultRoundSet', 'AlternateRoundSet'))
    wiki = {40: (616, 381), 50: (3540, 2866), 63: (14413, 2663), 78: (26382, 4684), 80: (16656, 1220.2), 81: (44506, 5185),
            95: (80860, 3523), 98: (327456, 9455.8), 100: (67200, 1334.6), 120: (431808, 5032.8), 140: (645440, 1067.68)}
    conf = []
    for r, (wr, wc) in sorted(wiki.items()):
        x = normais[r - 1]
        conf.append({'rodada': r, 'rbe_nosso': x['rbe'], 'rbe_wiki': wr, 'dinheiro_nosso': x['dinheiro_estouros'], 'dinheiro_wiki': wc,
                     'bate': abs(x['rbe'] - wr) < 0.5 and abs(x['dinheiro_estouros'] - wc) < 0.01})
    json.dump({'versao_jogo': V, 'como_ler': COMO_LER, 'regras': regras(),
               'rodadas_normais': normais, 'rodadas_abr': {'rodada_inicial_do_modo': 3, 'rodada_final_do_modo': 80, 'rodadas': abr},
               'outras_listas_nos_arquivos': {'lista': outros, 'obs': 'Listas de missões, Rogue, Fronteira etc. Não foram extraídas.'},
               'conferencia': {'fonte': 'bloonswiki.com, página "Rounds (BTD6)" (colunas Base RBE e Base cash)', 'rodadas': conf}},
              open(out, 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'dados-rodadas.json')
