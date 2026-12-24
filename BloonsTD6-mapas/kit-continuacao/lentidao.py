"""dados-lentidao.json: zonas de lentidão, projéteis que deixam lento, atordoam, congelam ou empurram, por macaco/herói e montagem/nível."""
import json, os, re, sys, glob
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)
from buffs import campos as bcampos, montagem, ordem

Z = '/home/claude/z1/Towers'
ZONAS = ('SlowBloonsZoneModel', 'ActivateSlowZoneOnAbilityModel', 'WindyZoneModel')
LENTO = re.compile(r'^(Slow|SlowOnPop|SlowForBloon|SlowMinusAbilityDuration|SlowModifierForTag|SlowMaimMoab|Freeze|FreezeModifierForTags|Knockback|Wind|Windlash)Model$')
TAGPT = lambda t: tag_pt(t)

def vale_em_zona(c):
    tags = c.get('bloonTags') or ([c['bloonTag']] if c.get('bloonTag') else [])
    if not tags: base = 'todos os balões'
    elif c.get('inclusive'): base = 'SÓ em ' + ', '.join(TAGPT(t) for t in tags)
    else: base = 'em todos MENOS ' + ', '.join(TAGPT(t) for t in tags)
    return base

def texto(t, c, filtros_txt):
    g = c.get
    if t == 'SlowModel' or t in ('SlowOnPopModel', 'SlowForBloonModel', 'SlowMinusAbilityDurationModel'):
        m = g('multiplier', g('Multiplier'))
        dur = g('lifespan', g('Lifespan'))
        quem = ''
        if t == 'SlowForBloonModel':
            tags = g('bloonTags') or ([g('bloonTag')] if g('bloonTag') else [])
            quem = (' (só em ' if not g('excluding') else ' (menos em ') + ', '.join(TAGPT(x) for x in tags) + ')' if tags else ''
        if t == 'SlowOnPopModel': quem += ' (quando ESTOURA um balão, nos filhos)'
        if (m == 0) or g('overlayType') == 'Stun':
            return f"atordoa (balão parado) por {dur} s{quem}, passa pra {g('layers')} camada(s)"
        return f"deixa lento: velocidade x{m} (fica com {num((m or 0) * 100)}% da velocidade) por {dur} s{quem}, passa pra {g('layers')} camada(s)" + (' (cola)' if g('glueLevel') else '')
    if t == 'SlowModifierForTagModel':
        alvo = f"{TAGPT(g('tag'))}{' (invertido: quem NÃO tem a tag)' if g('makeNotTag') else ''}"
        if g('preventMutation'): return f"o efeito \"{g('slowId')}\" NÃO pega em {alvo}"
        r = f"o efeito \"{g('slowId')}\" pega em {alvo}"
        if g('lifespanOverride'): r += f" mas dura {g('lifespanOverride')} s"
        if g('slowMultiplier') not in (None, 1): r += f"; força ajustada nesse tipo: slowMultiplier {g('slowMultiplier')} (a conta exata fica no código)"
        if g('resetToUnmodified'): r += '; resetToUnmodified=true'
        return r
    if t == 'SlowMaimMoabModel':
        return (f"Aleijar MOAB: MOAB parado {g('moabDuration')} s, BFB {g('bfbDuration')} s, ZOMG {g('zomgDuration')} s, DDT {g('ddtDuration')} s, BAD {g('badDuration')} s"
                + (' (passa por cima da imunidade do BAD)' if g('overrideBadSlowImmunity') else '') + f"; +{g('bloonPerHitDamageAddition')} de dano por acerto enquanto parado")
    if t == 'FreezeModel':
        return (f"congela por {g('lifespan')} s, {g('layers')} camada(s)" + ('' if g('canFreezeMoabs') else ', NÃO congela MOAB') +
                (', não congela chefão' if g('bossImmunity') else '') + (f", chance {g('percentChanceToFreeze')}" if g('enablePercentChanceToFreeze') else ''))
    if t == 'FreezeModifierForTagsModel':
        return f"congelamento \"{g('freezeId')}\" em {', '.join(TAGPT(x) for x in g('tags') or [])}: tempo x{g('freezeTimeMultiplier')}" + (' (0 = não congela)' if g('freezeTimeMultiplier') == 0 else '')
    if t == 'KnockbackModel':
        return f"empurra pra trás por {g('lifespan')} s (força: leves x{g('lightMultiplier')}, pesados x{g('heavyMultiplier')}, MOAB x{g('moabMultiplier')})"
    if t in ('WindModel', 'WindyZoneModel'):
        return (f"sopra pra trás {g('distanceMin')} a {g('distanceMax')} unidades" + (f" (chance {g('chance')})" if g('chance') else '') +
                ('' if g('affectMoab') else ', NÃO afeta MOAB'))
    if t == 'WindlashModel':
        return f"Windlash por {g('windlashDuration')} s (sopra {g('distanceMin')}-{g('distanceMax')} a cada {g('windInterval')} s)" + ('' if g('affectMoab') else ', NÃO afeta MOAB')
    return None

def walk(x, ctx, out, atk=None):
    if isinstance(x, dict):
        t = T(x)
        if t == 'AbilityModel': ctx = 'habilidade: ' + (x.get('displayName') or '?')
        if t in ATTACKS: atk = (x.get('name') or '').replace('AttackModel_', '').replace('AttackAirUnitModel_', '')
        if t in ZONAS:
            c = bcampos(x)
            cam, fora, so = filtros(x.get('filters'))
            out.append({'tipo': 'zona', 'onde': ctx, 'modelo': t.replace('Model', ''),
                        'raio': 'o alcance do macaco' if x.get('bindRadiusToTowerRange') else num(x.get('zoneRadius')),
                        'velocidade_vira_x': num(x.get('speedScale')) if 'speedScale' in x else None,
                        'vale_em': vale_em_zona(x) + ('' if cam else ', não pega Camo') + (f"; filtros: não pega {', '.join(fora)}" if fora else '') + (f"; só pega {', '.join(so)}" if so else ''),
                        'dura_s': num(x.get('lifetime')) if x.get('lifetime') else None,
                        'nao_soma': {'isUnique': bool(x.get('isUnique')), 'mutationId': x.get('mutationId')},
                        'texto': texto(t, c, None) if t == 'WindyZoneModel' else f"balões {vale_em_zona(x)} andam a {num((x.get('speedScale') or 0)*100)}% da velocidade dentro do raio",
                        'valores': c})
            return
        if t == 'ProjectileModel':
            achados = [b for b in x.get('behaviors') or [] if LENTO.match(T(b))]
            # AddBehaviorToBloon com lentidão dentro
            for b in x.get('behaviors') or []:
                if T(b) == 'AddBehaviorToBloonModel':
                    achados += [bb for bb in b.get('behaviors') or [] if LENTO.match(T(bb))]
            if achados:
                cam, fora, so = filtros(x.get('filters'))
                efs = []
                for b in achados:
                    c = bcampos(b)
                    efs.append({'modelo': T(b).replace('Model', ''), 'texto': texto(T(b), c, None), 'valores': c,
                                'nao_soma': {'isUnique': bool(b.get('isUnique')), 'dontRefreshDuration': bool(b.get('dontRefreshDuration')), 'mutationId': b.get('mutationId') or b.get('slowId') or b.get('freezeId')}})
                out.append({'tipo': 'projetil', 'onde': ctx, 'ataque': atk, 'projetil': x.get('id'),
                            'acerta_camo': cam, 'nao_acerta': fora or None, 'so_acerta': so or None, 'efeitos': efs})
        for k, v in x.items():
            if k != '$type': walk(v, ctx, out, atk)
    elif isinstance(x, list):
        for e in x: walk(e, ctx, out, atk)

def main(path):
    G = json.load(open(GERAIS))['macacos_e_herois']
    res = []
    for m in G:
        b = m['id']; heroi = m['categoria'] == 'heroi'; grupos = {}
        for f in sorted(glob.glob(f'{Z}/{b}/*.json')):
            d = json.load(open(f)); mont = montagem(f, b, heroi)
            out = []; walk({'behaviors': d.get('behaviors')}, 'passivo (o tempo todo)', out)
            for it in out:
                key = json.dumps(it, sort_keys=True, ensure_ascii=False)
                grupos.setdefault(key, dict(it, montagens=[]))['montagens'].append(mont)
        if not grupos: continue
        its = sorted(grupos.values(), key=lambda g: (g['tipo'], ordem(sorted(g['montagens'], key=ordem)[0])))
        for g in its: g['montagens'] = sorted(set(g['montagens']), key=ordem)
        res.append({'id': b, 'nome': {'pt': m['nome_pt'], 'en': m['nome_en']}, 'categoria': m['categoria'], 'itens': its})
    como = {
        'origem': f'Towers/ do zip 1 (versão {V}), todas as montagens e níveis. Cada item agrupa as montagens em que ele aparece igual.',
        'zonas': 'tipo "zona": área em volta do macaco (SlowBloonsZone, zona de habilidade, vento). raio = zoneRadius (ou "o alcance do macaco" quando bindRadiusToTowerRange). velocidade_vira_x = speedScale (0,4 = o balão anda a 40% da velocidade). vale_em = em quais balões vale (explicado abaixo). dura_s = só pra zona de habilidade.',
        'filtro_da_zona': 'Nas ZONAS: bloonTag/bloonTags vazio = vale em todos; inclusive=true = vale SÓ nos balões com a tag; inclusive=false com tag = vale em todos MENOS os da tag. Ex.: Gelo 0-5-0 (Zero Absoluto) tem duas zonas: speedScale 0,7 com tag Moabs e inclusive=true = MOABs andam a 70%; speedScale 0,4 com tag Moabs e inclusive=false = os outros balões andam a 40%. Conferido com o Totem do Obyn (MOAB 85%, outros 70%) e o Paragon do Gelo. ATENÇÃO: é o contrário do FilterWithTagsModel (filtro de alvo/projétil), onde inclusive=true = NÃO pega aqueles. Os "filters" de dentro da zona (FilterOutTag Lead/Ice, FilterWithTags, Camo) somam a isso e já vêm traduzidos em vale_em.',
        'projetil': 'tipo "projetil": um projétil (de um ataque ou habilidade) com efeitos de lentidão/atordoamento/congelamento/empurrão. acerta_camo / nao_acerta / so_acerta = filtros do projétil (MOAB, chefão...). Cada efeito tem texto, valores do jogo e nao_soma.',
        'leitura_dos_efeitos': 'SlowModel: multiplier = velocidade vezes isso (0 = atordoado/parado), lifespan = duração em s, layers = quantas camadas o efeito acompanha (passa pros filhos até essa quantidade), glueLevel = é cola. SlowModifierForTag: regra da lentidão de mesmo slowId num tipo de balão. preventMutation=true = NÃO pega nesse tipo (ex.: Bomba de Impacto 4-0-0 não atordoa MOAB; Sheriff não atordoa ZOMG/BAD); lifespanOverride = duração nesse tipo (Sheriff: MOAB/BFB/DDT parados só 1 s); slowMultiplier = ajuste da força nesse tipo (1 = igual; ex.: Cola 0-0-3 tem 2,5 em MOAB e 1,6 em BAD; a conta exata fica no código); resetToUnmodified fica como no jogo. SlowForBloon: só vale (ou não vale, se excluding) na tag. SlowOnPop: aplica nos filhos quando estoura. SlowMaimMoab (Atirador): tempo parado por tipo de MOAB. FreezeModel: lifespan = tempo congelado, canFreezeMoabs, bossImmunity = chefão imune. FreezeModifierForTags: muda o tempo de congelamento em tags (0 = não congela). Knockback/Wind: empurrões; affectMoab=false = não mexe em MOAB.',
        'nao_soma': 'Regra de acúmulo: efeitos com o MESMO mutationId (slowId/freezeId) não somam no mesmo balão: o novo substitui o que já está (isUnique=true reforça isso). dontRefreshDuration=true = se o balão já tem aquele efeito, acertar de novo NÃO reinicia o tempo. Efeitos com mutationId DIFERENTE ficam juntos; se a velocidade multiplica ou vale a menor fica no código (não está nos arquivos).',
        'bad_e_chefao': 'BAD e todos os chefões têm BadImmunityModel nos arquivos de balão: pelo jogo, eles ignoram lentidão, atordoamento e empurrão comuns. Só passa o que tem exceção no próprio efeito (ex.: overrideBadSlowImmunity no SlowMaimMoab; SlowModifierForTag com tag Bad; zonas com tag Bad/Boss do Paragon do Gelo). O jeito exato da imunidade fica no código.',
        'imunidade_depois_do_atordoamento': 'Não existe campo de "imunidade depois de atordoar" nos efeitos dos macacos. O que existe é dontRefreshDuration (não reinicia o tempo enquanto o efeito ainda está) e o mutationId igual (não acumula). Não está nos arquivos se há tempo de recarga entre um atordoamento e outro.',
    }
    json.dump({'versao_jogo': V, 'como_ler': como, 'macacos': res}, open(path, 'w'), ensure_ascii=False, indent=1)

main(sys.argv[1] if len(sys.argv) > 1 else 'dados-lentidao.json')
