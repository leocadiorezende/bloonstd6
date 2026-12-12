# Especificação original (pedido do dono do site, 12/12/2026)

Site local e pessoal sobre Bloons TD6, usado só no computador do dono, nunca publicado. Ele não é programador: tudo que eu pedir pra ele fazer vem passo a passo, em linguagem simples.

## Objetivo: 5 áreas, visual colorido com a cara do BTD6
1. **MACACOS:** todos os macacos, nome EN e PT-BR oficial, preço base, categoria (Primary/Military/Magic/Support), o que detecta/estoura (camo, lead, purple, black, white, frozen, MOAB-class), 3 caminhos × 5 tiers. Em cada upgrade: nome EN/PT, preço por dificuldade (Easy/Medium/Hard/Impoppable), o que muda (poder novo, dano, alcance, detecção). Heróis também.
2. **BALÕES:** Red até BAD + Camo, Regrow e Fortified, com vida, filhos, imunidades e quais macacos/tiers dão conta de cada um.
3. **MAPAS:** todos, com dificuldade, imagem ou esquema do caminho e grade de coordenadas pra marcar onde colocar cada macaco.
4. **DESAFIO DO DIA:** formulário com mapa, dificuldade, modo, rodada inicial/final, dinheiro inicial, vidas, macacos liberados, tier máximo por caminho de cada macaco, limite de quantidade de cada macaco, heróis liberados e modificadores (dinheiro em dobro, sem Monkey Knowledge, sem poderes, sem vender, % velocidade/vida dos balões, vida de cerâmica/MOAB etc.). O motor gera as estratégias viáveis, ordenadas da mais fácil pra mais difícil. Cada estratégia = linha do tempo: rodada → ação (colocar macaco X / comprar upgrade Y-Z-W) → posição no mapa → dinheiro disponível.
5. **PERGUNTAS:** campo de pergunta ("como mato um DDT?", "qual macaco detecta camuflado e a partir de qual tier?"). Primeiro busca nos dados do site; se não achar resposta boa, manda pra IA (API da Anthropic) com os dados relevantes como contexto.

## Simulação (planejador rodada a rodada, não física do jogo)
Pra cada estratégia calcular:
- dinheiro acumulado por rodada (renda × modificadores, ex.: dinheiro em dobro), descontando o gasto;
- se dá pra pagar cada ação na rodada planejada (preço da dificuldade escolhida);
- checagem de cobertura em cada rodada: ameaças (camo, lead, purple, fortified, MOAB, BFB, ZOMG, DDT, BAD) e se a defesa até ali detecta e estoura cada uma. Rodada sem cobertura em vermelho, com o motivo;
- estimativa simples de força (DPS da defesa × vida total da rodada), sempre como estimativa, nunca garantia.
Mostrar: mapa com os macacos aparecendo conforme as rodadas (controle deslizante de rodada) e gráfico de dinheiro.

## Dados e precisão
- Todos os dados em JSON separados do código: `data/towers.json`, `bloons.json`, `maps.json`, `rounds.json`, `heroes.json` (+ `knowledge.json`, aprovado depois).
- Fontes, nesta ordem: `docs/regras-base.md`, depois Bloons Wiki (bloons.fandom.com). Pode pesquisar em outros sites.
- Valor ou nome PT incerto: preencher e pôr `"verificar": true`; o site mostra "⚠ verificar".
- Nunca inventar números, nomes de upgrade ou composição de rodadas.
- No topo de cada JSON: versão do jogo.
- Imagens: `public/img/<tipo>/<id>.png`, com ícone colorido quando não existir. (Atualização: o dono autorizou baixar imagens da internet.)

## Stack e restrições
- Vite + React + TypeScript + Tailwind; servidor Node mínimo (Express) só pra rota de perguntas.
- Chave só no servidor, `ANTHROPIC_API_KEY` no `.env` (`.env.example` sem valor; `.env` no `.gitignore`). Sem chave: busca local funciona e o site mostra aviso.
- Tudo roda com `npm run dev`.
- Sem login, banco de dados, deploy, dark mode nem nada fora da lista. Interface em português.

## Etapas (PARAR ao fim de cada uma e esperar OK)
1. Ler o documento e propor a estrutura dos JSONs ✅
2. Projeto + todos os macacos, heróis e balões, telas MACACOS e BALÕES ✅
3. Mapas e rodadas, tela MAPAS ✅
4. Formulário do desafio, motor de estratégia e simulador
5. Perguntas (busca local + IA)
6. `COMO-USAR.md` em linguagem simples: abrir o site, colocar a chave da API, cadastrar um desafio, corrigir um dado errado.

## Perguntar antes de
- apagar/sobrescrever arquivo que eu não criei (principalmente em `docs/`);
- instalar dependência fora da stack;
- rodar comando fora da pasta do projeto;
- mudar a estrutura dos JSONs (aprovada na etapa 1).

## Pronto quando
- `npm run dev` abre o site sem erro no console;
- todos os macacos com 3 × 5 tiers e nomes EN/PT;
- desafio de teste (só Dart + Boomerang + Ninja, tier máximo 3, dinheiro em dobro) devolve pelo menos uma estratégia com linha do tempo completa e checagem de cobertura em cada rodada;
- "qual macaco detecta camuflado e a partir de qual tier?" respondida pela busca local, sem IA.
No fim: o que foi feito, quantos itens com "⚠ verificar", comandos de teste e resultado de cada um.

## Pedidos feitos durante a conversa
- Estratégias: não todas as combinações; mostrar as 3 melhores, com FOLGA (nunca no limite: ≥15% de reserva de dinheiro e força ≥1,5× a vida da rodada; amarelo = pouca folga, vermelho = sem cobertura), depois as mais SIMPLES. XP da conta é igual pra qualquer estratégia, então só aparece no topo do resultado.
- Ele já upou todas as torres: quer XP de CONTA. Guia de XP (feito na tela Mapas) + dicas pra quem está começando (XP de macaco).
- Monkey Knowledge: opções Todos / Todos menos os do último update (mostrar quais e a data) / Nenhum / Personalizado (ponto a ponto). O mais completo possível → `data/knowledge.json`.
- Nomes em português na tela, com "Ver em inglês" dentro de cada item.
- Visual igual ao jogo, com animações ao clicar (ver `.kiro/steering/visual-do-site.md`).
