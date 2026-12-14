import json, sys
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)
from loc import table
E = table('English')
t = json.load(open('/home/claude/z1/Towers/Sheriff/Sheriff.json'))
equip = []
for k in ('Damage', 'Range', 'Morale'):
    for n in (1, 2, 3):
        key = f'Sheriff{k}{n}'
        equip.append({'id': key, 'nome': {'pt': pt(key), 'en': en(key)}, 'efeito': {'pt': pt(key + 'Desc'), 'en': en(key + 'Desc')}})
textos = {k: {'pt': pt(k), 'en': E[k]} for k in E if 'Sheriff' in k and not k.startswith('SheriffDamage') and not k.startswith('SheriffRange') and not k.startswith('SheriffMorale')}
out = {'versao_jogo': V,
 'como_ler': {
  'resumo': 'A Sheriff (Xerife) NÃO é um herói de níveis 1 a 20 como os outros. Ela é a heroína do modo Fronteira (Frontier): os arquivos do jogo têm UM modelo dela (Towers/Sheriff/Sheriff.json, sem Sheriff 2..20, sem upgrades e sem XP), e ela melhora com EQUIPAMENTOS (Dano 1-3, Alcance 1-3, Moral 1-3), não com nível. Por isso não existe nível 2 a 20 pra mandar: não está nos arquivos (e, pelo que os textos mostram, não existe no jogo).',
  'estado': 'Estado completo do modelo dela, no mesmo formato de um nível do dados-macacos.json (alcance, ataques, habilidades, pode_estourar...). Lentidão, atordoamento e congelamento dela estão no dados-lentidao.json (Sheriff, "nivel 1"). Habilidades no dados-habilidades.json.',
  'equipamentos': 'Os equipamentos só têm texto nos arquivos (porcentagens). Os números de quanto cada um custa e onde se ganha ficam no modo Fronteira (servidor/código).',
  'xp': 'Ela não tem XP nem custo de nível nos arquivos (custo 0 no modelo).'},
 'nome': {'pt': pt('Sheriff'), 'en': en('Sheriff')},
 'estado': dict({'arquivo': 'Towers/Sheriff/Sheriff.json'}, **estado(t)),
 'equipamentos': equip, 'outros_textos': textos}
json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
print(len(out['estado']['ataques']), [h['nome'] for h in out['estado'].get('habilidades', [])])
