# Handoff: onde paramos (13/12/2026)

Leia isto e `docs/especificacao.md`. Só abra outros arquivos quando precisar.

## Visual e celular (13/12/2026, noite) — ainda NÃO publicado no link
- Pedido do dono enquanto a Parte 4 não era aplicada: site mais bonito, mais animação, celular sem nada vazando/em cima, e grade de macacos com imagem no mapa (igual ao painel do jogo).
- Mapa (`DetalheMapa`): o `<select>` virou `src/componentes/GradeTorres.tsx` (cards com imagem e preço, abas Macacos/Heróis, filtro por categoria; celular = 2 linhas que rolam pro lado, computador = 3 colunas). Herói também pode ser marcado (`tipo: 'heroes'` no marcador). Celular: botão "🔍 Ampliar" (mapa a 220% com rolagem pro lado) e legenda das áreas embaixo do mapa.
- Celular (< 768 px): abas numa barra fixa embaixo (`.barra-abas`), cabeçalho deixa de ser fixo; X das janelas acompanha a rolagem; cabeçalhos dos detalhes (macaco, herói, balão) sem a coluna espremida; preços 2 × 2; filtros rolam pro lado; tabela de cobertura rola pro lado; depois de gerar, a tela desce até as estratégias. `useTelaPequena()` em ui.tsx (< 640 px).
- Animações: troca de aba desliza do lado certo; botão afunda e volta quicando; brilho passando nos cards; card escolhido quica; números com "pop" quando mudam; ícone girando ao calcular. Entradas usam `backwards` (não deixam transform preso). Hover só em aparelho com mouse. `prefers-reduced-motion` continua desligando tudo.
- Teste novo: `node scripts/testar-celular.mjs` (prints em `.wiki-cache/shots-cel`, e diz o que passa da borda; `LARGURA=1366` pra computador). Chrome precisa de `--disable-crash-reporter --no-zygote` (já nos dois scripts). Prints: `docs/prints/celular/`. Emoji não aparece nos prints (o Chrome do ambiente não tem fonte de emoji); no aparelho aparece.
- Resultado: testar-navegador (macacos, galeria, balões, mapas, áreas, desafio, perguntas) sem erro no console; tsc ok; build ok.
- Publicado no link em 13/12 (dono aprovou).

## Marcar macaco no mapa com as regras do jogo (13/12/2026, noite) — ainda NÃO publicado
- O dono viu que dava pra marcar macaco em qualquer casa (pista, Sub na terra, um em cima do outro): a marcação era só "casa da grade", sem regra.
- Agora (mapas com áreas = os 89): o toque vai pro ponto exato (`aoClicarPonto` no MapaVisual) e `src/logica/colocar.ts` usa o mesmo `criarPosicionador` do Desafio: terra/água conforme o macaco, sem pista/proibido, áreas com regra, sem encostar em outro (tamanho do jogo). Se o toque erra por pouco, vai pro lugar bom mais perto (até 7 unidades). Recusa = aviso vermelho com o motivo + macaco tremendo no ponto. Tocar num macaco do mapa tira ele. Mouse: prévia verde/vermelha seguindo o cursor. Espaço no chão desenhado (`pegadas`). Marcações antigas (por casa) continuam, mas aparecem em vermelho com o motivo na lista.
- Pedido seguinte do dono (feito): **círculo do alcance** na prévia (branco = pode, vermelho = não pode; Atirador/Arma de Dardos/Morteiro/Psi = mapa todo, sem círculo) + espaço no chão; e no **celular arrastar o dedo** e soltar pra colocar (soltar fora do mapa = desistir; `touch-action: none` no mapa; no modo ampliado a tela rola por uma faixa embaixo do mapa). Tirei o "vai pro lugar bom mais perto": como no jogo, fica onde soltou, e o círculo vermelho mostra antes.
- Teste: `ROTEIRO=colocar` no testar-navegador (pista, grama, encostado, com espaço, prévia vermelha na pista, Sub na grama, tirar) e o `testar-celular.mjs` (toque e arrasto de verdade).

## Respostas do outro assistente (13/12, noite)
- `BloonsTD6-mapas/kit-continuacao/como-extrair.txt` chegou (+ programas, encaixes-mapas.json, textos-mapas.json): é pra etapa 6 (`npm run atualizar`). Ainda não usado.
- Sucateiro: cada balão guardado leva 1 acerto a cada `shredRate` (todos ao mesmo tempo); `shredBloonHits` = quantos acertos até soltar (não multiplica). Mudei `ataquesDoEspecial` (projeteis_por_tiro 1, antes era shredBloonHits): Sucateiro 0-0-1+ ficou mais fraco na conta.
- Tiros Duplos mais baratos: vale $50 (texto PT do jogo desatualizado). O dados-conhecimento.json tem `obs_texto`; o aplicador usa e escreve a correção no `efeito`. ⚠ verificar do Conhecimento Símio: 0.

## Partes 4 e 5 aplicadas (13/12/2026, noite) — todas as partes de dados (1 a 5) entregues
- **Rodadas (Parte 4):** `node scripts/aplicar-rodadas.mjs` (lógica no fim do `scripts/dados-jogo.mjs`: `rodadaDoJogo`, `aplicarRodadasJogo`, `montarRodadasAbr`; o `montar-rodadas.mjs` chama a mesma no fim). `data/rounds.json`: balões, RBE, dinheiro (com centavos) e `duracao_s` do jogo; campo novo `texto` (balões em PT, usado nas Perguntas); `texto_wiki` e `nota` ficam. Mesmo balão em grupos diferentes é somado. **ABR em `data/rounds-abr.json`** (aprovado pelo dono, mesmo formato). `RODADAS_ABR` em dados.ts, `rodadasDoModo()` no simulador; o ABR saiu do `indisponivel` (agora tem `nota`). Perguntas: "rodada 30 abr".
- Diferenças com o fandom: DDT vem marcado Camo no jogo (já contava); estouros com centavos; rodadas 121-140 pagam ×0,04 (o fandom usava ×0,02; o bloonswiki e o jogo dizem 0,04: o dinheiro dessas rodadas dobrou). Freeplay: Zebra solta o **Preto** (1º filho; jogo + bloonswiki; o fandom dizia Branco) — mudado no `vidaBalao`.
- **Conhecimento Símio (Parte 5):** `node scripts/aplicar-conhecimento.mjs` (lógica `aplicarConhecimentoJogo` no dados-jogo; o `montar-knowledge.mjs` chama no fim). Nome/texto PT oficiais, `descricao_jogo` (EN), `ordem`, requisitos completos (17 pontos mudaram, ex.: Mais Dinheiro pede 10 pontos), custo, `efeitos_jogo`. Confere o `simulador` (knowledge-extra.json) com os valores do jogo: corrigi Alistamento Militar (33%) e Tiros Duplos mais baratos ($50; o texto do jogo diz 100 → ⚠ verificar, o único que sobrou). Tela: nome PT + EN no Personalizado.
- **Poderes** (28, no mesmo arquivo da Parte 5): ainda NÃO usados no site; entram na etapa 5 do plano (poderes contando na força).
- Testes: `scripts/testar-motor.ts` (agora fica no repositório; comando em "Como testar"): RBE do motor = arquivo nas 140 normais e 140 ABR, MOAB r40 Fácil 549,3, padrão 0/0, teste da especificação 0/0, CHIMPS Toras 13 vermelhas, Ravina 1-80 Difícil 6 vermelhas (mesmo resultado do código anterior nesse teste), ABR 3-80 Campo dos Símios 4 vermelhas. Navegador `ROTEIRO=...,abr` sem erro. Rodar os aplicadores duas vezes dá o mesmo arquivo.
- **PRÓXIMO:** etapa 4 do plano está completa (rodadas por modo, ABR, Reverso usa as normais). Falta só o `como-extrair.txt` do outro assistente (pra etapa 6, `npm run atualizar`). Etapa 5: posição contando na força, poderes, herói subindo de nível, velocidade de cada tipo de balão (o `duracao_s` e os tempos dos grupos estão no arquivo do jogo).

## Parte 3 aplicada e publicada (13/12/2026)
- Extra aplicado e publicado em 13/12: `BloonsTD6-mapas/dados-macacos-extra.json`. `juntarExtra()` no dados-jogo junta antes de tudo: `ataques_corrigidos` substitui os ataques; feras/drones/espírito (`sub_torres`) e ataques especiais entram como ataques a mais; `pode_estourar_com_especiais` (ou o corrigido) substitui o pode_estourar. Ficam de fora da força: Templo (condicional), Silas pros outros, magias do Corvus (mana), zona do Necromante, auras sem recarga. Trituração do Sucateiro = ataque de recarga `shredRate`, perfuração `maxCapacity` (palpite: os balões guardados).
- Com o extra: Camo vem do pode_estourar corrigido (minha regra provisória saiu). Domador de Feras, Sucateiro, Atirador (estilhaços), Etienne, Corvus e Silas agora com números do jogo. Psi continua com as capacidades do site (dano dele é contínuo). Sem número: 167 de 405. Efeito pra conferir: 92. Gerifalte (ataque sem arma) veio numa 2ª versão do extra.
- `BloonsTD6-mapas/dados-macacos.json` (27 macacos: 0-0-0 + 15 upgrades de um caminho; 19 heróis níveis 1-20). Aplicado por `node scripts/aplicar-dados-gerais.mjs` (a lógica está em `scripts/dados-jogo.mjs`: `aplicarMacacoJogo` / `aplicarHeroiJogo`, chamadas dentro do `aplicarTorre`/`aplicarHeroi`; rodar duas vezes dá o mesmo arquivo).
- Upgrades: nome PT oficial (acabou o "verificar nome.pt"), `descricao_jogo_pt` (novo), preço por dificuldade e XP do jogo (os 18 preços que mudaram batem com a lista do outro assistente), `muda` = diferença do ATAQUE PRINCIPAL pro tier anterior, `ganha` = o que passa a estourar (pode_estourar do jogo) + `apoio_*`/`remove_camo` do texto.
- Ataque principal (`principal()` no dados-jogo): de cada ataque vale a 1ª arma de dano (Apache Prime tem um gatilho de 0,05 s na 3ª); dentro da arma, o projétil que mais rende (respingo da Ezili/Geraldo); entre os ataques, o que mais estoura por segundo (Pistoleiro com rifle). Pula arma que só dispara junto com outra (Bucaneiro: usa a recarga da outra), arma limitada (por rodada, Necromante, feitiço, cipó) e arma com filtro de MOAB. Alcance "infinito" só se o 1º ataque mira no mapa todo (Atirador, Arma de Dardos, Morteiro, Vila 5-0-0).
- Camo: o `pode_estourar.camo` do arquivo marca o Sub 0-0-0 (o wiki diz que não vê). Regra usada: ataque mira Camo (ou solta na pista, ou `detecta_camo_sempre`) E o projétil que sai da arma tem `acerta_camo` E causa dano.
- Ficaram com os números do wiki: Cola (dano só contínuo), Psi e Benjamin. Dano contínuo (efeitos) ainda não entra em nenhum cálculo.
- 176 de 405 upgrades não mudam o ataque principal (alcance, Camo, habilidade, ataque extra, buff, fazenda): continuam com o peso de 50%. 75 upgrades marcados `verificar_campos: ["efeito"]` (⚠ na tela): o texto PT foi escrito com número do wiki e o jogo diz outro.
- Motor: os planos ficaram mais fracos no fim de jogo (CHIMPS 6-100 em Toras: 13 vermelhas, antes 4; Ravina 1-80: 5, antes 0). Motivo: o dado antigo herdava "8 projéteis" do Cospe Tachinha no Anel de Fogo/Anel Infernal (força 8× maior que a real) e outros números inflados do wiki (Foguetes da Arma de Dardos). O novo é o do jogo.
- Heróis: stats do nível 1, `xp` (deste nível; o wiki tinha 23242 no nível 11 de 7 heróis, o jogo diz 23342), `xp_total` (novo), textos PT/EN e `muda`/`ganha` por nível. Sheriff não entrou (só nível 1 nos arquivos).
- Teste do motor recriado em `.wiki-cache/t/teste.ts` (405 upgrades com nome/preço, alcance infinito dos 3, 4 desafios sem erro). Navegador: `CHROME=/inner_container/opt/playwright/chromium-1232/chrome-linux64/chrome` (não existe `chrome` no PATH); servidor e teste no MESMO comando (processo em segundo plano morre entre comandos).
- Aviso do script: "Large Caliber" (jogo) x "Large Calibre" (site), só grafia.

## Estado (fim da sessão de 12/12/2026, tarde)
- Site original: as 6 etapas da especificação + imagens de todos os upgrades. Guia do dono: `COMO-USAR.md`.
- **Plano novo do dono (2ª rodada, parar no fim de cada etapa):** 1) erros do motor ✅; 2) mapa de áreas ✅; 3) os 89 mapas ✅ (ver "Etapa 3"); 4) rodadas por modo (ABR vem na Parte 4; Reverso); 5) posição contando na força, poderes, herói subindo de nível, velocidade de cada tipo de balão; 6) `npm run atualizar` (usar o `BloonsTD6-mapas/kit-continuacao/` e o como-extrair.txt que vem por último).
- **Dados do jogo:** o dono tem outro Claude que mexe no PC dele e extrai os dados dos arquivos do jogo (58.2.12456). Ele sobe em `BloonsTD6-mapas/` neste branch e o dono me avisa. Partes pedidas: 1 dados gerais ✅; 2 mapas ✅; 3 macacos/upgrades/heróis ✅ (+ extra ✅, publicado 13/12); 4 rodadas normais + ABR com tempos; 5 Conhecimento Símio + poderes; por último como-extrair.txt. Quando chegar um lote: `git pull`, `node scripts/montar-areas-mapas.mjs` (mapas) ou `node scripts/aplicar-dados-gerais.mjs` (gerais), testes, commit, perguntar se publica.
- Coordenadas: x -155..155, z -115..115 (confirmado pelo outro assistente; o "-150..150" do dados-gerais era só texto).
- Publicado no link com os 89 mapas (13/12). Depois disso só mudou texto (nota da Ravina, "no Médio" no tempo do wiki): publicar junto com a próxima entrega.
- ~~PRÓXIMO (13/12, fim da sessão): esperar a Parte 4~~ (feito, ver "Partes 4 e 5 aplicadas" no topo). Texto antigo: (`BloonsTD6-mapas/dados-rodadas.json`). O pedido foi entregue ao dono pra colar no outro assistente: rodadas 1-140 e ABR (grupos com balão em inglês, qtd, Camo/Regrow/Fortified, segundo de início/fim ou espaço, duração da rodada, dinheiro dos estouros sem bônus, bônus, XP); regras por rodada (multiplicador de dinheiro por estouro, Freeplay 81+/101+: vida MOAB, velocidade, Supercerâmica, filhos; MOAB r40 no Fácil); diferenças de rodada em Reverso/Apopalypse/Deflação/Meio Dinheiro/CHIMPS; conferência de RBE com o bloonswiki (40, 63, 78, 95, 100, 140). Também perguntei se o shredRate do Sucateiro tritura todos os guardados de uma vez (hoje o script supõe que sim).
- Quando chegar: escrever um aplicador (ex.: `scripts/aplicar-rodadas.mjs`, lógica no dados-jogo) que atualize `data/rounds.json` sem mudar a estrutura atual (o simulador usa `baloes`, `rbe`, `dinheiro_estouros`, `dinheiro_total`, `ameacas`, `xp`); ABR em lista própria (perguntar ao dono antes de mudar a estrutura) e tirar o `indisponivel` do ABR em `NOTAS` no dados-jogo. Testar com `.wiki-cache/t/teste.ts` (se sumiu, recriar: 405 upgrades com nome/preço, alcance infinito do Atirador/Arma de Dardos/Morteiro, 4 desafios: padrão, teste da especificação, CHIMPS 6-100 em Toras, Ravina 1-80; resultado de 13/12: 0/0, 0/0, 13 vermelhas, 5 vermelhas). Perguntar se publica.
- Publicado no link em 12/12 com tudo acima. Última verificação no link: áreas dos 3 mapas e Desafio sem erro.
- Pendentes de conversa: a IA nunca foi testada com chave real.
- Código no branch `etapa-2-macacos-baloes` (é o branch padrão do repositório), PR #1 aberto pra `main` (https://github.com/leocadiorezende/bloonstd6/pull/1). Continue commitando no mesmo branch e atualize o corpo do PR com prints novos (`docs/prints/etapa-N/`).

## Link online (aprovado pelo dono em 12/12/2026)
- https://leocadiorezende.github.io/bloonstd6/ (GitHub Pages, branch `gh-pages`, ativado sozinho no primeiro push).
- Publicar de novo: `node scripts/publicar.mjs` (= `npm run publicar`): faz o build, copia `dist/` pro worktree `.wiki-cache/gh-pages` e dá push normal (sem force).
- `vite.config.js`: `base` = `/bloonstd6/` no build e no preview, `/` no local. Lista de imagens = módulo `virtual:imagens` (plugin no vite.config; a rota `/api/imagens` foi removida). Caminhos de `public/` via `arquivo()` em `src/componentes/ui.tsx`.
- **IA no link (feita na Etapa 5):** sem login. Tela "Configurar IA" onde o dono cola a chave UMA vez; fica só no localStorage do navegador dele e a chamada vai direto pra API da Anthropic (header `anthropic-dangerous-direct-browser-access: true`). Visitante sem chave = só busca local. Chave nunca no código/GitHub. Rodando local, continua valendo o `.env` no servidor (`/api/status`).
- Avisado: qualquer pessoa com o link vê o site; marcações e desafio ficam salvos por navegador.

## Estrutura
- `data/*.json` (versão 58.2), gerados por scripts; não editar à mão sem atualizar o script/override.
  - `towers.json` ← `scripts/montar-torres.mjs` + `traducoes-torres.json`; `heroes.json` ← `montar-herois.mjs` + `traducoes-herois.json`; `bloons.json` (à mão); `rounds.json` ← `montar-rodadas.mjs`; `maps.json` ← `montar-mapas.mjs` + `caminhos-mapas.json`.
  - `knowledge.json` (145 pontos: 134 das tabelas do wiki + 11 do 58.0 das páginas próprias, que são stubs) ← `scripts/montar-knowledge.mjs` + `scripts/knowledge-extra.json` (efeito PT, `simulador` de 30 pontos, apelidos de requisitos com erro de digitação no wiki).
- Cache do wiki: `.wiki-cache/` (ignorado; foi perdido entre sessões e baixado de novo só o necessário). `scripts/wiki.mjs` usa `api.php?action=parse`.
- Front: `src/App.tsx` (abas), `src/paginas/{Macacos,DetalheMacaco,DetalheHeroi,Baloes,Mapas,Desafio}.tsx`, `src/componentes/{ui,MapaVisual}.tsx`, `src/logica/{torres,simulador}.ts`, `src/dados.ts`, `src/tipos.ts`.
- Servidor: `server/index.js` (Express + Vite, porta 5173, só 127.0.0.1; `/api/status`, `POST /api/perguntar`). `server/ia.js` (+ `ia.d.ts`) monta o pedido pra API de Messages e é usado também pelo navegador (`src/logica/ia.ts`). Modelos: claude-sonnet-5-5 (padrão), haiku-5-5, opus-5-5 (conferido na doc da Anthropic em 12/12/2026).

## Perguntas (Etapa 5)
- `src/logica/perguntas.ts`: busca local por intenção (quem detecta/estoura X, como estourar balão, macaco/montagem x-y-z, upgrade, herói, rodada, mapa, Conhecimento Símio, XP). `confianca` ≥ 0,7 = resposta boa; abaixo disso (ou palavras de opinião: melhor, vale a pena...) pergunta pra IA sozinho se tiver IA. Também monta o contexto (até 90 mil caracteres) que vai pra IA.
- Fonte da IA: servidor local com `.env` → senão chave no localStorage (`btd6:ia-chave`, tela "Configurar IA"). No link (`BASE_URL` ≠ `/`) não procura servidor.
- Testado com chave falsa (401 → mensagem em PT) nos dois caminhos. Falta testar com chave real (o dono não passou chave).

## Imagens dos upgrades (pedido extra do dono)
- `scripts/baixar-imagens-upgrades.mjs` → `public/img/upgrades/<macaco>/<caminho>-<tier>.png` (ícone), `public/img/aparencia/<macaco>/<x-y-z>.png` (0-0-0 + 15 tiers) e `<x-y-z>-crosspaths.png` (cenas do wiki com várias combinações). Lista em `data/imagens-upgrades.json`. 1.019 imagens, 0 falhas (~25 MB).
- Telas: ícones nos botões de tier, aparência da montagem e do upgrade, galeria "📸 Como fica em cada upgrade" no detalhe do macaco e aba "📸 Todos os upgrades com imagem" em Macacos (`src/componentes/ImagensUpgrade.tsx`).
- O wiki não tem imagem de TODA combinação de crosspath (ex.: 2-0-3 sozinho): só as cenas agrupadas. Visual da montagem = caminho com tier mais alto.

## Motor do Desafio (`src/logica/simulador.ts`)
- Planejador rodada a rodada (não física). Por rodada: compra o que falta de cobertura (rodada atual + próxima), depois força até 1,5× a vida; só gasta deixando 15% do dinheiro, a não ser que falte cobertura/força JÁ na rodada (aí marca amarelo "pouca reserva").
- Força = estouros/s × tempo de travessia do mapa (`comprimento_rbs`, 30 s se faltar; ÷ velocidade %). Perfuração limitada a 6 por tiro; MOAB conta só dano por tiro. Upgrade sem número em `muda` (171 de 405) vale 50% do rendimento por dólar do macaco. Máximo 4 do mesmo macaco quando o desafio não limita. Herói no nível 1 (3 com Empowered Heroes).
- Cobertura por grupo de balão: `exigenciasCompletas`; se o grupo é Camo, a exigência precisa estar num macaco que vê Camo (ou apoio_camo / remove_camo global).
- Variantes testadas: Equilibrada, Foco nos 4 melhores atacantes por preço, e até 3 heróis (sozinho e com o melhor atacante). Ordem: menos vermelhas, menos amarelas, menos tipos, menos ações. Mostra 3.
- Modos (`MODOS`): rodadas/vidas/dinheiro de `docs/regras-base.md` §7 e páginas do wiki; ABR e Apopalypse indisponíveis (ABR sem dados; Apopalypse é sorteado); Half Cash começa com $325; CHIMPS desliga MK.
- Freeplay (81+): Cerâmica → Supercerâmica, balão comum solta 1 filho (Zebra → Branco), vida do MOAB e velocidade com as rampas do wiki (`rampaVidaMoab`, `rampaVelocidade`). Fortificado passa pros filhos. Com isso a vida das 140 rodadas bate com o RBE do wiki (teste em `.wiki-cache/t/teste.ts`).
- Dinheiro = estouros + 100 + rodada (o bônus não sofre a taxa; confirmado com o texto do wiki, topper64 e o bot Cyber Quincy no GitHub, iguais nas rodadas 1-100). A coluna "Total" da tabela do wiki está errada da 51 em diante e não é usada. Reserva = 15% do dinheiro do começo da rodada.
- Herói tem `onde_coloca` (Brickell = água). Mapa tem `agua_nota` (água com condição; Ravine = sem água pra macaco).
- Posições: casas da grade perto da pista conforme alcance (mapa ≈ 300 unidades de largura). Só funciona em mapa com caminho traçado.

## Áreas dos mapas (Etapa 2, dados do jogo)
- O outro assistente do dono (mexe no jogo no PC dele) tira os dados dos arquivos do jogo e sobe em `BloonsTD6-mapas/` no branch: `dados-mapas.json` (caminhos, áreas pista/água/terra/proibido em polígonos e círculos, removíveis; coordenadas do jogo x -155..155, z -115..115) + `anotacoes.txt` + imagens. Roteiro do que pedir: `docs/roteiro-prints-mapas.md` e o texto em 5 partes combinado em 12/12 (dados gerais com raio dos macacos e velocidade dos balões → outros mapas → macacos/heróis → rodadas e ABR → Conhecimento Símio e poderes → como-extrair.txt).
- `node scripts/montar-areas-mapas.mjs` gera `data/areas/<id>.json` (o site baixa só o do mapa aberto: `src/logica/carregarAreas.ts`), `data/areas-indice.json` (nome PT do jogo), e atualiza `caminho`/`nome.pt` no maps.json e em `scripts/caminhos-mapas.json` (linha simplificada). id: `nome_en` → slug; sem ele, `POR_ID_INTERNO` no script.
- `src/logica/areas.ts`: mapa de terreno de 1 em 1 unidade, lugares de 2 em 2, macaco = `tamanho` do towers/heroes (círculo ou retângulo; `TAMANHO_PADRAO` raio 7 se faltar). Escolhe o lugar livre (terra/água conforme `onde_coloca`, sem encostar em outro) que cobre mais pista no alcance; alcance infinito vai pra fora do alcance 30 da pista. Conversão pra imagem: x% = (x+155)/310, y% = (115−z)/230 (bate com as imagens do wiki).
- Telas: botão "🟩 Onde pode colocar macaco" no mapa (abre ligado no detalhe do mapa); Desafio põe o macaco no ponto exato; ✓ na lista de mapas = tem áreas. Mapas sem áreas continuam com a grade antiga.
- Teste: `.wiki-cache/t/teste.ts` seção 6 (0 fora de lugar, 0 encostando nos 3 mapas) e `ROTEIRO=areas` no testar-navegador.
- Imagens: os 3 primeiros mapas subiram em PNG (36 MB). Pedi só `__3-areas` em JPG daqui pra frente.

## Etapa 3: os 89 mapas (dados do jogo) ✅
- Parte 2 completa (lotes 1 a 7 + caminhos com as curvas calculadas, ~2 em 2 unidades). `node scripts/montar-areas-mapas.mjs` gera `data/areas/<id>.json` dos 89 (1,4 MB no total, um arquivo por mapa baixado sob demanda).
- Regra das áreas: vale a área mais ALTA ("altura"); empate terra < água < proibido < pista (`areasEmOrdem` em areas.ts). Terreno alto pode cobrir a pista na vista de cima (ilha das Fontes Sulfúricas): é certo.
- Restrições: `so_categorias`, `so_tamanhos` (lista `so_tamanhos_lista` do jogo), `nao_tamanhos` e `nao_macacos` (do texto "nao_aceita"). Cada macaco/herói tem `classe_tamanho` (calculada pelo outro assistente: raio ≤6 pequeno, 7 medio, 8–11 grande, retângulo extra_grande). `bloqueia_visao` e `bonus` guardados, ainda fora da conta (etapa 5).
- Pistas "principais" = balões comuns no começo (tira só MOAB/chefão/nenhum e as que ligam depois). Comprimento = soma dos trechos em sequência ("é a continuação de" + `CONTINUA` no script: Portal Antigo) e média das que se revezam. Caminho confiável = sem buraco > 12 unidades na tela: os 89 passaram. O vermelho anda 25/s no Fácil (× 1,1 no Médio, × 1,25 no Difícil); o `comprimento_rbs` do wiki é do Médio (o simulador faz × 1,1 quando usa ele). Diferenças que sobram são do fandom wiki: o bloonswiki bate com o nosso (Polifemo 33,2 × 33,6 s; #Ai 9,0 × 10,0). Altas Finanças: pistas S e U revezam por rodada (média).
- Por mapa: `velocidade_mapa` (Oficina 1,5×, lido do o_que_muda), `pista_pelo_caminho` (Erosão: faixa de meia largura 6 em volta do caminho vira pista), `removiveis_constroem` (Altas Finanças), `obs_dados` nos removíveis (aviso na tela). Água: `agua` do maps.json = `tem_agua_segundo_o_jogo`; no Desafio vale a água livre no começo (`pos.temAgua`). Ravina: água livre (confirmado), mas cercada por paredes que bloqueiam a visão.
- Pistas que revezam por rodada (Erosão, Altas Finanças, Lamaçal, Lamaçal Terrível, Enseada Luminosa) usam a média; por rodada fica pra etapa 5. Eventos (removível que vira água etc.) não são simulados: o Desafio usa o mapa do começo.
- Testes: `.wiki-cache/t/teste-mapas.ts` (89 mapas: 0 fora de lugar, 0 encostando) e `ROTEIRO=areas` (13 mapas, inclui Portal Antigo, Equilíbrio, Erosão, Mesa, Altas Finanças, Oficina).

## Dados gerais do jogo (Parte 1, versão 58.2.12456)
- `BloonsTD6-mapas/dados-gerais.json`: macacos e heróis (nome PT oficial, tamanho no chão círculo/retângulo, onde coloca, preço), balões (velocidade, vida, raio) e modos (dinheiro, vidas, rodadas, multiplicadores de preço e velocidade, venda, regras).
- `node scripts/aplicar-dados-gerais.mjs` aplica nos JSONs do site e gera `data/modos.json` (o simulador monta `MODOS` dele + o "Desafio do Dia" personalizado). A lógica fica em `scripts/dados-jogo.mjs`, usada também pelo montar-torres e montar-herois (assim rodar o wiki de novo não desfaz).
- Preço: regra do jogo = Médio × 0,85 / 1,08 / 1,2096, múltiplo de 5 mais próximo, empate pro par. Bate com os 45 preços do jogo. Mudou Impoppable (até +$25), alguns Fácil, Sucateiro de balões $850, Ezili $550.
- Nomes PT oficiais de macacos e heróis (ex.: Cospe Tachinha, Macaco Ás, Usina de Espinhos, Almirante Brickell); os antigos viraram apelidos nas Perguntas. Inestourável = Impoppable na tela.
- Onde coloca: Macaco de Gelo, Pat Fusty e Silas = terra e água. Super Macaco 4-x-x/5-x-x vira retângulo 37×40 (aviso no Desafio).
- Velocidade dos balões: Médio 1,1×, Difícil/Inestourável/CHIMPS 1,25×. Tempo de travessia nos mapas com áreas = pista na tela ÷ 25; nos outros, wiki ÷ multiplicador. Fácil: MOAB da rodada 40 com 2/3 da vida.

## Pendências conhecidas
- Caminhos e áreas: 3 mapas com dados do jogo (Campo dos Símios, No Loop, Ajuste da Caveira); os outros 86 chegam pelo outro assistente. Não traçar à mão.
- Confirmar com o dono: print 2 = Spa Pits? print 3 = Castle Revenge ou Ravine?
- "⚠ verificar": 465 itens antigos + 145 do knowledge.json (todos sem nome PT oficial; 11 do 58.0 também sem efeito/requisitos no wiki). Outros: 15 upgrades sem tipo de dano, 17 heróis (caps/stats), nomes PT dos upgrades (vêm na Parte 3); 86 mapas (nome PT, 88 sem caminho). Resolvidos em 12/12: filhos do DDT (4), RBE da Supercerâmica (68), Half Cash ($325).
- Plano combinado com o dono (12/12/2026), parar no fim de cada etapa: 1) erros do motor ✅; 2) mapa de áreas (terra/água/bloqueado/removível, grade mais fina, tamanho de cada macaco) com mapa piloto; 3) os outros mapas, na ordem do jogo; 4) rodadas por modo (ABR, Reverso, velocidade por dificuldade: Médio ~1,1× e Difícil 1,25× do Fácil segundo a Blooncyclopedia, ⚠ conferir); 5) posição contando na força, poderes, herói subindo de nível; 6) `npm run atualizar`. Dono liberou `data/modos.json` e campos novos em maps/towers.
- O dono tem outro Claude que mexe no jogo dele: ele tira os prints dos mapas (roteiro em `docs/roteiro-prints-mapas.md`).
- Bundle grande (aviso do Vite >500 kB).

## Como testar (sem dependências extras)
- Tipos: `npx tsc -p tsconfig.json` (se faltar `node_modules`: `npm ci`).
- Navegador local: `(NAO_ABRIR=1 timeout 150 node server/index.js > .wiki-cache/dev.log 2>&1 &) ; sleep 5; ROTEIRO=galeria,perguntas,desafio,macacos,baloes,mapas timeout 140 node scripts/testar-navegador.mjs` (`CHAVE_FALSA=1` testa o erro da IA; apague `.wiki-cache/chrome-perfil` se o navegador de teste usar arquivo velho do cache)
- No link: `URL_SITE=https://leocadiorezende.github.io/bloonstd6/ ROTEIRO=desafio timeout 80 node scripts/testar-navegador.mjs`
- Build com a base do link: `npx vite build` e `(timeout 90 npx vite preview > .wiki-cache/preview.log 2>&1 &)` → `URL_SITE=http://localhost:4173/bloonstd6/` (não escreva a palavra "port" no comando: o ambiente bloqueia).
- Motor sem navegador: `npx rolldown scripts/testar-motor.ts --file .wiki-cache/testar-motor.mjs --format esm --platform node && node .wiki-cache/testar-motor.mjs`.
- Celular: `node scripts/testar-celular.mjs` (prints em `.wiki-cache/shots-cel`; `LARGURA=1366 PASTA=.wiki-cache/shots-pc` pra computador).
- `npm run dev` direto é bloqueado no ambiente do agente; use o comando acima.

## Como testar o que foi feito nesta sessão
- Motor: `.wiki-cache/t/teste.ts` (some entre sessões; se sumir, recriar). Conferia: RBE das 140 rodadas = wiki, renda r51 = 1098, rampas de Freeplay, Apopalypse indisponível, Half Cash $325, reserva por rodada, herói de água, áreas (0 macacos fora de lugar ou encostando), tamanhos e preços do jogo, MOAB r40 do Fácil.
- Navegador: `ROTEIRO=macacos,baloes,mapas,areas,desafio,perguntas` (o mapa 1 agora se chama "Campo dos Símios" na tela).

## Preferências do dono
- Português, linguagem simples, passo a passo. Economizar contexto/tokens: respostas curtas, ler só o necessário.
- Parar no fim de cada etapa. Perguntar antes de dependência nova, comando fora da pasta, mudar estrutura dos JSONs, apagar arquivo que não criei. (Dono liberou em 12/12: `data/modos.json` e campos novos em maps/towers/heroes.)
- Perguntar antes de publicar no link (ele sempre aprovou até agora).
- Quando precisar pedir algo ao outro assistente: dar um texto pronto pra colar, completo (ele NÃO abre link). Os prints/arquivos vêm pelo GitHub, não pelo PC do dono (o Kiro Web roda na nuvem).
- Não subir dados crus do jogo (os zips da exportação) pro GitHub.
