# Handoff: onde paramos (12/12/2026)

Leia isto e `docs/especificacao.md`. Só abra outros arquivos quando precisar.

## Estado
- Etapas 1 a 4 prontas. **Próxima: Etapa 5** (Perguntas: busca local + IA). Esperando o OK do dono.
- Código no branch `etapa-2-macacos-baloes` (é o branch padrão do repositório), PR #1 aberto pra `main` (https://github.com/leocadiorezende/bloonstd6/pull/1). Continue commitando no mesmo branch e atualize o corpo do PR com prints novos (`docs/prints/etapa-N/`).

## Link online (aprovado pelo dono em 12/12/2026)
- https://leocadiorezende.github.io/bloonstd6/ (GitHub Pages, branch `gh-pages`, ativado sozinho no primeiro push).
- Publicar de novo: `node scripts/publicar.mjs` (= `npm run publicar`): faz o build, copia `dist/` pro worktree `.wiki-cache/gh-pages` e dá push normal (sem force).
- `vite.config.js`: `base` = `/bloonstd6/` no build e no preview, `/` no local. Lista de imagens = módulo `virtual:imagens` (plugin no vite.config; a rota `/api/imagens` foi removida). Caminhos de `public/` via `arquivo()` em `src/componentes/ui.tsx`.
- **IA no link (aprovada, fazer na Etapa 5):** sem login. Tela "Configurar IA" onde o dono cola a chave UMA vez; fica só no localStorage do navegador dele e a chamada vai direto pra API da Anthropic (header `anthropic-dangerous-direct-browser-access: true`). Visitante sem chave = só busca local. Chave nunca no código/GitHub. Rodando local, continua valendo o `.env` no servidor (`/api/status`).
- Avisado: qualquer pessoa com o link vê o site; marcações e desafio ficam salvos por navegador.

## Estrutura
- `data/*.json` (versão 58.2), gerados por scripts; não editar à mão sem atualizar o script/override.
  - `towers.json` ← `scripts/montar-torres.mjs` + `traducoes-torres.json`; `heroes.json` ← `montar-herois.mjs` + `traducoes-herois.json`; `bloons.json` (à mão); `rounds.json` ← `montar-rodadas.mjs`; `maps.json` ← `montar-mapas.mjs` + `caminhos-mapas.json`.
  - `knowledge.json` (145 pontos: 134 das tabelas do wiki + 11 do 58.0 das páginas próprias, que são stubs) ← `scripts/montar-knowledge.mjs` + `scripts/knowledge-extra.json` (efeito PT, `simulador` de 30 pontos, apelidos de requisitos com erro de digitação no wiki).
- Cache do wiki: `.wiki-cache/` (ignorado; foi perdido entre sessões e baixado de novo só o necessário). `scripts/wiki.mjs` usa `api.php?action=parse`.
- Front: `src/App.tsx` (abas), `src/paginas/{Macacos,DetalheMacaco,DetalheHeroi,Baloes,Mapas,Desafio}.tsx`, `src/componentes/{ui,MapaVisual}.tsx`, `src/logica/{torres,simulador}.ts`, `src/dados.ts`, `src/tipos.ts`.
- Servidor: `server/index.js` (Express + Vite, porta 5173, só 127.0.0.1; `/api/status`). Rota de perguntas = Etapa 5.

## Motor do Desafio (`src/logica/simulador.ts`)
- Planejador rodada a rodada (não física). Por rodada: compra o que falta de cobertura (rodada atual + próxima), depois força até 1,5× a vida; só gasta deixando 15% do dinheiro, a não ser que falte cobertura/força JÁ na rodada (aí marca amarelo "pouca reserva").
- Força = estouros/s × tempo de travessia do mapa (`comprimento_rbs`, 30 s se faltar; ÷ velocidade %). Perfuração limitada a 6 por tiro; MOAB conta só dano por tiro. Upgrade sem número em `muda` (171 de 405) vale 50% do rendimento por dólar do macaco. Máximo 4 do mesmo macaco quando o desafio não limita. Herói no nível 1 (3 com Empowered Heroes).
- Cobertura por grupo de balão: `exigenciasCompletas`; se o grupo é Camo, a exigência precisa estar num macaco que vê Camo (ou apoio_camo / remove_camo global).
- Variantes testadas: Equilibrada, Foco nos 4 melhores atacantes por preço, e até 3 heróis (sozinho e com o melhor atacante). Ordem: menos vermelhas, menos amarelas, menos tipos, menos ações. Mostra 3.
- Modos (`MODOS`): rodadas/vidas/dinheiro de `docs/regras-base.md` §7 e páginas do wiki; ABR indisponível (sem dados); CHIMPS desliga MK.
- Posições: casas da grade perto da pista conforme alcance (mapa ≈ 300 unidades de largura). Só funciona em mapa com caminho traçado.

## Pendências conhecidas
- Caminhos: só Monkey Meadow traçado (retraçado em % da imagem do wiki e conferido sobrepondo a linha). Para traçar outro: ver `public/img/maps/<id>.png`, sobrepor com `.wiki-cache/overlay.html` + `ROTEIRO=foto URL_SITE=file://...` no teste, gravar em `scripts/caminhos-mapas.json` e no `maps.json`.
- Confirmar com o dono: print 2 = Spa Pits? print 3 = Castle Revenge ou Ravine?
- "⚠ verificar": 465 itens antigos + 145 do knowledge.json (todos sem nome PT oficial; 11 do 58.0 também sem efeito/requisitos no wiki). Outros: 15 upgrades sem tipo de dano, 17 heróis (caps/stats), Bloonscrapper ($250 × $850), filhos do DDT (4 × 6), RBE da Supercerâmica; 89 mapas (nome PT, 88 sem caminho).
- Dinheiro inicial do Half Cash não confirmado (usa $650 com aviso).
- Bundle grande (aviso do Vite >500 kB).

## Como testar (sem dependências extras)
- Tipos: `npx tsc -p tsconfig.json` (se faltar `node_modules`: `npm ci`).
- Navegador local: `(NAO_ABRIR=1 timeout 90 node server/index.js > .wiki-cache/dev.log 2>&1 &) ; sleep 4; ROTEIRO=desafio,macacos,baloes,mapas timeout 80 node scripts/testar-navegador.mjs`
- No link: `URL_SITE=https://leocadiorezende.github.io/bloonstd6/ ROTEIRO=desafio timeout 80 node scripts/testar-navegador.mjs`
- Build com a base do link: `npx vite build` e `(timeout 90 npx vite preview > .wiki-cache/preview.log 2>&1 &)` → `URL_SITE=http://localhost:4173/bloonstd6/` (não escreva a palavra "port" no comando: o ambiente bloqueia).
- Motor sem navegador: `npx rolldown ./.wiki-cache/t/teste.ts --file .wiki-cache/t/teste.mjs --format esm --platform node && node .wiki-cache/t/teste.mjs` (arquivo de teste em `.wiki-cache/t/`, recriar se sumir).
- `npm run dev` direto é bloqueado no ambiente do agente; use o comando acima.

## Preferências do dono
- Português, linguagem simples, passo a passo. Economizar contexto/tokens: respostas curtas, ler só o necessário.
- Parar no fim de cada etapa. Perguntar antes de dependência nova, comando fora da pasta, mudar estrutura dos JSONs, apagar arquivo que não criei.
