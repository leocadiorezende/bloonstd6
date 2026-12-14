"""dados-respostas-chimps.json: mira de cada macaco, XP de herói, regras do CHIMPS nos arquivos e as respostas de leitura (item 4)."""
import json, glob, os, re, sys
from buffs import montagem, ordem
G = json.load(open('/home/claude/bloonstd6/BloonsTD6-mapas/dados-gerais.json'))['macacos_e_herois']
MAC = json.load(open('/home/claude/bloonstd6/BloonsTD6-mapas/dados-macacos.json'))
MIRA_PT = {'First': 'Primeiro', 'Last': 'Último', 'Close': 'Perto', 'Strong': 'Forte', 'Circle': 'Circular', 'FigureEight': 'Oito', 'FigureInfinite': 'Infinito',
           'Wingmonkey': 'Wingmonkey', 'Centered': 'Centralizado', 'FollowTouch': 'Seguir o dedo/mouse', 'LockInPlace': 'Travar no lugar', 'PatrolPoints': 'Patrulhar pontos',
           'Pursuit': 'Perseguir', 'TargetSelectedPoint': 'Ponto escolhido', 'Track': 'Pista', 'Farthest': 'Mais longe', 'Smart': 'Inteligente', 'Close Track': 'Pista perto', 'Far Track': 'Pista longe'}
mira = []
for m in G:
    b = m['id']; heroi = m['categoria'] == 'heroi'; grupos = {}
    for f in glob.glob(f'/home/claude/z1/Towers/{b}/*.json'):
        d = json.load(open(f)); ids = [t['id'] for t in d.get('targetTypes') or []]
        grupos.setdefault(tuple(ids), []).append(montagem(f, b, heroi))
    mira.append({'id': b, 'nome': {'pt': m['nome_pt'], 'en': m['nome_en']},
                 'opcoes': [{'miras': list(k), 'miras_pt': [MIRA_PT.get(x, x) for x in k], 'padrao_provavel': k[0] if k else None,
                             'montagens': sorted(v, key=ordem)} for k, v in sorted(grupos.items(), key=lambda kv: ordem(sorted(kv[1], key=ordem)[0]))]})
q = [h for h in MAC['herois'] if h['id'] == 'Quincy'][0]['niveis'][-1]['xp_total']
xp_herois = [{'id': h['id'], 'nome': h['nome'], 'xp_total_nivel_20': h['niveis'][-1].get('xp_total'),
              'curva_xp_vs_quincy': round(h['niveis'][-1]['xp_total'] / q, 4) if h['niveis'][-1].get('xp_total') else None} for h in MAC['herois']]
mods = {}
for f in ['Clicks', 'Hard', 'Impoppable']:
    d = json.load(open(f'/home/claude/z2/Mods/{f}.json'))
    mods[f] = [dict({'regra': m['$type'].split(',')[0].split('.')[-1].replace('Model', '')}, **{k: v for k, v in m.items() if k not in ('$type', 'name') and not isinstance(v, (dict, list))}) for m in d.get('mutatorMods') or []]
resp = {
 'versao_jogo': '58.2.12456',
 'como_ler': {'o_que_e': 'Respostas pequenas do pedido do CHIMPS: leitura dos campos (item 4), XP de herói (item 6), mira (item 8) e regras do CHIMPS que estão nos arquivos.'},
 'leitura_dos_campos': {
   'bonus': 'Vem de DamageModifierForTagModel: "soma" (damageAddative) é dano A MAIS por acerto quando o balão acertado tem aquela tag; "multiplica" multiplica o dano por acerto nesse caso. Só vale pro balão que tem a tag (ex.: "MOABs" vale pra MOAB, BFB, ZOMG, DDT e BAD; os filhos que saem dele só ganham o bônus se também tiverem a tag — Cerâmica que sai de um MOAB não ganha bônus de MOAB). "contra_estado": ["Stun"] (DamageModifierForBloonStateModel) = bônus contra balão que está atordoado naquele momento. A ordem exata entre soma e multiplica fica no código.',
   'dano_continuo': 'DamageOverTimeModel: o balão leva "dano" a cada "a_cada_s" segundos enquanto o efeito dura ("dura_s" = lifespan do efeito no balão). Bomba Grudenta do Mestre Bombardeiro: dano 3000, a_cada_s 2,95, dura_s 3 = dá pra encaixar só 1 tique dentro dos 3 s, ou seja, 3000 de dano UMA vez, 2,95 s depois de grudar (é a explosão da bomba). Se o arquivo tiver um dura_s bem maior que a_cada_s, aí são vários tiques.',
   'filtro_de_moab': 'O filtro ESTAVA INVERTIDO no meu programa e foi corrigido. No jogo, FilterMoabModel com flip=false quer dizer "só MOAB" (Bomba Grudenta, Concoção Instável do Alquimista, ataques MOAB do Bumerangue 5-x-x etc.) e flip=true quer dizer "não acerta MOAB" (Vento Ártico e Nevasca do Gelo). Também estava invertido o FilterWithTagModel/FilterWithTagsModel: inclusive=true quer dizer "NÃO acerta esses" (ex.: gancho do Pirata não pega ZOMG/BAD) e inclusive=false quer dizer "SÓ acerta esses" (ex.: Chumbo pra Ouro do Alquimista só em Chumbo; minas do Brickell só em MOAB). O dados-macacos.json e o dados-macacos-extra.json foram gerados de novo com isso certo: confira nao_mira/so_mira/nao_acerta/so_acerta e pode_estourar.',
 },
 'xp': {
   'xp_por_rodada': {'nos_arquivos': False, 'formula_wiki': '20r+20 até a rodada 20; 40r-380 da 21 à 50; 90r-2880 da 51 em diante (é o mesmo valor do campo xp_wiki do dados-rodadas.json).', 'mapa': 'x1,1 Intermediário, x1,2 Avançado, x1,3 Expert (wiki).', 'jogo_livre': 'Pelo wiki, o XP do herói segue igual; o XP do jogador/torre cai no Jogo Livre.', 'varios_herois': 'Com mais de um herói (cooperativo), o XP da rodada é dividido entre eles (wiki).'},
   'curva_de_cada_heroi': {'nos_arquivos': True, 'obs': 'O XP de cada nível já está no dados-macacos.json (xp_deste_nivel, xp_total). curva_xp_vs_quincy = XP total até o nível 20 dividido pelo do Quincy (1 = sobe mais rápido).', 'herois': xp_herois},
   'sheriff': 'Os arquivos exportados só têm o nível 1 do Sheriff (Towers/Sheriff/Sheriff.json; não existem Sheriff 2..20 nem textos). Não dá pra mandar os níveis 2 a 20: não estão nos arquivos.',
 },
 'mira': {'como_ler': 'targetTypes de cada montagem/nível. padrao_provavel = a primeira da lista (o jogo começa nela; a regra fica no código). As especiais aparecem com o nome interno (ex.: FollowTouch, LockInPlace, PatrolPoints do Helicóptero; Circle, FigureEight, FigureInfinite, Wingmonkey do Ás; TargetSelectedPoint do Morteiro; Track da Usina).', 'macacos': mira},
 'chimps_nos_arquivos': {'obs': 'Mods/Clicks.json = CHIMPS (soma com as regras do Difícil). O que NÃO está aqui (renda que o CHIMPS desliga, se Paragon e habilidades de dinheiro valem) fica na regra ChimpsModModel, que é código.', 'chimps': mods['Clicks'], 'dificil': mods['Hard'], 'impoppable': mods['Impoppable']},
}
json.dump(resp, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
print([ (x['id'], x['curva_xp_vs_quincy']) for x in xp_herois])
