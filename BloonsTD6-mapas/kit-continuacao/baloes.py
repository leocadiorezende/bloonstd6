"""dados-baloes.json: ficha de cada balão (Bloons/ do zip 1)."""
import json, glob, sys
sys.path.insert(0, '/home/claude/r'); sys.path.insert(0, '/home/claude/w')
from rbe import IDX, children, cashself, rbe as rbe_fn
from loc import pt
def T(x): return x.get('$type', '').split(',')[0].split('.')[-1]
def num(v):
    if isinstance(v, float):
        v = round(v, 4)
        if v == int(v): return int(v)
    return v
BITS = [(1, 'chumbo'), (2, 'preto'), (4, 'branco'), (8, 'roxo'), (16, 'congelado'), (64, 'vidro')]
out = []
for bid, d in sorted(IDX.items()):
    if d.get('isBoss') or d.get('isBossSegment'): continue
    grow = next((b for b in d['behaviors'] if T(b) == 'GrowModel'), None)
    o = {'id': bid, 'base': d['baseId'], 'nome_pt': pt(d['baseId']), 'vida_da_camada': num(d['maxHealth']), 'velocidade': num(d['speed']),
         'velocidade_x_vermelho': num(d['speed'] / 25), 'raio': num(d['radius']), 'camo': bool(d.get('isCamo')), 'regrow': bool(d.get('isGrow')),
         'fortificado': bool(d.get('isFortified')), 'moab': bool(d.get('isMoab')), 'propriedades': [n for b, n in BITS if d.get('bloonProperties', 0) & b],
         'tags': d.get('tags'), 'filhos': children(d), 'leakDamage_do_arquivo': num(d.get('leakDamage')),
         'rbe': num(rbe_fn(bid, 0)), 'dinheiro_cheio': None}
    try:
        from rbe import cash; o['dinheiro_cheio'] = cash(bid)
    except Exception: pass
    if grow: o['regenera'] = {'a_cada_s': num(grow.get('rate')), 'vira': grow.get('growToId') or None}
    imm = [T(b).replace('Model', '') for b in d['behaviors'] if 'Immun' in T(b)]
    if imm: o['imunidades'] = imm
    if d.get('isImmuneToSlow'): o['imune_a_lentidao'] = True
    out.append(o)
como = {
 'origem': 'Bloons/ do zip 1 (versão 58.2.12456). Um item por variação (ex.: Ceramic, CeramicFortified, CeramicRegrowCamo). Chefões ficam no dados-chefoes.json.',
 'vida_da_camada': 'Vida só dessa camada (Cerâmica 10, Cerâmica Fortificada 20, Chumbo Fortificado 4, MOAB 200...). rbe = vida total contando os filhos, SEM as regras da 81+.',
 'velocidade': 'Unidades do mapa por segundo em 1x, sem multiplicador de dificuldade (vermelho = 25).',
 'regenera': 'Balões Regrow: a_cada_s = segundos pra recuperar uma camada (GrowModel rate = 3 s em todos), vira = em qual balão ele volta a crescer.',
 'leakDamage_do_arquivo': 'Valor leakDamage do arquivo (vida dessa camada). Quantas vidas o jogo tira quando o balão vaza (pelo wiki, o RBE do balão inteiro) fica no código.',
 'dinheiro_cheio': 'Dinheiro de estourar tudo, antes do multiplicador da rodada (dados-rodadas.json).',
 'supercerâmica_e_81_mais': 'Não está nos arquivos (fica no código): Supercerâmica = vida da camada x6 (60; Fortificada 120) e solta só 1 filho, dando o mesmo dinheiro; da 81 em diante todo balão que não é MOAB solta só 1 filho; vida dos MOABs +2%/rodada (81-100), +5% (101-124), +15% (125-150) etc. Tudo conferido pelo RBE no dados-rodadas.json (campo regras.jogo_livre_e_81_mais).',
 'velocidade_81_mais': 'Não está nos arquivos. Pelo wiki: +2% por rodada a partir da 81, com saltos na 101, 151, 201 e 252 (ver dados-rodadas.json).',
}
json.dump({'versao_jogo': '58.2.12456', 'como_ler': como, 'baloes': out}, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
print(len(out))
