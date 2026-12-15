# Handoff (curto). Leia só isto pra começar.
Detalhe de cada decisão antiga: `docs/historico.md` (NÃO leia inteiro; procure com grep o assunto que precisar).
Regra: este arquivo fica com no máximo ~80 linhas. Ao terminar uma tarefa, troque o "Estado agora" e mande o detalhe pro topo do historico.md.

## Estado agora (14/12/2026)
- Tudo publicado e no branch `etapa-2-macacos-baloes` (PR #1 aberto pra `main`).
- Última entrega: CONSERTO do CHIMPS, que começava com $1.300 (dobrava pelo Dinheiro Dobrado); agora $650 (`desafioParaModo`, teste no motor). chimps-mapas.json refeito. Antes: ordem de compra no mapa da estratégia (bolinha, "⬆ antes → depois", "⏭ próxima", fila ao tocar, macaco novo transparente), botão "📋 Copiar minhas partidas", "O que faz:" no passo a passo. Detalhe no topo do historico.md.
- Feito depois: mapa da estratégia em tela cheia (`TelaCheiaMapa` em `Desafio.tsx`: portal no body, ◀ ▶ + barra de rodada em cima, "Nesta rodada" embaixo, Esc/setas; `requestFullscreen` só no toque do botão).
- "Montar pelo print" travava (o dono mandou 5 prints do Desafio Avançado de 14/12, Desfile da Festa). Causa provável: sem tempo limite, e o iPhone pausa a página se ele sai da tela. Agora: contador de segundos, "✕ Cancelar", desiste em `LIMITE_LEITURA_S` = 120 s, aviso pra não sair da tela (teste `print` no testar-navegador, com IA falsa). Não testei com a IA de verdade (sem chave aqui).
- Pedido pronto pro outro assistente: `docs/pedido-outro-assistente-regras-modos.md` (regras de cada modo tiradas do código: Dinheiro Dobrado, o que cada modo desliga, dinheiro por balão, bônus de fim de rodada). O dono cola; o arquivo volta como `BloonsTD6-mapas/dados-regras-modos.json`.
- Falta: o "Montar pelo print" não lê o modo do título ("Difícil - Esvaziamento"); no Desafio do Dia o site ainda conta dinheiro de estourar balão.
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
- Motor: `npx rolldown scripts/testar-motor.ts --file .wiki-cache/testar-motor.mjs --format esm --platform node && node .wiki-cache/testar-motor.mjs` → nenhum ❌ (hoje 80 ✅).
- Refazer o CHIMPS dos 89 mapas: `scripts/chimps-todos-mapas.ts` (~9 min). Rodar em primeiro plano (timeout 1800 s): em segundo plano o processo morre quando o comando acaba.
- Se o Chrome "não abriu": apague `.wiki-cache/chrome-perfil`. Não use `pkill -f "node server..."` (mata o próprio comando).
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
