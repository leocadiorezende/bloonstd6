import json,sys
sys.path.insert(0,'.')
from render import sample,X0,X1,Z0,Z1
TN={0:'pista',1:'agua',2:'terra',3:'proibido',5:'clicavel_easter_egg'}
def lado(p):
    x,z=p
    if x<=X0: s='pela esquerda'; pos=z
    elif x>=X1: s='pela direita'; pos=z
    elif z>=Z1: s='por cima'; pos=x
    else: s='por baixo'; pos=x
    if s in('pela esquerda','pela direita'):
        t='em cima' if pos>40 else ('embaixo' if pos<-40 else 'no meio')
        t={'em cima':'na parte de cima','embaixo':'na parte de baixo','no meio':'no meio'}[t]
    else:
        t='à esquerda' if pos<-50 else ('à direita' if pos>50 else 'no meio')
        if -50<=pos<-10: t='um pouco à esquerda do meio'
        if 10<pos<=50: t='um pouco à direita do meio'
    return f'{s}, {t}'
MAPS=[('01','Campo dos Símios','campo-dos-simios','tutorial'),('02','No Loop','no-loop','intheloop'),('03','Ajuste da Caveira','ajuste-da-caveira','skulltweak')]
EXTRA={
'tutorial':['Nada muda durante a partida (o mapa não tem eventos).'],
'intheloop':['Nada muda durante a partida (o mapa não tem eventos).','O carrinho de mão no canto de cima à direita é obstáculo fixo: não dá pra remover (cliquei no jogo e não aparece preço).'],
'skulltweak':[
 'Os balões normais, os MOABs e os chefões usam caminhos separados nos dados, mas no modo normal os três fazem o mesmo percurso.',
 'EASTER EGG (segredo do mapa): antes de começar a rodada 1, uma sequência de 4 cliques em objetos do cenário libera um objeto especial ("Skull Party"). Ele aparece como um item "removível" que custa $0.',
 'Se você "remover" esse item, o mapa muda: os balões passam a nascer de DENTRO da caveira, em 2 pistas novas. Uma vai até a saída de cima e a outra faz o caminho ao contrário, até a entrada da esquerda. E a área do ninho deixa de aceitar macaco.',
 'Quando a rodada 1 começa, o easter egg é desligado. Ou seja, só dá pra ativar antes da rodada 1.',
 'O terreno padrão deste mapa é PROIBIDO: só dá pra pôr macaco nas áreas de terra marcadas (os platôs de pedra).',
]}
txt=['ANOTAÇÕES DOS MAPAS — Bloons TD 6','Gerado a partir dos arquivos de dados do próprio jogo (versão instalada em 12/12/2026).','']
data={'como_ler':{
 'sistema':'Coordenadas do jogo vistas de cima. x vai de -155 (esquerda) a 155 (direita); z vai de -115 (baixo) a 115 (cima). Os pontos que passam desses limites ficam fora da tela (entrada e saída dos balões).',
 'para_pixel_nas_imagens':'px = (x + 155) * 1920 / 310 ; py = (115 - z) * altura_da_imagem / 230 ; altura_da_imagem = 1382',
 'tipos_de_area':TN,
 'regra':'Começa pelo terreno_padrao e por cima aplica terra/agua, depois proibido (poligonos e circulos), depois pista. A camada de cima vale. Areas com "desligada": true so passam a valer quando um evento do mapa liga elas.',
 'circulos':'[x, z, raio] — obstáculos redondos (árvores, pedras). Proibido colocar macaco que encoste neles.',
 'observacao':'O macaco ocupa um círculo: o centro dele precisa ficar afastado da borda das áreas proibidas pelo raio do macaco. O raio de cada macaco ainda não foi extraído (é a próxima etapa).'},'mapas':[]}
for num,nome,slug,key in MAPS:
    o=json.load(open(key+'.json'))
    act=[p for p in o['paths'] if p['active'] and not p['hidden']]
    base=o.get('base',2)
    agua=any(a['type']==1 and not a['disabled'] for a in o['areas'])
    rem=[r for r in o.get('removeables',[])]
    txt.append('='*60); txt.append(f'{num} — {nome}'); txt.append('='*60)
    rotas=[]
    for p in act:
        s=sample(p); r=(lado(s[0]),lado(s[-1]))
        if r not in rotas: rotas.append(r)
    for i,(e,sa) in enumerate(rotas):
        pre=f'Pista {i+1}: ' if len(rotas)>1 else ''
        txt.append(f'{pre}Os balões entram {e} e saem {sa}.')
    txt.append(f'Quantidade de pistas: {len(rotas)}')
    txt.append('Água onde dá pra colocar macaco: ' + ('SIM (macacos de água, tipo Submarino e Bucaneiro).' if agua else 'NÃO.'))
    real=[r for r in rem if r['text']!='SkullPartyConfirmation']
    if real: 
        txt.append('Objetos removíveis:'); [txt.append(f"  - {r['name']}: ${r['cost']}") for r in real]
    else: txt.append('Objetos removíveis: nenhum.')
    txt.append('Muda alguma coisa no meio da partida?')
    for l in EXTRA[key]: txt.append('  - '+l)
    txt.append(f'Imagens: {num}-{slug}__1-limpo.png (mapa), __2-caminho.png (caminho com setas), __3-areas.png (onde pode/não pode colocar macaco).')
    txt.append('')
    areas=[{'nome':a['name'],'tipo':TN.get(a['type'],a['type']),'desligada':bool(a['disabled']),
            'poligonos':[[[round(x,2),round(z,2)] for x,z in p] for p in a['polys']] if not(a['blocker'] and a['circles']) else [],
            'circulos':[[round(c[0],2),round(c[1],2),round(c[2],2)] for c in a['circles']] if a['blocker'] else []} for a in o['areas']]
    data['mapas'].append({'numero':int(num),'nome':nome,'id_interno':key,'terreno_padrao':TN[base],
        'caminhos':[{'nome':p['name'],'ativo_no_inicio':bool(p['active']) and not p['hidden'],'pontos':[[round(x,2),round(z,2)] for x,z in sample(p)]} for p in o['paths']],
        'areas':areas,'removiveis':[{'nome':r['name'],'preco':r['cost'],'easter_egg':r['text']=='SkullPartyConfirmation'} for r in rem]})
open('out/anotacoes.txt','w',encoding='utf-8').write('\n'.join(txt))
json.dump(data,open('out/dados-mapas.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print('\n'.join(txt))
