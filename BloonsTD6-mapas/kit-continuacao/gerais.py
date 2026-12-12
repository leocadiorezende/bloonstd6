import json,glob,os,sys,math
sys.path.insert(0,'/home/claude/exp')
from loc import pt,en
V='58.2.12456'
AT={0:'pista',1:'agua',2:'terra'}
SET={1:'primario',2:'militar',4:'magico',8:'suporte',16:'heroi'}
def rnd5(x):
    # mesmo arredondamento do C# (Math.Round, empate vai pro par)
    q=x/5; r=round(q)  # python round = banker's
    return int(r*5)
MULT={'facil':0.85,'medio':1.0,'dificil':1.08,'impoppable':round(1.08*1.12,6)}
def precos(c): return {k:rnd5(c*m) for k,m in MULT.items()}
def fp(t):
    f=t['footprint']; ty=f['$type'].split('.')[-1].split(',')[0]
    if ty=='RectangleFootprintModel': return {'formato':'retangulo','largura_x':f['xWidth'],'largura_z':f['yWidth']}
    return {'formato':'circulo','raio':f.get('radius',t['radius'])}
torres=[]
for d in sorted(glob.glob('Towers/*')):
    b=os.path.basename(d); base=f'{d}/{b}.json'
    if not os.path.exists(base): continue
    t=json.load(open(base))
    if t['isSubTower'] or t['towerSet'] not in SET: continue
    exc=[]
    for f in sorted(glob.glob(d+'/*.json')):
        u=json.load(open(f))
        if (json.dumps(u['footprint'],sort_keys=True),u['areaTypes'])!=(json.dumps(t['footprint'],sort_keys=True),t['areaTypes']):
            exc.append({'versao':u['name'],'tamanho':fp(u),'onde':[AT[a] for a in u['areaTypes']]})
    onde=[AT[a] for a in t['areaTypes']]
    item={'id':b,'nome_pt':pt(b),'nome_en':en(b),'categoria':SET[t['towerSet']],
          'tamanho_no_chao':fp(t),'onde_pode_colocar':onde,
          'resumo_onde':'terra e água' if set(onde)>={'terra','agua'} else ('só água' if onde==['agua'] else 'só terra'),
          'preco_base':t['cost']}
    if t['cost']>0: item['preco_por_dificuldade']=precos(t['cost'])
    else: item['observacao']='Preço 0 nos dados: não é comprado na loja normal (ex.: herói do modo Lendas).'
    if exc: item['muda_em_upgrades']=exc
    torres.append(item)
# baloes
BAL=['Red','Blue','Green','Yellow','Pink','Black','White','Purple','Lead','Zebra','Rainbow','Ceramic','Moab','Bfb','Zomg','Ddt','Bad','Golden']
baloes=[]
for b in BAL:
    x=json.load(open(f'Bloons/{b}/{b}.json'))
    baloes.append({'id':b,'nome_pt':pt(b),'nome_en':en(b),'velocidade_base':x['speed'],'vida_da_camada':x['maxHealth'],'raio':x['radius'],'e_moab':x['isMoab']})
# dificuldades e modos
def mods(name):
    m=json.load(open(f'z2/Mods/{name}.json')); return {x['$type'].split('.')[-1].split(',')[0].replace('ModModel',''):{k:v for k,v in x.items() if k not in('$type','name')} for x in m.get('mutatorMods',[])}, [x['$type'].split('.')[-1].split(',')[0].replace('ModModel','') for x in m.get('mutatorMods',[])]
def regras(names):
    r={'dinheiro_inicial':650,'vidas':None,'rodada_inicial':1,'rodada_final':None,'multiplicador_preco':1.0,'multiplicador_velocidade_baloes':1.0,'venda_devolve':None,'bonus_fim_de_rodada':None,'outras_regras':[]}
    for n in names:
        m=json.load(open(f'z2/Mods/{n}.json'))
        for x in m.get('mutatorMods',[]):
            k=x['$type'].split('.')[-1].split(',')[0].replace('ModModel',''); v={kk:vv for kk,vv in x.items() if kk not in('$type','name')}
            if k=='StartingCash':
                r['dinheiro_inicial']= v['changeBase'] if v['multiplier']==0 else r['dinheiro_inicial']*v['multiplier']
            elif k=='StartingHealth': r['vidas']=v['addition']
            elif k=='MaxHealth': r['vidas']=v['set']; r['outras_regras'].append('vidas máximas fixas em %d'%v['set'])
            elif k=='GlobalCost': r['multiplicador_preco']=round(r['multiplicador_preco']*v['multiplier'],4)
            elif k=='GlobalSpeed': r['multiplicador_velocidade_baloes']=v['multiplier']
            elif k=='SellMultiplier': r['venda_devolve']=v['addition']
            elif k=='BonusCashPerRound': r['bonus_fim_de_rodada']=f"{int(v['baseCash'])} + número da rodada"
            elif k=='StartingRound': r['rodada_inicial']=v['round']
            elif k=='EndRound': r['rodada_final']=v['round']
            elif k=='ModifyAllCash': r['outras_regras'].append(f"todo dinheiro ganho x{v['multiplier']}")
            elif k=='LockTower': r['outras_regras'].append(f"bloqueia {v['towerToLock']}")
            elif k=='LockTowerSet': r['outras_regras'].append(f"bloqueia categoria {SET.get(v['towerSetToLock'],v['towerSetToLock'])}")
            elif k=='RoundSet': r['outras_regras'].append(f"usa as rodadas {v['roundsetName']}")
            elif k in('BloonHealth','BloonHealthModel'): r['outras_regras'].append(f"vida do MOAB e maiores (tag {v['bloonTag']}) x{v['healthMod']}")
            elif k=='SetHealthForBloon': r['outras_regras'].append(f"{v['bloonId']} da rodada {v['round']} com vida x{round(v['healthMultiplier'],4)}")
            elif k=='MonkeyMoney': pass
            else: r['outras_regras'].append({'DisableSellTower':'não pode vender','DisableContinue':'não pode continuar depois de perder','DisableMonkeyKnowledge':'Conhecimento Símio desligado','Chimps':'modelo CHIMPS (as restrições extras do modo ficam no código do jogo, não neste arquivo)','ReverseModel':'balões andam ao contrário','DeflationModel':'modelo Deflação: não ganha dinheiro, só o inicial','ImpoppableModel':'modelo Impoppable (restrições extras no código do jogo)','RemoveManaShield':'sem o escudo de vidas extras'}.get(k,k))
    if r['vidas'] is None: r['vidas']=None
    return r
MODOS=[('facil','padrao',['Easy']),('facil','so_primarios',['Easy','PrimaryOnly']),('facil','deflacao',['Easy','Deflation']),
 ('medio','padrao',['Medium']),('medio','so_militares',['Medium','MilitaryOnly']),('medio','apopalypse',['Medium','Apopalypse']),('medio','reverso',['Medium','Reverse']),
 ('dificil','padrao',['Hard']),('dificil','so_magicos',['Hard','MagicOnly']),('dificil','moab_vida_dobrada',['Hard','DoubleMoabHealth']),('dificil','meio_dinheiro',['Hard','HalfCash']),('dificil','abr',['Hard','AlternateBloonsRounds']),('dificil','impoppable',['Hard','Impoppable']),('dificil','chimps',['Hard','Clicks']),
 ('soma_com_a_escolhida','sandbox',['Sandbox'])]
NOMES={'PrimaryOnly':'Mode PrimaryOnly','Deflation':'Mode Deflation','MilitaryOnly':'Mode MilitaryOnly','Apopalypse':'Mode Apopalypse','Reverse':'Mode Reverse','MagicOnly':'Mode MagicOnly','DoubleMoabHealth':'Mode DoubleMoabHealth','HalfCash':'Mode HalfCash','AlternateBloonsRounds':'Mode AlternateBloonsRounds','Impoppable':'Impoppable','Clicks':'Mode Clicks','Sandbox':'Sandbox','Easy':'Easy','Medium':'Medium','Hard':'Hard'}
modos=[]
for dif,mid,names in MODOS:
    last=names[-1]; k=NOMES.get(last,last)
    r=regras(names); r.update({'dificuldade':dif,'modo':mid,'nome_pt':pt(k),'nome_en':en(k),'arquivos_do_jogo_usados':names})
    if mid=='apopalypse': r['outras_regras'].append('o arquivo do modo só muda a rodada final; as rodadas seguidas sem pausa são regra do código do jogo')
    if mid=='padrao': r['nome_pt']=pt('Standard') or 'Padrão'; r['nome_en']=en('Standard') or 'Standard'
    modos.append(r)
out={'versao_jogo':V,
 'como_ler':{
  'origem':'Tudo tirado dos arquivos do próprio jogo (exportação do GameModel com o BTD6 Mod Helper 3.6.14 + textos de localização do jogo).',
  'unidades':'Mesmas unidades do dados-mapas.json: o mapa vai de x -150 a 150 e z -115 a 115 (mais ou menos).',
  'tamanho_no_chao':'Círculo (raio) ou retângulo (largura_x por largura_z, centrado no macaco). Dois macacos não podem se sobrepor, e o círculo/retângulo não pode encostar em área de pista, proibida ou do tipo errado (terra/água).',
  'onde_pode_colocar':'Tipos de área do dados-mapas.json: terra, agua, pista. "terra e água" = pode nos dois.',
  'preco_por_dificuldade':'preço base (Médio) x multiplicador da dificuldade, arredondado pro múltiplo de 5 mais próximo (empate vai pro par, igual o jogo). Multiplicadores: Fácil 0,85; Médio 1,0; Difícil 1,08; Impoppable 1,08 x 1,12 = 1,2096 (Impoppable e CHIMPS somam as regras do Difícil).',
  'velocidade_base':'Valor "speed" do jogo: unidades do mapa por segundo na velocidade normal (o jogo divide por 60 pra andar por quadro). Multiplique pelo multiplicador_velocidade_baloes da dificuldade.',
  'modos':'Cada modo = regras da dificuldade + regras do modo (lista em arquivos_do_jogo_usados, aplicadas nessa ordem). Qual modo pertence a qual dificuldade segue o menu do jogo.',
  'bonus_fim_de_rodada':'Dinheiro que o jogo dá ao terminar cada rodada.'},
 'macacos_e_herois':torres,'baloes':baloes,'dificuldades_e_modos':modos}
json.dump(out,open('/home/claude/out2/dados-gerais.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(torres),len(baloes),len(modos))
