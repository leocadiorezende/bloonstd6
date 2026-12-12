# Handoff: onde paramos (12/12/2026)

Leia isto e `docs/especificacao.md`. Só abra outros arquivos quando precisar.

## Estado
- Etapas 1, 2 e 3 prontas. **Próxima: Etapa 4** (Desafio do Dia + motor de estratégias + simulador). O dono já respondeu "pode fazer"; confirme o início com ele só se houver dúvida.
- Código no branch `etapa-2-macacos-baloes`, PR #1 aberto pra `main` (https://github.com/leocadiorezende/bloonstd6/pull/1). A `main` só tem um commit inicial vazio. Continue commitando no mesmo branch e atualize o corpo do PR com prints novos (`docs/prints/etapa-N/`).
- O dono ainda NÃO conseguiu abrir o site no computador dele (o site roda local). Passo a passo dado no chat; o guia completo é a Etapa 6 (`COMO-USAR.md`).

## Estrutura
- `data/*.json`: dados (versão 58.2). Gerados por scripts; não editar à mão sem atualizar o script/override correspondente.
  - `towers.json` (27 macacos, 405 upgrades) ← `scripts/montar-torres.mjs` + `scripts/traducoes-torres.json`
  - `heroes.json` (18) ← `scripts/montar-herois.mjs` + `scripts/traducoes-herois.json` (caps/stats/ganha de herói escritos à mão a partir do texto oficial)
  - `bloons.json` (escrito à mão; inclui `tipos_dano`)
  - `rounds.json` (1–140, com xp, rbe, dinheiro, ameacas) ← `scripts/montar-rodadas.mjs`
  - `maps.json` (89) ← `scripts/montar-mapas.mjs` + `scripts/caminhos-mapas.json`
  - `knowledge.json`: **ainda não existe** (fazer na Etapa 4; dados no wiki em "Monkey Knowledge (BTD6)", 11 pontos novos no 58.0).
- Cache do wiki: `.wiki-cache/` (ignorado no git). `scripts/wiki.mjs` busca pela API (`api.php?action=parse`); a página normal dá 403.
- Preços: `Module:PricesBTD6/data` (Medium) × 0,85/1,08/1,20 com o arredondamento `RoundToFive` do wiki.
- Front: `src/App.tsx` (abas), `src/paginas/{Macacos,DetalheMacaco,DetalheHeroi,Baloes,Mapas}.tsx`, `src/componentes/{ui,MapaVisual}.tsx`, `src/logica/torres.ts` (crosspath válido, preço total, caps, quemDaConta), `src/dados.ts`, `src/tipos.ts`, `src/index.css` (estilo do jogo).
- Servidor: `server/index.js` (Express + Vite middleware, porta 5173, só 127.0.0.1, abre o navegador; `/api/status`, `/api/imagens`). Rota de perguntas = Etapa 5.
- Imagens: `public/img/{towers,heroes,bloons,maps}/<id>.png` (webp com extensão .png, do wiki; `scripts/baixar-imagens.mjs`).

## Modelo de capacidades (importante pro simulador)
- `capacidades` (base) + `ganha` por upgrade: camo, lead, purple, black, white, frozen, moab, `lead_e_preto` (mesmo ataque fura chumbo e estoura preto: exigido pelo DDT), `remove_camo`, `apoio_camo` (Radar Scanner, Etienne nv 8), `apoio_lead` (Acidic Mixture Dip), `apoio_todos` (MIB).
- Crosspath x-y-z = base ∪ ganha dos tiers comprados. Aproximação: junta ataques diferentes (ex.: Sub 3-0-0 aparece pro DDT).
- `muda` = stats do upgrade sozinho (dano, perfuracao, projeteis, recarga_s, alcance, tipo_dano), do quadro da página do upgrade.
- Bloon `exige` + filhos → `exigenciasCompletas()` em `src/logica/torres.ts`.

## Pedido em aberto: link online
- O dono quer abrir o site por um link (muda a regra original "nunca publicado / sem deploy"). Esperando ele confirmar.
- Plano: GitHub Pages (repositório é PÚBLICO, então é grátis), endereço https://leocadiorezende.github.io/bloonstd6/. Build estático no branch `gh-pages` + ativar Pages via `gh api`.
- Ajustes: `base: '/bloonstd6/'` no Vite; trocar `/api/imagens` por uma lista gerada no build; caminhos `/img` e `/fonts` com a base; perguntas pra IA (Etapa 5) só funcionam rodando local (a chave não pode ir pro navegador); a busca local funciona no link.
- Avisar: qualquer pessoa com o link vê o site; marcações ficam salvas por navegador.
- IA no link (proposta, esperando OK): sem login. Tela "Configurar IA" onde o dono cola a chave UMA vez; fica só no navegador dele (localStorage) e a chamada vai direto do navegador pra API da Anthropic (header `anthropic-dangerous-direct-browser-access: true`). Visitantes sem chave = só busca local. Chave nunca vai pro código nem pro GitHub. Alternativa (mais complexa): login + servidor em Vercel/Netlify/Cloudflare guardando a chave. Rodando local, continua valendo o `.env` no servidor.

## Pendências conhecidas
- Caminhos dos mapas: só Monkey Meadow traçado, e em % do PRINT DO DONO (com UI), não da imagem do wiki (sem UI) → retraçar em % da imagem do wiki olhando `public/img/maps/<id>.png`. Necessário pro motor sugerir posições.
- Confirmar com o dono: print 2 = Spa Pits? print 3 = Castle Revenge ou Ravine?
- "⚠ verificar": 465 itens (430 só nome PT). Outros: 15 upgrades sem tipo de dano (Super Maelstrom, Sun Avatar, True Sun God, 12 feras do Beast Handler), 17 heróis (caps/stats), preço do Bloonscrapper (wiki $250 × doc $850), filhos do DDT (wiki 4 × doc 6), RBE da Supercerâmica; 89 mapas (nome PT, 88 sem caminho).
- Bundle grande (aviso do Vite >500 kB): ok pra uso local.

## Como testar (sem dependências extras)
- Tipos: `npx tsc -p tsconfig.json`
- Navegador (um comando só; processos em segundo plano não sobrevivem entre chamadas):
  `(NAO_ABRIR=1 timeout 90 node server/index.js > .wiki-cache/dev.log 2>&1 &) ; sleep 4; ROTEIRO=macacos,baloes,mapas timeout 80 node scripts/testar-navegador.mjs`
  Usa o Chrome do sistema (`chrome`) via protocolo de depuração (WebSocket nativo do Node). Prints em `.wiki-cache/shots/`. Imprime erros do console (até agora: nenhum). Acrescentar roteiros novos no script.
- `npm run dev` direto é bloqueado no ambiente do agente; use o comando acima.

## Preferências do dono
- Português, linguagem simples, passo a passo. Economizar contexto/tokens: respostas curtas, ler só o necessário.
- Parar no fim de cada etapa. Perguntar antes de dependência nova, comando fora da pasta, mudar estrutura dos JSONs, apagar arquivo que não criei.
