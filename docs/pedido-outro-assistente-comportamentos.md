# Pedido pro outro assistente: números dos comportamentos que causam dano (texto pronto pra colar)

Oi! Preciso de mais um arquivo, `BloonsTD6-mapas/dados-comportamentos.json`, no mesmo branch (`etapa-2-macacos-baloes`), sem zip cru do jogo. Coloque o programa que gera o arquivo no kit e atualize o `como-extrair.txt`.

Os guias da comunidade que venceram no CHIMPS mostram rodadas vermelhas na conta do site. Uma causa é que estes comportamentos aparecem no `dados-macacos.json` só com o nome (em `outros_comportamentos`), sem números. Para cada um, em cada montagem em que ele aparece (com crosspath), mande todos os campos do modelo, no formato dos outros arquivos (dano, perfuração, intervalo, raio, duração, quantos ao mesmo tempo, filtros de Camo/MOAB/chefão, tipo de dano e o que não estoura):

1. Druida 0-5-0 `SpiritOfTheForest`: as trepadeiras na pista (dano por tique, intervalo, dano perto e longe do Druida, até onde vão, se pegam MOAB).
2. Bumerangue 5-0-0 `Orbit`: os glaives que giram em volta (quantos, dano, perfuração, intervalo).
3. Macaquático 0-0-4 e 0-0-5 `TranceTotemSpawner`: o que o totem faz.
4. Submarino 0-5-0 `PreEmptiveStrikeLauncher`: o míssil que acerta o MOAB que entra.
5. Desperado 0-0-2 a 0-0-5 `VigilanteTowerBehavior`.
6. Super Macaco 4-0-0 e 5-0-0 `MonkeyTemple`, `TempleTowerMutatorGroupTierOne` e `TierTwo` (o que o Templo ganha com cada sacrifício).
7. Mago 0-5-0 `TowerCreateTower`.
8. Skywarden 0-5-0 `LightningRodManager` e 0-0-2 a 0-0-4 `StatePoppedBasedPierce`.
9. Morteiro 0-5-0 `DamageModifierSupport`.
10. Bucaneiro 4-0-0 e 5-0-0: quantos aviões ficam no mapa ao mesmo tempo (o site usa 3, pelo Bloons Wiki).
11. Bucaneiro, todas as montagens: a arma com `FireWhenAlternateWeaponIsReady`. Ela dispara toda vez junto com a outra, cada lado do navio mira sozinho, ou só atira em quem está daquele lado?

Se algum comportamento não tiver número nos arquivos (ficar só no código), escreva isso no `como_ler`, como no `dados-lentidao.json`.
