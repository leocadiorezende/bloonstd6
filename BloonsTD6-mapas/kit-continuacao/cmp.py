import json,re,collections
d=json.load(open('out.json')); site=json.load(open('/home/claude/bloonstd6/data/towers.json'))['macacos']
M={x['nome']['en'].lower():x for x in d['macacos']}
pdiff=[];sdiff=[];n=0;ok=0
def main(st):
    for a in st.get('ataques',[]):
        for w in a['armas']:
            p=w.get('projetil') or {}
            dm=p.get('dano') or 0; pr=p.get('perfuracao')
            if not dm and p.get('sub_projeteis'):
                sp=p['sub_projeteis'][0]['projetil']; dm=sp.get('dano'); pr=sp.get('perfuracao')
            return {'dano':dm,'perfuracao':pr,'recarga_s':w['recarga_s'],'alcance':st['alcance']}
    return {}
def isn(v): return isinstance(v,(int,float)) and not isinstance(v,bool)
for s in site:
    m=M.get(s['nome']['en'].lower())
    if not m: print('nao achei',s['nome']['en']); continue
    if s['preco']['medium']!=m['preco_base']: pdiff.append((s['id'],'base',s['preco']['medium'],m['preco_base']))
    st0=main(m['montagem_0_0_0'])
    for k in ('dano','perfuracao','recarga_s','alcance'):
        v=s['stats'].get(k)
        if isn(v):
            n+=1
            if not isn(st0.get(k)) or abs(st0[k]-v)>1e-3*max(1,abs(v)): sdiff.append((s['id'],'0-0-0',k,v,st0.get(k)))
            else: ok+=1
    for ci,c in enumerate(s['caminhos']):
        for u in c['upgrades']:
            mu=m['caminhos'][ci]['upgrades'][u['tier']-1]
            if u['preco']['medium']!=mu['preco_base']: pdiff.append((s['id'],mu['montagem'],u['preco']['medium'],mu['preco_base']))
            stu=main(mu)
            for k,v in (u.get('muda') or {}).items():
                if k in ('dano','perfuracao','recarga_s','alcance') and isn(v):
                    n+=1
                    if not isn(stu.get(k)) or abs(stu[k]-v)>1e-3*max(1,abs(v)): sdiff.append((s['id'],mu['montagem'],k,v,stu.get(k)))
                    else: ok+=1
print('precos diferentes',len(pdiff)); [print(x) for x in pdiff[:40]]
print('stats ok',ok,'de',n)
print(collections.Counter(x[2] for x in sdiff))
for x in sdiff: print(x)
