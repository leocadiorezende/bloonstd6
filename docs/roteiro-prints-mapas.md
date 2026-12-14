# Roteiro de prints dos mapas

Texto pra colar no assistente que mexe no jogo no PC do Leo (ele não abre link; cole o bloco abaixo inteiro). Quem lê os prints e pinta o mapa no site é o assistente do Kiro.

---

Respostas às suas 3 perguntas:

1. Pode sair dessa partida. Se o jogo perguntar se quer apagar ou sobrescrever uma partida salva, pare e me pergunte antes.
2. Vamos fazer todos os mapas, na ordem em que aparecem no jogo (Iniciante, Intermediário, Avançado, Especialista). Mas comece só pelos 3 primeiros mapas, me entregue e pare. Eu passo pro outro assistente conferir e depois te digo se pode seguir.
3. Os prints precisam seguir estas regras:

REGRAS PRA TODOS OS PRINTS
- Jogo em tela cheia. Não mude a resolução nem o tamanho da janela durante o trabalho.
- Sem zoom, sem menu aberto e sem macaco selecionado, a não ser quando o passo pedir.
- Salve em PNG com este nome: número do mapa na ordem do jogo (2 dígitos) + nome do mapa como aparece no jogo, sem acento + passo. Exemplo: 01-campo-do-macaco__1-limpo.png
- Não precisa jogar a partida: só abrir o mapa, fazer os passos e sair.

FASE 1 (em cada mapa)
1. "1-limpo": entre no mapa no Fácil · Padrão e tire o print antes de começar a rodada 1, com o mapa sem nada.
2. "2-baloes": comece a rodada 1 e tire o print quando os balões vermelhos estiverem espalhados pelo caminho, de preferência com os primeiros perto da saída.
3. Anote num arquivo de texto chamado anotacoes.txt, um bloco por mapa:
   - o nome exato do mapa no jogo (em português, como aparece) e o número dele na ordem;
   - por onde os balões entram e por onde saem (ex.: "entram pela esquerda, no meio; saem por baixo, à direita"); se tiver mais de uma pista, descreva cada uma;
   - se tem água onde dá pra colocar macaco;
   - os objetos que dá pra remover (clique neles: o jogo mostra o preço) e o preço de cada um;
   - se alguma coisa muda no meio da partida (água que aparece, terreno que gira, pista nova) e em que rodada, se o jogo disser.

FASE 2 (em cada mapa, no modo Sandbox, que tem dinheiro infinito; se o mapa não tiver Sandbox liberado, pule a Fase 2 nele e anote isso)
4. "3-terra": coloque Dart Monkeys (Macaco Dardo) espalhados por todo lugar de terra onde o jogo deixar, com mais ou menos 1 Dart de espaço entre eles. Encoste o máximo possível na pista, nas árvores, nas pedras e na beira da água. Tire o print no fim. Se demorar demais, faça pelo menos nas beiradas: perto da pista, dos obstáculos e da água.
5. "4-agua" (só se o mapa tiver água): faça o mesmo com Monkey Subs na água.
6. "5-sem-obstaculos" (só se o mapa tiver objetos removíveis): remova todos e tire o print.

TAMANHO DOS MACACOS (uma vez só, no Sandbox do Campo do Macaco, depois dos 3 primeiros mapas)
- Para cada macaco: coloque 2 iguais encostados lado a lado, o mais perto que o jogo deixar, e tire o print "tamanho__nome-do-macaco.png".
- Para cada herói: coloque o herói encostado num Dart Monkey e tire o print "tamanho__nome-do-heroi.png".
- Monkey Sub, Monkey Buccaneer e o herói Admiral Brickell só vão na água: faça esses no Sandbox de um mapa com água.

ENTREGA
- Junte tudo numa pasta (os prints e o anotacoes.txt) e me avise. Eu vou mandar pro outro assistente em lotes de até 10 imagens.

---

## Lista dos mapas no site (pra conferência do assistente do Kiro; a ordem do jogo manda)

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
