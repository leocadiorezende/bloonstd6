"""dados-invocacoes.json: zumbis do Necromante, sentinelas, feras, druida, Macaquático, Guardacéu, Usina de Espinhos (estado completo por montagem)."""
import json, sys
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)
ALVO = ['WizardMonkey', 'EngineerMonkey', 'BeastHandler', 'Druid', 'Mermonkey', 'Skywarden', 'SpikeFactory']
G = {m['id']: m for m in json.load(open(GERAIS))['macacos_e_herois']}
out = []
for b in ALVO:
    m = macaco(G[b])
    ests = [m['montagem_0_0_0']] + [u for c in m['caminhos'] for u in c['upgrades']]
    out.append({'id': b, 'nome': m['nome'], 'montagens': [{k: u.get(k) for k in ('montagem', 'nome', 'alcance', 'ataques', 'sub_torres', 'ataques_especiais', 'habilidades') if u.get(k)} for u in ests]})
como = {
 'o_que_e': 'Recorte do dados-macacos.json só com os macacos que criam unidades/invocações, já com os campos novos: emissao (como nascem), anda_pela_pista (velocidade e quanto tempo vive o que anda pela pista), dura_s / dura_rodadas (quanto tempo o projétil fica), efeito "cria torre" com os ataques da torre criada (sentinelas do Engenheiro, etc.), sub_torres (feras, totens) e ataques_especiais.',
 'necromante': 'Mago 0-0-4 e 0-0-5: arma com emissao NecromancerEmission. maxRbeStored = tamanho do "cemitério" (RBE dos balões estourados guardado perto do mago, por NecromancerZone = no alcance do ataque), maxRbeSpawnedPerSecond = RBE que vira zumbi por segundo, minBloonsSpawnedPerWave / maxBloonsSpawnedPerWave = zumbis por onda (uma onda a cada recarga_s), maxPiercePerBloon = perfuração máxima de cada zumbi (o zumbi gasta 1 por balão acertado), roundsBeforeDecay = rodadas até o cemitério esvaziar, damageStackMax/damageRbePerStack e rateStackMax/rateRbePerStack = bônus de dano e velocidade conforme o cemitério enche. O zumbi anda pela pista ao contrário (anda_pela_pista: velocidade e dura_s). 0-0-5: segunda arma PrinceOfDarknessEmission = zumbis MOAB (alternateProjectile), dano e perfuração no projétil; PrinceOfDarknessZombieBuff (dados-buffs.json) dá +3 de dano aos zumbis e 1,5x a distância. A regra exata de como o RBE vira zumbis fica no código.',
 'usina': 'Usina de Espinhos: as pilhas são projéteis "solta_na_pista": perfuracao = quantos balões a pilha aguenta, dura_s = quanto tempo fica, dura_rodadas = quantas rodadas fica (quando passa de 1).',
}
json.dump({'versao_jogo': V, 'como_ler': como, 'macacos': out}, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
