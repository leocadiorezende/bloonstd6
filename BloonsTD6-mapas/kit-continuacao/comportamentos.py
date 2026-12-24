"""dados-comportamentos.json: números dos comportamentos que no dados-macacos.json aparecem só com o nome
(outros_comportamentos), montagem por montagem (com crosspath), direto dos arquivos Towers/*.
Uso: python3 comportamentos.py SAIDA.json"""
import json, os, re, sys, glob
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)

Z = '/home/claude/z1/Towers'
_projetil_base = projetil
def projetil(p, *a, **k):
    o = _projetil_base(p, *a, **k)
    if isinstance(p, dict) and isinstance(o, dict) and p.get('radius') is not None and 'raio' not in o:
        o = {**o, 'raio': num(p.get('radius'))}
    return o
FORA = re.compile(r'(display|Display|asset|Asset|sound|Sound|[eE]ffect|icon|Icon|portrait|Portrait|guid|prefab|Prefab|'
                  r'[aA]nimation|ToRender|[oO]verlay|emoteSprite|Sprite|buffLocsName|BuffIcon)')

def monta(sufixo):
    if sufixo in ('', None): return '0-0-0'
    if sufixo == 'Paragon': return 'Paragon'
    return '-'.join(sufixo)

def limpa(o):
    """Todos os campos do modelo, sem os de visual/som. Torres criadas viram só uma referência (resumo vai em torre_criada)."""
    if isinstance(o, dict):
        t = T(o)
        if t == 'TowerModel':
            return {'tipo': 'TowerModel', 'baseId': o.get('baseId'), 'ver': 'torre_criada'}
        if t in ('Vector3', 'PrefabReference', 'SpriteReference', 'AudioClipReference'): return None
        r = {}
        if t: r['tipo'] = t
        for k, v in o.items():
            if k == '$type' or k == 'mods': continue
            if FORA.search(k) and not isinstance(v, (int, float, bool)): continue
            if k == 'path' and isinstance(v, list) and v and T(v[0]) == 'Vector3':
                r['path'] = f'{len(v)} pontos (trajetória desenhada, omitida)'; continue
            vv = limpa(v)
            if vv in (None, [], {}): continue
            r[k] = vv
        if t in ('DisplayModel', 'CreateEffectOnExpireModel', 'CreateEffectOnExhaustedModel', 'CreateSoundOnProjectileExpireModel',
                 'CreateEffectProjectileAfterTimeModel', 'CreateLightningEffectModel', 'CreateSoundOnTowerPlaceModel',
                 'CreateEffectOnPlaceModel', 'EffectModel', 'SoundModel'):
            return None
        return r
    if isinstance(o, list):
        r = [limpa(x) for x in o]
        return [x for x in r if x not in (None, {}, [])]
    if isinstance(o, float): return num(o) if o == o else 'NaN'
    return o

def torres_dentro(o, acc):
    if isinstance(o, dict):
        if T(o) == 'TowerModel': acc.append(o); return
        for v in o.values(): torres_dentro(v, acc)
    elif isinstance(o, list):
        for v in o: torres_dentro(v, acc)
    return acc

def torre_criada(t):
    beh = t.get('behaviors') or []
    e = estado(t)
    outros = [limpa(b) for b in beh if T(b) not in ATTACKS and T(b) not in ('SavedSubTowerModel', 'SelectParentOnSelectedModel', 'CircleFootprintModel')]
    return {'baseId': t.get('baseId'), 'alcance': num(t.get('range')), 'alcance_global': bool(t.get('isGlobalRange')),
            'resumo': {k: v for k, v in e.items() if k != 'tamanho_no_chao'},
            'outros_comportamentos_campos': [x for x in outros if x]}

def acha(o, teste, ctx, out):
    """Procura modelos e guarda onde estão (ataque / habilidade / projétil)."""
    if isinstance(o, dict):
        t = T(o)
        if t in ATTACKS: ctx = ctx + ['ataque ' + ((o.get('name') or '').replace('AttackModel_', '').replace('AttackAirUnitModel_', '').strip('_') or '?')]
        elif t == 'AbilityModel': ctx = ctx + ['habilidade ' + (o.get('displayName') or '?')]
        elif t == 'ProjectileModel': ctx = ctx + ['projétil ' + (o.get('id') or '?')]
        elif t == 'TowerModel' and ctx: ctx = ctx + ['torre ' + (o.get('baseId') or '?')]
        if teste(o):
            out.append((' > '.join(ctx) or 'no macaco', o)); return
        for v in o.values(): acha(v, teste, ctx, out)
    elif isinstance(o, list):
        for v in o: acha(v, teste, ctx, out)

def coleta(torre, teste, resumo=None, com_paragon=True):
    """Lista de variações: cada uma com as montagens em que aparece igual."""
    grupos = {}
    for f in sorted(glob.glob(f'{Z}/{torre}/*.json')):
        suf = os.path.basename(f)[len(torre):-5].lstrip('-')
        if suf == 'Paragon' and not com_paragon: continue
        d = json.load(open(f))
        achados = []
        acha(d, teste, [], achados)
        if not achados: continue
        itens = []
        for onde, m in achados:
            it = {'onde': onde, 'modelo': T(m).replace('Model', ''), 'campos': limpa(m)}
            if resumo:
                r = resumo(m, d)
                if r: it['resumo'] = r
            ts = torres_dentro(m, []) if T(m) != 'TowerModel' else []
            if ts: it['torre_criada'] = [torre_criada(x) for x in ts]
            itens.append(it)
        k = json.dumps(itens, sort_keys=True, ensure_ascii=False)
        grupos.setdefault(k, {'montagens': [], 'itens': itens})['montagens'].append(monta(suf))
    return list(grupos.values())

def tipo(*nomes):
    pat = re.compile('^(' + '|'.join(nomes) + ')$')
    return lambda o: bool(pat.match(T(o)))

def F(x): return num(x / 60) if isinstance(x, (int, float)) else None  # quadros -> segundos (60 por segundo)

# ---------- resumos legíveis ----------
def r_spirit(m, d):
    z = {}
    for k, nm in (('damageOverTimeZoneModelClose', 'perto'), ('damageOverTimeZoneModelMiddle', 'meio'), ('damageOverTimeZoneModelFar', 'longe')):
        zz = m.get(k) or {}; b = zz.get('behaviorModel') or {}
        z[nm] = {'dano_por_tique': num(b.get('damage')), 'a_cada_s': num(b.get('interval')),
                 'extra_por_tique_em': [tag_pt(x) for x in b.get('bloonTagsList') or []], 'extra_soma': num(b.get('additive')),
                 'extra_multiplica': num(b.get('multiplier')),
                 'tipo_dano': TIPOS.get(b.get('immuneBloonProperties', 0), 'personalizado'), 'nao_estoura': nao_estoura(b.get('immuneBloonProperties', 0)),
                 'passa_pros_filhos': b.get('distributeToChildren'), 'pega_camo': not zz.get('filterInvisible'),
                 'so_na_tela': zz.get('onlyAffectOnscreen'), 'zona_global': zz.get('isGlobal')}
    return {'faixas_de_distancia_do_druida': {'perto': f"até {num(m.get('closeRange'))}", 'meio': f"de {num(m.get('closeRange'))} até {num(m.get('middleRange'))}",
                                              'longe': f"acima de {num(m.get('middleRange'))}"},
            'zonas': z, 'raio_onde_nascem_trepadeiras': num(m.get('circleRadius')),
            'espaco_entre_trepadeiras': [num(m.get('spacingMin')), num(m.get('spacingMax'))],
            'pega_moab': 'sim: a zona não tem filtro de MOAB e tem extra em MOABs' if any('Moabs' in ((m.get(k) or {}).get('behaviorModel') or {}).get('bloonTagsList', []) for k in ('damageOverTimeZoneModelClose',)) else 'ver campos'}

def r_proj(campo):
    def f(m, d):
        p = m.get(campo)
        return {'projetil': projetil(p)} if isinstance(p, dict) else None
    return f

def r_orbit(m, d):
    if T(m) == 'OrbitModel':
        return {'glaives_girando_visual': m.get('count'), 'raio_do_giro': num(m.get('range')),
                'obs': 'o OrbitModel é a parte visual (o projétil dele não colide: canCollideWithBloons=false). O dano vem do ataque OrbitAttack (abaixo).'}
    return {'ataque': ataque(m)}

def r_vig(m, d):
    return {'ao_perder_vida': {'recarga_vira_x': num(m.get('loseLifeAttackSpeedBuff')), 'alcance_soma': num(m.get('loseLifeRangeBuff')),
                               'dura_s': F(m.get('loseLifeBuffDurationFrames')), 'espera_pra_repetir_s': F(m.get('loseLifeBuffCooldownFrames'))},
            'dinheiro_quando_balao_escapa': f"valor do vazamento x{num(m.get('bloonLeakValueModifier'))} (a conta de \"valor do vazamento\" fica no código)",
            'balao_mais_forte_que_tira_so_1_vida': m.get('oneHealthHighestBloon') or None,
            'abilityCooldownScale': num(m.get('abilityCooldownScale'))}

CAT = {1: 'Primário', 2: 'Militar', 4: 'Mágico', 8: 'Suporte'}
def r_temple(m, d):
    if T(m) == 'MonkeyTempleModel':
        return {'templo': m.get('templeId'), 'towerGroupCount': m.get('towerGroupCount'), 'espera_pra_atirar_depois_de_sacrificar_s': num(m.get('weaponDelay')),
                'espera_depois_de_transformar_s': num(m.get('transformationWeaponDelay')), 'checkForThereCanOnlyBeOne': m.get('checkForThereCanOnlyBeOne')}
    efs = []
    for mu in m.get('mutators') or []:
        t = T(mu).replace('TowerMutatorModel', '').replace('Model', '')
        e = {'efeito': t, 'mutationId': mu.get('mutationId')}
        for k, v in mu.items():
            if isinstance(v, (int, float)) and not isinstance(v, bool) and k not in ('lifespan', 'lifespanFrames'): e[k] = num(v)
        if isinstance(mu.get('attackModel'), dict): e['ataque_novo'] = ataque(mu['attackModel'])
        if mu.get('behaviors'): e['comportamentos'] = limpa(mu['behaviors'])
        c = mu.get('conditionalId')
        if isinstance(c, dict):
            e['some_quando'] = f"a categoria {CAT.get(c.get('towerSet'), c.get('towerSet'))} chega a {c.get('cost')} (é trocado pelo nível de cima)"
        efs.append(e)
    return {'categoria': CAT.get(m.get('towerSet'), m.get('towerSet')), 'valor_sacrificado_a_partir_de': m.get('cost'), 'efeitos': efs}

def r_ctt(m, d): return None

def r_trance(m, d):
    t = m.get('tower') or {}
    o = {'totem_aparece_dentro_do_alcance_do_macaco': m.get('withinTowerRange'), 'spawnCooldown': num(m.get('spawnCooldown')), 'alcance_do_totem': num(t.get('range'))}
    for b in t.get('behaviors') or []:
        if T(b) == 'TowerExpireModel': o['totem_dura_s'] = num(b.get('lifespan')); o['totem_dura_rodadas'] = b.get('rounds')
        if T(b) != 'LinkProjectileRadiusToTowerRangeModel': continue
        p = b.get('projectileModel') or {}
        z = {'perfuracao': num(p.get('pierce')), 'raio': 'o alcance do totem', 'pega_camo': not any(T(f) == 'FilterInvisibleModel' and f.get('isActive') for f in p.get('filters') or []),
             'gasta_perfuracao_extra': {}, 'projetil': projetil(p)}
        for bb in p.get('behaviors') or []:
            tb = T(bb)
            if tb == 'AgeModel': z['dura_s'] = num(bb.get('lifespan'))
            elif tb == 'RefreshPierceModel': z['renova_perfuracao_a_cada_s'] = num(bb.get('interval')); z['renovacao_acelera_com_velocidade_de_ataque'] = bb.get('isBuffedByRate')
            elif tb == 'ClearHitBloonsModel': z['pode_acertar_o_mesmo_balao_de_novo_a_cada_s'] = num(bb.get('interval'))
            elif tb == 'CollideExtraPierceReductionModel': z['gasta_perfuracao_extra'][tag_pt(bb.get('bloonTag'))] = num(bb.get('extraAmount'))
            elif tb == 'RemoveBloonModifiersModel': z['tira'] = [k.replace('cleanse', '') for k, v in bb.items() if k.startswith('cleanse') and v is True]
            elif tb == 'TranceBloonModel':
                fd = bb.get('fakeDamage') or {}
                z['transe'] = {'balao_preso_gira_em_volta_do_totem': True, 'dura_s': num(bb.get('duration')), 'raio_do_giro': num(bb.get('orbitRadius')),
                               'radiusBloonSizeMultiplier': num(bb.get('radiusBloonSizeMultiplier')), 'speedMultiplier': num(bb.get('speedMultiplier')),
                               'moabOrbitSpeed': num(bb.get('moabOrbitSpeed')), 'cooldown_s': num(bb.get('cooldown')), 'maxDotDamage': num(bb.get('maxDotDamage')),
                               'dano_falso': num(fd.get('damage')), 'nao_prende': nao_estoura(fd.get('immuneBloonProperties', 0))}
        o['zona_do_totem'] = z
    return o

def r_rod(m, d):
    t = T(m)
    if t == 'LightningRodManagerModel': return {'tipos_de_dano_que_disparam_o_para_raios': m.get('damageTypesToZap')}
    if t == 'LightningRodEmitModel':
        p = m.get('projectile') or {}
        o = {'para_raios': projetil(p)}
        for b in p.get('behaviors') or []:
            if T(b) == 'LightningRodModel':
                o['raio'] = {'raio': num(b.get('radius')), 'cresce_com_alcance_do_macaco': b.get('scaleWithTowerRadius'), 'alcance_base': num(b.get('towerBaseRadius')),
                             'espera_entre_raios_s': num(b.get('zapCooldown')), 'damageAmount': num(b.get('damageAmount')), 'projetil_do_raio': projetil(b.get('projectile') or {})}
            if T(b) == 'AgeModel': o['para_raios_dura_s'] = num(b.get('lifespan'))
        return o
    if t == 'ActivateLightningRodZapModel':
        return {'a_cada_s': num(m.get('rate')), 'dano': num(m.get('damage')), 'perfuracao_por_pulo': num(m.get('piercePerJump')),
                'espera_por_pulo_s': num(m.get('delayPerJump')), 'dura_s': num(m.get('duration')), 'projetil': projetil(m.get('lightningRod') or {})}
    if t == 'StatePoppedBasedPierceModel':
        return {'quando_acerta_balao_em': m.get('bloonStates'), 'perfuracao_x': num(m.get('pierceMultiplier')), 'perfuracao_soma': num(m.get('pierceAdditive')),
                'limite': num(m.get('pierceCap')), 'dura_s': num(m.get('buffDuration')), 'mustBeModified': m.get('mustBeModified')}

def r_dms(m, d):
    dm = m.get('damageModifierModel') or {}
    fl = []
    for f in m.get('filters') or []:
        if T(f) == 'FilterInBaseTowerIdModel': fl.append('só macacos: ' + ', '.join(f.get('baseIds') or []))
        elif T(f) == 'FilterInTowerTiersModel':
            fl.append('só montagens com caminho 1 de {}-{}, caminho 2 de {}-{}, caminho 3 de {}-{}'.format(
                *[('5' if x >= 9999 else x) for x in (f['path1MinTier'], f['path1MaxTier'], f['path2MinTier'], f['path2MaxTier'], f['path3MinTier'], f['path3MaxTier'])]))
        else: fl.append(T(f))
    return {'bonus': {'contra': [tag_pt(x) for x in dm.get('tags') or [dm.get('tag')]], 'soma': num(dm.get('damageAddative')), 'multiplica': num(dm.get('damageMultiplier'))},
            'vale_pra': fl, 'mapa_todo': m.get('isGlobal'), 'vale_pro_proprio': m.get('appliesToOwningTower'), 'nao_soma': {'isUnique': m.get('isUnique'), 'mutatorId': m.get('mutatorId')}}

def r_avioes(m, d):
    w = (m.get('weapons') or [{}])[0]
    st = [b for b in w.get('behaviors') or [] if T(b) == 'SubTowerFilterModel']
    st = st[0] if st else {}
    return {'avioes_ao_mesmo_tempo_max': num(st.get('maxNumberOfSubTowers')), 'tipos': st.get('baseSubTowerIds'),
            'tenta_lancar_a_cada_s': num(w.get('rate')), 'checkForPreExisting': st.get('checkForPreExisting')}

def r_alt(m, d):
    ws = []
    for i, w in enumerate(m.get('weapons') or []):
        em = w.get('emission') or {}
        rot = [b.get('offsetRotation') for b in em.get('behaviors') or [] if T(b) == 'EmissionRotationOffTowerDirectionModel']
        o = {'arma_n': i, 'nome': (w.get('name') or '').replace('WeaponModel_', ''), 'recarga_s': num(w.get('rate')),
             'gira_em_relacao_ao_navio_graus': rot[0] if rot else None, 'sai_do_lado_x': num(w.get('ejectX')),
             'projeteis_por_tiro': emissao(em), 'projetil': projetil(w.get('projectile') or {})}
        for b in w.get('behaviors') or []:
            tb = T(b)
            if tb == 'FireAlternateWeaponModel': o['par'] = b.get('weaponId'); o['papel'] = 'principal: atira no alvo e, ao atirar, libera a secundária do mesmo par'
            elif tb == 'FireWhenAlternateWeaponIsReadyModel': o['par'] = b.get('weaponId'); o['papel'] = 'secundária: só atira depois que a principal do mesmo par atirou, e só em balão dentro do cone dela'
            elif tb == 'FilterTargetAngleFilterModel':
                o['so_mira_no_cone'] = {'abertura_graus': num(b.get('fieldOfView')), 'centro_em_relacao_ao_navio_graus': num(b.get('baseTowerRotationOffset')),
                                        'divide_alvos': b.get('shareFilterTargets'), 'minTimeBetweenFilterTargetsFrames': b.get('minTimeBetweenFilterTargetsFrames'),
                                        'minTimeBetweenFilterTargets_s': F(b.get('minTimeBetweenFilterTargetsFrames'))}
        ws.append(o)
    rot = [b for b in m.get('behaviors') or [] if T(b) == 'RotateToTargetModel']
    return {'ataque': (m.get('name') or '').replace('AttackModel_', '').strip('_'), 'alcance': num(m.get('range')),
            'navio_gira_pro_alvo': {'rotateTower': rot[0].get('additionalRotation') is not None and rot[0].get('rotateTower'), 'giro_extra_graus': rot[0].get('additionalRotation')} if rot else None,
            'armas': ws}

def tem_alt(o):
    if T(o) not in ATTACKS: return False
    return any(T(b) == 'FireWhenAlternateWeaponIsReadyModel' for w in o.get('weapons') or [] for b in (w.get('behaviors') or []))

def plane_spawner(o):
    return T(o) in ATTACKS and any(T(b) == 'SubTowerFilterModel' for w in o.get('weapons') or [] for b in (w.get('behaviors') or []))

ITENS = [
 (1, 'Druid', '0-5-0 Espírito da Floresta (Spirit of the Forest)', 'SpiritOfTheForest', tipo('SpiritOfTheForestModel'), r_spirit, True),
 (2, 'BoomerangMonkey', '5-0-0 Lorde dos Glaives (Glaive Lord): glaives que giram', 'Orbit', lambda o: T(o) == 'OrbitModel' or (T(o) in ATTACKS and 'Orbit' in (o.get('name') or '')), r_orbit, True),
 (3, 'Mermonkey', '0-0-4 e 0-0-5: Totem do Transe', 'TranceTotemSpawner', tipo('TranceTotemSpawnerModel'), r_trance, True),
 (4, 'MonkeySub', '0-5-0 Ataque Preventivo (Pre-emptive Strike)', 'PreEmptiveStrikeLauncher', tipo('PreEmptiveStrikeLauncherModel'), r_proj('projectileModel'), True),
 (5, 'Desperado', '0-0-2 a 0-0-5 (Nômade, Justiceiro, Vingador, Fantasma do Deserto)', 'VigilanteTowerBehavior', tipo('VigilanteTowerBehaviorModel'), r_vig, True),
 (6, 'SuperMonkey', '4-0-0 Templo do Sol e 5-0-0 Templo do Deus Sol: sacrifícios', 'MonkeyTemple / TempleTowerMutatorGroupTierOne / TierTwo',
  tipo('MonkeyTempleModel', 'TempleTowerMutatorGroupTierOneModel', 'TempleTowerMutatorGroupTierTwoModel'), r_temple, True),
 (7, 'WizardMonkey', '0-5-0 Mago Senhor Fênix (Wizard Lord Phoenix): fênix permanente', 'TowerCreateTower', tipo('TowerCreateTowerModel'), r_ctt, True),
 (8, 'Skywarden', '0-5-0 para-raios e 0-0-2+ perfuração em balão congelado', 'LightningRodManager / LightningRodEmit / ActivateLightningRodZap / StatePoppedBasedPierce',
  tipo('LightningRodManagerModel', 'LightningRodEmitModel', 'ActivateLightningRodZapModel', 'StatePoppedBasedPierceModel'), r_rod, True),
 (9, 'MortarMonkey', '0-5-0 Pop and Awe: bônus em BAD', 'DamageModifierSupport', tipo('DamageModifierSupportModel'), r_dms, True),
 (10, 'MonkeyBuccaneer', '4-0-0 Porta-Aviões e 5-0-0 Navio-Capitânia: aviões', 'SubTowerFilter (lançador de aviões)', plane_spawner, r_avioes, False),
 (11, 'MonkeyBuccaneer', 'todas as montagens: as duas armas laterais', 'FireWhenAlternateWeaponIsReady', tem_alt, r_alt, False),
]

COMO_LER = {
 'o_que_e': 'Os números dos comportamentos que no dados-macacos.json aparecem só com o nome (em outros_comportamentos). Um item por pedido (1 a 11). Em cada item, "variacoes" junta as montagens (com crosspath) em que o comportamento é IGUAL; "montagens" diz quais são. Montagem "Paragon" = o Paragon daquele macaco.',
 'campos': 'TODOS os campos do modelo, como estão no arquivo do jogo (Towers/<macaco>/<macaco>-XYZ.json), só sem os de visual/som. Os nomes dos campos são os do jogo. Torre criada dentro do modelo aparece como {"ver": "torre_criada"} e vem resumida em torre_criada.',
 'resumo': 'Os números principais em português, tirados dos campos. Projéteis no mesmo formato do dados-macacos.json (dano, perfuracao, filtros de Camo/MOAB/chefão, tipo_dano, nao_estoura, efeitos, sub-projéteis).',
 'onde': 'Onde o modelo está dentro do macaco: "no macaco" = direto no macaco; "ataque X > projétil Y" = dentro daquele ataque/projétil; "habilidade X" = dentro da habilidade.',
 'quadros': 'Campos que terminam em Frames são quadros. Converti pra segundos contando 60 quadros por segundo (é o ritmo da simulação do jogo; o número 60 não está nos arquivos).',
 'tipo_dano': 'immuneBloonProperties = o que NÃO estoura: 1 chumbo, 2 preto, 4 branco, 8 roxo, 16 congelado, 64 vidro (soma). 17 = Afiado (não estoura chumbo nem congelado). 0 = Normal (estoura tudo).',
 '1_druida': 'Três zonas de dano contínuo nas trepadeiras: perto (até closeRange do Druida), meio (até middleRange) e longe (acima disso). Em cada uma: damage por tique a cada interval s, +additive (e x multiplier) nos balões que têm alguma tag de bloonTagsList (Cerâmica e MOABs). Não tem filtro de MOAB nem de Camo (filterInvisible=false), então pega MOAB e Camo. Tipo de dano 17 = Afiado (não estoura chumbo nem congelado). Até onde vão: as trepadeiras nascem num raio circleRadius (360) em volta do Druida, só em pista que esteja na tela (onlyAffectOnscreen); como o mapa tem por volta de 300 de largura, na prática cobrem a pista toda (isso é leitura minha, a regra de onde cada trepadeira nasce fica no código). time/amountPerFrame/scaleTime controlam o crescimento visual. Como a distância é medida (do balão ou da trepadeira até o Druida) fica no código.',
 '2_bumerangue': 'O OrbitModel é só o visual (3 glaives girando, raio 20; o projétil dele não colide). O dano dos glaives é o ataque OrbitAttack: um projétil invisível de raio 30 em volta do macaco, criado a cada recarga_s (0,05 s), que vive 0,05 s. Não existe "um projétil por glaive": é um círculo só. A perfuração é desse círculo a cada 0,05 s.',
 '3_macaquatico': 'O Totem do Transe é uma torre criada (torre_criada). O que ele faz está em outros_comportamentos_campos: LinkProjectileRadiusToTowerRangeModel com um projétil que tem TranceBloonModel (balões presos girando em volta do totem: speedMultiplier, duration, orbitRadius, moabOrbitSpeed, cooldown) e o projétil vive lifespan s, com perfuração renovada a cada RefreshPierceModel.interval s. O raio desse projétil = alcance do totem.',
 '4_submarino': 'O míssil sai quando um MOAB nasce na entrada (a regra de "nascer na entrada" fica no código). Projétil PreEmptiveStrikeProjectile: instantâneo, depois cria TargetDamage (dano no MOAB alvo, só MOABs) e uma Explosion em volta (dano, perfuração, raio). Veja o resumo.projetil.',
 '5_desperado': 'loseLifeAttackSpeedBuff = recarga x0,6 por um tempo quando você perde vida; loseLifeRangeBuff = +alcance; duração e espera em quadros (15 s e 60 s a 60 quadros/s). bloonLeakValueModifier = multiplica o dinheiro que dá quando um balão escapa (a conta base fica no código). oneHealthHighestBloon: vazio no 0-0-2 e 0-0-3 (não tem a regra); Rainbow no 0-0-4 e 0-0-5 = enquanto o efeito dura, os balões até o Arco-íris que escapam tiram só 1 vida cada (pela descrição do Vingador). abilityCooldownScale = 0 em todas.',
 '6_templo': 'Cada item TempleTowerMutatorGroup é um nível de uma categoria (Primário, Militar, Mágico, Suporte). valor_sacrificado_a_partir_de (cost) = quanto dinheiro de torres daquela categoria precisa ser sacrificado pra ganhar aquele nível (10001 = mais de $10.000). Os efeitos dos níveis somam, menos os que têm some_quando: esses valem só até a categoria chegar no valor indicado (são trocados pelo nível de cima). ataque_novo vem no formato de ataque do dados-macacos.json. 4-0-0 usa TierOne, 5-0-0 usa TierTwo. Atenção: no 5-0-0, o ProjectileSize do Mágico 45001 (TrueTempleMagic8b) tem condição "vale até 45001" (o mesmo objeto do nível 25001, nome CheckTempleUnderLevelModel_25001_), então pelo arquivo ele nunca vale; no 4-0-0 ele não tem condição. Parece erro do jogo, mas está assim no arquivo. O que acontece com o segundo templo (Deus Sol Verdadeiro) e o efeito de cada tipo de macaco sacrificado individualmente (Anti-Bloon, Lenda da Noite) ficam no código.',
 '7_mago': 'TowerCreateTower cria a fênix permanente (PermaPhoenix) quando o upgrade é comprado. torre_criada traz alcance (global), ataques e o resto dos comportamentos.',
 '8_guardaceu': 'LightningRodManager: tipos de dano (Energy, Plasma) que, ao acertar um para-raios, fazem ele disparar raios. LightningRodEmit: o projétil que deixa o para-raios no chão (dura, raio, espera entre raios e o projétil do raio). ActivateLightningRodZap: o que a habilidade faz com os para-raios. StatePoppedBasedPierce: quando o projétil acerta um balão no estado bloonStates (Freeze = congelado), a perfuração vira x pierceMultiplier (+pierceAdditive) por buffDuration s. Se é por projétil ou pro macaco todo fica no código.',
 '9_morteiro': 'Bônus de dano contra BAD (+soma) que vale pra TODOS os Morteiros do mapa que passem no filtro de montagem (vale_pra). isUnique = não soma com outro igual. Pelo filtro, vale pros Morteiros com caminho do meio 4 ou 5 (e 0-2 nos outros). appliesToOwningTower=false: o próprio Morteiro que tem o 0-5-0 não recebe esse bônus por este modelo (se ele ganha por outro lugar fica no código).',
 '10_bucaneiro_avioes': 'O lançador de aviões é um ataque com SubTowerFilterModel: maxNumberOfSubTowers = quantos aviões ficam no mapa ao mesmo tempo. A cada "tenta_lancar_a_cada_s" ele tenta lançar outro se tiver menos que o máximo. torre_criada = o avião (ataques, e o TowerExpireModel = quanto tempo cada avião vive).',
 '11_bucaneiro_armas': 'As armas vêm em PARES (campo "par" = weaponId do jogo, não é a posição na lista): uma principal (FireAlternateWeaponModel) e uma secundária (FireWhenAlternateWeaponIsReadyModel) com o mesmo número. Par 1 = dardos, par 2 = Uvas (0-1-0+), par 3 = Canhão (0-3-0), par 4 = Canhão em arco (0-4-0+). A principal atira no alvo do ataque na recarga dela (o navio gira pra pôr um lado virado pro alvo: giro_extra -90) e, ao atirar, libera a secundária do par. A secundária tem recarga 0,05 s mas só atira depois de liberada, e escolhe o PRÓPRIO alvo, só entre os balões dentro do cone dela (so_mira_no_cone: abertura e centro em graus em relação ao navio, -90 = o lado oposto ao da principal). Resposta: não dispara sempre junto; cada lado mira sozinho; a secundária atira no máximo uma vez por tiro da principal e só em balão que esteja do lado dela. divide_alvos (shareFilterTargets) e minTimeBetweenFilterTargetsFrames (56 = 0,93 s) estão no arquivo; como eles mudam a escolha do alvo, e se a liberação fica guardada até aparecer balão no cone ou se perde, ficam no código. Curiosidade do arquivo: no 0-3-0 sobra a "Weapon Secondary" do par 1 sem a principal do par 1 (os dardos viraram canhão), então pelo arquivo ela nunca é liberada; no 0-3-1 ela já não aparece.',
}

def main(saida):
    out = []
    for n, torre, quando, comp, teste, resumo, par in ITENS:
        out.append({'n': n, 'macaco': torre, 'nome': nome_macaco(torre), 'o_que': quando, 'comportamento': comp,
                    'variacoes': coleta(torre, teste, resumo, par)})
    json.dump({'versao_jogo': V, 'como_ler': COMO_LER, 'itens': out}, open(saida, 'w'), ensure_ascii=False, indent=1)

_G = {m['id']: m for m in json.load(open(GERAIS))['macacos_e_herois']}
def nome_macaco(i):
    g = _G.get(i) or {}
    return {'pt': g.get('nome_pt'), 'en': g.get('nome_en')}

if __name__ == '__main__' or True:
    main(sys.argv[1])
