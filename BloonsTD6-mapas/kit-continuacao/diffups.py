"""dados-upgrades-diff.json: o que cada upgrade de um caminho só muda em números (comparando com o tier anterior)."""
import json, sys, re
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)
LISTA = open('/home/claude/bloonstd6/docs/lista-upgrades-sem-numero.txt').read()
sem = set(); conf = set(); cur = None
for l in LISTA.splitlines():
    if l.startswith('Upgrades em que'): cur = sem; continue
    if l.startswith('Upgrades com texto'): cur = conf; continue
    m = re.match(r'(.+?) (\d-\d-\d) (.+)$', l.strip())
    if m and cur is not None: cur.add((m.group(1), m.group(2)))

def flatp(p, path='projetil', out=None):
    out = out if out is not None else {}
    if not p: return out
    out[path] = {k: p.get(k) for k in ('dano', 'perfuracao', 'tipo_dano', 'bonus', 'acerta_camo', 'nao_acerta', 'so_acerta', 'dura_s', 'dura_rodadas', 'velocidade')}
    out[path]['efeitos'] = [e.get('efeito') + ('' if e.get('dano') is None else f" {e.get('dano')}") + ('' if e.get('dura_s') is None else f" por {e.get('dura_s')} s") for e in p.get('efeitos', [])]
    for i, s in enumerate(p.get('sub_projeteis', [])):
        flatp(s['projetil'], f"{path} > {s['quando']}#{i} (x{s['quantidade']})", out)
    return out

def flat_state(st):
    o = {'alcance': st.get('alcance')}
    for a in st.get('ataques', []):
        for wi, w in enumerate(a['armas']):
            k = f"ataque {a['nome']} arma {wi}"
            o[k + ' recarga_s'] = w.get('recarga_s'); o[k + ' projeteis_por_tiro'] = w.get('projeteis_por_tiro')
            if w.get('emissao'): o[k + ' emissao'] = w['emissao']
            for pk, pv in flatp(w.get('projetil')).items():
                for fk, fv in pv.items():
                    if fv not in (None, [], False): o[f'{k} {pk} {fk}'] = fv
            for ex in w.get('projeteis_extras', []):
                for pk, pv in flatp(ex['projetil'], 'extra ' + ex['origem']).items():
                    for fk, fv in pv.items():
                        if fv not in (None, [], False): o[f'{k} {pk} {fk}'] = fv
    for h in st.get('habilidades', []): o[f"habilidade {h['nome'].get('en')} recarga_s"] = h.get('recarga_s')
    for s in st.get('suporte', []): o[f"suporte {s.get('buff')}"] = {k: v for k, v in s.items() if k != 'buff'}
    for r in st.get('renda', []): o[f"renda {r.get('renda')}"] = r
    for t in st.get('sub_torres', []): o[f"sub_torre {t.get('nome')}"] = len(t.get('ataques', []))
    for e in st.get('ataques_especiais', []): o[f"especial {e.get('origem')}"] = 'sim'
    o['pode_estourar'] = st.get('pode_estourar')
    o['outros'] = st.get('outros_comportamentos')
    return o

G = {m['id']: m for m in json.load(open(GERAIS))['macacos_e_herois']}
res = []
for mid, m in G.items():
    if m['categoria'] == 'heroi': continue
    mm = macaco(m); en_nome = m['nome_en']
    for c in mm['caminhos']:
        prev = flat_state(mm['montagem_0_0_0']); prev_m = '0-0-0'
        for u in c['upgrades']:
            if u.get('faltando_no_arquivo'): continue
            curs = flat_state(u)
            muda = []
            for k in sorted(set(prev) | set(curs)):
                a, b = prev.get(k), curs.get(k)
                if a != b:
                    if a is None: muda.append({'o_que': k, 'novo': b})
                    elif b is None: muda.append({'o_que': k, 'sumiu': a})
                    else: muda.append({'o_que': k, 'antes': a, 'depois': b})
            res.append({'macaco': mid, 'nome_en_macaco': en_nome, 'montagem': u['montagem'], 'upgrade': u['nome'],
                        'na_lista_sem_numero': (en_nome, u['montagem']) in sem, 'na_lista_conferir': (en_nome, u['montagem']) in conf,
                        'comparado_com': prev_m, 'muda': muda or [{'o_que': 'nenhum número muda nos dados extraídos (efeito fica em comportamento próprio: ver outros_comportamentos no dados-macacos.json)'}]})
            prev = curs; prev_m = u['montagem']
como = {
 'o_que_e': 'Pra cada upgrade de um caminho só (1-0-0 ... 0-0-5), a lista do que muda nos números em relação ao tier anterior do mesmo caminho (ex.: 0-0-2 comparado com 0-0-1). Tirado do mesmo programa do dados-macacos.json (macacos.py atual, com os campos novos).',
 'o_que': 'Chave = onde o número está: "alcance", "ataque <nome> arma <n> recarga_s", "... projetil dano", "... projetil > ao acertar um balão#0 (x1) perfuracao" (sub-projétil), "habilidade X recarga_s", "suporte <buff>", "renda", "sub_torre", "especial", "pode_estourar", "outros". antes/depois = valores; novo = apareceu; sumiu = deixou de existir.',
 'na_lista_sem_numero / na_lista_conferir': 'true quando o upgrade está na lista docs/lista-upgrades-sem-numero.txt (primeira parte / segunda parte).',
}
json.dump({'versao_jogo': V, 'como_ler': como, 'upgrades': res}, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
n1 = sum(r['na_lista_sem_numero'] for r in res); n2 = sum(r['na_lista_conferir'] for r in res)
print(len(res), n1, len(sem), n2, len(conf))
print('nao achados', sorted(sem - {(r['nome_en_macaco'], r['montagem']) for r in res})[:20])
