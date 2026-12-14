import json,sys
sys.argv=['x','out2.json']; exec(open('macacos.py').read().replace("if __name__ == '__main__':","if False:"))
main('out2.json')
a=json.load(open('/home/claude/bloonstd6/BloonsTD6-mapas/dados-macacos.json')); b=json.load(open('out2.json'))
def states(d):
    for x in d['macacos']:
        yield x['id'],'0-0-0',x['montagem_0_0_0']
        for c in x['caminhos']:
            for u in c['upgrades']: yield x['id'],u.get('montagem'),u
    for h in d['herois']:
        for n in h['niveis']: yield h['id'],n['nivel'],n
A={(i,m):s for i,m,s in states(a)}
nomes={x['id']:x['nome'] for x in b['macacos']+b['herois']}
out={}
for i,m,s in states(b):
    o=A[(i,m)]; e={}
    if s.get('ataques')!=o.get('ataques'): e['ataques']=s.get('ataques'); e['ataques_corrigidos']=True
    if s.get('pode_estourar')!=o.get('pode_estourar'):
        e['pode_estourar']=s['pode_estourar']
        e['pode_estourar_mudou']={k:{'antes':o['pode_estourar'][k],'agora':v} for k,v in s['pode_estourar'].items() if o['pode_estourar'][k]!=v}
    for k in ('ataques_especiais','sub_torres','pode_estourar_com_especiais'):
        if s.get(k): e[k]=s[k]
    for k in ('habilidades',):
        if s.get(k)!=o.get(k): e[k]=s.get(k); e['habilidades_corrigidas']=True
    if e:
        key='nivel' if isinstance(m,int) else 'montagem'
        out.setdefault(i,{'id':i,'nome':nomes[i],'tipo':'heroi' if isinstance(m,int) else 'macaco','montagens':[]})['montagens'].append(dict({key:m},**e))
COMO={
 'o_que_e':'Complemento do dados-macacos.json (mesmo formato de ataque e projétil). Só aparecem macacos/montagens/níveis em que algo foi acrescentado ou corrigido.',
 'ataques_especiais':'Ataques ou projéteis que o jogo guarda fora dos AttackModel comuns (lança do Corvus, trituração do Sucateiro, pisoteio, fragmentos de gelo do Silas...). "origem" diz de onde veio. "valores_do_comportamento" são os números crus desse comportamento (nomes internos do jogo). "para_outros_macacos": true = é um ataque que o macaco DÁ pra outros macacos (ex.: Silas dá fragmentos de gelo aos Macacos de Gelo), não conta pra ele.',
 'condicional':'true = só existe em certa condição (ex.: ataques extras do Templo do Super Macaco, que dependem de quais macacos foram sacrificados). Não entra no pode_estourar_com_especiais.',
 'magias_do_corvus':'"magia do Corvus: ..." são as magias que gastam mana (pisoteio, Frostbound, Ember etc.); valores_do_comportamento traz custo de mana (initialManaCost), recarga (cooldown) e nível que libera (unlocksAtLevel).',
 'dano_sem_arma':'Alguns ataques não têm arma (armas vazio) e o dano fica no comportamento do ataque (ex.: Gerifalte do Domador, que agarra o balão: initialDamageModel = dano ao pegar, grapplingDamageModel = dano enquanto segura, grabProjectileModel = projétil do agarrão). Cada item tem origem, campo e dano (ou projetil).',
 'sub_torres':'Coisas que atacam sozinhas e o jogo trata como torre separada: feras do Domador (Piranha, Microraptor, Gerifalte...), drones do Etienne, espírito do Corvus etc. Cada uma com alcance e ataques no mesmo formato.',
 'pode_estourar_com_especiais':'Igual ao pode_estourar, mas contando também ataques_especiais e sub_torres.',
 'ataques_corrigidos':'true = a lista "ataques" desta montagem substitui a do dados-macacos.json (ex.: Atirador 0-2-0 em diante agora tem os estilhaços como sub_projeteis "ao causar dano (estilhaços)").',
 'pode_estourar_mudou':'Correções do pode_estourar: agora Camo só conta se o ataque mira Camo E o projétil com dano acerta Camo, e ataques sem dano (rede, armadilha) não contam. Por isso o Macaco Sub, as armadilhas do Engenheiro 0-0-4/0-0-5 e a rede do Dante (DanDMonke) passaram a camo false.',
 'macaco_sub_camo':'O Macaco Sub NÃO vê Camo sozinho. O ataque dele usa um filtro especial (FilterInvisibleSubIntelModel), e o projétil tem o filtro de Camo comum (FilterInvisibleModel ativo) em todos os upgrades de um caminho só. Ele só acerta Camo com ajuda de fora (ex.: outro macaco/vila que dá detecção de Camo). O mira_camo true do arquivo anterior estava errado: esse filtro especial não era reconhecido.',
 'sucateiro':'No Sucateiro de balões (Bloonscrapper) o dano fica em "trituração do Sucateiro". Nomes internos em valores_do_comportamento: maxCapacity = quantos balões ele guarda; shredRate = segundos entre triturações; shredBloonHits = acertos por trituração; maxMoabDamage = dano máximo em MOAB; moabLimit = quantos MOABs ao mesmo tempo; depositAmount, scrapPerDeposit, cashMultiplier = dinheiro da sucata. Quantos por vez: nenhum campo diz isso. Os campos que existem são maxCapacity (quantos guarda), shredRate (segundos entre triturações), shredBloonHits (acertos que cada balão guardado leva antes de ser solto: 1 no 0-0-0; 2 no 0-0-1/0-0-2; 5 do 0-0-3 em diante) e maxShredTime (3 s no 4-0-0/5-0-0, tempo máximo segurando MOAB). Pela descrição do 0-0-1 ("segura os balões por mais tempo"), que só muda shredBloonHits de 1 pra 2, cada balão guardado tem a sua própria contagem: a leitura mais provável é que todos os guardados são triturados ao mesmo tempo, cada um levando 1 acerto a cada shredRate, até completar shredBloonHits. Isso é dedução, não está escrito nos arquivos.',
}
json.dump({'versao_jogo':'58.2.12456','como_ler':COMO,'macacos':list(out.values())},open('/home/claude/bloonstd6/BloonsTD6-mapas/dados-macacos-extra.json','w'),ensure_ascii=False,indent=1)
for v in out.values(): print(v['id'],len(v['montagens']), sorted({k for mm in v['montagens'] for k in mm if k not in('montagem','nivel')}))
