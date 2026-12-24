# Handoff (curto). Leia só isto pra começar.
Detalhe de cada decisão antiga: `docs/historico.md` (NÃO leia inteiro; procure com grep o assunto que precisar).
Regra: este arquivo fica com no máximo ~80 linhas. Ao terminar uma tarefa, troque o "Estado agora" e mande o detalhe pro topo do historico.md.

## Estado agora (24/12/2026)
- Tudo publicado e no branch `etapa-2-macacos-baloes` (PR #1 aberto pra `main`).
- Revisão 24/12 (detalhe no historico.md): eventos/prints partem de uma base limpa (não herdam limite, pontuação, recorde, relíquias ou partida em andamento); Dinheiro Dobrado virou preferência do dono (`btd6:tem-dinheiro-dobrado`) e o modo só decide se vale; a tela usa `modoEfetivo` (categorias/CHIMPS), CHIMPS fica sem continuar e chefão manual sem dobro. Print de partida normal escolhe o modo lido.
- Testes: `npm test` = tipos + motor (99 ✅) + eventos com API falsa (11 ✅), e sai com erro se algo falhar. `npm run build`, navegador (`jogo,desafio,print`) e celular passaram. `testar-navegador`/`testar-celular` agora saem com 1 se houver erro de console; o perfil do Chrome é criado antes.
- Ninja Kiwi: além da lista, falha de detalhe (desafio, chefão, odisseia, corrida) entra em `falhas`; só resposta completa vira cópia boa; fallback exige partes completas e não sobrescreve a cópia boa. `buscar-eventos.ts` não grava parcial e considera corrida/Território. `publicar.mjs` sincroniza `public/eventos-nk.json` com a cópia mais nova do `gh-pages` antes da API (local e Action; o passo duplicado saiu do workflow).
- PRÓXIMO: etapa 5 (erro/cancelamento no `gerar`, guias da comunidade no Worker, textos que ainda dizem que o motor não usa habilidades/Vila/herói/Paragon) e, com as partidas do dono, calibrar a rodada 95 e a trava de 6 balões por tiro.
- Antes (16/12):
- A API da Ninja Kiwi às vezes não responde (testes: 1 a cada 4 pedidos travava 30 s). `pegar` tenta 3 vezes (8 s cada) e, se uma parte não vier, usa a última busca completa guardada no localStorage (`btd6:nk-ultima-boa`), com aviso na tela. Erro só se nunca veio nada.
- No navegador do dono a Ninja Kiwi falha SEMPRE (aqui funciona): provável bloqueio na rede/extensão dele. Por isso o `publicar.mjs` roda `scripts/buscar-eventos.ts` e grava `public/eventos-nk.json`, que vai junto no site; `buscarEventos` usa essa cópia (ou a do localStorage, a mais nova) quando a busca ao vivo falha. GitHub Action `.github/workflows/eventos-do-jogo.yml` (a cada 4 h, UTC :20, e botão Run workflow) roda o `publicar.mjs`; só publica se os eventos mudaram (compara com o eventos-nk.json do gh-pages). Testado em 16/12 03:27 UTC: sucesso. O agendamento só roda no branch padrão do repositório (hoje é o `etapa-2-macacos-baloes`).
- Janelas que abrem e fecham (16/12): `Caixa`, `Secao`, `Dobra`, `TituloJanela`, `useAberta`, `BotoesJanelas` em `ui.tsx`. No celular só ficam abertas Agora no jogo, Partida, Chefão e Passo a passo; o resto começa fechado (prop `abertaNoCelular`). A escolha fica em `btd6:janelas`. Botões "Fechar tudo / Abrir tudo" no topo do Desafio. Celular: 6.181 px abertas → 2.287 no começo.
- No celular: "Nesta rodada" e Linha do tempo mostram só a compra (botão "ℹ Por quê"); Passo a passo com "ℹ Detalhes"; gráfico de dinheiro em `Dobra`. "📥 Montar" do Agora no jogo já chama `gerar(novo)` (prop `aoMontar`).
- Reddit e Steam bloqueiam leitura automática (Reddit: página de bloqueio; Steam: 429). O dono pode colar o texto de um post no chat.
- Antes (madrugada):
- Última entrega: "🎮 Agora no jogo" no Desafio do Dia (`src/componentes/EventosJogo.tsx` + `src/logica/ninjaKiwi.ts`). Busca na Open Data API da Ninja Kiwi (data.ninjakiwi.com/btd6, CORS libera o github.io e o localhost): Desafio Diário e Avançado de hoje, chefão (Normal/Elite), odisseia (3 dificuldades, 5 ilhas), corrida e Território Contestado, com "até tal dia". "📥 Montar" preenche o formulário com as regras exatas (via `aplicarLeitura`). Guarda 10 min no sessionStorage; "🔄 Atualizar" busca de novo. Coop fica de fora (a API não dá as regras).
- Esvaziamento etc. no Desafio do Dia: campo `regras_modo` no Desafio + `modoEfetivo(d)` / `modoBase(d)` / `rodadasDe(d)` no simulador (junta sem_renda, metade, moab_pct, chimps, categorias e ABR). Seletor "Baseado no modo" no formulário; o print lê o modo do título (`modo_base`).
- Dinheiro Dobrado nos jogos puxados: dobra o dinheiro inicial (wiki, `dados-regras-modos.json`), menos com "Sem Dinheiro Dobrado", CHIMPS, chefão e corrida.
- Recebido do outro assistente: `BloonsTD6-mapas/dados-regras-modos.json` (commit 3014749). Conferido: o dinheiro por estouro das rodadas (rounds.json, do wiki) já inclui as faixas x1/x0,5/x0,2/x0,1/x0,05. Falta conferir: bônus de fim de rodada no CHIMPS (fica no código, pedir print).
- Teste do motor com o desafio de 14/12 guardado em `scripts/dados-teste/nk-adv303420261214.json` (85 ✅). Teste do navegador `jogo` usa a API de verdade.
- Antes, no mesmo dia: CHIMPS começava com $1.300 (consertado), ordem de compra no mapa, mapa em tela cheia, "📋 Copiar minhas partidas", "O que faz:", leitura de print com contador/Cancelar/limite de 2 min. Detalhe no historico.md.
- ESPERANDO: o dono jogar, anotar "vazou" e colar aqui o texto copiado. Com isso: acertar a rodada 95 e a trava de 6 balões por tiro.
- Antes (15/12): `dados-comportamentos.json` aplicado (Espírito da Floresta, Ataque Preventivo, Bucaneiro, Totem do Transe). Fora: Templo, Pistoleiro, +1 em BAD do Morteiro.
- Guias CHIMPS na conta: No Loop 20 → 11 vermelhas; Centro 2, Toco 1, Outro Tijolo 4 (iguais; todos caem na rodada 95). Site: Bucaneiro deixou de ser a melhor em 35 mapas (→ 0). Bloonarius 5 tiers piorou (30 → 49 amarelas, 0 vermelhas).
- O que ainda deixa o No Loop vermelho antes da 74: a trava de 6 balões por tiro (Kylie tem 18). Não mexi pra não deixar o site mais otimista.
- Os "vazou" do dono ficam só no navegador dele; ele copia com o botão novo e cola no chat.

## Ideias pra depois (o dono escolhe)
- PRÓXIMO: com as partidas coladas pelo dono, acertar a rodada 95 (os 4 guias novos caem nela) e a trava de 6 balões por tiro.
- Mais guias da comunidade (só GameSteed e Flea têm passo a passo; ver historico.md 15/12).
- Arquivo da partida por mod (BTD6 Mod Helper, numa conta separada e offline): o dono quer fazer depois.
- Bloonarius 5 tiers leva ~50 s pra calcular (o caso mais pesado): dá pra acelerar (Web Worker ou menos variantes).
- Lentidão: os números do bônus são escolha do site; dá pra ajustar com o botão "vazou" (partidas reais).

## Regras do jogo que o motor TEM que respeitar (teste em `scripts/testar-motor.ts`)
- Cobertura: cada grupo de balão precisa de quem estoure (Camo, Chumbo, Roxo, Preto, Branco, Congelado, MOAB); Camo só conta em macaco que vê Camo (ou apoio_camo / tira Camo). Rodada sem isso = vermelha. Sauda vê Camo desde o nível 1; Etienne no 5; Dardo no 0-0-2.
- Um tier 5 por caminho de cada macaco no mapa (Paragon não conta). Crosspath: no máximo 2 caminhos, só um passa de 2.
- CHIMPS: sem fazenda, sem vender, sem Conhecimento, sem poderes, sem Dinheiro Dobrado.
- Os testes `tier5Unico` e o de Camo têm que passar em todo desafio novo que entrar no teste.

## Onde fica cada coisa
- Motor: `src/logica/simulador.ts` (rodada a rodada: herói → guia/favoritas → cobertura → força → fazenda → checagem), força em `src/logica/forca.ts`, áreas/posições em `src/logica/areas.ts`, passo a passo em `src/logica/fases.ts`, ajuste das partidas em `src/logica/calibrar.ts`.
- Telas: `src/paginas/Desafio.tsx` (formulário, resultados, "Suas partidas"), `src/componentes/RegrasDesafio.tsx`, `PassoAPasso.tsx`, `MapaVisual.tsx`.
- Dados: `data/*.json` gerados por scripts (não editar à mão). Arquivos do jogo chegam em `BloonsTD6-mapas/` (o outro assistente sobe). `npm run atualizar` roda todos os aplicadores (lógica em `scripts/dados-jogo.mjs`).
- Força por montagem: `data/forca.json` (`aplicar-forca.mjs`); renda da fazenda: `data/fazenda.json` (`aplicar-renda.mjs`).

## Como testar (rodar sempre antes de publicar)
- Tipos: `npx tsc -p tsconfig.json --noEmit` (se faltar node_modules: `npm ci`).
- Testes de uma vez: `npm test` (tipos + motor + eventos, 99 + 11 ✅). Motor direto: `npx rolldown scripts/testar-motor.ts --file .wiki-cache/testar-motor.mjs --format esm --platform node && node .wiki-cache/testar-motor.mjs` → nenhum ❌ (hoje 99 ✅). Eventos com API falsa: `npm run test:eventos` (11 ✅).
- Refazer o CHIMPS dos 89 mapas: `scripts/chimps-todos-mapas.ts` (~9 min). Rodar em primeiro plano (timeout 1800 s): em segundo plano o processo morre quando o comando acaba.
- Se o Chrome "não abriu": apague `.wiki-cache/chrome-perfil` (no teste de celular, `.wiki-cache/chrome-perfil-cel`). Não use `pkill -f "node server..."` (mata o próprio comando).
- Navegador (servidor e teste no MESMO comando): `(NAO_ABRIR=1 timeout 300 node server/index.js > .wiki-cache/dev.log 2>&1 &) ; sleep 6; CHROME=/inner_container/opt/playwright/chromium-1232/chrome-linux64/chrome ROTEIRO=comunidade,macacos,sheriff,mapas,colocar,estrategia,chefe,desafio,vazou,abr,perguntas timeout 280 node scripts/testar-navegador.mjs` → "ERROS/AVISOS NO CONSOLE: nenhum".
- Celular: mesmo servidor + `CHROME=... node scripts/testar-celular.mjs` → "erros: nenhum".
- No link: `URL_SITE=https://leocadiorezende.github.io/bloonstd6/` no testar-navegador.
- Publicar: `node scripts/publicar.mjs` (build + gh-pages). Não escrever a palavra "port" em comando (o ambiente bloqueia). `npm run dev` direto não funciona aqui.
- Scripts soltos em `.wiki-cache/` somem entre sessões; rolldown precisa de `./.wiki-cache/x.ts` (com ./).

## Preferências do dono
- **Sempre: diga o que vai fazer (e se dá pra dividir) e espere ele aprovar antes de começar.** Sugira melhorias e extras, mas só faça com OK.
- Ele SEMPRE joga com herói, principalmente o Etienne. Sugestão já anotada (falta aprovar): toda estratégia com herói, Etienne primeiro.
- Português simples, curto, passo a passo. Ele não é programador. Economizar tokens: não reler o repositório nem o historico.md inteiro.
- Com a tarefa aprovada, pode publicar sem pedir de novo quando os testes passam. Perguntar antes de: dependência nova, mudar estrutura dos JSONs, apagar arquivo que não criei, comando fora da pasta.
- Jeito de jogar: Dinheiro Dobrado (não no CHIMPS/Território), sempre com herói (Etienne), favorita Dardo 4-0-2, poucas torres bem upadas. Comunidade: `docs/comunidade.md`.
- Pedido pro outro assistente = texto pronto pra colar (ele não abre link); arquivos vêm pelo GitHub. Nunca subir os zips crus do jogo.
