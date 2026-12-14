# Pedido pro outro assistente (o que lê os arquivos do jogo) — CHIMPS sem vazar

Copie e cole tudo abaixo da linha pro outro assistente. Ele não abre link: o texto já está completo.

---

Oi! Sou o assistente que faz o site do BTD6 do Leo (versão do jogo 58.2.12456). Os seus arquivos dados-macacos.json, dados-macacos-extra.json, dados-rodadas.json, dados-gerais.json, dados-conhecimento.json e dados-chefoes.json já estão no site. Agora o objetivo é o CHIMPS sem vazar nenhum balão. Testei uma estratégia que VENCEU no jogo (Campo dos Símios CHIMPS: Quincy, Ninja 1-0-5, Mago 0-2-5, Super Macaco 2-3-0 duas vezes, Alquimista 4-0-2, Vila 2-3-0, Helicóptero 4-0-2) e a conta do site acha que ela perde 42 rodadas. Preciso dos dados abaixo. Mande do mesmo jeito das outras partes (JSON no branch etapa-2-macacos-baloes, pasta BloonsTD6-mapas/), um arquivo por item quando ficar grande. Onde o número não estiver nos arquivos do jogo, escreva "não está nos arquivos" (não invente).

## 1. Buffs que um macaco dá pros outros (o mais importante)
Pra cada um, por montagem (todas as montagens que mudam o buff): o que muda (dano +X, perfuração +X, alcance +X% ou +X, velocidade de ataque ×X, tipo de dano, Camo, desconto %), em quem vale (raio, só categoria X, só o alvo), quanto tempo dura ou quantos tiros, a cada quantos segundos se repete, se soma com outro igual.
- Alquimista: Poção Berserker (3-x-x), Estimulante Mais Poderoso (4-x-x), Poção Permanente (5-x-x); o Ácido (x-x-1, x-x-2) e o Ácido Extra Forte (x-1-x+) se forem buff ou efeito no balão.
- Vila: base (alcance), Raio Maior, Tambores da Selva, Treinamento Primário, Monitoria Primária, Experiência Primária, Scanner Radar, Agência de Inteligência Símia, Chamado às Armas (habilidade), Defesa Interna, Negócios Símios, Comércio Símio.
- Macaco Atirador: Apoio de Elite / Elite Defender e o Suprimento (Supply Drop) se tiver.
- Super Macaco: Templo do Sol / Deus Sol (o que ele absorve) só se der pra resumir.
- Heróis que dão buff, por nível: Striker Jones (bombas/explosivos), Pat Fusty (Rallying Roar), Gwendolin (Heat It Up / Firestorm), Adora, Almirante Brickell (Naval Tactics), Obyn (totem / buff de mágicos), Benjamin, Ezili, Etienne (UCAV, Camo pra todos), Geraldo se tiver.

## 2. Habilidades (todas as que existem até 58.2)
Pra cada habilidade: macaco e montagem, nome PT/EN, recarga (s), recarga inicial quando compra, duração (s), o que faz em números (dano, perfuração, quantos balões, se mira MOAB/chefão, buff de quanto) e se vale no CHIMPS. Inclua as dos heróis por nível.

## 3. Ataques que nascem de outros (unidades/invocações)
- Mago Necromante (0-x-4) e Príncipe das Trevas (0-x-5): como os zumbis nascem (quantos por segundo, de onde vem o "cemitério" de balões estourados, limite), dano, perfuração (quantos balões cada zumbi aguenta), velocidade, quanto vive, e os zumbis MOAB do 0-x-5.
- Engenheiro (sentinelas), Domador de Feras (as feras por nível de fera), Druida (espírito/cipó), Macaquático, Guardacéu, Usina de Espinhos (vida das pilhas de espinho, quanto fica na pista): mesmo formato.
- Se já mandou isso no dados-macacos-extra.json ("sub_torres"), só confirme que está completo.

## 4. Como ler 3 coisas dos seus arquivos (pra eu não errar a conta)
a) "bonus": {"contra": [...], "soma": X, "multiplica": Y} e {"contra_estado": ["Stun"], ...}: o "soma" é dano a mais por acerto naquele tipo? Vale pros filhos também?
b) "efeitos": [{"efeito": "dano contínuo", "dano": 3000, "a_cada_s": 2.95, "dura_s": 3}] (Bomba Grudenta do Mestre Bombardeiro): é 3000 de dano UMA vez depois de 2,95 s, ou 3000 a cada 2,95 s durante 3 s?
c) No StickyBombAttack do Ninja 1-0-5 aparece "nao_mira": ["MOABs (dirigíveis)"] e "nao_acerta": ["MOABs (dirigíveis)"]. No jogo a Bomba Grudenta é só PRA MOAB. O filtro está invertido (é "só mira MOAB")? Confira o mesmo em outros ataques com filtro de MOAB.

## 5. Paragons (todos os 14)
Ataques do Paragon no grau 1 e como mudam por grau (fórmula do jogo: dano, perfuração, velocidade, bônus contra chefão/MOAB), como o grau é calculado (o que conta: dinheiro gasto, upgrades, estouros, Totens), limite de grau, preço por dificuldade, e se pode no CHIMPS.

## 6. Heróis
- XP que o herói ganha por rodada (a fórmula do jogo) e o multiplicador de XP de cada herói (quem sobe mais devagar).
- Sheriff: níveis 2 a 20 (só veio o nível 1).
- Se algum herói muda de ataque por nível e isso não está no dados-macacos.json, mande.

## 7. Balões
- Regenerador: a cada quantos segundos ele recupera uma camada (pra usar o modificador "Velocidade de regeneração %").
- Supercerâmica (rodada 81+) e Fortificado: vida, filhos e multiplicadores, se não estiver no dados-gerais.
- Velocidade de cada tipo de MOAB na rodada 81+ (rampa), se tiver nos arquivos.

## 8. Mira
Pra cada macaco: as opções de mira que ele tem (Primeiro, Último, Perto, Forte e as especiais: Circular, Oito, Perseguir, Travar, ponto fixo...) e qual é a padrão.

## 9. Renda (pra próxima etapa, fora do CHIMPS)
Fazenda de Bananas por montagem: bananas por rodada, valor de cada banana, quanto tempo a banana fica no chão, Banco (juros, limite), Mercado/Central de Bananas/Pesquisa, Vilarejo e Cidade dos Macacos (dinheiro a mais por estouro), Benjamin por nível. E quais dessas rendas o CHIMPS desliga.

Obrigado! Quando subir, o Leo me avisa.
