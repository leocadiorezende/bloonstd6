"""Gera o registro de um mapa (dados-mapas.json) + bloco do anotacoes.txt."""
import json, sys, os
import numpy as np
sys.path.insert(0, '/home/claude/w')
from render import X0, X1, Z0, Z1
from pathpts import path_points as sample
from lado import lado
from model import M, TOWERSET
from loc import pt, en

TN = {0: 'pista', 1: 'agua', 2: 'terra', 3: 'proibido', 5: 'clicavel_easter_egg'}
TNH = {0: 'pista', 1: 'água', 2: 'terra', 3: 'proibido', 5: 'clicável'}
MULT = {'facil': 0.85, 'medio': 1.0, 'dificil': 1.08, 'impoppable': round(1.08 * 1.12, 6)}
def rnd5(x): return int(round(x / 5) * 5)
def precos(c): return {k: rnd5(c * m) for k, m in MULT.items()}
DIF = ['Iniciante', 'Intermediário', 'Avançado', 'Especialista']

def pip(pt_, poly):
    x, y = pt_; n = len(poly); ins = False; j = n - 1
    for i in range(n):
        xi, yi = poly[i]; xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi): ins = not ins
        j = i
    return ins

def inside(a, p):
    if a['blocker'] and a['circles']:
        return any((p[0]-cx)**2 + (p[1]-cz)**2 <= r*r for cx, cz, r in a['circles'])
    return any(pip(p, q) for q in a['polys'])

PRIO = {2: 0, 1: 1, 3: 2, 0: 3}
def terrain_at(p, base, areas):
    """a área mais alta (altura) vence; empate: área criada por evento (entra por último) ganha; depois terra < água < proibido < pista"""
    best = None; t = base
    for a in areas:
        if a['type'] in PRIO and inside(a, p):
            k = (round(a.get('ymax', 0), 1), 1 if a.get('_criada') else 0, PRIO[a['type']])
            if best is None or k > best: best = k; t = a['type']
    return t

def build(key, num, nome, nome_en, dif, agua_flag, cur, img_name, img_size):
    o = json.load(open(f'/home/claude/w/out/{key}.json'))
    m = M(key)
    base = o.get('base', 2)
    names = {}
    from collections import Counter
    cnt = Counter(a['name'] for a in o['areas'])
    for a in o['areas']:
        if cnt[a['name']] > 1:
            a['name'] = '/'.join(a['gopath'].split('/')[-2:])
        names[a['pid']] = a['name']
    for p in o['paths']: names[p['pid']] = p['name']
    evs = m.events(); idx = {e['pid']: e for e in evs}
    from model import criadas
    CRIADAS = criadas(key)
    # ---------- efeitos dos eventos em áreas e pistas ----------
    area_fx = {}; path_fx = {}; rem_fx = {}
    ev_lines = []
    for e in evs:
        w = m.when_text(e, idx)
        acts = [m.act_text(c, ap, d, names) for c, ap, d in e['acts']]
        wc = w
        if not acts: continue
        if e['desligado_por'] and not e['off']:
            w += ' (pode ser cancelado por outro evento)'
        ev_lines.append({'quando': w, 'faz': acts, 'uma_vez': e['once']})
        for c, ap, d in e['acts']:
            R = m.ref
            if c in ('CreateAreaAction', 'DestroyAreaAction', 'SetAreaActiveAction'):
                verb = {'CreateAreaAction': 'passa a valer', 'DestroyAreaAction': 'deixa de valer'}.get(c) or ('passa a valer' if d['isActive'] else 'deixa de valer')
                area_fx.setdefault(R(d['area']), []).append(f'{verb} {wc}')
            if c in ('CreateAreasAction', 'DestroyAreasAction'):
                for a in d['areas']: area_fx.setdefault(R(a), []).append(('passa a valer ' if c == 'CreateAreasAction' else 'deixa de valer ') + wc)
            if c == 'CycleAreasAction':
                for a in d['areas']: area_fx.setdefault(R(a), []).append('liga/desliga em revezamento com outras áreas ' + wc)
            if c == 'RotateAreaAction': area_fx.setdefault(R(d['area']), []).append('gira ' + wc)
            if c == 'PathActiveAction': path_fx.setdefault(R(d['path']), []).append('liga ' + wc)
            if c == 'ToggleSplitterAction':
                for p in d['pathsToActivate']: path_fx.setdefault(R(p), []).append('passa a ser usada ' + wc)
                for p in d['pathsToDeactivate']: path_fx.setdefault(R(p), []).append('deixa de ser usada ' + wc)
            if c == 'RemovableActiveAction': rem_fx.setdefault(R(d['removeable']), []).append('aparece ' + wc)
    # ---------- divisores (quem usa cada pista) ----------
    use = {}  # path pid -> list of str
    vem = {}  # path pid -> pistas de onde os balões vêm
    def clean(t): return t.replace(' (pode ser cancelado por outro evento)', '')
    boss_only = set()
    def add(pp, txt):
        if boss_only and not txt.startswith(('só chef', 'chef', 'só MOAB')): return
        if pp: use.setdefault(pp, []).append(txt)
    ordem = []
    def split(sp, ctx=''):
        if not sp or sp not in m.mbs: return
        c = m.cls[sp]; d = m.mbs[sp]; P = [m.ref(x) for x in d.get('paths', [])]
        nm = lambda p: names.get(p, '?')
        bossp = m.ref(d.get('overrideBossPath'))
        if c == 'Splitter' or c == 'AlternateBloonSplitter':
            if len(set(P)) == 1: add(P[0], 'todos os balões' + ctx)
            else:
                for p in P: add(p, 'todos os balões' + ctx + ', revezando balão por balão com ' + ', '.join(nm(q) for q in P if q != p))
                ordem.append('Os balões se revezam um a um entre: ' + ', '.join(nm(p) for p in P) + ctx + '.')
        elif c == 'AlternateRoundSplitter':
            rpp = d.get('roundsPerPath') or 1
            seq = ', '.join(nm(p) for p in P)
            for i, p in enumerate(P): add(p, f'todos os balões{ctx}, só nas rodadas da vez dela (revezamento por rodada, {rpp} rodada(s) cada)')
            ordem.append(f'As pistas se revezam por rodada{ctx}: {seq} ({rpp} rodada(s) cada' + (', e depois fica na última, sem voltar pro começo' if d.get('doesNotLoop') else ', e depois recomeça') + ').')
        elif c == 'AlternateRoundMultiPathSplitter':
            g = d['groupPaths']; i = 0; groups = []
            for n in g: groups.append(P[i:i+n]); i += n
            for gi, gr in enumerate(groups):
                for p in gr: add(p, f'todos os balões{ctx}, nas rodadas do grupo {gi+1} (grupos se revezam por rodada; dentro do grupo, revezam balão por balão)')
            ordem.append('Grupos de pistas se revezam por rodada' + ctx + ': ' + ' | '.join(f'grupo {gi+1}: ' + ' + '.join(nm(p) for p in gr) for gi, gr in enumerate(groups)) + '. Dentro do grupo, os balões revezam um a um.')
        elif c == 'MoabOnlySplitter':
            fl = d['moabOnlyPath']; has = any(fl)
            normal = [p for p, f in zip(P, fl) if not f]
            for p, f in zip(P, fl):
                if f: add(p, 'só MOABs (dirigíveis)' + ctx)
                else: add(p, ('balões comuns (não-MOAB)' if has else 'todos os balões') + ctx + (', revezando com ' + ', '.join(nm(q) for q in normal if q != p) if len(normal) > 1 else ''))
            if len(normal) > 1: ordem.append('Os balões comuns se revezam um a um entre: ' + ', '.join(nm(p) for p in normal) + ctx + '.')
        elif c == 'BloonTagOnlySplitter':
            tags = d['tagOnlyPath']; normal = [p for p, t in zip(P, tags) if not t]
            for p, t in zip(P, tags):
                if t == 'Boss': add(p, 'só chefões (Bloonarius, Lych etc.)' + ctx)
                elif t: add(p, f'só balões com a marca "{t}"' + ctx)
                else: add(p, 'todos os balões (menos chefões)' + ctx + (', revezando com ' + ', '.join(nm(q) for q in normal if q != p) if len(normal) > 1 else ''))
            if len(normal) > 1 and not boss_only: ordem.append('Os balões (menos chefões) se revezam um a um entre: ' + ', '.join(nm(p) for p in normal) + ctx + '.')
        elif c == 'BloonTagSplitter':
            for pr in d['pathTagPairs']:
                t = pr['tag']; p = m.ref(pr['path'])
                add(p, {'': 'balões comuns', 'Moabs': 'só MOABs (dirigíveis)', 'Boss': 'só chefões'}.get(t, f'marca {t}') + ctx + ' (quando esta pista está ligada)')
        elif c == 'RuleSplitter':
            rules = [m.ref(r) for r in d['pathsRules']]
            for i, p in enumerate(P):
                if i < len(rules):
                    rc = m.cls.get(rules[i])
                    add(p, {'RuleBossBloon': 'só chefões', 'RulePrimeNumberRound': 'todos os balões, nas rodadas de número primo'}.get(rc, rc) + ctx)
                else: add(p, 'todos os balões nas outras rodadas' + ctx)
        elif c == 'ToggleSplitter':
            for p in P: add(p, 'todos os balões' + ctx + ', quando esta pista é a escolhida (um interruptor do mapa troca)')
        else:
            for p in P: add(p, f'({c}){ctx}')
        if bossp and c not in ('BloonTagOnlySplitter', 'RuleSplitter'): add(bossp, 'chefões' + ctx)
        for p in set(P + ([bossp] if bossp else [])):
            if p in m.mbs:
                ex = m.ref(m.mbs[p].get('exitSplitter'))
                if ex and ex != sp:
                    before = set(use)
                    split(ex, '')
                    for q in use:
                        vem.setdefault(q, set()).add(nm(p)) if ex in [m.ref(m.mbs[p].get('exitSplitter'))] and q in [m.ref(x) for x in m.mbs[ex].get('paths', [])] else None
    def go_active(pid):
        g = m.mbs[pid]['m_GameObject']['m_PathID']
        t = [c['component']['m_PathID'] for c in m.gos[g]['m_Component'] if c['component']['m_PathID'] in m.tr][0]
        while t:
            if not m.gos[m.tr[t]['m_GameObject']['m_PathID']].get('m_IsActive', 1): return False
            t = m.tr[t]['m_Father']['m_PathID']
        return True
    spw = [s for s in m.by.get('PathSpawner', []) if go_active(s) and m.mbs[s].get('m_Enabled', 1)]
    rev_txt = None
    multi = len([s for s in spw if m.ref(m.mbs[s]['forwardSplitter'])]) > 1
    for s in spw:
        f = m.ref(m.mbs[s]['forwardSplitter']); r = m.ref(m.mbs[s]['reverseSplitter'])
        if multi and f and m.cls.get(f) in ('BloonTagOnlySplitter', 'BloonTagSplitter', 'RuleSplitter'):
            # com 2 geradores, o de marcas só decide os balões especiais (chefões/MOABs); os comuns seguem o outro
            boss_only.add(True)
        split(f)
        if r and r != f: split(r, ' no modo Reverso')
        boss_only.clear()
    if not spw:
        act = [p for p in o['paths'] if p['active'] and not p['hidden']]
        for p in o['paths']:
            outros = [q['name'] for q in act if q is not p]
            add(p['pid'], 'todos os balões' + (', revezando balão por balão com ' + ', '.join(outros) if p in act and outros else ''))
        if len(act) > 1: ordem.append('O mapa não tem divisor próprio: os balões se revezam um a um entre as pistas ligadas (' + ', '.join(p['name'] for p in act) + ').')
    # ---------- pistas ----------
    C = cur.get('caminhos', {})
    caminhos = []
    for p in o['paths']:
        pid = p['pid']; ativo = bool(p['active']) and not p['hidden']
        u = use.get(pid, [])
        fx = path_fx.get(pid, [])
        usado = '; '.join(dict.fromkeys(u)) or 'nenhum balão no jogo normal (pista de apoio)'
        if pid in vem: usado += ' — é a continuação de: ' + ', '.join(sorted(vem[pid]))
        quando = 'sempre' if ativo and not fx else ('; '.join(fx) if fx else ('desligada desde o início' + ('' if u else ' (não é usada)')))
        if ativo and fx: quando = 'ligada no início; ' + '; '.join(fx)
        cc = C.get(p['name'], {})
        caminhos.append({'nome': p['name'], 'ativo_no_inicio': ativo, 'usado_por': cc.get('usado_por', usado), 'quando': cc.get('quando', quando),
                         'pontos': [[round(x, 2), round(z, 2)] for x, z in sample(p)]})
    # ---------- bonus de area ----------
    buff = {}
    area_by_go = {m.mbs[p]['m_GameObject']['m_PathID']: p for p in m.by.get('Area', [])}
    for c, ps in m.by.items():
        if not c.endswith('AreaBuff'): continue
        for p in ps:
            d = m.mbs[p]; ap = area_by_go.get(d['m_GameObject']['m_PathID'])
            if not ap: continue
            if c == 'DamageAreaBuff': t = f"+{d['increase']:g} de dano"
            elif c == 'PriceAreaBuff': t = f"desconto de {round(d['multiplier']*100):g}% no preço"
            elif c == 'RateAreaBuff': t = f"ataca mais rápido (tempo entre ataques x{d['multiplier']:.2f}, ou seja {round((1-d['multiplier'])*100):g}% mais rápido)"
            elif c == 'PierceAreaBuff': t = f"+{d['pierce']:g} de perfuração"
            elif c == 'RangeAreaBuff': t = f"+{round(d['multiplier']*100):g}% de alcance"
            elif c == 'CamoDetectAreaBuff': t = 'enxerga balões camuflados'
            elif c == 'AbilityCooldownAreaBuff': t = f"habilidades recarregam mais rápido ({ {k:v for k,v in d.items() if isinstance(v,(int,float)) and k not in ('priority','m_Enabled')} })"
            elif c == 'HeroXpAreaBuff': t = f"herói ganha mais XP ({ {k:v for k,v in d.items() if isinstance(v,(int,float)) and k not in ('priority','m_Enabled')} })"
            elif c == 'DamageTypeAreaBuff': t = f"muda o tipo de dano ({ {k:v for k,v in d.items() if isinstance(v,(int,float,str)) and k not in ('priority','m_Enabled','m_Name','mutatorId','m_EditorClassIdentifier')} })"
            else: t = c
            if d.get('filterInTowerSets'): t += ' (só macacos ' + ', '.join(TOWERSET.get(x.strip(), x) for x in d['filterInTowerSets'].split(',') if x.strip()) + ')'
            buff.setdefault(ap, []).append(t)
    # ---------- areas ----------
    A = cur.get('areas', {})
    areas = []
    for a in o['areas']:
        desl = bool(a['disabled']) or not a['active'] or a['pid'] in CRIADAS
        q = A.get(a['name']) or ('; '.join(dict.fromkeys(area_fx.get(a['pid'], []))) or None)
        if desl and not q: q = 'desligada no início (nenhum evento do mapa liga ela)'
        item = {'nome': a['name'], 'tipo': TN.get(a['type'], a['type']), 'altura': round(a.get('ymax', 0), 1), 'desligada': desl, 'bloqueia_visao': bool(a['blocker'])}
        if q: item['quando'] = q
        if a['pid'] in buff: item['bonus_para_macacos_aqui'] = buff[a['pid']]
        fs = [t.strip() for t in (a['filterSets'] or '').split(',') if t.strip() and t.strip() != '{empty}']
        if fs: item['so_para'] = 'só macacos ' + ', '.join(TOWERSET.get(t, t) for t in fs)
        sz = [t.strip() for t in (a.get('sizes') or '').split(',') if t.strip() and t.strip() != '{empty}']
        if sz: item['so_tamanhos_lista'] = [{'small': 'pequeno', 'medium': 'medio', 'large': 'grande', 'XL': 'extra_grande', 'xlarge': 'extra_grande'}.get(t, t) for t in sz]
        if sz: item['so_tamanhos'] = 'só macacos de tamanho: ' + ', '.join({'small': 'pequeno', 'medium': 'médio', 'large': 'grande', 'XL': 'extra grande', 'xlarge': 'extra grande'}.get(t, t) for t in sz)
        ex = [t.strip() for t in (a.get('excl') or '').split(',') if t.strip() and t.strip() != '{empty}']
        if ex: item['nao_aceita'] = ', '.join({'large': 'macacos grandes', 'xlarge': 'macacos extra grandes', 'x-large': 'macacos extra grandes', 'medium': 'macacos médios', 'SuperMonkey': 'Super Macaco', 'HeliPilot': 'Heli Piloto'}.get(t, t) for t in ex)
        item['poligonos'] = [[[round(x, 2), round(z, 2)] for x, z in pp] for pp in a['polys']] if not (a['blocker'] and a['circles']) else []
        item['circulos'] = [[round(c[0], 2), round(c[1], 2), round(c[2], 2)] for c in a['circles']] if a['blocker'] else []
        areas.append(item)
    # ---------- removiveis ----------
    R = cur.get('removiveis', {})
    rems = []
    live = [a for a in o['areas'] if not a['disabled'] and a['active'] and a['pid'] not in CRIADAS]
    for r in o.get('removeables', []):
        raw = r['raw']; gp = r['gopath']
        if r['cls'] == 'RegenRemovable':
            obj = m.ref(m.mbs[r['pid']].get('regenRemovableObject'))
            if obj: gp = m.gofull_go(obj)
        own = [a for a in o['areas'] if a['gopath'] == gp or a['gopath'].startswith(gp + '/')]
        pts = [q for a in own for pp in a['polys'] for q in pp] + [[c[0], c[1]] for a in own if a['blocker'] for c in a['circles']]
        item = {'nome': r['name'], 'tipo': {'Removeable': 'normal', 'RoundRemoveable': 'demora_rodadas', 'RegenRemovable': 'interruptor', 'CustomMushroomGrottoRemoveable': 'especial'}[r['cls']]}
        cost = r['cost'] if r['cost'] is not None else raw.get('removealCost')
        if cost is not None:
            item['preco_base'] = cost; item['preco_por_dificuldade'] = precos(cost)
        if raw.get('useRemovealCostIncreaseModifier'): item['aumento_de_preco'] = raw.get('removealCostIncreaseModifier')
        if r['cls'] == 'RegenRemovable':
            cf = m.ref(m.mbs[r['pid']].get('costFormula'))
            if cf in m.mbs:
                d = m.mbs[cf]
                if d['firstRoundForIncrease'] >= 999999: item['preco_base'] = d['baseCost']; item['preco_por_dificuldade'] = precos(d['baseCost'])
                else: item['preco_formula'] = f"${d['baseCost']:g} até a rodada {d['firstRoundForIncrease']-1}; a partir da rodada {d['firstRoundForIncrease']}, +${d['costIncrease']:g} a cada {d['roundsBetweenIncreases']} rodadas (preço Médio)"
            else: item['preco_base'] = 0
        if r['cls'] == 'RoundRemoveable':
            item['rodadas_para_terminar'] = raw.get('durationRounds'); item['dinheiro_que_devolve'] = raw.get('cashReward')
        item['aparece_no_inicio'] = bool(r['active'])
        if r['pid'] in rem_fx: item['quando_aparece'] = '; '.join(rem_fx[r['pid']])
        egg = bool(raw.get('textKey')) and not (cost or 0)
        if egg: item['easter_egg'] = True
        if pts:
            P = np.array(pts); mn = P.min(0); mx = P.max(0)
            item['posicao'] = {'centro': [round(float((mn[0]+mx[0])/2), 1), round(float((mn[1]+mx[1])/2), 1)],
                               'caixa': [round(float(mn[0]), 1), round(float(mn[1]), 1), round(float(mx[0]), 1), round(float(mx[1]), 1)],
                               'lado': lado_dentro(((mn[0]+mx[0])/2, (mn[1]+mx[1])/2))}
            circ = [c for a in own if a['blocker'] for c in a['circles']]
            item['formato'] = 'círculos' if circ and not any(a['polys'] and not (a['blocker'] and a['circles']) for a in own) else 'polígono'
            item['areas_do_objeto'] = [a['name'] for a in own]
            # terreno depois de remover
            destroyed = set(a['pid'] for a in own)  # a área do próprio removível sai quando ele é vendido
            created = []
            for e in evs:
                if any(m.cls.get(t) == 'RemoveableSoldTrigger' and m.ref(m.mbs[t]['removeable']) == r['pid'] for t in e['triggers']):
                    for c, ap, d in e['acts']:
                        if c == 'DestroyAreaAction': destroyed.add(m.ref(d['area']))
                        if c == 'DestroyAreasAction': destroyed |= {m.ref(a) for a in d['areas']}
                        if c == 'CreateAreaAction': created.append(m.ref(d['area']))
                        if c == 'CreateAreasAction': created += [m.ref(a) for a in d['areas']]
            after = [a for a in live if a['pid'] not in destroyed] + [dict(a, _criada=True) for a in o['areas'] if a['pid'] in created]
            samp = []
            region = own + [a for a in o['areas'] if a['pid'] in destroyed and a not in own and a['type'] != 0]
            for a in region:
                for pp in a['polys'] if not (a['blocker'] and a['circles']) else []:
                    Q = np.array(pp); x0, z0 = Q.min(0); x1, z1 = Q.max(0)
                    st = max(1.0, max(x1 - x0, z1 - z0) / 25)
                    for gx in np.arange(x0, x1, st):
                        for gz in np.arange(z0, z1, st):
                            if pip((gx, gz), pp): samp.append((gx, gz))
                for cx, cz, rr in (a['circles'] if a['blocker'] else []):
                    st = max(1.0, rr / 6)
                    for gx in np.arange(cx - rr, cx + rr, st):
                        for gz in np.arange(cz - rr, cz + rr, st):
                            if (gx-cx)**2 + (gz-cz)**2 <= rr*rr: samp.append((gx, gz))
            samp = samp[::max(1, len(samp)//600)]
            ts = [] if (egg or r['cls'] == 'RegenRemovable') else [terrain_at(s_, base, [a for a in after if a['type'] != 0]) for s_ in samp]
            if ts:
                vals, cnt = np.unique(ts, return_counts=True)
                fica = {}
                for s_ in samp[::max(1, len(samp)//60)]:
                    for a2 in after:
                        if a2['type'] == 3 and a2['pid'] not in destroyed and inside(a2, s_): fica[a2['name']] = fica.get(a2['name'], 0) + 1
                if fica and sum(1 for t_ in ts if t_ == 3) > len(ts) / 2:
                    item['obs_dados'] = 'Pelos dados, outras áreas proibidas continuam embaixo depois de remover (' + ', '.join(sorted(fica, key=lambda n: -fica[n])[:3]) + '). Pode ser que no jogo elas saiam junto; os arquivos não dizem.'
                item['vira_depois_de_remover'] = ', '.join(f'{TNH[v]} ({round(100*c/len(ts))}%)' for v, c in sorted(zip(vals, cnt), key=lambda x: -x[1]) if round(100*c/len(ts)) >= 1)
            item['areas_liberadas'] = [names.get(x, '?') for x in destroyed if x in names]
            if created: item['areas_criadas'] = [names.get(x, '?') for x in created]
        rr = R.get(r['name'], {})
        item.update(rr)
        rems.append(item)
    rec = {'numero': num, 'nome': nome, 'nome_en': nome_en, 'id_interno': key, 'id_jogo': cur.get('id_jogo'), 'dificuldade': dif,
           'tem_agua_segundo_o_jogo': agua_flag, 'terreno_padrao': TN[base],
           'imagem_areas': {'arquivo': img_name, 'largura': img_size[0], 'altura': img_size[1]} if img_name else None,
           'caminhos': caminhos, 'ordem_das_pistas': cur.get('ordem', ' '.join(dict.fromkeys(ordem)) or None),
           'areas': areas, 'removiveis': rems, 'eventos': ev_lines, 'o_que_muda': cur.get('muda', [])}
    return rec, o

def lado_dentro(p):
    x, z = p
    h = 'esquerda' if x < -50 else ('direita' if x > 50 else 'centro')
    v = 'em cima' if z > 40 else ('embaixo' if z < -40 else 'no meio')
    return f'{v}, {h}' if h != 'centro' else ('no centro' if v == 'no meio' else f'{v}, no centro')

def texto(rec, o):
    L = ['=' * 60, f"{rec['numero']:02d} — {rec['nome']} ({rec['nome_en']}) — {rec['dificuldade']}", '=' * 60]
    act = [p for p in o['paths'] if p['active'] and not p['hidden']]
    rotas = []
    for p in act:
        s = sample(p); rt = (lado(s[0]), lado(s[-1]))
        if rt not in rotas: rotas.append(rt)
    for i, (e, sa) in enumerate(rotas):
        L.append(f"{f'Pista {i+1}: ' if len(rotas) > 1 else ''}Os balões entram {e} e saem {sa}.")
    L.append(f'Quantidade de pistas no início: {len(rotas)}')
    if rec.get('ordem_das_pistas'): L.append('Ordem das pistas: ' + rec['ordem_das_pistas'])
    agua = rec['terreno_padrao'] == 'agua' or any(a['tipo'] == 'agua' and not a['desligada'] for a in rec['areas'])
    L.append('Água onde dá pra colocar macaco: ' + ('SIM (macacos de água, tipo Submarino e Bucaneiro).' if agua else 'NÃO.'))
    if rec['terreno_padrao'] == 'proibido': L.append('O terreno padrão é PROIBIDO: só dá pra pôr macaco nas áreas marcadas como terra/água.')
    if rec['terreno_padrao'] == 'agua': L.append('O terreno padrão é ÁGUA: fora das ilhas/áreas marcadas, só macaco de água.')
    rr = [r for r in rec['removiveis'] if not r.get('easter_egg') and r['tipo'] != 'interruptor']
    if rr:
        L.append('Objetos removíveis (preço Fácil / Médio / Difícil / Impoppable):')
        for r in rr:
            p = r.get('preco_por_dificuldade', {})
            extra = ''
            if r['tipo'] == 'demora_rodadas': extra = f" — leva {r['rodadas_para_terminar']} rodadas e devolve ${r['dinheiro_que_devolve']:,}".replace(',', '.')
            if r.get('vira_depois_de_remover'): extra += f" — depois vira: {r['vira_depois_de_remover']}"
            if r.get('obs'): extra += f" — {r['obs']}"
            onde = f" ({r['posicao']['lado']})" if r.get('posicao') else ''
            f = lambda v: f"${v:,}".replace(',', '.') if isinstance(v, int) else f"${v}"
            L.append(f"  - {r['nome']}{onde}: {f(p.get('facil'))} / {f(p.get('medio'))} / {f(p.get('dificil'))} / {f(p.get('impoppable'))}{extra}")
    else:
        L.append('Objetos removíveis: nenhum.')
    L.append('Muda alguma coisa no meio da partida?')
    muda = rec['o_que_muda'] or (['Nada muda durante a partida (o mapa não tem eventos).'] if not rec['eventos'] else [])
    for l in muda: L.append('  - ' + l)
    if rec.get('imagem_areas'): L.append(f"Imagem: {rec['imagem_areas']['arquivo']} (onde pode/não pode colocar macaco).")
    L.append('')
    return '\n'.join(L)
