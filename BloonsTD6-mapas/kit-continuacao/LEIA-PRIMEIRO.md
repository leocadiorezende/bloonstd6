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

## Falta (pedido do Kiro, nesta ordem)
- Parte 2: mapas restantes em lotes de ~10 no mesmo dados-mapas.json, com campos novos: caminhos "usado_por"/"quando"; áreas desligadas "quando"; removíveis com formato/posição, preço por dificuldade (custo base x multiplicador da dificuldade, arredondado pra 5) e áreas liberadas; tipo "bloqueia_visao" se existir; regra da TallLand no como_ler; ordem das pistas se os dados disserem; "nome_en" em todos (também nos 3 primeiros). Imagens: só __3-areas em JPG qualidade 80 (<500 KB).
- Parte 3: dados-macacos.json (cada macaco 0-0-0 + 15 upgrades: preço por dificuldade, alcance, ataques com dano/perfuração/tempo/projéteis/tipo de dano, Camo, o que estoura; heróis níveis 1-20 com XP). Fonte: Towers/, Upgrades/ do zip 1.
- Parte 4: dados-rodadas.json (Rounds/DefaultRoundSet e AlternateRoundSet 1-140: grupos com tipo, quantidade, camo/regrow/fortificado, início e fim em segundos).
- Parte 5: dados-conhecimento.json (Knowledge/ do zip 2; poderes em Powers/ do zip 1; nomes PT/EN dos textos).
- Por último: como-extrair.txt.
- Em todo arquivo: "versao_jogo" e "como_ler". Avisar o Leo no fim de cada parte.

## Como os programas funcionam (pip install UnityPy)
- extract.py <bundle do mapa> <saida.json>: lê Areas (polígonos/círculos), Paths, Removeable, BaseArea. Converte pra coordenadas "vistas de cima": z_vis = z + 0.5774*y (câmera inclinada ~60°). Círculos de bloqueio já vêm nesse plano: (x, -y).
- Tipos de área: 0 pista, 1 água, 2 terra, 3 proibido, 5 clicável (easter egg). BaseArea = terreno padrão do mapa (sem BaseArea = terra).
- render.py <key> <textura.png> sx ox sz oz <prefixo> <pasta>: desenha __1-limpo, __2-caminho, __3-areas. A textura do terreno é o Texture2D "*TerrainTexture" (4096) dentro do bundle do mapa. Encaixe world→pixel da textura: (10.905, 2040.8, -10.582, 2554.5) serviu pros mapas 1 e 3; o mapa 2 precisou (10.905, 2215.8, -10.582, 2604.5). fit.py ajusta automaticamente (comparar com a pista).
- Validação feita: desenho das áreas por cima de print real do jogo bateu certinho (mapas 1 e 2).
- notes.py gera anotacoes.txt e dados-mapas.json.
- gerais.py gera dados-gerais.json (precisa das pastas do zip 1 e do zip 2 como z2/, e loc.py com English.txt/Portuguese.txt extraídos do bundle de localização).
