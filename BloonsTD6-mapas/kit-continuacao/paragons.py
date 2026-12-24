"""dados-paragons.json: os 14 Paragons (grau 1) + regras de grau do paragonDegreeData.json."""
import json, sys, os, glob
src = open('/home/claude/m/macacos.py').read().replace("if __name__ == '__main__':", "if False:")
exec(src)
PD = json.load(open('/home/claude/z2/paragonDegreeData.json'))
out = []
for f in sorted(glob.glob('/home/claude/z1/Towers/*/*-Paragon.json')):
    b = os.path.basename(f)[:-len('-Paragon.json')]
    base = json.load(open(f'/home/claude/z1/Towers/{b}/{b}.json')); t = json.load(open(f))
    pu = base.get('paragonUpgrade') or {}; pn = (pu.get('upgrade') if isinstance(pu, dict) else None) or f'{b} Paragon'
    ui = upgrade_info(pn) if pn else None
    e = estado(t)
    out.append({'macaco': b, 'id_upgrade': pn, 'nome': nome(pn, pn) if pn else None,
                'descricao': {'pt': pt(f'{pn} Description'), 'en': en(f'{pn} Description')} if pn else None,
                'preco_base': (ui or {}).get('cost'), 'preco_por_dificuldade': precos(ui['cost']) if ui else None,
                'grau_1': e, 'arquivo': f'Towers/{b}/{b}-Paragon.json'})
extras = {}
for n in ['BuccaneerParagonPlane', 'SentryParagon', 'SentryParagonBlue', 'SentryParagonGreen', 'SentryParagonRed', 'SentryParagonChild', 'ParagonPowerTotem']:
    for f in glob.glob(f'/home/claude/z1/Towers/{n}/*.json'):
        extras[os.path.basename(f)[:-5]] = estado(json.load(open(f)))
regras = {k: v for k, v in PD.items() if k != '$type'}
como = {
 'origem': 'Towers/<Macaco>/<Macaco>-Paragon.json (zip 1) pros ataques no grau 1; paragonDegreeData.json (zip 2) pras regras de grau. Versão 58.2.12456.',
 'grau_1': 'Estado completo do Paragon no grau 1, no mesmo formato do dados-macacos.json (alcance, ataques, habilidades, sub_torres...). Os bônus contra Chefão/MOAB aparecem em "bonus" de cada projétil.',
 'torres_extras_dos_paragons': 'Unidades que alguns Paragons criam (aviões do Navarca, sentinelas do Mestre Construtor) e o Totem de Poder.',
 'preco': 'preco_base = Médio; por dificuldade com 0,85 / 1 / 1,08 / 1,2096, arredondado pra 5.',
 'regras_de_grau': 'Valores do arquivo paragonDegreeData.json, sem interpretação: powerDegreeRequirements = poder mínimo de cada grau (índice 0 = grau 1, até o grau 100); maxPowerFromMoneySpent / moneySpentOverX = poder do dinheiro gasto (o wiki explica como 1 de poder a cada preço_do_paragon/20.000 gastos nos macacos sacrificados), maxPowerFromPops / popsOverX = 1 de poder a cada 180 estouros (ou dano) dos sacrificados, cashEarnedContributionModifier = dinheiro gerado conta 4x menos que estouro, maxPowerFromTier5Count / tier5TowersMultByX = 6.000 de poder por tier 5 sacrificado além dos 3 obrigatórios (máx. 50.000), maxPowerFromNonTier5Count / nonTier5TowersMultByX = upgrades não-tier-5 (100 por upgrade; o limite neste arquivo é 0), paidContributionPenalty = dinheiro colocado direto no controle deslizante rende 5% menos, MaxInvestment = limite do controle deslizante. Totem de Poder do Geraldo: 2.000 de poder cada (wiki; não está neste arquivo).',
 'crescimento_por_grau': 'Também do arquivo: damagePercentPerDegree 1 / damageIncreasePerDegree 1 / damageIncreaseForDegrees 10, piercePercentPerDegree 1 / pierceIncreasePerDegree 0,1, attackCooldownReductionX 50, bonusBossDamagePercent 0,25 a cada bonusBossDamagePerDegrees 20 graus. A conta exata (como esses números viram dano, perfuração e recarga em cada grau) fica no código; pelo wiki: +1 de dano a cada 10 graus, perfuração +1% e +0,1 por grau, recarga cai com a raiz do grau, e +25% de dano em Chefão a cada 20 graus.',
 'chimps': 'Os arquivos não marcam se Paragon vale no CHIMPS (a regra ChimpsModModel fica no código). O que está nos arquivos do CHIMPS: Fazenda de Bananas travada, sem vender, sem Conhecimento Símio, sem continuar, 1 vida, começa na 6 e vai até a 100.',
}
json.dump({'versao_jogo': V, 'como_ler': como, 'regras_de_grau': regras, 'paragons': out, 'torres_extras_dos_paragons': extras}, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
print(len(out), [(p['macaco'], p['nome'] and p['nome']['pt'], p['preco_base']) for p in out])
