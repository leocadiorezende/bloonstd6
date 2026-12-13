"""Parte 5: gera dados-conhecimento.json (Conhecimento Símio de Knowledge/ do zip 2 + poderes de Powers/ do zip 1)."""
import json, os, sys, re, glob
sys.path.insert(0, '/home/claude/m'); sys.path.insert(0, '/home/claude/w')
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)  # traz T, num, estado, pt, en...

K = '/home/claude/z2/Knowledge'; P = '/home/claude/z1/Powers'
CATS = {0: ('Primary', 'Primários'), 1: ('Military', 'Militares'), 2: ('Magic', 'Mágicos'), 3: ('Support', 'Suporte'), 4: ('Heroes', 'Heróis'), 5: ('Powers', 'Poderes')}

def campos(x, depth=0):
    """Valores simples de um modelo (e um nível dos filhos), sem lixo de exibição."""
    o = {}
    for k, v in x.items():
        if k in ('$type', 'name') or k.endswith('Frames') or k[0].isupper(): continue
        if isinstance(v, bool): o[k] = v
        elif isinstance(v, (int, float)): o[k] = num(v)
        elif isinstance(v, str) and v: o[k] = v
        elif isinstance(v, list) and v and all(isinstance(e, (str, int, float)) for e in v): o[k] = v
        elif isinstance(v, dict) and depth == 0:
            t = T(v)
            if t and not SKIP.search(t) and 'Reference' not in t:
                sub = campos(v, 1)
                if sub: o[k] = dict({'tipo': t.replace('Model', '')}, **sub)
        elif isinstance(v, list) and v and isinstance(v[0], dict) and depth == 0:
            subs = []
            for e in v:
                t = T(e)
                if t and not SKIP.search(t) and 'Reference' not in t:
                    sub = campos(e, 1)
                    subs.append(dict({'tipo': t.replace('Model', '')}, **sub))
            if subs: o[k] = subs
    return o

def preenche(txt, valores):
    if not txt or '{' not in txt: return txt
    cand = [v for k, v in valores.items() if re.search('duration|lifespan|time', k, re.I) and isinstance(v, (int, float))]
    phs = re.findall(r'\{(\d+)\}', txt)
    if len(set(phs)) == 1 and len(set(cand)) == 1:
        return txt.replace('{%s}' % phs[0], str(cand[0]))
    return txt

def conhecimentos():
    todos = {}
    for f in glob.glob(f'{K}/*/*.json'):
        d = json.load(open(f)); todos[d['name']] = d
    out = []
    for kid, d in sorted(todos.items(), key=lambda kv: (kv[1]['category'], kv[1]['idx'])):
        efeitos = [dict({'regra': T(m).replace('Model', '')}, **campos(m)) for m in d['mod'].get('mutatorMods') or []]
        out.append({'id': kid, 'categoria': CATS[d['category']][0], 'categoria_pt': CATS[d['category']][1], 'ordem': d['idx'],
                    'nome': {'pt': pt(kid), 'en': en(kid)}, 'descricao': {'pt': pt(kid + 'Description'), 'en': en(kid + 'Description')},
                    'pontos_na_arvore_necessarios': d['investmentRequired'], 'custo_dinheiro_macaco': d['monkeyMoneyCost'] or 0,
                    'pre_requisitos': [{'id': p, 'nome_pt': pt(p)} for p in d.get('prerequisiteIds') or []],
                    'efeitos': efeitos})
        npt = re.findall(r'\d+(?:[.,]\d+)?', out[-1]['descricao']['pt'] or ''); nen = re.findall(r'\d+(?:[.,]\d+)?', out[-1]['descricao']['en'] or '')
        if npt and nen and set(x.replace(',', '.') for x in npt) != set(x.replace(',', '.') for x in nen):
            out[-1]['obs_texto'] = f'Os números da descrição PT ({", ".join(npt)}) não batem com os da EN ({", ".join(nen)}). Vale o que está em "efeitos" (o texto PT do jogo pode estar desatualizado).'
    return out

def poderes():
    out = []
    for f in sorted(glob.glob(f'{P}/*.json')):
        d = json.load(open(f)); pid = d.get('PowerId') or d['name']
        comp = []
        for b in d.get('behaviors') or []:
            t = T(b)
            if SKIP.search(t) or 'Effect' in t or 'Sound' in t: continue
            comp.append(dict({'tipo': t.replace('Model', '')}, **campos(b)))
        vals = {k: v for c in comp for k, v in c.items() if isinstance(v, (int, float))}
        fk = os.path.basename(f)[:-5]
        nm = {'pt': pt(pid) or pt(fk), 'en': en(pid) or en(fk)}
        nm = {k: (v.replace('\\n', ' ').replace('\n', ' ') if v else v) for k, v in nm.items()}
        dpt = pt(pid + ' Description') or pt(fk + ' Description'); den = en(pid + ' Description') or en(fk + ' Description')
        o = {'id': pid, 'nome': nm,
             'descricao': {'pt': preenche(dpt, vals), 'en': preenche(den, vals)},
             'preco_dinheiro_macaco': d.get('cost'), 'quantidade_por_compra': d.get('quantity'), 'pro': bool(d.get('IsPowerPro')),
             'pode_usar_entre_rodadas': bool(d.get('canBeActivatedBetweenRounds')), 'pode_comprar_com_dinheiro_macaco': bool(d.get('CanBePurchasedWithMM')),
             'escondido': bool(d.get('isHidden')), 'so_no_modo': d.get('availableInMode') or None, 'comportamentos': comp}
        mods_ = [dict({'regra': T(m).replace('Model', '')}, **campos(m)) for mm in d.get('mods') or [] for m in (mm.get('mutatorMods') or [])]
        if mods_: o['regras'] = mods_
        if isinstance(d.get('tower'), dict):
            t = d['tower']; st = estado(t)
            o['torre'] = dict({'nome': t.get('name'), 'base': t.get('baseId'), 'tamanho_no_chao': footprint(t)}, **{k: v for k, v in st.items() if k != 'tamanho_no_chao'})
        if not nm['pt'] and not dpt:
            o['obs'] = 'Sem nome nem descrição nos textos: é um objeto de mapa/evento que o jogo trata como poder (ex.: estátua das Masmorras Sombrias), não aparece na loja.'
        out.append(o)
    return out

COMO_LER = {
    'origem': 'Conhecimento Símio: Knowledge/ (zip 2, um arquivo por conhecimento). Poderes: Powers/ (zip 1). Nomes e descrições PT/EN dos textos oficiais do jogo. Versão 58.2.12456.',
    'conhecimento': 'categoria = árvore (Primary, Military, Magic, Support, Heroes, Powers); ordem = posição na árvore (idx do jogo); pontos_na_arvore_necessarios = quantos pontos você já precisa ter gasto NAQUELA árvore pra liberar; pre_requisitos = conhecimentos que precisam estar comprados antes; custo_dinheiro_macaco = só alguns são comprados com Dinheiro Macaco (o resto custa 1 ponto de conhecimento).',
    'efeitos': 'Como estão no jogo: "regra" é o nome interno do modificador (ex.: UpgradeCostModModel = desconto em upgrade, RangeModModel = alcance, ProjectilePierceModModel = perfuração, DamageModifierForTagModModel = dano extra contra um tipo, WeaponReloadPercentageModModel = recarga, SimTowerDiscountModModel = desconto na torre, AddAbilityToTowerModModel = dá habilidade). Os outros campos são os valores e alvos (tower/towerId = macaco afetado, multiplier/increase/percentage = quanto). A descrição PT explica em palavras. Atenção: em vários conhecimentos o macaco afetado não está nos valores (o jogo liga o conhecimento ao macaco pelo código); aí só a descrição diz qual é (ex.: FastTackAttacks = +8% de velocidade do Dispara Tachinhas).',
    'poderes': 'preco_dinheiro_macaco = preço na loja; quantidade_por_compra = quantos vêm; pro = poder Pro (versão melhor de outro poder); comportamentos = o que o poder faz (nomes internos e valores, ex.: MonkeyBoost rateScale 0.5 = recarga x0,5 por duration 15 s; DamageAll amount = dano em todos os balões); torre = poderes que colocam um macaco/objeto no mapa (mesmo formato do dados-macacos.json: alcance, ataques, suporte...).',
    'obs_texto': 'Aparece quando os números da descrição em português são diferentes dos da descrição em inglês. Nesses casos vale o número de "efeitos" (ex.: Cheaper Doubles: o texto PT diz 100, mas o jogo e o texto EN dizem 50).',
    'descricoes_com_chaves': 'Algumas descrições têm {0}: o jogo troca pelo valor na hora. Quando deu pra saber qual é o valor (uma duração só), já trocamos; senão ficou o {0}.',
}

def main(out):
    json.dump({'versao_jogo': V, 'como_ler': COMO_LER, 'conhecimento_simio': conhecimentos(), 'poderes': poderes()},
              open(out, 'w'), ensure_ascii=False, indent=1)

main(sys.argv[1] if len(sys.argv) > 1 else 'dados-conhecimento.json')
