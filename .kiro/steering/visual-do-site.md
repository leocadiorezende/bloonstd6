---
inclusion: fileMatch
fileMatchPattern: "src/**"
---
# Visual do site (pedido do dono do projeto)

O site tem que parecer o próprio Bloons TD 6, igual aos prints do jogo que ele mandou:

- **Cores e formas do jogo (atualizado 14/12, prints do dono):** fundo = cenário do jogo desfocado; painéis AZUIS como a tela "Regras do Desafio" (`.painel`, caixas de dentro `.painel-madeira` azul escuro), título da tela numa placa prateada pendurada (`.placa`); cantos arredondados, botões verdes "gordinhos" com borda escura e sombra embaixo (como o botão "Melhorias" e o botão de play), botões amarelos/laranja de ação, ícones redondos coloridos.
- **Texto no estilo do jogo:** letras grandes, arredondadas e em negrito, brancas com contorno preto (como "$13.700", "RODADA 29/100"). Usar uma fonte parecida (ex.: "Luckiest Guy" ou similar) instalada junto com o projeto, sem depender da internet.
- **Animações ao clicar, como no jogo:** botão "afunda" quando aperta e volta quicando; cartas e painéis entram com pulinho (bounce/pop); itens com hover que crescem um pouco; troca de aba com deslize; selos e números aparecendo com "pop". Animações rápidas (100–300 ms) e nada que atrapalhe a leitura.
- **Cards de macaco** iguais à tela de escolher macaco do jogo: nome em cima, imagem grande, preço embaixo; cor por categoria: Primário azul, Militar verde, Mágico roxo, Suporte laranja/amarelo (`cat-<Categoria>`), herói dourado (`card-heroi`). Componente `CardTorre` em ui.tsx.
- **Upgrades** na árvore roxa do jogo (`.arvore`): 3 linhas de 5 bolinhas (tier 5 dourado), nome e preço embaixo, Paragon na ponta (`.card-paragon`), explicação num balão creme (`.balao-dica`).
- O dono AMA animações: toda tela nova deve ter entrada com pulinho/queda, hover que mexe e clique que afunda/quica.
- Respeitar `prefers-reduced-motion` (se o computador pedir menos animação, desligar os pulos).
- Interface toda em português.

## Imagens
- O dono do site autorizou (12/12/2026) baixar imagens do jogo da internet, porque o site é só pra uso pessoal e não vai ser publicado.
- As imagens ficam em `public/img/<tipo>/<id>.png` (towers, heroes, bloons, maps) e são baixadas do Bloons Wiki pelo `scripts/baixar-imagens.mjs`, que nunca sobrescreve uma imagem que já existe.
