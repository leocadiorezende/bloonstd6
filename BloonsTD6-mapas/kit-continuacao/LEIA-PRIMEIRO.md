# Kit de continuação — dados do Bloons TD 6 pro site do Leo

Versão do jogo: 58.2.12456 (Steam). Tudo sai dos arquivos do jogo, sem abrir o jogo.

## Onde estão as coisas no PC do Leo
- Jogo: C:\Program Files (x86)\Steam\steamapps\common\BloonsTD6
  - Mapas: BloonsTD6_Data\StreamingAssets\aa\StandaloneWindows64\Full\map_<id>_scenes_all_*.bundle
  - Textos (todas as línguas): ...\Full\localization_assets_all_*.bundle (TextAssets "English" e "Portuguese (Brazil)", XML)
  - Scripts (nomes das classes): ...\Full\7d0f77627d54516d3b1c058210a64df4_monoscripts_*.bundle
  - Lista de mapas na ordem do jogo + dificuldade + água: ...\Full\game_data_assets_all_*.bundle → MonoBehaviour "GameData" → mapSet (Maps.items)
- Exportação do Mod Helper (já feita, o mod JÁ FOI DESINSTALADO): Imagens\BloonsTD6-mapas\arquivo 1.zip (Bloons, Powers, Rounds, Towers, Upgrades) e arquivo 2.zip (Knowledge, Maps, Mods, IncomeSets, Bosses, textTable.json, paragonDegreeData.json). NÃO subir esses zips no GitHub (são dados crus do jogo).
- Entregas: Imagens\BloonsTD6-mapas e repo github.com/leocadiorezende/bloonstd6, branch etapa-2-macacos-baloes, pasta BloonsTD6-mapas.

## Feito
- dados-mapas.json + anotacoes.txt + imagens dos mapas 1-3 (Campo dos Símios, No Loop, Ajuste da Caveira).
- Parte 1: dados-gerais.json (tamanho/onde de 46 macacos e heróis, preços por dificuldade, velocidade dos balões, dificuldades e modos). Gerado por gerais.py.

- Parte 2 (em andamento): lotes subidos ficam em dados-mapas.json/anotacoes.txt/NN-slug__3-areas.jpg. Ver "Parte 2 — como continuar" lá embaixo pra saber até qual mapa já foi.

## Falta (pedido do Kiro, nesta ordem)
- Parte 2: mapas restantes em lotes de ~10 no mesmo dados-mapas.json, com campos novos: caminhos "usado_por"/"quando"; áreas desligadas "quando"; removíveis com formato/posição, preço por dificuldade (custo base x multiplicador da dificuldade, arredondado pra 5) e áreas liberadas; tipo "bloqueia_visao" se existir; regra da TallLand no como_ler; ordem das pistas se os dados disserem; "nome_en" em todos (também nos 3 primeiros). Imagens: só __3-areas em JPG qualidade 80 (<500 KB).
- Parte 3: FEITA (ver "Parte 3 — como foi feita" lá embaixo).
- Parte 4: FEITA (ver "Parte 4 — rodadas" lá embaixo).
- Parte 5: FEITA (ver "Parte 5" lá embaixo). Todas as partes pedidas estão feitas.
- como-extrair.txt: FEITO (passo a passo pra extrair tudo de novo quando o jogo atualizar).
- Em todo arquivo: "versao_jogo" e "como_ler". Avisar o Leo no fim de cada parte.

## Como os programas funcionam (pip install UnityPy)
- extract.py <bundle do mapa> <saida.json>: lê Areas (polígonos/círculos), Paths, Removeable, BaseArea. Converte pra coordenadas "vistas de cima": z_vis = z + 0.5774*y (câmera inclinada ~60°). Círculos de bloqueio já vêm nesse plano: (x, -y).
- Tipos de área: 0 pista, 1 água, 2 terra, 3 proibido, 5 clicável (easter egg). BaseArea = terreno padrão do mapa (sem BaseArea = terra).
- render.py <key> <textura.png> sx ox sz oz <prefixo> <pasta>: desenha __1-limpo, __2-caminho, __3-areas. A textura do terreno é o Texture2D "*TerrainTexture" (4096) dentro do bundle do mapa. Encaixe world→pixel da textura: (10.905, 2040.8, -10.582, 2554.5) serviu pros mapas 1 e 3; o mapa 2 precisou (10.905, 2215.8, -10.582, 2604.5). fit.py ajusta automaticamente (comparar com a pista).
- Validação feita: desenho das áreas por cima de print real do jogo bateu certinho (mapas 1 e 2).
- notes.py gera anotacoes.txt e dados-mapas.json.
- gerais.py gera dados-gerais.json (precisa das pastas do zip 1 e do zip 2 como z2/, e loc.py com English.txt/Portuguese.txt extraídos do bundle de localização).

## Parte 2 — como continuar (programas novos, pasta de trabalho /home/claude/w)
- PARTE 2 COMPLETA: os 89 mapas estão no dados-mapas.json, no anotacoes.txt e com imagem __3-areas (mapas 1 a 3 em PNG da Parte 1; 4 a 89 em JPG). Fundo cinza (sem textura útil do chão): sulfursprings, quarry, adorastemple, springspring, ascent, geared, peninsula, sanctuary, infernal.
- Bundles: os mapas são copiados do PC (pasta Full do jogo) pra /mnt/user-data/uploads/Full/. extract.py e os outros leem dali.
- locx.py: tira English.txt/Portuguese.txt do bundle de localização pra /home/claude/exp (loc.py lê dali).
- prep.py <ids>: extract (agora pega Removeable, RoundRemoveable, RegenRemovable e o caminho do objeto de cada área) + exporta a textura do terreno + encaixe pela malha do terreno (quando a malha está no bundle).
- fitall.py <ids>: testa encaixes (malha, padrão, dobro, meia altura) e refina (refine.py) comparando a borda da pista com a textura. ATENÇÃO: sempre olhar a imagem; quando o refinamento erra, gravar "fit_manual" no out/<id>_info.json (foi o caso do Engenhópolis/tinkerton: [10.952, 2064.6, -7.32, 1024]).
- rend.py x <ids>: desenha só o __3-areas em JPG q80 (1920x1382, diminui se passar de 490 KB), com contorno roxo nos removíveis.
- ev.py <id>: resumo legível da lógica do mapa (pistas, divisores, eventos, removíveis) — usado pra escrever o curated.py.
- model.py + gen.py: montam o registro do mapa (pistas com usado_por/quando, áreas com desligada/bloqueia_visao/quando/so_para/bonus, removíveis com preço por dificuldade, posição, formato e o que vira depois, eventos automáticos) e o bloco do anotacoes.txt.
- curated.py: textos escritos à mão por mapa ("muda", e quando precisa, "caminhos"/"ordem"). COMO_LER_EXTRA = o como_ler do JSON.
- run.py A B: gera os mapas A..B, junta no dados-mapas.json do repo e reescreve anotacoes.txt (textos dos outros mapas ficam guardados em textos.json).
- REGRA DAS CAMADAS (descoberta no lote 3): cada área tem altura (y dos pontos do polígono; extract.py guarda em ymax). Num ponto vale a área MAIS ALTA; empate: terra < água < proibido < pista. Isso explica topo de penhasco (terra 1 unidade acima do paredão proibido), plataforma da Ilha de Lótus e o miolo das curvas fechadas (Patins, Rua Quieta). render2.py e gen.terrain_at já usam isso. O JSON tem "altura" em cada área.
- Filtros extras das áreas: filterInTowerSizes (so_tamanhos) e filterOutSpecificTowers (nao_aceita). "{empty}" = sem filtro.
- reextract.py <ids>: refaz só o out/<id>.json (não mexe na textura nem no encaixe).
- PONTOS DOS CAMINHOS (correção pedida pelo Kiro): o caminho é uma árvore de objetos. Cada objeto pode ter PolyLineNodes (liga com retas), CurvedLineNodes (curva suave Catmull-Rom passando pelos filhos) ou BezierLineNodes (grupos de 4). Filhos podem ser grupos com outro tipo de linha. extract.py agora grava essa árvore em paths[].tree e pathpts.py calcula os pontos já com curva, um a cada 2 unidades. checkpaths.py <ids> mostra comprimento e % dos pontos dentro da pista (bom pra conferir).
- classe_tamanho.py: põe "classe_tamanho" em cada macaco do dados-gerais.json (calculada pelo raio: <=6 pequeno, 7 medio, 8-11 grande, retângulo extra_grande; o jogo não guarda isso nos arquivos).
- Áreas criadas por evento (CreateArea/CreateAreas/SetAreaActive ligado): começam desligadas, mesmo ligadas no arquivo (model.criadas). No cálculo de "vira", a área criada ganha empate de altura.
- render2.py desenha um mapa de rótulos por altura e, onde proibido fica por cima da pista, mostra a pista (nos dois não pode macaco).
- Geradores de balões inativos (GameObject desligado) são ignorados (Vingança do Castelo tem um conjunto velho desligado).
- Erosão: o caminho passa por cima de terra mais alta que a pista; ver nota no curated.

## Parte 3 — como foi feita (dados-macacos.json)
- macacos.py (pasta de trabalho /home/claude/m; cópia no kit): lê o dados-gerais.json (lista dos 46 macacos/heróis), Towers/<id>/<id>.json, <id>-100.json ... <id>-005.json, Towers/<Heroi>/<Heroi> N.json (níveis 2-20) e Upgrades/*.json (preço, XP; o índice é pelo campo "name", porque arquivos com ":" no nome foram renomeados).
- Nomes e descrições PT/EN oficiais: loc.py (chave = LocsKey do upgrade; "<chave> Description"; heróis "<Heroi> Level N Description"; habilidades achadas pelo texto em inglês do displayName).
- Tipo de dano = immuneBloonProperties (bits: chumbo 1, preto 2, branco 4, roxo 8, congelado 16, vidro 64; 17 Sharp, 2 Explosion, 5 Cold, 73 Energy etc.).
- Projéteis em árvore (sub_projeteis até 4 níveis): a explosão da bomba é sub-projétil.
- Camo: AttackFilterModel com FilterInvisibleModel ativo = não mira Camo. Ataques que soltam na pista (Usina, Morteiro) usam o acerta_camo do projétil.
- Conferência: preços batem com o towers.json do site, menos 18 upgrades (o jogo 58.2 tem preços novos; ex.: Respingo de Cola 650, Ataque de Cola 6000, Guardacéu inteiro). Stats batem em 327 de 500 comparações simples; a maioria das diferenças é porque o site/wiki descreve outro ataque ou um valor com habilidade/crítico.
- Não tem: montagens com 2 caminhos e ataques do Paragon (dá pra fazer com o mesmo macacos.py, os arquivos existem).
- Extra (pedido do Kiro, 13/12): extra.py gera dados-macacos-extra.json comparando com o dados-macacos.json: ataques escondidos fora dos AttackModel (ataques_especiais), feras/drones/espíritos (sub_torres), estilhaços do Atirador (EmitOnDamageModel), regra de Camo corrigida (FilterInvisibleSubIntelModel do Sub; projétil precisa acertar Camo e ter dano).

## Parte 4 — rodadas (dados-rodadas.json)
- rodadas.py + rbe.py (cópia no kit): lê Rounds/DefaultRoundSet e Rounds/AlternateRoundSet (zip 1; start/end em frames, 60 por segundo), Bloons/<tipo>/<id>.json (maxHealth, filhos em SpawnChildrenModel, dinheiro em DistributeCashModel), IncomeSets/DefaultIncomeSet e Mods/*.json (zip 2).
- Regras 81+ (não estão nos arquivos, ficam no código): Supercerâmica vida x6 com dinheiro cheio; todo balão que não é MOAB solta só o 1º filho; vida MOAB +2%/rodada 81-100, +5% 101-124, +15% 125-150. Conferido: RBE e dinheiro batem exatos com o bloonswiki nas rodadas 40, 50, 63, 78, 80, 81, 95, 98, 100, 120 e 140.
- XP da rodada não está nos arquivos: usamos a fórmula do wiki (campo xp_wiki).

## Parte 5 — Conhecimento Símio e poderes (dados-conhecimento.json)
- conhecimento.py (cópia no kit; usa o macacos.py pro formato das torres dos poderes): 145 conhecimentos de Knowledge/*/ (zip 2) com árvore, ordem, pontos necessários, pré-requisitos, efeitos (modificadores internos e valores) e textos PT/EN (chave <id> e <id>Description); 28 poderes de Powers/ (zip 1) com preço, quantidade, comportamentos e a torre (quando o poder coloca algo no mapa). Textos dos poderes: <id> e "<id> Description".

## Parte 6 — chefões (dados-chefoes.json)
- chefoes.py (cópia no kit, pasta de trabalho /home/claude/b): lista dos chefões em Bosses/ (zip 2; LocsKey = chave dos textos: <id>, <id>TagLine, <id>TagLine2, <id>InfoPanelDescription), fichas em Bloons/<Chefe>/<Chefe>N.json e <Chefe>EliteN.json (zip 1). Gatilhos (HealthPercentTrigger = caveiras, TimeTrigger, DamageTakenTrigger, LychBossSuperScript, DiamondbackBehavior...) apontam pra ações pelo actionId; o programa resolve isso e escreve cada ação em português com os números.
- Não estão nos arquivos: rodadas de cada tier, dinheiro inicial, vidas e recompensas do evento (vêm do servidor). O texto oficial BossInfoPanelDescription dá as regras gerais (5 tiers, 20 rodadas por tier).

## Pedido do CHIMPS (13/12)
- Correção importante: filtros de MOAB/tags estavam invertidos (FilterMoabModel flip=false = só MOAB; FilterWithTag(s) inclusive=true = NÃO acerta). dados-macacos.json e extra gerados de novo.
- Novos: dados-buffs.json, dados-renda-e-zonas.json, dados-habilidades.json, dados-invocacoes.json, dados-paragons.json, dados-upgrades-diff.json, dados-respostas-chimps.json, dados-baloes.json (programas no kit; ordem no como-extrair.txt, passo 9a).
- dados-macacos.json ganhou: emissao (ex.: Necromante), dura_s/dura_rodadas/velocidade do projétil, anda_pela_pista, nome e preço dos Paragons.
