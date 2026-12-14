"""dados-habilidades.json: todas as habilidades de macacos (todas as montagens) e heróis (todos os níveis)."""
import json, os, re, sys, glob
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)
from buffs import campos as bcampos, montagem, ordem

Z = '/home/claude/z1/Towers'

def resumo_beh(beh):
    out = []
    for b in beh or []:
        t = T(b)
        if not t or re.search(r'Sound|Effect|Display|Animation|Icon', t): continue
        c = bcampos(b)
        out.append(dict({'tipo': t.replace('Model', '')}, **c))
    return out

def main(path):
    G = json.load(open(GERAIS))['macacos_e_herois']
    res = []
    for m in G:
        b = m['id']; heroi = m['categoria'] == 'heroi'
        grupos = {}
        for f in sorted(glob.glob(f'{Z}/{b}/*.json')):
            d = json.load(open(f)); mont = montagem(f, b, heroi)
            for ab in d.get('behaviors') or []:
                if T(ab) != 'AbilityModel': continue
                h = habilidade(ab)
                up = ab.get('addedViaUpgrade') or ''
                upn = {'pt': pt(up), 'en': en(up)} if up and pt(up) else None
                nm = dict(h['nome'])
                if not nm.get('pt') and upn: nm['pt_do_upgrade'] = upn['pt']
                info = {'nome': nm, 'vem_do_upgrade': up or None, 'recarga_s': num(ab.get('cooldown')), 'passiva': bool(ab.get('IsPassive')),
                        'comeca_carregada': bool(ab.get('startOffCooldown')), 'pode_usar_entre_rodadas': bool(ab.get('canActivateBetweenRounds')),
                        'usos_por_jogo': ab.get('maxActivationsPerGame') or None, 'usos_por_rodada': ab.get('maxActivationsPerRound') if (ab.get('maxActivationsPerRound') or -1) > 0 else None,
                        'cargas_extras': ab.get('additionalCharges') or None, 'custa_vidas': ab.get('livesCost') or None,
                        'recarga_com_dinheiro_macaco': ab.get('rechargeMonkeyMoneyCost') or None,
                        'dispara_sozinha': [k for k in ('activateOnPreLeak', 'activateOnLeak', 'activateOnLivesLost', 'activateOnRoundEnd') if ab.get(k)] or None,
                        'reseta_recarga_ao_subir_tier': bool(ab.get('resetCooldownOnTierUpgrade')),
                        'recarga_compartilhada': bool(ab.get('sharedCooldown')),
                        'texto_antigo_do_arquivo': ab.get('description') or None,
                        'dura_s': h.get('dura_s'), 'ataques': h.get('ataques'),
                        'comportamentos': resumo_beh(ab.get('behaviors'))}
                txtall = json.dumps(info['comportamentos'])
                info['da_dinheiro'] = bool(re.search(r'Cash|Income|Bank', txtall)) or None
                info = {k: v for k, v in info.items() if v not in (None, False, [], {})}
                key = json.dumps(info, sort_keys=True, ensure_ascii=False)
                grupos.setdefault(key, dict(info, montagens=[]))['montagens'].append(mont)
        if not grupos: continue
        habs = sorted(grupos.values(), key=lambda g: ((g['nome'].get('en') or ''), ordem(sorted(g['montagens'], key=ordem)[0])))
        for g in habs: g['montagens'] = sorted(set(g['montagens']), key=ordem)
        res.append({'id': b, 'nome': {'pt': m['nome_pt'], 'en': m['nome_en']}, 'categoria': m['categoria'], 'habilidades': habs})
    como = {
        'origem': f'Towers/ do zip 1 (versão {V}): TODAS as montagens de cada macaco (inclusive com 2 caminhos e Paragon) e todos os níveis dos heróis. Nomes PT/EN dos textos do jogo.',
        'grupos': 'Cada item é uma versão da habilidade com os MESMOS números; "montagens" lista onde ela aparece exatamente assim. Se a recarga ou o efeito muda numa montagem/nível, aparece outro item.',
        'nome': 'pt/en = nome oficial da habilidade quando o jogo tem texto pra ela. Quando não tem (nomes internos como SingleOut, TakeAim2), pt_do_upgrade traz o nome PT do upgrade que dá a habilidade (vem_do_upgrade).',
        'recarga_s': 'Recarga em segundos (sem buffs). comeca_carregada = startOffCooldown do jogo: true = já pode usar assim que compra. Quando é false, a habilidade começa recarregando; QUANTO da recarga ela já começa cumprida NÃO está nos arquivos (fica no código).',
        'dura_s': 'Duração (lifespan do comportamento que liga o efeito), quando existe.',
        'ataques': 'Ataques que a habilidade solta, no mesmo formato do dados-macacos.json (dano, perfuração, so_acerta MOAB/Chefões etc.).',
        'comportamentos': 'Todos os comportamentos da habilidade com os números do jogo (buffs de zona, ataques ativados, invocações...). Os buffs também estão explicados no dados-buffs.json.',
        'texto_antigo_do_arquivo': 'Texto em inglês que fica dentro do arquivo da habilidade. Às vezes está desatualizado (ex.: Chamado às Armas diz "DOUBLE attack speed for 10 seconds", mas os números do jogo são x1,5 por 15 s). Vale o número.',
        'chimps': 'O arquivo não tem nenhuma marca de "não vale no CHIMPS" nas habilidades: todas podem ser usadas. Regras do CHIMPS (sem renda extra, sem vender, sem poderes etc.) ficam no código; da_dinheiro = true marca habilidades que mexem com dinheiro, que podem não render no CHIMPS (não está nos arquivos).',
    }
    json.dump({'versao_jogo': V, 'como_ler': como, 'macacos': res}, open(path, 'w'), ensure_ascii=False, indent=1)

main(sys.argv[1] if len(sys.argv) > 1 else 'dados-habilidades.json')
