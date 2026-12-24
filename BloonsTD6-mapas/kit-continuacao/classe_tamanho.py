"""Põe 'classe_tamanho' em cada macaco/herói do dados-gerais.json (e nas mudanças de upgrade).
O jogo não guarda essa classe nos arquivos (towerSize = 0 em todos os modelos); ela é calculada pelo tamanho no chão:
círculo raio <= 6 -> pequeno; raio 7 -> medio; raio 8 a 11 -> grande; retângulo (ou raio > 11) -> extra_grande."""
import json, sys
def classe(t):
    if t.get('formato') == 'retangulo': return 'extra_grande'
    r = t.get('raio', 0)
    return 'pequeno' if r <= 6 else 'medio' if r <= 7 else 'grande' if r <= 11 else 'extra_grande'
p = sys.argv[1] if len(sys.argv) > 1 else 'dados-gerais.json'
d = json.load(open(p, encoding='utf-8'))
for m in d['macacos_e_herois']:
    m['classe_tamanho'] = classe(m['tamanho_no_chao'])
    for u in m.get('muda_em_upgrades', []): u['classe_tamanho'] = classe(u['tamanho'])
d['como_ler']['classe_tamanho'] = ('Classe de tamanho usada pelas áreas com "so_tamanhos" no dados-mapas.json (small = pequeno, medium = medio, large = grande, XL = extra_grande). '
  'ATENÇÃO: o jogo não guarda essa classe nos arquivos (o campo towerSize vem 0 em todos os macacos), então ela foi calculada pelo tamanho no chão: '
  'raio até 6 = pequeno; raio 7 = medio; raio 8 a 11 = grande; formato retângulo = extra_grande. Isso bate com o que se sabe do jogo '
  '(ex.: as plataformas do Carrier Flagship e as áreas "small,medium" aceitam até o Bumerangue, raio 7), mas os limites exatos não vêm dos arquivos. '
  'Quando um upgrade muda o tamanho no chão (Heli, Templo do Super Macaco), a classe nova está em "muda_em_upgrades".')
json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print(Counter(m['classe_tamanho'] for m in d['macacos_e_herois']))
