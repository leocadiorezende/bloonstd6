# Pedido pro outro assistente: regras de cada modo tiradas do código do jogo (texto pronto pra colar)

Oi! Preciso de mais um arquivo, `BloonsTD6-mapas/dados-regras-modos.json`, no mesmo branch (`etapa-2-macacos-baloes`), sem zip cru do jogo. Coloque o programa que gera o arquivo no kit e atualize o `como-extrair.txt`.

O `dados-gerais.json` já tem o dinheiro inicial, as vidas, as rodadas e os preços de cada modo. O que falta é o que fica no código do jogo. Exemplo do problema: o site achava que no CHIMPS o Dinheiro Dobrado dobrava o dinheiro inicial ($1.300 em vez de $650).

Para cada modo e dificuldade (Padrão, Só Primários, Esvaziamento, Só Militares, Reverso, Apenas Mágicos, MOABs de Vida em Dobro, Metade do Dinheiro, Rodadas Alternativas, CHIMPS, Inestourável, Desafio do Dia e Evento de Chefão), tirado do código do jogo:

1. Dinheiro Dobrado: dobra o dinheiro inicial? Dobra o dinheiro de estourar balão, o bônus de fim de rodada e as bananas/renda das fazendas e da Vila? Em quais modos ele fica desligado?
2. O que cada modo desliga: Conhecimento Símio, poderes, vender, continuar, bônus de fim de rodada, renda de fazenda e Vila, dinheiro de estourar balão.
3. A fórmula do dinheiro por balão estourado em cada rodada (o jogo diminui depois da rodada 50 e de novo depois da 85; quero os números exatos e as rodadas).
4. O bônus de fim de rodada de cada modo (e se muda no Desafio do Dia quando tem "Sem recompensa na rodada 100").
5. Se o preço do herói muda com a dificuldade (o mesmo multiplicador dos macacos?) e se o XP dele muda por modo ou por mapa.
6. Desafio do Dia / Desafio Avançado: quando o título diz um modo (ex.: "Difícil - Esvaziamento"), quais regras do modo valem junto com as regras da tela (ex.: Esvaziamento = não ganha dinheiro nenhum, só o inicial?).
7. Qualquer outra regra que o modo muda e que não está no `dados-gerais.json`.

Se algo só existir no código (sem número), explique no `como_ler`, como no `dados-lentidao.json`.
