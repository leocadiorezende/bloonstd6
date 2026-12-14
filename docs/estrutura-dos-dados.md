# Estrutura dos dados (proposta da Etapa 1)

Todos os arquivos ficam em `data/`. São texto puro (JSON) e podem ser abertos em qualquer editor, até o Bloco de Notas.
Todo arquivo começa com os mesmos campos:

```json
{
  "_sobre": "explicação curta do arquivo",
  "versao_jogo": "58.2",
  "consultado_em": "2026-12-12",
  ...
}
```

## Regra do selo "⚠ verificar"

Todo item (macaco, upgrade, herói, balão, mapa, rodada) tem dois campos:

- `"verificar": true/false`: se for `true`, o site mostra o selo **⚠ verificar**.
- `"verificar_campos": [...]`: diz *o que* precisa conferir, por exemplo `["nome.pt"]` ou `["muda.perfuracao"]`. O site mostra isso quando você passa o mouse no selo.

Valor que não consegui confirmar fica `null` (vazio) e entra em `verificar_campos`. Nada é chutado.

Quando o único campo a conferir é o nome em português (`["nome.pt"]`), o selo aparece menor: **⚠ nome PT**.

## Idioma na tela

O site mostra tudo em **português**. Ao abrir um macaco, upgrade, balão ou mapa, aparece o nome em inglês logo abaixo, e um botão **"Ver em inglês"** troca os textos daquele item pro original do jogo.

---

## `data/towers.json` (macacos)

Exemplo completo já preenchido: Dart Monkey e Ninja Monkey (ver o próprio arquivo).

```json
{
  "id": "dart-monkey",                 // usado na imagem: public/img/towers/dart-monkey.png
  "nome": { "en": "Dart Monkey", "pt": "Macaco Dardo" },
  "categoria": "Primary",              // Primary | Military | Magic | Support
  "onde_coloca": "terra",              // terra | agua | ambos
  "preco": { "easy": 170, "medium": 200, "hard": 215, "impoppable": 240 },
  "tipo_dano": "sharp",
  "stats": { "dano": 1, "perfuracao": 2, "projeteis": 1, "recarga_s": 0.95, "alcance": 32 },
  "capacidades": { "camo": false, "lead": false, "purple": true, "black": true,
                   "white": true, "frozen": false, "moab": true },
  "paragon": "Apex Plasma Master",
  "fontes": [...],
  "verificar": false, "verificar_campos": [],
  "caminhos": [ { "caminho": "top", "upgrades": [ 5 upgrades ] }, middle, bottom ]
}
```

Cada upgrade:

```json
{
  "tier": 2,
  "nome": { "en": "Enhanced Eyesight", "pt": "Visão Aprimorada" },
  "preco": { "easy": 170, "medium": 200, "hard": 215, "impoppable": 240 },
  "xp_desbloqueio": 100,
  "descricao_jogo": "texto oficial em inglês (do jogo, via wiki)",
  "efeito": "resumo em português do que muda",
  "muda": { "alcance_mais": 8 },       // o que o simulador usa (ver abaixo)
  "ganha": ["camo"],                   // capacidades novas: camo, lead, purple, black, white, frozen, moab, remove_camo
  "ataque_extra": null,                // ex.: Flash Bomb, Sticky Bomb
  "habilidade": null,                  // nome da habilidade ativa, se tiver
  "verificar": true, "verificar_campos": ["nome.pt"]
}
```

Campos do `muda` (só o que o wiki diz, sem inventar):
`dano`, `perfuracao`, `projeteis`, `recarga_s`, `alcance` (valor novo) ·
`recarga_mult`, `alcance_mult` (multiplica) · `alcance_mais` (soma) ·
`bonus_dano` (`{ceramic, moab, lead, fortified}`) · `critico` (`{dano, a_cada}`).

**Como o site calcula um macaco 2-0-3, por exemplo:** começa pelos `stats` e `capacidades` da base e aplica, em ordem, os upgrades comprados de cada caminho. É uma aproximação: o jogo tem interações entre caminhos que o wiki nem sempre detalha.

## `data/heroes.json` (heróis)

```json
{
  "id": "quincy",
  "nome": { "en": "Quincy", "pt": "Quincy" },
  "preco": { "easy": 460, "medium": 540, "hard": 585, "impoppable": 650 },
  "capacidades": { ... igual aos macacos ... },
  "stats": { ... nível 1 ... },
  "niveis": [
    { "nivel": 1, "efeito": "...", "muda": {}, "ganha": [] },
    ... até 20
  ],
  "habilidades": [ { "nivel": 3, "nome": "Rapid Shot" }, { "nivel": 10, "nome": "Storm of Arrows" } ],
  "verificar": false, "verificar_campos": []
}
```

## `data/bloons.json` (balões e propriedades)

```json
{
  "id": "ceramic",
  "nome": { "en": "Ceramic", "pt": "Cerâmica" },
  "classe": "normal",                  // normal | moab
  "vida": 10,
  "rbe": 104,
  "filhos": [ { "id": "rainbow", "qtd": 2 } ],
  "imunidades": [],                    // texto: "explosão", "gelo", "fogo/plasma/laser/energia", "pontudo"...
  "exige": [],                         // capacidades que a torre precisa ter pra causar dano
  "verificar": false, "verificar_campos": []
}
```

- Exemplos de `exige`: Lead → `["lead"]`, Black → `["black"]`, Zebra → `["black","white"]`, MOAB → `["moab"]`, DDT → `["camo","lead","black","moab"]`.
- **Propriedades** (Camo, Regrow, Fortified) ficam numa lista separada no mesmo arquivo, com o efeito (ex.: Fortified dobra a vida de Lead, Ceramic e MOABs).
- **"Quais macacos dão conta"** não fica guardado. O site calcula isso direto do `towers.json`, então quando você corrigir um macaco a tela de balões se atualiza sozinha.

## `data/rounds.json` (rodadas)

Fonte: tabela "Rounds (BTD6)" do Bloons Wiki (rodadas normais 1 a 140).

```json
{
  "regras_xp": {
    "fonte": "https://bloons.fandom.com/wiki/Experience_Points",
    "xp_rodada": "rodada 1 = 40; +20 por rodada até a 20; +40 por rodada da 21 à 50; +90 por rodada da 51 em diante",
    "bonus_mapa": { "Beginner": 1.0, "Intermediate": 1.1, "Advanced": 1.2, "Expert": 1.3 },
    "freeplay": "30% até a rodada 100, 10% depois",
    "xp_torre": "o XP da rodada é dividido entre os macacos pelo dinheiro gasto em cada um (herói não conta)"
  },
  "regras_dinheiro": {
    "bonus_fim_rodada": "100 + número da rodada",
    "por_estouro": 1,
    "taxa_por_estouro": [ { "a_partir": 51, "pct": 50 }, { "a_partir": 61, "pct": 20 }, { "a_partir": 86, "pct": 10 },
                          { "a_partir": 101, "pct": 5 }, { "a_partir": 121, "pct": 4 } ]
  },
  "rodadas": [
    {
      "rodada": 24,
      "baloes": [ { "id": "blue", "qtd": 20, "props": [] }, { "id": "green", "qtd": 1, "props": ["camo"] } ],
      "xp": 580,                       // calculado pela regra acima (sem bônus de mapa)
      "rbe": null,                     // vem da tabela do wiki
      "dinheiro_rodada": null,         // vem da tabela do wiki
      "ameacas": ["camo"],             // calculado: camo, lead, purple, fortified, moab, bfb, zomg, ddt, bad
      "verificar": false, "verificar_campos": []
    }
  ]
}
```

## `data/maps.json` (mapas)

```json
{
  "id": "monkey-meadow",               // imagem: public/img/maps/monkey-meadow.png
  "nome": { "en": "Monkey Meadow", "pt": "..." },
  "dificuldade": "Beginner",           // Beginner | Intermediate | Advanced | Expert
  "update": null,                      // update em que entrou
  "agua": false,
  "entradas": 1, "saidas": 1,
  "grade": { "colunas": 20, "linhas": 12 },   // A1..T12, desenhada por cima da imagem
  "caminho": null,                     // lista de pontos da grade, só se eu conseguir confirmar
  "verificar": true, "verificar_campos": ["nome.pt", "caminho"]
}
```

## `data/knowledge.json` (Conhecimento Símio) — arquivo novo

Todos os pontos de Monkey Knowledge das 6 árvores (Primary, Military, Magic, Support, Heroes, Powers), incluindo os 11 do update 58.

```json
{
  "id": "more-cash",
  "nome": { "en": "More Cash", "pt": "Mais Dinheiro" },
  "arvore": "Primary",
  "requisitos": ["cheaper-solution", "bonus-monkey"],
  "custo_mm": 1000,
  "efeito": "Começa a partida com $200 a mais.",
  "adicionado_em": null,               // ex.: "58.0" pros pontos novos
  "simulador": { "tipo": "dinheiro_inicial", "valor": 200 },   // null = não entra no cálculo
  "verificar": true, "verificar_campos": ["nome.pt"]
}
```

- O campo `simulador` diz se o ponto muda a conta (dinheiro inicial, desconto, perfuração, alcance...). Ponto que não dá pra calcular (ex.: "mais Monkey Money") aparece na lista com "não entra no cálculo".
- O topo do arquivo guarda a data e a versão: `"ultimo_update": { "versao": "58.0", "data": "2026-12-01", "pontos_novos": [...] }`.

## Guia de XP (calculado, sem arquivo próprio)

Usa `regras_xp` do `rounds.json` e a dificuldade de cada mapa em `maps.json`:

- **XP da conta:** tabela com o XP total de cada combinação de dificuldade do mapa × modo. Exemplo: Expert + Impoppable ou CHIMPS = 231.150 × 1,3 = 300.495 XP. Os melhores mapas aparecem primeiro.
- **Pra quem está começando:** como o XP de torre é dividido pelo dinheiro gasto, o guia mostra jogadas pra concentrar XP num macaco (uma base barata que vence sozinha, e o resto do dinheiro no macaco que você quer upar).

---

## Desafio do Dia (o que o formulário guarda)

O desafio fica salvo no navegador. Ele não vai pros JSONs do jogo.

```json
{
  "mapa": "monkey-meadow", "dificuldade": "medium", "modo": "standard",
  "rodada_inicial": 1, "rodada_final": 40, "dinheiro_inicial": 650, "vidas": 150,
  "macacos": { "dart-monkey": { "liberado": true, "tier_max": [3, 3, 3], "limite": null } },
  "herois": ["quincy"],
  "modificadores": {
    "dinheiro_dobro": true,
    "monkey_knowledge": "todos",       // "todos" | "sem_ultimo_update" | "nenhum" | "personalizado"
    "monkey_knowledge_pontos": [],     // usado só no "personalizado": lista dos pontos ligados
    "poderes": false,
    "vender": false,
    "renda_extra": true,
    "velocidade_baloes_pct": 100, "vida_baloes_pct": 100,
    "vida_ceramica_pct": 100, "vida_moab_pct": 100
  }
}
```

## Como as estratégias são escolhidas

O site não mostra todas as combinações. Ele mostra **as 3 melhores**, ordenadas assim:

1. **Folga:** a estratégia nunca fica no limite. Em toda rodada sobra dinheiro (no mínimo 15% de reserva) e a força estimada fica pelo menos 1,5× acima da vida da rodada. Rodada com pouca folga aparece em amarelo. Rodada sem cobertura aparece em vermelho, com o motivo.
2. **Simplicidade:** menos macacos diferentes e menos ações na linha do tempo.

O XP da conta não entra na ordem porque é o mesmo pra qualquer estratégia que vença o desafio. Ele aparece no topo do resultado ("este desafio dá X XP").

Cada estratégia pode ser recalculada com o Conhecimento Símio em **Todos**, **Todos menos os do último update** (mostrando quais são e a data), **Nenhum** ou **Personalizado**.
