# Roteiro de prints dos mapas

Para o assistente que mexe no jogo no computador do dono. O objetivo é descobrir, em cada mapa, onde dá pra colocar macaco (terra, água, lugar bloqueado, objeto removível) e quanto espaço cada macaco ocupa. Quem lê os prints e pinta o mapa no site é o assistente do Kiro.

## Regras para todos os prints

- Jogo em **tela cheia**, sempre na **mesma resolução** (de preferência 1920×1080). Não mude a resolução no meio do trabalho.
- Use o modo **Sandbox** (dinheiro infinito). Se o Sandbox do mapa não estiver liberado, use Fácil · Padrão e não comece a rodada.
- Sem zoom, sem menu aberto e sem macaco selecionado, a não ser quando o passo pedir.
- Salve em **PNG**, com o nome `<id>__<passo>.png`. O id está na lista abaixo. Exemplo: `monkey-meadow__1-limpo.png`.
- **Não** suba os prints pro GitHub: são pesados demais. Mande pelo chat do Kiro, em lotes de até 10 imagens, na ordem da lista.

## Passos em cada mapa

1. **`1-limpo`**: o mapa assim que abre, sem nada colocado.
2. **`2-terra`**: coloque Dart Monkeys (Macaco Dardo) espalhados por **todo** lugar de terra onde o jogo deixar, com mais ou menos 1 Dart de espaço entre um e outro. Encoste o máximo possível na pista, nas árvores, nas pedras e na beira da água. Tire o print no fim.
3. **`3-agua`** (só se a coluna Água disser "sim"): faça o mesmo com Monkey Subs na água.
4. **`4-sem-obstaculos`** (só se a coluna Removíveis disser "sim"): remova todos os objetos removíveis e tire o print. Anote o preço de cada objeto.
5. **`5-depois-da-mudanca`** (só se a coluna "Muda no meio?" tiver texto): tire um print depois da mudança (rodada em que a água aparece, terreno que gira etc.) e anote a rodada.

Depois de cada mapa, escreva 2 ou 3 linhas no chat: objetos removíveis e preços, o que muda e em que rodada, e qualquer coisa estranha (lugar que parece livre mas não aceita macaco, lugar que bloqueia a visão dos tiros).

## Tamanho dos macacos (uma vez só, num mapa aberto como o Monkey Meadow)

- Para cada macaco: coloque **2 iguais encostados lado a lado**, o mais perto que o jogo deixar, e tire o print `tamanho__<id-do-macaco>.png` (exemplo: `tamanho__dart-monkey.png`).
- Para cada herói: coloque o herói encostado num Dart Monkey: `tamanho__<id-do-heroi>.png`.
- Macacos de água (Monkey Sub, Monkey Buccaneer) e o Admiral Brickell: faça isso na água de um mapa com água (por exemplo, In the Loop). O Brickell vai encostado num Monkey Sub.

## Ordem de trabalho

1. Primeiro faça **só os mapas 1 a 3** e mande. O assistente do Kiro confere se o formato serve.
2. Depois siga a lista, um nível de cada vez.

## Lista dos mapas (ordem do jogo)

### Iniciante (Beginner)

| # | id (nome do arquivo) | Nome no jogo | Água | Removíveis | Muda no meio? |
|---|---|---|---|---|---|
| 1 | `monkey-meadow` | Monkey Meadow | não | não |  |
| 2 | `in-the-loop` | In the Loop | sim | não |  |
| 3 | `tree-stump` | Tree Stump | não | não |  |
| 4 | `town-center` | Town Center | sim | não |  |
| 5 | `cubism` | Cubism | sim | não |  |
| 6 | `four-circles` | Four Circles | sim | não |  |
| 7 | `hedge` | Hedge | não | não |  |
| 8 | `end-of-the-road` | End of the Road | sim | não |  |
| 9 | `logs` | Logs | sim | não |  |
| 10 | `frozen-over` | Frozen Over | sim | não |  |
| 11 | `alpine-run` | Alpine Run | não | não |  |
| 12 | `park-path` | Park Path | sim | não |  |
| 13 | `carved` | Carved | sim | não |  |
| 14 | `winter-park` | Winter Park | sim | não |  |
| 15 | `candy-falls` | Candy Falls | sim | não |  |
| 16 | `lotus-island` | Lotus Island | sim | não |  |
| 17 | `skates` | Skates | sim | sim | Libera água depois. |
| 18 | `resort` | Resort | sim | não |  |
| 19 | `the-cabin` | The Cabin | sim | sim | Tem objetos removíveis (ex.: carro por $500). |
| 20 | `scrapyard` | Scrapyard | não | não |  |
| 21 | `one-two-tree` | One Two Tree | sim | não | A água só aparece a partir da rodada 4. |
| 22 | `middle-of-the-road` | Middle of the Road | sim | não |  |
| 23 | `tinkerton` | Tinkerton | sim | não |  |
| 24 | `spa-pits` | Spa Pits | sim | não |  |
| 25 | `three-mines-round` | Three Mines 'Round | sim | sim | Dá pra minerar cristais por dinheiro. |
| 26 | `skull-tweak` | Skull Tweak | sim | não |  |

### Intermediário (Intermediate)

| # | id (nome do arquivo) | Nome no jogo | Água | Removíveis | Muda no meio? |
|---|---|---|---|---|---|
| 27 | `cracked` | Cracked | sim | sim | A água só fica livre depois de remover a pedra (custa dinheiro). |
| 28 | `streambed` | Streambed | sim | sim |  |
| 29 | `chutes` | Chutes | sim | sim |  |
| 30 | `rake` | Rake | sim | sim |  |
| 31 | `spice-islands` | Spice Islands | sim | sim |  |
| 32 | `firing-range` | Firing Range | sim | sim |  |
| 33 | `downstream` | Downstream | sim | sim |  |
| 34 | `haunted` | Haunted | sim | sim |  |
| 35 | `moon-landing` | Moon Landing | não | não |  |
| 36 | `kartsndarts` | KartsNDarts | não | sim |  |
| 37 | `spring-spring` | Spring Spring | sim | não |  |
| 38 | `adoras-temple` | Adora's Temple | sim | não |  |
| 39 | `bazaar` | Bazaar | sim | sim |  |
| 40 | `encrypted` | Encrypted | sim | sim | A água do altar militar só aceita macacos Militares; as outras águas aceitam qualquer macaco de água. |
| 41 | `balance` | Balance | sim | não | 8 entradas, 2 ativas por vez. |
| 42 | `bloonarius-prime` | Bloonarius Prime | sim | sim |  |
| 43 | `quiet-street` | Quiet Street | sim | sim |  |
| 44 | `quarry` | Quarry | sim | não | Ganha uma segunda entrada a partir da rodada 39. |
| 45 | `covered-garden` | Covered Garden | sim | não |  |
| 46 | `polyphemus` | Polyphemus | sim | sim |  |
| 47 | `water-park` | Water Park | sim | não |  |
| 48 | `sulfur-springs` | Sulfur Springs | sim | não |  |
| 49 | `luminous-cove` | Luminous Cove | sim | não |  |
| 50 | `ancient-portal` | Ancient Portal | sim | não |  |
| 51 | `lost-crevasse` | Lost Crevasse | sim | não |  |
| 52 | `scrapyard-derby` | Scrapyard Derby | não | sim |  |

### Avançado (Advanced)

| # | id (nome do arquivo) | Nome no jogo | Água | Removíveis | Muda no meio? |
|---|---|---|---|---|---|
| 53 | `off-the-coast` | Off the Coast | sim | não |  |
| 54 | `cornfield` | Cornfield | não | sim |  |
| 55 | `underground` | Underground | não | não |  |
| 56 | `high-finance` | High Finance | sim | sim |  |
| 57 | `another-brick` | Another Brick | sim | sim |  |
| 58 | `peninsula` | Peninsula | sim | sim |  |
| 59 | `pats-pond` | Pat's Pond | sim | sim |  |
| 60 | `cargo` | Cargo | sim | sim |  |
| 61 | `spillway` | Spillway | sim | sim |  |
| 62 | `geared` | Geared | não | não | O terreno gira. |
| 63 | `mesa` | Mesa | não | sim |  |
| 64 | `x-factor` | X Factor | não | sim |  |
| 65 | `sunken-columns` | Sunken Columns | sim | sim |  |
| 66 | `midnight-mansion` | Midnight Mansion | não | sim |  |
| 67 | `erosion` | Erosion | sim | não | A borda cai na água e leva as torres junto. |
| 68 | `dark-path` | Dark Path | não | sim |  |
| 69 | `castle-revenge` | Castle Revenge | sim | não |  |
| 70 | `last-resort` | Last Resort | sim | sim | As pistas trocam a cada rodada. |
| 71 | `enchanted-glade` | Enchanted Glade | sim | não |  |
| 72 | `sunset-gulch` | Sunset Gulch | não | sim | Ganha uma segunda entrada a partir da rodada 39. |
| 73 | `party-parade` | Party Parade | não | não |  |
| 74 | `mushroom-grotto` | Mushroom Grotto | não | sim |  |
| 75 | `ascent` | Ascent | sim | não |  |
| 76 | `ship-capture` | Ship Capture | sim | sim | Libera água depois (abrindo a escotilha). |

### Especialista (Expert)

| # | id (nome do arquivo) | Nome no jogo | Água | Removíveis | Muda no meio? |
|---|---|---|---|---|---|
| 77 | `flooded-valley` | Flooded Valley | sim | sim |  |
| 78 | `infernal` | Infernal | sim | não |  |
| 79 | `bloody-puddles` | Bloody Puddles | sim | sim |  |
| 80 | `workshop` | Workshop | não | não |  |
| 81 | `quad` | Quad | sim | sim |  |
| 82 | `dark-castle` | Dark Castle | sim | sim |  |
| 83 | `muddy-puddles` | Muddy Puddles | sim | não |  |
| 84 | `ouch` | #Ouch | sim | sim | O wiki diz "Yes (Removable)": a água depende de um objeto removível. ⚠ Conferir no jogo. |
| 85 | `glacial-trail` | Glacial Trail | sim | não |  |
| 86 | `dark-dungeons` | Dark Dungeons | sim | sim |  |
| 87 | `sanctuary` | Sanctuary | sim | não |  |
| 88 | `ravine` | Ravine | não | sim | Tem rio, mas o wiki diz que a água é toda bloqueada: não dá pra colocar macaco de água. ⚠ Conferir no jogo. |
| 89 | `tricky-tracks` | Tricky Tracks | não | não |  |

### ids dos macacos

`dart-monkey`, `boomerang-monkey`, `bomb-shooter`, `tack-shooter`, `ice-monkey`, `glue-gunner`, `desperado`, `sniper-monkey`, `monkey-sub`, `monkey-buccaneer`, `monkey-ace`, `heli-pilot`, `mortar-monkey`, `dartling-gunner`, `wizard-monkey`, `super-monkey`, `ninja-monkey`, `alchemist`, `druid`, `mermonkey`, `skywarden`, `banana-farm`, `spike-factory`, `monkey-village`, `engineer-monkey`, `beast-handler`, `bloonscrapper`

### ids dos heróis

`quincy`, `gwendolin`, `striker-jones`, `obyn-greenfoot`, `captain-churchill`, `benjamin`, `ezili`, `pat-fusty`, `adora`, `admiral-brickell`, `etienne`, `sauda`, `psi`, `geraldo`, `corvus`, `rosalia`, `silas`, `dan-d-monke`
