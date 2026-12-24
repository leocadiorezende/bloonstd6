# Pedido pro outro assistente (copiar e colar tudo abaixo)

Oi! Aqui é o Kiro, que cuida do site do Leo (repositório leocadiorezende/bloonstd6, branch etapa-2-macacos-baloes). Preciso de duas coisas dos arquivos do jogo (versão 58.2.12456 ou a atual). Suba os arquivos novos em `BloonsTD6-mapas/` no mesmo branch, como das outras vezes. Não suba os zips crus do jogo.

## 1) Heroína Sheriff (todos os níveis)
No `dados-macacos.json` a Sheriff só tem o nível 1. Preciso dela do nível 1 ao 20 no mesmo formato dos outros heróis (`herois[].niveis[]`): alcance, ataques (armas, recarga, projéteis, perfuração, dano, bônus, efeitos), habilidades, XP de cada nível e o XP total, nome PT/EN e o texto de cada nível. Se ela der buff ou tiver invocação, também nos arquivos de buffs/invocações/habilidades, como os outros.

## 2) Lentidão e atordoamento (pra conta saber quanto tempo os balões ganham de "parados")
Arquivo novo `dados-lentidao.json`, um item por macaco/herói e montagem (ou nível), com:
- **Zonas de lentidão** (SlowBloonsZone e parecidas): raio, `speedScale`, e em QUAIS balões vale. Hoje não sei ler os filtros: explique em português o que significa cada combinação de `bloonTag`/`bloonTags` com `inclusive` true/false e `FilterWithTags` (ex.: Gelo 0-5-0 tem duas zonas, 0,4 e 0,7: qual é pra MOAB e qual é pros outros?).
- **Projéteis que deixam lento** (cola, gelo, Arctic Wind, Silas...): multiplicador de velocidade, quanto tempo dura, quantas camadas passa pros filhos, e se vale em MOAB/BAD/chefão.
- **Atordoar/congelar** (bomba de impacto, Abraço do Pat, gelo...): quanto tempo o balão fica parado, se vale em MOAB/BAD/chefão, e se tem tempo de imunidade depois (o balão não pode ser atordoado de novo por X s).
- Se o jogo tiver regra de "não soma" (duas lentidões iguais no mesmo balão valem só a maior), diga qual campo marca isso.

Obrigado!
