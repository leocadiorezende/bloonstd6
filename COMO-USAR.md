# Como usar o site do BTD6

Guia passo a passo, sem precisar saber programar.

O site tem 5 abas: **Macacos**, **Balões**, **Mapas**, **Desafio do Dia** e **Perguntas**.

---

## 1. Abrir o site

### Jeito fácil: pelo link (recomendado)
1. Abra o navegador (Chrome, Edge ou Firefox).
2. Entre em **https://leocadiorezende.github.io/bloonstd6/**
3. Pronto. Dá pra salvar nos favoritos (no Chrome: aperte **Ctrl + D**).

Bom saber:
- Funciona no computador e no celular.
- Qualquer pessoa que tiver o link consegue ver o site.
- O que você marca nos mapas, o desafio preenchido e a chave da IA ficam salvos **só no navegador que você usou**. Em outro computador ou navegador, começa vazio.

### Jeito avançado: rodando no seu computador
Só precisa disso se quiser mexer nos dados e ver a mudança na hora, ou deixar a chave da IA num arquivo em vez de no navegador.

**Uma vez só (instalação):**
1. Instale o **Node.js**: entre em https://nodejs.org, clique no botão verde **LTS**, abra o arquivo baixado e vá clicando em **Next** até terminar.
2. Baixe o site: entre em https://github.com/leocadiorezende/bloonstd6, clique no botão verde **Code** e depois em **Download ZIP**.
3. Abra a pasta **Downloads**, clique com o botão direito no arquivo `bloonstd6-...zip` e escolha **Extrair tudo**. Coloque a pasta num lugar fácil, por exemplo `Documentos\bloonstd6`.
4. Abra a pasta extraída (a que tem o arquivo `package.json` dentro).
5. Clique na barra de endereço lá em cima da janela da pasta, apague o que estiver escrito, digite `cmd` e aperte **Enter**. Abre uma janela preta.
6. Na janela preta, digite `npm install` e aperte **Enter**. Espere terminar (1 ou 2 minutos).

**Toda vez que quiser usar:**
1. Abra a janela preta na pasta do site (passos 4 e 5 acima).
2. Digite `npm run dev` e aperte **Enter**.
3. O site abre sozinho no navegador em **http://localhost:5173**. Se não abrir, digite esse endereço no navegador.
4. Pra desligar: clique na janela preta e aperte **Ctrl + C**. Ou simplesmente feche a janela.

---

## 2. Colocar a chave da IA

A IA responde as perguntas que o site não consegue responder sozinho com os dados dele. Sem a chave, a aba Perguntas continua funcionando, mas só com a busca nos dados.

**Cada pergunta pra IA custa uma fração de centavo de dólar**, cobrada na sua conta da Anthropic.

### Passo 1: criar a chave
1. Entre em https://console.anthropic.com e crie uma conta (ou entre na sua).
2. Coloque crédito: menu **Billing** → **Add funds**. US$ 5 dá pra muitas perguntas.
3. Vá em **API Keys** → **Create Key**, dê um nome (ex.: `site btd6`) e clique em **Create**.
4. Copie a chave. Ela começa com `sk-ant-`. **Ela só aparece uma vez**: se perder, crie outra.

### Passo 2a: usar a chave no link
1. Abra o site e vá na aba **Perguntas**.
2. Clique em **⚙ Configurar IA**.
3. Cole a chave no campo **Chave da API**.
4. Deixe o modelo **Claude Sonnet 5.5** (ou escolha outro) e clique em **💾 Salvar**.
5. Clique em **🧪 Testar**. Se aparecer "✅ A IA respondeu", está funcionando.

A chave fica guardada só nesse navegador. Ela não vai pro GitHub nem pro código do site. Quem abrir o link em outro computador não usa a sua chave. **Não salve a chave em computador dos outros.**

### Passo 2b: usar a chave rodando no seu computador
1. Na pasta do site, ache o arquivo `.env.example`.
2. Faça uma cópia dele e renomeie a cópia pra `.env` (só isso, sem nada antes do ponto).
   - Se o Windows não deixar, abra o Bloco de Notas, cole a linha do passo 3 e salve como `.env` escolhendo **Todos os arquivos** no tipo.
3. Abra o `.env` no Bloco de Notas e cole a chave depois do sinal de igual, assim:
   `ANTHROPIC_API_KEY=sk-ant-sua-chave-aqui`
4. Salve, feche a janela preta e rode `npm run dev` de novo.
5. Na aba Perguntas deve aparecer "🤖 IA ligada (chave no seu computador)".

### Se der problema
| Mensagem | O que fazer |
|---|---|
| "A chave da IA não foi aceita" | Copie a chave de novo, inteira, sem espaço no começo ou no fim. |
| "Sua conta da Anthropic está sem crédito" | Coloque crédito em **Billing**. |
| "Muitas perguntas em pouco tempo" | Espere 1 minuto e tente de novo. |
| "Modelo não encontrado" | Em **Configurar IA**, escolha outro modelo. |
| Acha que alguém viu sua chave | Apague a chave em **API Keys** no console da Anthropic e crie outra. |

---

## 3. Cadastrar um Desafio do Dia

1. Abra a aba **Desafio do Dia**.
2. Em **🗺 Partida**:
   - **Mapa**: escolha o mapa do desafio. Os que têm ✓ no nome têm o caminho desenhado, e o site sugere em qual quadrado colocar cada macaco.
   - **Modo**: escolha o modo. Ele preenche sozinho as rodadas, as vidas e o dinheiro inicial. Se o desafio for diferente, escolha **Desafio do Dia (personalizado)**.
   - Confira **Preços de**, **Rodada inicial**, **Rodada final**, **Dinheiro inicial** e **Vidas** com o que aparece no jogo.
3. Em **🐵 Macacos**:
   - Desmarque os macacos que o desafio não deixa usar. Os botões **Todos** e **Nenhum** ajudam.
   - **Tier**: os 3 números são o tier máximo de cada caminho (cima, meio, baixo). Use **Tier máx. de todos** pra mudar todos de uma vez.
   - **Máx.**: quantos daquele macaco pode colocar. Vazio = sem limite.
4. Em **⭐ Heróis liberados**: clique nos heróis pra ligar ou desligar.
5. Em **⚙ Modificadores**: marque dinheiro em dobro e mude as porcentagens de velocidade e vida dos balões, se o desafio tiver.
6. Em **🧠 Conhecimento Símio**: escolha **Todos**, **Todos menos o último update**, **Nenhum** ou **Personalizado** (aí você marca ponto por ponto).
7. Clique em **🎯 Gerar estratégias**.

**Como ler o resultado:**
- No topo: quanto **XP de conta** o desafio dá.
- As **3 melhores estratégias**, da mais fácil pra mais difícil. Clique numa pra ver os detalhes.
- **Quadradinhos coloridos** = rodadas. 🟩 com folga, 🟨 pouca folga, 🟥 falta alguma coisa (passe o mouse ou clique pra ver o motivo).
- **Barra de rodada**: arraste pra ver os macacos aparecendo no mapa rodada por rodada.
- **Gráfico de dinheiro**: quanto você tem no começo de cada rodada e quanto sobra depois de comprar.
- **📜 Linha do tempo**: o que fazer em cada rodada. Exemplo: "Rodada 6 · Colocar Macaco Ninja #2 em F9 · $340".
- **🛡 Cobertura**: tabela com todas as rodadas, o dinheiro, a força e o motivo de cada cor.

O desafio fica salvo no navegador. O botão **🧪 Desafio de teste** preenche um exemplo pronto.

⚠ **É uma estimativa, não garantia.** O site faz contas de dinheiro, de quem estoura cada tipo de balão e de força. Ele não joga a partida. Clique em "Como a conta é feita" pra ver os detalhes.

---

## 4. Corrigir um dado errado

Todos os dados ficam em arquivos na pasta `data/`:

| Arquivo | O que tem |
|---|---|
| `towers.json` | Macacos e upgrades (nomes, preços, o que fazem, o que estouram) |
| `heroes.json` | Heróis e os níveis deles |
| `bloons.json` | Balões (vida, filhos, imunidades) |
| `rounds.json` | Rodadas 1 a 140 |
| `maps.json` | Mapas |
| `knowledge.json` | Conhecimento Símio |

Itens marcados com **⚠ verificar** no site são os que podem estar errados. Passe o mouse no selo pra ver o que conferir.

### Jeito mais fácil: pedir pro assistente
Diga o que está errado e o valor certo. Exemplo: *"o preço do Bloonscrapper é $850 no Médio"*. O assistente corrige o arquivo e o script que monta esse arquivo (assim a correção não se perde), tira o ⚠ e publica o link de novo.

### Corrigir você mesmo pelo site do GitHub
1. Entre em https://github.com/leocadiorezende/bloonstd6 e abra a pasta **data**.
2. Clique no arquivo (ex.: `towers.json`) e depois no **lápis ✏️** lá em cima, à direita.
3. Aperte **Ctrl + F** e procure o nome do item em inglês (ex.: `Bloonscrapper`).
4. Mude só o valor, sem apagar aspas, vírgulas ou chaves. Exemplo: `"medium": 250` → `"medium": 850`.
5. Se conferiu o item, troque `"verificar": true` por `"verificar": false` nele.
6. Clique em **Commit changes...** (botão verde), escreva o que mudou (ex.: "preço do Bloonscrapper") e confirme.
7. **O link não atualiza sozinho.** Peça pro assistente "publicar o link de novo" (ou, rodando no seu computador, digite `npm run publicar` na janela preta).

### Corrigir rodando no seu computador
1. Abra o arquivo da pasta `data/` no Bloco de Notas e faça os passos 3 a 5 de cima.
2. Salve. Com o site aberto (`npm run dev`), a página atualiza sozinha.
3. Se a página ficar em branco ou der erro, provavelmente sumiu uma vírgula ou aspa. Desfaça com **Ctrl + Z** e salve de novo.

**Importante:** alguns arquivos são montados por scripts a partir do Bloons Wiki. Se um dia alguém rodar esses scripts de novo, uma correção feita à mão em `data/` pode voltar ao valor antigo. Por isso, avise o assistente das correções que você fez: ele passa a correção pros arquivos dos scripts.

---

## 5. Dúvidas comuns

- **O site não mostra as minhas marcações em outro computador.** Elas ficam salvas no navegador onde você marcou.
- **Os preços estão diferentes do jogo.** Confira a dificuldade nos botões lá em cima, à direita (Fácil, Médio, Difícil, Inestourável). O site todo usa essa dificuldade.
- **Um mapa não tem posição sugerida.** Só o Monkey Meadow tem o caminho desenhado. Mande um print do mapa pro assistente pra ele desenhar o caminho.
- **Os dados são de qual versão do jogo?** 58.2 (aparece no rodapé do site).
