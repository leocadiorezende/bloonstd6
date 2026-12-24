// Desafio do Dia: motor de estratégias + simulador rodada a rodada.
// É um PLANEJADOR (dinheiro, cobertura e força estimada), não a física do jogo.
// Tudo que é estimativa está explicado em AVISOS_SIMULADOR (aparece na tela).
import type { AreasMapa, ArquivoChefes, Balao, Cap, Categoria, Chefe, Dificuldade, EfeitoMK, Heroi, Macaco, Mapa, Rodada, Tamanho, TierChefe } from '../tipos';
import { FAZENDA, HEROIS, RECOMENDADOS_WIKI, LENTIDAO, PARAGONS, MACACOS, MK, MK_ULTIMO, MODOS_JOGO, REGRAS_XP, RODADAS, RODADAS_ABR, VELOCIDADE_BALOES, balaoPorId, heroiPorId, macacoPorId, mapaPorId } from '../dados';
import { FORCA_ZERO, LOTE_MAX, PERFURACAO_MAX, PERFURACAO_MAX_MOAB_PISTA, SEM_RECEBER, entradaHeroi, entradaMacaco, entradaParagon, folgaArvore, grauParagon, linhasNoGrau, folgaJanela, juntarBuffs, somarForca, somarLinhas, textoBuff, uptimePocao, type Arvore, type BuffRecebido, type Forca, type Janela, type Recebido } from './forca';
import { bonusLentidao, chaveLentidao, itensLentidao, resumoLentidao } from './lentidao';
import { CAPS, capsDe, crosspathValido, exigenciasCompletas, type Crosspath, fmtDinheiro } from './torres';
import { TAMANHO_PADRAO, X_MAX, X_MIN, Z_MAX, Z_MIN, caminhosAtivos, celulaDe, criarPosicionador, encostam, textoTamanho, type Ocupado, type Onde, type Posicionador, type Quem } from './areas';
import { donoTemDinheiroDobrado } from './preferencias';

/* ======================= Formulário ======================= */
export type OpcaoMK = 'todos' | 'sem_ultimo_update' | 'nenhum' | 'personalizado';
export interface ConfigMacaco { liberado: boolean; tier_max: Crosspath; limite: number | null }
/** Pontuação do desafio (Território Contestado e alguns desafios): o que tem que ser o MENOR possível. */
export type Pontuacao = 'nenhuma' | 'menos_dinheiro' | 'menos_niveis' | 'menos_tempo';
export const NOME_PONTUACAO: Record<Pontuacao, string> = {
  nenhuma: 'Nenhuma (só vencer)', menos_dinheiro: 'Menos dinheiro', menos_niveis: 'Menos níveis', menos_tempo: 'Menos tempo',
};
export interface TorreEmJogo { tipo: 'macaco' | 'heroi'; id: string; cp: Crosspath; nivel?: number; pos?: [number, number] | null }
export interface EmAndamento { ativo: boolean; rodada: number; dinheiro: number; vidas: number; torres: TorreEmJogo[] }
export interface Desafio {
  mapa: string;
  dificuldade: Dificuldade;
  modo: string;
  rodada_inicial: number;
  rodada_final: number;
  dinheiro_inicial: number;
  vidas: number;
  macacos: Record<string, ConfigMacaco>;
  herois: string[];
  /** Partida em andamento: "já estou na rodada X com estes macacos; ainda dá pra vencer?" */
  em_andamento?: EmAndamento;
  /** Heróis que o dono gosta: entram sempre nas estratégias testadas (se estiverem liberados). */
  herois_favoritos?: string[];
  /** Ajuste com as suas partidas (botão "vazou aqui"): a força de toda estratégia é dividida por isso. null/1 = sem ajuste. */
  calibracao?: number | null;
  /** Montagens que o dono gosta (ex.: Macaco Dardo 4-0-2: estoura Chumbo e vê Camo). Uma estratégia tenta usar elas. */
  montagens_favoritas?: { id: string; cp: Crosspath }[];
  /** Máximo de macacos no mapa ao mesmo tempo, contando o herói (null = sem limite). */
  max_macacos?: number | null;
  /** Território Contestado: o dono cola as regras do hexágono e o site busca a melhor pontuação. */
  territorio?: boolean;
  pontuacao?: Pontuacao;
  /** Pontuação que precisa bater (a do outro time no hexágono); null = ninguém marcou ainda. */
  recorde?: number | null;
  /** Relíquias do Território Contestado (texto livre; ainda não entram na conta). */
  reliquias?: string;
  /** Desafio do Dia / Chefão baseado num modo do jogo (ex.: "Difícil - Esvaziamento" = 'deflation'): valem as regras dele
   * (Esvaziamento não ganha dinheiro; Metade do Dinheiro ganha metade; ABR usa as rodadas alternativas...). */
  regras_modo?: string | null;
  /** De onde vieram as regras (ex.: "Desafio Avançado 3034 · Ninja Kiwi"), pra mostrar nos avisos. */
  origem?: string | null;
  /** Evento de Chefão (modo "chefe"): qual chefe, normal ou Elite, quantos tiers e quantos jogadores. */
  chefe?: { id: string; elite: boolean; tiers: number; jogadores: number; vida_pct?: number; vel_pct?: number }; // vida/vel_pct: regras do evento (Ninja Kiwi), 100 = normal
  modificadores: {
    dinheiro_dobro: boolean;
    monkey_knowledge: OpcaoMK;
    monkey_knowledge_pontos: string[];
    poderes: boolean;
    vender: boolean;
    renda_extra: boolean;
    velocidade_baloes_pct: number;
    vida_baloes_pct: number;
    vida_ceramica_pct: number;
    vida_moab_pct: number;
    // regras da tela "Regras do Desafio" do jogo (as que não entram na conta ficam guardadas e aparecem nos avisos)
    velocidade_moab_pct?: number;
    regeneracao_pct?: number;
    recarga_habilidade_pct?: number;
    custo_remover_pct?: number | null; // null = remover obstáculo desabilitado
    todos_camo?: boolean;
    todos_regen?: boolean;
    nenhuma_vida_perdida?: boolean;
    sem_continuar?: boolean;
    sem_recompensa_100?: boolean;
    via_rapida?: boolean;
    limite_excelencia?: number | null; // grau máximo do Paragon (null = sem limite)
  };
}

export interface Modo {
  id: string; nome: string; nome_pt?: string; dif: Dificuldade; ini: number; fim: number; vidas: number; dinheiro: number;
  vel?: number; // multiplicador da velocidade dos balões (Fácil 1, Médio 1,1, Difícil 1,25)
  moab_rodada?: Record<string, number>; // vida do MOAB em rodadas específicas (Fácil: rodada 40 × 0,6667)
  categorias?: Categoria[]; sem_renda?: boolean; metade?: boolean; moab_pct?: number; chimps?: boolean; nota?: string; indisponivel?: string;
}
// Regras de cada modo: arquivos do jogo (data/modos.json, gerado por scripts/aplicar-dados-gerais.mjs).
export const MODOS: Modo[] = [
  ...(MODOS_JOGO as Modo[]),
  { id: 'desafio', nome: 'Desafio do Dia (personalizado)', dif: 'medium', ini: 1, fim: 40, vidas: 150, dinheiro: 650 },
  // rodadas, dinheiro e vidas do evento vêm do servidor do jogo: o padrão aqui é o Difícil (o formulário deixa mudar)
  { id: 'chefe', nome: 'Evento de Chefão', nome_pt: 'Evento de Chefão', dif: 'hard', ini: 1, fim: 139, vidas: 100, dinheiro: 650, nota: 'Evento de Chefão: rodadas normais e o chefe entra na rodada 40 (tier 1) e depois a cada 20 rodadas; cada tier tem 20 rodadas pra morrer. Dinheiro, vidas e dificuldade mudam a cada evento: confira na tela do evento.' },
];
/** Última rodada do evento de chefão: o último tier tem 20 rodadas pra morrer. */
export const fimDoEventoChefe = (tiers: number) => 40 + 20 * (tiers - 1) + 19;
/** Regras da dificuldade escolhida (velocidade dos balões, MOAB da rodada 40 no Fácil), pro Desafio personalizado. */
const padraoDaDificuldade = (dif: Dificuldade) => MODOS.find((m) => m.id === { easy: 'easy-standard', medium: 'medium-standard', hard: 'hard-standard', impoppable: 'impoppable' }[dif]);
function regrasDeVelocidade(d: Desafio) {
  const modo = modoEfetivo(d);
  const base = modo.id === 'desafio' || modo.id === 'chefe' ? padraoDaDificuldade(d.dificuldade) ?? modo : modo;
  return { vel: base.vel ?? 1, moab_rodada: base.moab_rodada ?? {} };
}
export const modoPorId = (id: string) => MODOS.find((m) => m.id === id) || MODOS[0];
/** Lista de rodadas do modo: o ABR tem a dele (data/rounds-abr.json); os outros usam as normais. */
export const rodadasDoModo = (modoId: string) => (modoId === 'abr' ? RODADAS_ABR : RODADAS);
/** Modo do jogo em que o Desafio do Dia / Chefão é baseado (null = nenhum ou não é desses). */
export const modoBase = (d: Desafio): Modo | null => {
  if (!d.regras_modo || (d.modo !== 'desafio' && d.modo !== 'chefe')) return null;
  const b = MODOS.find((m) => m.id === d.regras_modo);
  return b && b.id !== 'desafio' && b.id !== 'chefe' ? b : null;
};
/** Regras que valem na conta: as do modo e, no Desafio do Dia / Chefão, também as do modo em que ele é baseado. */
export function modoEfetivo(d: Desafio): Modo {
  const m = modoPorId(d.modo);
  const b = modoBase(d);
  if (!b) return m;
  return { ...m, sem_renda: m.sem_renda || b.sem_renda, metade: m.metade || b.metade, moab_pct: b.moab_pct ?? m.moab_pct, chimps: m.chimps || b.chimps, categorias: b.categorias ?? m.categorias };
}
/** Rodadas que valem no desafio (ABR direto ou Desafio do Dia baseado no ABR). */
export const rodadasDe = (d: Desafio) => rodadasDoModo(modoBase(d)?.id === 'abr' ? 'abr' : d.modo);

export function desafioPadrao(): Desafio {
  const macacos: Record<string, ConfigMacaco> = {};
  for (const m of MACACOS) macacos[m.id] = { liberado: true, tier_max: [5, 5, 5], limite: null };
  const dinheiroDobro = donoTemDinheiroDobrado(true);
  return {
    mapa: 'monkey-meadow', dificuldade: 'medium', modo: 'medium-standard', rodada_inicial: 1, rodada_final: 60, dinheiro_inicial: dinheiroDobro ? 1300 : 650, vidas: 150, // Médio: $650, ou $1.300 com Dinheiro Dobrado
    macacos, herois: HEROIS.map((h) => h.id), herois_favoritos: ['etienne'], montagens_favoritas: [{ id: 'dart-monkey', cp: [4, 0, 2] }], max_macacos: null, territorio: false, pontuacao: 'nenhuma', recorde: null, reliquias: '',
    modificadores: {
      dinheiro_dobro: dinheiroDobro, monkey_knowledge: 'todos', monkey_knowledge_pontos: [], poderes: true, vender: true, renda_extra: true,
      velocidade_baloes_pct: 100, vida_baloes_pct: 100, vida_ceramica_pct: 100, vida_moab_pct: 100,
      velocidade_moab_pct: 100, regeneracao_pct: 100, recarga_habilidade_pct: 100, custo_remover_pct: 100,
      todos_camo: false, todos_regen: false, nenhuma_vida_perdida: false, sem_continuar: false, sem_recompensa_100: false, via_rapida: true, limite_excelencia: null,
    },
  };
}

/** Aplica as regras de um modo no desafio: dificuldade, rodadas, vidas, dinheiro e o que o CHIMPS desliga. */
export function desafioParaModo(x: Desafio, id: string): Desafio {
  const m = modoPorId(id);
  const chefe = id === 'chefe' ? x.chefe ?? { id: 'bloonarius', elite: false, tiers: 5, jogadores: 1 } : x.chefe;
  // Dinheiro Dobrado é uma preferência do dono; o modo só decide se ele vale nesta partida.
  const dono = donoTemDinheiroDobrado(true);
  const dobro = dono && !m.chimps && id !== 'chefe';
  return {
    ...x, modo: id, chefe, dificuldade: m.dif, rodada_inicial: m.ini, rodada_final: id === 'chefe' ? fimDoEventoChefe(chefe!.tiers) : m.fim, vidas: m.vidas,
    dinheiro_inicial: m.dinheiro * (dobro ? 2 : 1),
    modificadores: {
      ...x.modificadores, vida_moab_pct: 100, dinheiro_dobro: dobro, sem_continuar: !!m.chimps,
      ...(m.chimps ? { monkey_knowledge: 'nenhum' as OpcaoMK, poderes: false, vender: false, renda_extra: false } : {}),
    },
  };
}

/** O desafio de teste da especificação: só Dart + Boomerang + Ninja, tier máximo 3, dinheiro em dobro. */
export function desafioDeTeste(): Desafio {
  const d = desafioPadrao();
  for (const id of Object.keys(d.macacos)) {
    const ok = ['dart-monkey', 'boomerang-monkey', 'ninja-monkey'].includes(id);
    d.macacos[id] = { liberado: ok, tier_max: [3, 3, 3], limite: null };
  }
  d.herois = [];
  d.modo = 'desafio';
  d.dinheiro_inicial = 1300;
  d.modificadores.dinheiro_dobro = true;
  return d;
}

/* ======================= Constantes da estimativa ======================= */
export const FOLGA_DINHEIRO = 0.15; // nunca gastar abaixo de 15% do dinheiro que tem
export const FOLGA_FORCA = 1.5; // força ≥ 1,5× a vida da rodada
export const FOLGA_PERIGOSA = 2; // CHIMPS / 1 vida / nenhuma vida perdida: rodada perigosa pede 2× a vida dela
export const FOLGA_PONTUACAO = 1.2; // com pontuação (menos dinheiro / menos níveis): folga menor pra gastar menos
const TEMPO_PADRAO_S = 30; // mapa sem "comprimento_rbs"
export const PESO_SEM_NUMERO = 0.5; // upgrade sem número no towers.json
export const MAX_COPIAS_PADRAO = 4; // quando o desafio não limita, no máximo 4 do mesmo macaco
const TODOS_UPGRADES = MACACOS.flatMap((m) => m.caminhos.flatMap((c) => c.upgrades));
const TOTAL_UPGRADES = TODOS_UPGRADES.length;
const UPGRADES_SEM_NUMERO = TODOS_UPGRADES.filter((u) => !(['dano', 'perfuracao', 'projeteis', 'recarga_s'] as const).some((k) => u.muda[k] !== undefined)).length;

export const AVISOS_SIMULADOR = [
  'Tudo aqui é ESTIMATIVA, não garantia: o simulador não joga a partida, ele faz contas rodada a rodada.',
  `Força de cada macaco = todos os ataques da montagem (arquivos do jogo 58.2, data/forca.json): ataque principal, ataques extras, explosões, dano contínuo (Bomba Grudenta, ácido, fogo), bônus contra MOAB e Cerâmica, invocações (zumbis do Necromante, sentinelas, feras) e habilidades pela parte do tempo em que ficam ligadas. Crosspath = montagem do caminho principal + a diferença do caminho secundário.`,
  `Cada tiro conta no máximo ${PERFURACAO_MAX} balões comuns. Contra MOAB, o tiro pega até ${LOTE_MAX} quando eles andam juntos (os 4 filhos de um BFB, ou BFBs que saem colados); zumbis pegam até ${PERFURACAO_MAX_MOAB_PISTA}. Ataque de arma alternada (que sai 1 a cada alguns tiros) conta 1 a cada 4.`,
  'Buffs que entram na força (dados-buffs.json do jogo): Vila (velocidade, perfuração dos Primários, Chamado às Armas), poção do Alquimista (pela parte do tempo em que o macaco está com ela: dura alguns segundos ou alguns tiros e ele reveza entre os macacos no alcance), heróis e habilidades de zona. Buff igual não soma.',
  'Tempo: cada balão tem do segundo em que sai (arquivos do jogo) até chegar no fim da pista na velocidade dele (BFB 0,25× do vermelho, Cerâmica 2,5×). A defesa tem que dar conta de todo pedaço da rodada, e cada balão sozinho tem que ser estourado de cima pra baixo antes de os filhos (mais rápidos) fugirem.',
  'Lentidão (arquivos do jogo, data/lentidao.json): quem deixa os balões lentos, atordoa, congela ou empurra dá um bônus pequeno na força do time, no máximo +15% nos balões comuns e +15% nos MOABs. Efeito igual (mesmo tipo no jogo) não soma; habilidade vale pela parte do tempo em que fica ligada. Em rodada com BAD ou chefão o bônus nos MOABs não conta (eles ignoram).',
  `Montagem que não está no data/forca.json usa a conta antiga: ataque principal do "muda" e ${PESO_SEM_NUMERO * 100}% do que o macaco rendia por dólar nos upgrades sem número (${UPGRADES_SEM_NUMERO} de ${TOTAL_UPGRADES}). Paragons ainda não entram.`,
  `Quando o desafio não limita, a estratégia usa no máximo ${MAX_COPIAS_PADRAO} do mesmo macaco (pra caber no mapa e ficar simples).`,
  'Herói começa no nível 1 (ou 3 com o Conhecimento "Empowered Heroes") e sobe com o XP de cada rodada (+10/20/30% em mapa Intermediário/Avançado/Expert); os ataques, habilidades e buffs de cada nível vêm dos arquivos do jogo.',
  'Da rodada 81 em diante valem as regras de Freeplay (Bloons Wiki, conferidas com o RBE dos arquivos do jogo): Cerâmica vira Supercerâmica, balão comum solta só o 1º filho (a Zebra solta só o Preto), MOABs ganham vida (+2% por rodada até a 100, +5% da 101 à 124, +15% depois) e todos os balões ficam mais rápidos (+2% por rodada; na 101 pula pra 1,6×).',
  'Dinheiro: estouros + bônus de fim de rodada (100 + rodada), arquivos do jogo (rounds.json; no ABR, rounds-abr.json). Da rodada 51 em diante só os estouros pagam menos (×0,5 até a 60, ×0,2 até a 85, ×0,1 até a 100, ×0,05 até a 120, ×0,04 até a 140); o bônus continua cheio. Fazenda de Bananas (fora do CHIMPS, com "Renda extra" liberada e sem pontuação de menos dinheiro/níveis): renda de cada montagem pelos arquivos do jogo (bananas × valor, +25% das Bananas Valiosas, banco com 1 rodada de juros, Wall Street +$4.000, Central de Bananas ×1,25, Mercado Central +10% cada); só compra quando as próximas rodadas já estão com folga e o upgrade se paga com sobra (1,5×) até a última rodada. Outras rendas (Vila, Bucaneiro, Benjamin) não entram.',
  `Reserva: em cada rodada o plano guarda ${FOLGA_DINHEIRO * 100}% do dinheiro que tinha no começo dela, a não ser que falte algo JÁ naquela rodada.`,
  `Posição: nos mapas com as áreas do jogo (✓ na lista), cada macaco vai num lugar livre de terra ou de água (conforme o macaco), sem encostar em pista, árvore, pedra ou outro macaco, onde o alcance dele pega o maior pedaço da pista. O espaço que cada macaco ocupa vem dos arquivos do jogo (o Dart é um círculo de raio 6, a Fazenda um quadrado de 30). Nos outros mapas a posição é só uma orientação.`,
  'Velocidade: os balões andam 1,1× mais rápido no Médio e 1,25× no Difícil, Inestourável e CHIMPS (arquivos do jogo). Nos mapas com as áreas do jogo, o tempo de travessia é a pista na tela ÷ 25 (velocidade do vermelho por segundo); nos outros, o tempo do wiki.',
];

/* ======================= Regras de Freeplay (rodada 81+) ======================= */
// Fonte: Bloons Wiki, "Late Game and Freeplay (BTD6)" (HP Ramping e Speed Ramping), consultado em 12/12/2026.
export const FREEPLAY_DESDE = 81;
export function rampaVidaMoab(r: number): number {
  if (r <= 80) return 1;
  if (r <= 100) return 1 + (r - 80) * 0.02; // r100 = 1,4×
  if (r <= 124) return 1.4 + (r - 100) * 0.05; // r124 = 2,6×
  return 2.6 + (r - 124) * 0.15; // até a 150 (r150 = 6,5×)
}
export function rampaVelocidade(r: number): number {
  if (r <= 80) return 1;
  if (r <= 100) return 1 + (r - 80) * 0.02; // r100 = 1,4×
  return 1.6 + (r - 101) * 0.02; // até a 150 (r101 = 1,6×, r150 = 2,58×)
}

/* ======================= Conhecimento Símio ativo ======================= */
export function pontosMKAtivos(d: Desafio): string[] {
  if (modoEfetivo(d).chimps) return [];
  switch (d.modificadores.monkey_knowledge) {
    case 'todos': return MK.map((p) => p.id);
    case 'sem_ultimo_update': return MK.filter((p) => !MK_ULTIMO.pontos_novos.includes(p.id)).map((p) => p.id);
    case 'nenhum': return [];
    case 'personalizado': return d.modificadores.monkey_knowledge_pontos;
  }
}
function efeitosMK(ids: string[]): EfeitoMK[] {
  const set = new Set(ids);
  return MK.filter((p) => set.has(p.id) && p.simulador).flatMap((p) => (Array.isArray(p.simulador) ? p.simulador : [p.simulador!]));
}

/** Obstáculo removível do mapa, com o preço já na dificuldade e no "custo de remover" do desafio. */
export interface Removivel { nome: string; preco: number; lado: string; celula: string | null; aviso: string | null }
const DIF_REMOVER: Record<Dificuldade, 'facil' | 'medio' | 'dificil' | 'impoppable'> = { easy: 'facil', medium: 'medio', hard: 'dificil', impoppable: 'impoppable' };
/** Remover só vale a pena se o lugar novo pegar pelo menos 25% mais pista (e 5 pontos a mais, ~10 unidades)
 * e se o que o macaco ganha pagar a remoção: % de pista a mais × (preço dele × 4, porque ele ainda vai receber upgrades). */
const GANHO_REMOVER = 1.25, GANHO_REMOVER_MIN = 5, INVESTIMENTO_REMOVER = 4;

/* ======================= Preços ======================= */
const redondo5 = (n: number) => Math.round(n / 5) * 5;
interface Contexto {
  /** O que a estratégia tenta deixar menor além de vencer (pontuação do desafio). */
  objetivo: Pontuacao;
  d: Desafio; dif: Dificuldade; mapa: Mapa; efeitos: EfeitoMK[]; tempo: number; multRenda: number; semRenda: boolean;
  categorias: Categoria[] | null;
  pos: Posicionador | null; // áreas do jogo (null = mapa ainda sem áreas: usa a grade)
  /** Obstáculos que dá pra pagar pra remover no começo da partida (vazio = mapa sem obstáculo ou remover desabilitado). */
  removiveis: Removivel[];
  /** Posicionador com esses obstáculos já removidos (guardado: cada combinação é montada uma vez só). */
  posCom: (nomes: string[]) => Posicionador | null;
  /** Ajuste das suas partidas (≥ 1): a força é dividida por ele. */
  calib: number;
  agua: boolean | null; // se dá pra usar macaco de água (as áreas do jogo mandam; senão o maps.json)
  moabRodada: Record<string, number>; // vida do MOAB em rodadas específicas (Fácil: rodada 40 × 0,6667)
  vel: number; // velocidade dos balões na dificuldade
  chefe: { c: Chefe; tiers: TierChefe[]; n: number; jogadores: number; elite: boolean; vidaMult: number; velMult: number } | null; // Evento de Chefão
}

function precoBase(ctx: Contexto, m: Macaco, primeiroDoTipo: boolean, primeiroDaCategoria: boolean): number {
  let p = m.preco[ctx.dif];
  for (const e of ctx.efeitos) {
    if (e.tipo === 'desconto_base' && e.torres.includes(m.id)) p -= e.valor;
    if (e.tipo === 'desconto_base_pct' && !e.herois && (e.torres?.includes(m.id) || e.categoria === m.categoria)) p = redondo5(p * (1 - e.pct / 100));
    if (e.tipo === 'desconto_primeiro' && primeiroDoTipo && e.torres.includes(m.id)) p -= e.valor;
    if (e.tipo === 'desconto_primeiro_pct' && primeiroDaCategoria && e.categoria === m.categoria) p = redondo5(p * (1 - e.pct / 100));
  }
  return Math.max(0, p);
}
function precoUpgrade(ctx: Contexto, m: Macaco, caminho: number, tier: number, primeiroDesseUpgrade: boolean): number {
  let p = m.caminhos[caminho].upgrades[tier - 1].preco[ctx.dif];
  for (const e of ctx.efeitos) {
    if (e.tipo === 'desconto_upgrade' && e.torre === m.id && e.caminho === caminho && e.tier === tier && (!e.so_primeiro || primeiroDesseUpgrade)) p -= e.valor;
  }
  return Math.max(0, p);
}
function precoHeroi(ctx: Contexto, h: Heroi): number {
  let p = h.preco[ctx.dif];
  for (const e of ctx.efeitos) if (e.tipo === 'desconto_base_pct' && e.herois) p = redondo5(p * (1 - e.pct / 100));
  return p;
}

/* ======================= Força de um macaco ======================= */
const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') { const m = v.replace(',', '.').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; }
  return null;
};
export type { Forca } from './forca';
export { PERFURACAO_MAX } from './forca';

/** Conhecimento Símio que mexe na força desse macaco (velocidade %, perfuração +) e a regra "Recarga de habilidade %". */
function modsDe(ctx: Contexto, m: Macaco | null, cp: Crosspath) {
  let vel = 1, perf = 0;
  const maiorTier = Math.max(...cp);
  for (const e of ctx.efeitos) {
    if (m && e.tipo === 'perfuracao' && e.torres.includes(m.id) && maiorTier >= (e.tier_min ?? 0)) perf += e.valor;
    if (e.tipo === 'velocidade' && (e.todas || (m ? e.torres?.includes(m.id) : e.herois))) vel *= 1 + e.pct / 100;
  }
  const hab = 100 / Math.max(10, ctx.d.modificadores.recarga_habilidade_pct ?? 100);
  return { vel, perf, hab };
}

/** Força com os dados do jogo (data/forca.json); se a montagem não estiver lá, usa a conta antiga (ataque principal + "muda"). */
const memoForcaMacaco = new WeakMap<Contexto, Map<string, Forca>>();
function forcaMacaco(ctx: Contexto, m: Macaco, cp: Crosspath, rec: Recebido = SEM_RECEBER): Forca {
  // a conta pede a mesma força (macaco, montagem, buffs recebidos) muitas vezes: guarda
  let memo = memoForcaMacaco.get(ctx);
  if (!memo) { memo = new Map(); memoForcaMacaco.set(ctx, memo); }
  const k = `${m.id}|${cp[0]}${cp[1]}${cp[2]}|${rec.vel}|${rec.perf}|${rec.perfx}|${rec.dano}|${rec.danox}|${rec.zumbi}`;
  const ja = memo.get(k);
  if (ja) return ja;
  const e = entradaMacaco(m.id, cp);
  const f = e ? somarLinhas(e.l, rec, modsDe(ctx, m, cp)) : forcaMacacoAntiga(ctx, m, cp, rec);
  memo.set(k, f);
  return f;
}

function forcaMacacoAntiga(ctx: Contexto, m: Macaco, cp: Crosspath, buff: Recebido = SEM_RECEBER): Forca {
  const s = { dano: num(m.stats.dano), perf: num(m.stats.perfuracao), proj: num(m.stats.projeteis) ?? 1, rec: num(m.stats.recarga_s) };
  let perfExtra = buff.perf, vel = buff.vel;
  const mods = modsDe(ctx, m, cp);
  perfExtra += mods.perf; vel *= mods.vel;
  const calc = (): Forca => {
    if (!s.dano || !s.rec) return { normal: 0, ceramica: 0, moab: 0 };
    const tiros = vel / s.rec;
    const normal = s.dano * Math.min((s.perf ?? 1) + perfExtra, PERFURACAO_MAX) * s.proj * tiros;
    return { normal, ceramica: normal, moab: s.dano * s.proj * tiros };
  };
  // aplica os tiers comprados: caminhos secundários primeiro, o principal por último (ele manda nos números)
  let investido = m.preco[ctx.dif];
  const extra = { normal: 0, ceramica: 0, moab: 0 };
  const ordem = [0, 1, 2].sort((a, b) => cp[a] - cp[b]);
  for (const i of ordem) {
    for (let t = 0; t < cp[i]; t++) {
      const u = m.caminhos[i].upgrades[t];
      const mu = u.muda;
      const d = num(mu.dano), p = mu.perfuracao === 'infinito' ? 999 : num(mu.perfuracao), pr = num(mu.projeteis), r = num(mu.recarga_s);
      if (d !== null) s.dano = d;
      if (p !== null) s.perf = p;
      if (pr !== null) s.proj = pr;
      if (r !== null && r > 0) s.rec = r;
      const preco = u.preco[ctx.dif];
      if (d === null && p === null && pr === null && r === null) {
        // upgrade sem número: conta metade do que o macaco já rende por dólar (ver AVISOS_SIMULADOR)
        const f = calc();
        for (const k of ['normal', 'ceramica', 'moab'] as const) extra[k] += ((f[k] + extra[k]) / investido) * preco * PESO_SEM_NUMERO;
      }
      investido += preco;
    }
  }
  const f = calc();
  return { normal: f.normal + extra.normal, ceramica: f.ceramica + extra.ceramica, moab: f.moab + extra.moab };
}

/** XP que o herói ganha no fim de cada rodada (Bloons Wiki, "Hero"): +20 por rodada até a 20, +40 até a 50, +90 depois. */
export function xpHeroiRodada(r: number): number {
  if (r <= 20) return 20 * r + 20;
  if (r <= 50) return 40 * r - 380;
  return 90 * r - 2880;
}
/** Nível do herói com esse XP (os níveis e o XP de cada um vêm dos arquivos do jogo). */
export function nivelPorXp(h: Heroi, xp: number): number {
  let n = 1;
  for (const nv of h.niveis) if ((nv.xp_total ?? Infinity) <= xp) n = Math.max(n, nv.nivel);
  return Math.min(20, n);
}
const xpDoNivel = (h: Heroi, n: number) => h.niveis.find((x) => x.nivel === n)?.xp_total ?? 0;

function forcaHeroi(ctx: Contexto, h: Heroi, nivel = 1, rec: Recebido = SEM_RECEBER): Forca {
  const e = entradaHeroi(h.id, nivel);
  if (e) return somarLinhas(e.l, rec, modsDe(ctx, null, [0, 0, 0]));
  return forcaHeroiAntiga(ctx, h, nivel, rec);
}
function forcaHeroiAntiga(ctx: Contexto, h: Heroi, nivel = 1, buff: Recebido = SEM_RECEBER): Forca {
  let dano = num(h.stats.dano), perf = num(h.stats.perfuracao) ?? 1, proj = num(h.stats.projeteis) ?? 1, rec = num(h.stats.recarga_s);
  // os níveis mudam os números do ataque (nível 9 do Etienne: dano 2; nível 12: perfuração 6...)
  for (const nv of h.niveis) {
    if (nv.nivel > nivel || !nv.muda) continue;
    const mu = nv.muda as Record<string, unknown>;
    const d = num(mu.dano), p = mu.perfuracao === 'infinito' ? 999 : num(mu.perfuracao), pr = num(mu.projeteis), r = num(mu.recarga_s);
    if (d !== null) dano = d;
    if (p !== null) perf = p;
    if (pr !== null) proj = pr;
    if (r !== null && r > 0) rec = r;
  }
  if (!dano || !rec) return { normal: 0, ceramica: 0, moab: 0 };
  let vel = buff.vel;
  perf += buff.perf;
  for (const e of ctx.efeitos) if (e.tipo === 'velocidade' && (e.todas || e.herois)) vel *= 1 + e.pct / 100;
  const normal = dano * Math.min(perf, PERFURACAO_MAX) * proj * vel / rec;
  return { normal, ceramica: normal, moab: dano * proj * vel / rec };
}

function capsMacaco(ctx: Contexto, m: Macaco, cp: Crosspath) {
  const c = capsDe(m, cp);
  for (const e of ctx.efeitos) if (e.tipo === 'capacidade' && (e.torres?.includes(m.id) || e.categoria === m.categoria)) c.proprias.add(e.cap);
  return c;
}
function nivelHeroi(ctx: Contexto) {
  let n = 1;
  for (const e of ctx.efeitos) if (e.tipo === 'heroi_nivel_inicial') n = Math.max(n, e.nivel);
  return n;
}
function capsHeroi(ctx: Contexto, h: Heroi, nivel = nivelHeroi(ctx)) {
  const proprias = new Set<string>(CAPS.filter((k) => h.capacidades[k]));
  if (h.capacidades.lead_e_preto) proprias.add('lead_e_preto');
  const apoio = new Set<string>();
  for (const nv of h.niveis) if (nv.nivel <= Math.max(nivel, nivelHeroi(ctx))) for (const g of nv.ganha) (g.startsWith('apoio_') ? apoio : proprias).add(g);
  return { proprias, apoio };
}

/* ======================= Rodadas: vida e exigências ======================= */
interface Grupo { balao: Balao; qtd: number; props: string[]; req: Set<Cap> }
interface InfoRodada {
  rodada: number; grupos: Grupo[]; vidaNormal: number; vidaMoab: number; renda: number; ameacas: string[];
  tempo: number; // segundos que um balão vermelho leva pra atravessar o mapa nesta rodada (com a velocidade de Freeplay)
  tempoMoab: number; // o mesmo pros MOABs (muda com "Velocidade dos MOAB")
  perigosa: boolean; // ameaça nova ou vida bem maior que as rodadas anteriores
  chefe?: InfoChefe; // Evento de Chefão: o tier que está na pista nesta rodada
  /** Pedaços da rodada que mais apertam: a vida que precisa sair entre a chegada dos balões e o fim da pista deles. */
  janelas: Janela[];
  /** Cada tipo de balão da rodada sozinho, com os filhos (pra conta de estourar um balão inteiro antes de os filhos fugirem). */
  arvores: Arvore[];
  /** Força que a rodada pede (o pedaço mais apertado de cada tipo), por segundo. */
  precisa: { normal: number; ceramica: number; moab: number };
}
/** Camada de vida de um balão: tipo (comum, Cerâmica, MOAB), quantos MOABs andam juntos (k) e a velocidade dela (× vermelho). */
type Camadas = Map<string, { cls: 'n' | 'c' | 'm'; k: number; v: number; hp: number }>;
/** Fila de balões iguais: saem de s0 a s1 (q balões) e cada um tem T segundos até o fim da pista. */
interface Fila { s0: number; s1: number; q: number; T: number; n: number; c: number; m: number[] }
/** Raio de cada MOAB no jogo (dados-baloes.json): MOABs que saem mais perto que o tamanho deles andam encostados. */
const RAIO_MOAB: Record<string, number> = { moab: 21, bfb: 30, zomg: 40, ddt: 30, bad: 40 };
/** Um tier do chefão: a vida que precisa tirar e em quanto tempo (o menor entre atravessar a pista e as 20 rodadas). */
export interface InfoChefe { tier: number; nome: string; vida: number; tempo: number; tempoPista: number; tempoRodadas: number; de: number; ate: number; lacaiosNormal: number; lacaiosMoab: number }

/**
 * Vida do balão com os filhos (normal = camadas de balão comum, moab = camadas de MOAB). Se "camadas" vier, também separa a
 * vida por tipo, pela velocidade de cada camada e por quantos MOABs andam juntos (os filhos de um MOAB saem no mesmo ponto).
 */
function vidaBalao(ctx: Contexto, b0: Balao, props: string[], rodada: number, camadas?: Camadas, juntos = 1, mult = 1): { normal: number; moab: number } {
  const md = ctx.d.modificadores;
  const modo = modoEfetivo(ctx.d);
  const freeplay = rodada >= FREEPLAY_DESDE;
  // Freeplay: toda Cerâmica vira Supercerâmica
  const b = freeplay && b0.id === 'ceramic' ? balaoPorId('super-ceramic') ?? b0 : b0;
  let v = props.includes('fortified') && b.vida_fortified ? b.vida_fortified : b.vida;
  v *= md.vida_baloes_pct / 100;
  if (b.id === 'ceramic' || b.id === 'super-ceramic') v *= md.vida_ceramica_pct / 100;
  if (b.classe === 'moab') v *= (md.vida_moab_pct / 100) * ((modo.moab_pct ?? 100) / 100) * rampaVidaMoab(rodada);
  if (b.id === 'moab' && ctx.moabRodada[rodada]) v *= ctx.moabRodada[rodada]; // Fácil: MOAB da rodada 40 com 2/3 da vida
  const out = b.classe === 'moab' ? { normal: 0, moab: v } : { normal: v, moab: 0 };
  if (camadas) {
    const cls = b.classe === 'moab' ? 'm' : b.id === 'ceramic' || b.id === 'super-ceramic' ? 'c' : 'n';
    const k = cls === 'm' ? Math.max(1, Math.min(4, juntos)) : 1;
    const vel = b.velocidade || 1;
    const chave = `${cls}|${k}|${vel}`;
    const x = camadas.get(chave);
    if (x) x.hp += v * mult; else camadas.set(chave, { cls, k, v: vel, hp: v * mult });
  }
  // filhos herdam camo, regrow e fortified (o RBE fortificado do wiki conta os filhos fortificados: MOAB 856 = 400 + 4 × 114)
  let filhos = b.filhos;
  // Freeplay: balão comum solta só o 1º filho da lista (a Zebra solta só o Preto: arquivos do jogo e bloonswiki)
  if (freeplay && b.classe !== 'moab' && filhos.length) filhos = [{ ...filhos[0], qtd: 1 }];
  for (const f of filhos) {
    const fb = balaoPorId(f.id);
    if (!fb) continue;
    const sub = vidaBalao(ctx, fb, [...props, ...(f.props || [])], rodada, camadas, f.qtd, mult * f.qtd);
    out.normal += sub.normal * f.qtd;
    out.moab += sub.moab * f.qtd;
  }
  return out;
}

function infoRodadas(ctx: Contexto): Map<number, InfoRodada> {
  const out = new Map<number, InfoRodada>();
  const lista = rodadasDe(ctx.d);
  // rodada perigosa: chega uma ameaça que nunca veio antes, ou a vida passa de 1,4× a maior das 3 rodadas anteriores
  const vistas = new Set<string>();
  const ultimas: number[] = [];
  for (const r of lista) {
    if (r.rodada < ctx.d.rodada_inicial || r.rodada > ctx.d.rodada_final) continue;
    const grupos: Grupo[] = [];
    let vn = 0, vm = 0;
    const md = ctx.d.modificadores;
    for (const g0 of r.baloes) {
      const b = balaoPorId(g0.id);
      if (!b) continue;
      // regras "Todos são camuflados" / "Todos são regeneradores" (vale pra todos os balões, até MOAB: é o jeito mais seguro)
      const extra = [...(md.todos_camo && !g0.props.includes('camo') ? ['camo'] : []), ...(md.todos_regen && !g0.props.includes('regrow') && b.classe !== 'moab' ? ['regrow'] : [])];
      const g = extra.length ? { ...g0, props: [...g0.props, ...extra] } : g0;
      const req = exigenciasCompletas(b, g.props);
      if (g.props.includes('camo')) req.add('camo');
      grupos.push({ balao: b, qtd: g.qtd, props: g.props, req });
      const v = vidaBalao(ctx, b, g.props, r.rodada);
      vn += v.normal * g.qtd;
      vm += v.moab * g.qtd;
    }
    // estouros + bônus de fim de rodada (100 + rodada, sem a taxa por estouro: texto do wiki, topper64 e Cyber Quincy)
    const bonus = 100 + r.rodada;
    const estouros = r.dinheiro_estouros ?? (r.dinheiro_total !== null ? r.dinheiro_total - bonus : 0);
    const renda = ctx.semRenda ? 0 : Math.round((estouros + bonus) * ctx.multRenda);
    const tempo = ctx.tempo / rampaVelocidade(r.rodada);
    const ameacas = [...r.ameacas];
    let chefe: InfoChefe | undefined;
    if (ctx.chefe) {
      const k = Math.floor((r.rodada - 40) / 20) + 1; // tier na pista: 40-59 = 1, 60-79 = 2...
      if (r.rodada >= 40 && k <= ctx.chefe.n) {
        chefe = infoTier(ctx, k, lista);
        const t = ctx.chefe.tiers[k - 1];
        const balao: Balao = { id: `chefe-${ctx.chefe.c.id}`, nome: { pt: `${chefe.nome}`, en: ctx.chefe.c.nome.en }, classe: 'moab', vida: t.vida, rbe: null, velocidade: t.velocidade_x_vermelho, filhos: [], imunidades: [], exige: t.exige, detalhe: '', verificar: false, verificar_campos: [] };
        grupos.push({ balao, qtd: 1, props: t.camo ? ['camo'] : [], req: new Set(t.exige) });
        // o chefe precisa morrer em "chefe.tempo" segundos: na conta da rodada vale a parte da vida dele que cabe no tempo dela
        const parte = tempo / chefe.tempo;
        vm += (chefe.vida + chefe.lacaiosMoab) * parte;
        vn += chefe.lacaiosNormal * parte;
        for (const a of ['moab', `chefe_${k}`, ...t.exige]) if (!ameacas.includes(a)) ameacas.push(a);
      }
    }
    const tempoMoab = tempo * (100 / Math.max(10, md.velocidade_moab_pct ?? 100));
    // filas de balões com o segundo em que cada uma sai (arquivos do jogo) e o tempo de pista de cada camada
    // Cada balão tem do momento em que sai até o corpo dele chegar no fim da pista (na velocidade dele): os filhos entram
    // na mesma conta (filas/janelas). E cada balão sozinho, estourado de cima pra baixo, não pode deixar os filhos (mais
    // rápidos) fugirem (arvores).
    const filas: Fila[] = [];
    const arvores: Arvore[] = [];
    const tempos = r.grupos_tempo ?? r.baloes.map((b) => [b.id, b.props.join(','), b.qtd, 0, r.duracao_s ?? 0] as [string, string, number, number, number]);
    const velUnid = (VELOCIDADE_BALOES.Red || 25) * ctx.vel * rampaVelocidade(r.rodada) * (Math.max(10, md.velocidade_baloes_pct) / 100);
    for (const [id, props0, q, s0, s1] of tempos) {
      const b = balaoPorId(id);
      if (!b || q <= 0) continue;
      const props = [...(props0 ? props0.split(',') : []), ...(md.todos_camo && !props0.includes('camo') ? ['camo'] : [])];
      // MOABs da mesma fila que saem mais perto um do outro que o tamanho deles andam encostados (BFBs da rodada 98)
      let juntos = 1;
      if (b.classe === 'moab' && q > 1 && s1 > s0) {
        const espaco = ((s1 - s0) / (q - 1)) * velUnid * (b.velocidade || 1) * ((md.velocidade_moab_pct ?? 100) / 100);
        juntos = Math.max(1, Math.min(4, Math.floor((2 * (RAIO_MOAB[b.id] ?? 21)) / Math.max(1, espaco))));
      } else if (b.classe === 'moab' && q > 1) juntos = Math.min(4, q);
      const camadas: Camadas = new Map();
      vidaBalao(ctx, b, props, r.rodada, camadas, juntos);
      const tMoab = (v: number) => tempoMoab / Math.max(0.05, v);
      const tNormal = (v: number) => tempo / Math.max(0.05, v);
      const T = b.classe === 'moab' ? tMoab(b.velocidade || 1) : tNormal(b.velocidade || 1);
      const f: Fila = { s0, s1: Math.max(s0, s1), q, T, n: 0, c: 0, m: [0, 0, 0, 0] };
      const arv: Arvore = [];
      // Regenerador (ou "todos Regeneradores"): recupera 1 camada a cada 3 s (dados-baloes.json), × o modificador
      if (b.classe !== 'moab' && (props.includes('regrow') || md.todos_regen)) arv.rg = (1 / 3) * (Math.max(0, md.regeneracao_pct ?? 100) / 100);
      for (const c of camadas.values()) {
        if (c.cls === 'n') f.n += c.hp; else if (c.cls === 'c') f.c += c.hp; else f.m[c.k - 1] += c.hp;
        arv.push({ cls: c.cls, k: c.k, T: c.cls === 'm' ? tMoab(c.v) : tNormal(c.v), hp: c.hp });
      }
      filas.push(f);
      arvores.push(arv);
    }
    if (chefe) {
      // a parte da vida do chefe (e dos lacaios) que cabe nesta rodada, com o tempo de um vermelho atravessar a pista
      const parte = tempo / chefe.tempo;
      filas.push({ s0: 0, s1: 0, q: 1, T: tempo, n: chefe.lacaiosNormal * parte, c: 0, m: [(chefe.vida + chefe.lacaiosMoab) * parte, 0, 0, 0] });
    }
    const janelas = janelasDe(filas);
    const precisa = { normal: 0, ceramica: 0, moab: 0 };
    for (const w of janelas) {
      precisa.normal = Math.max(precisa.normal, w.n / w.len);
      precisa.ceramica = Math.max(precisa.ceramica, w.c / w.len);
      precisa.moab = Math.max(precisa.moab, w.m.reduce((s, x) => s + x, 0) / w.len);
    }
    for (const a of arvores) {
      const soma = { n: 0, c: 0, m: 0 };
      for (const x of a) soma[x.cls] += x.hp / x.T;
      precisa.normal = Math.max(precisa.normal, soma.n);
      precisa.ceramica = Math.max(precisa.ceramica, soma.c);
      precisa.moab = Math.max(precisa.moab, soma.m);
    }
    if (md.todos_camo && !ameacas.includes('camo')) ameacas.push('camo');
    const nova = ameacas.some((a) => !vistas.has(a)) && r.rodada > ctx.d.rodada_inicial;
    ameacas.forEach((a) => vistas.add(a));
    const total = vn + vm;
    const pico = ultimas.length > 0 && total > 1.4 * Math.max(...ultimas);
    ultimas.push(total); if (ultimas.length > 3) ultimas.shift();
    out.set(r.rodada, { rodada: r.rodada, grupos, vidaNormal: vn, vidaMoab: vm, renda, ameacas, tempo, tempoMoab, perigosa: nova || pico, chefe, janelas, arvores, precisa });
  }
  return out;
}

/**
 * Pedaços da rodada que a defesa tem que vencer: entre o segundo "a" e o segundo "b", a vida de todo balão que sai depois de
 * "a" e chega no fim da pista antes de "b". A defesa dá conta da rodada se dá conta de todos os pedaços (é a conta de
 * "prazo": cada balão tem do momento em que sai até o fim da pista dele). Só ficam os pedaços que mais apertam.
 */
function janelasDe(filas: Fila[]): Janela[] {
  if (!filas.length) return [];
  const inicios = [...new Set(filas.map((f) => f.s0))].sort((x, y) => x - y);
  const fins = [...new Set(filas.flatMap((f) => [f.s0 + f.T, f.s1 + f.T]))].sort((x, y) => x - y);
  const ficam: Janela[] = [];
  const domina = (o: Janela, w: Janela) => o.n / o.len >= w.n / w.len - 1e-12 && o.c / o.len >= w.c / w.len - 1e-12 && o.m.every((x, k) => x / o.len >= w.m[k] / w.len - 1e-12);
  for (const a of inicios) for (const b of fins) {
    if (b <= a + 1e-9) continue;
    const w: Janela = { len: b - a, n: 0, c: 0, m: [0, 0, 0, 0] };
    for (const f of filas) {
      const lo = Math.max(a, f.s0), hi = Math.min(f.s1, b - f.T);
      if (hi < lo - 1e-9) continue;
      let k: number;
      if (f.q <= 1 || f.s1 - f.s0 < 1e-9) k = f.q;
      else {
        const esp = (f.s1 - f.s0) / (f.q - 1);
        k = Math.max(0, Math.min(f.q - 1, Math.floor((hi - f.s0) / esp + 1e-9)) - Math.max(0, Math.ceil((lo - f.s0) / esp - 1e-9)) + 1);
      }
      w.n += f.n * k; w.c += f.c * k;
      for (let j = 0; j < 4; j++) w.m[j] += f.m[j] * k;
    }
    if (w.n + w.c + w.m.reduce((s, x) => s + x, 0) <= 0) continue;
    if (ficam.some((o) => domina(o, w))) continue;
    for (let i = ficam.length - 1; i >= 0; i--) if (domina(w, ficam[i])) ficam.splice(i, 1);
    ficam.push(w);
  }
  return ficam;
}

/** Vida do tier (com armadura, escudo, cura do Lych e jogadores) e os balões/lacaios que ele solta. */
function infoTier(ctx: Contexto, k: number, lista: Rodada[]): InfoChefe {
  const ch = ctx.chefe!;
  const t = ch.tiers[k - 1];
  const de = 40 + 20 * (k - 1), ate = de + 19;
  // tempo pra atravessar: o vermelho leva ctx.tempo; o chefe anda t.velocidade (vermelho = 25), mais as paradas nas caveiras
  const tempoPista = (ctx.tempo / rampaVelocidade(de)) * ((VELOCIDADE_BALOES.Red || 25) / Math.max(0.01, t.velocidade * ch.velMult)) + t.pausa_s;
  // 20 rodadas sem pausa: cada uma dura até sair o último balão (+5 s pra estourar os últimos)
  const tempoRodadas = lista.filter((r) => r.rodada >= de && r.rodada <= ate).reduce((s, r) => s + (r.duracao_s ?? 30) + 5, 0);
  const tempo = Math.max(1, Math.min(tempoPista, tempoRodadas));
  let vida = (t.vida + t.armadura) * ch.vidaMult * (1 + ((ch.jogadores - 1) * 20) / 100);
  if (t.cura) vida *= 1 + ((t.cura.pct / 100) * tempo) / t.cura.a_cada_s; // Lych: se cura de tempos em tempos
  let lacaiosNormal = 0, lacaiosMoab = 0;
  for (const s of t.soltos) {
    const vezes = s.vezes ?? (s.por_pct ? 100 : s.a_cada_s ? tempo / s.a_cada_s : 0);
    if (s.balao) {
      const b = balaoPorId(s.balao);
      if (!b) continue;
      const v = vidaBalao(ctx, b, s.props ?? [], de);
      lacaiosNormal += v.normal * s.qtd * vezes;
      lacaiosMoab += v.moab * s.qtd * vezes;
    } else if (s.vida) {
      if (s.moab) lacaiosMoab += s.vida * s.qtd * vezes; else lacaiosNormal += s.vida * s.qtd * vezes;
    }
  }
  return { tier: k, nome: `${ch.c.nome.pt}${ch.elite ? ' Elite' : ''} tier ${k}`, vida, tempo, tempoPista, tempoRodadas, de, ate, lacaiosNormal, lacaiosMoab };
}

/* ======================= Defesa ======================= */
export interface TorreSim {
  idx: number; // número do macaco na estratégia (1, 2, 3...)
  tipo: 'macaco' | 'heroi';
  id: string;
  cp: Crosspath;
  celula: string | null;
  pos: [number, number] | null; // ponto exato no mapa (coordenadas do jogo), quando o mapa tem as áreas do jogo
  posicao: string; // texto pra mostrar
  desde: number; // rodada em que foi colocado
  xp?: number; // herói: XP juntado até agora (ele sobe de nível sozinho)
  favorita?: boolean; // é a montagem favorita do dono
  mira?: string; // sugestão de mira (Primeiro, Forte, Perto...) com o porquê
  paragon?: number; // é um Paragon, neste grau (cp fica 5-5-5: pode tudo que os 3 caminhos podem)
  ate?: number; // última rodada no mapa (macaco sacrificado pro Paragon)
}

function capsTorre(ctx: Contexto, t: TorreSim) {
  if (t.tipo === 'heroi') return capsHeroi(ctx, heroiPorId(t.id)!, nivelDaTorre(ctx, t));
  return capsMacaco(ctx, macacoPorId(t.id)!, t.cp);
}
function nivelDaTorre(ctx: Contexto, t: TorreSim) {
  const h = heroiPorId(t.id)!;
  return Math.max(nivelHeroi(ctx), nivelPorXp(h, t.xp ?? 0));
}
function forcaTorre(ctx: Contexto, t: TorreSim, torres?: TorreSim[], doadores?: TorreSim[]): Forca {
  const buff = torres ? buffsPara(ctx, torres, t, doadores) : SEM_RECEBER;
  if (t.tipo === 'heroi') return forcaHeroi(ctx, heroiPorId(t.id)!, nivelDaTorre(ctx, t), buff);
  if (t.paragon) return forcaParagon(ctx, t.id, t.paragon, buff);
  return forcaMacaco(ctx, macacoPorId(t.id)!, t.cp, buff);
}
/** Força do Paragon no grau dele (linhas do grau 1 dos arquivos do jogo + regras de grau). */
function forcaParagon(ctx: Contexto, id: string, grau: number, rec: Recebido = SEM_RECEBER): Forca {
  const e = entradaParagon(id);
  if (!e) return FORCA_ZERO;
  return somarLinhas(linhasNoGrau(e.l, grau), rec, modsDe(ctx, macacoPorId(id)!, [5, 5, 5]));
}

/* ======================= Vila (buffs pros macacos no raio) ======================= */
// Raio da Vila: 40; 48 com Raio Maior (1-x-x); 50 com Cidade dos Macacos (x-x-4). Arquivos do jogo (towers.json "alcance").
const raioVila = (cp: Crosspath) => Math.max(40, cp[0] >= 1 ? 48 : 0, cp[2] >= 4 ? 50 : 0);
const VILA = 'monkey-village';
const ALQUIMISTA = 'alchemist';
/** Se o macaco t está no raio da vila v (sem posição no mapa, a conta supõe que sim). */
function noRaio(v: TorreSim, t: TorreSim) {
  return perto(v, t, raioVila(v.cp));
}
/** Se t está a até "raio" de v (raio 0 = mapa todo; sem posição no mapa, a conta supõe que sim). */
function perto(v: TorreSim, t: TorreSim, raio: number) {
  if (raio <= 0 || !v.pos || !t.pos) return true;
  return Math.hypot(v.pos[0] - t.pos[0], v.pos[1] - t.pos[1]) <= raio + 3;
}
/** Linhas e buffs da torre (macaco pela montagem, herói pelo nível), dos arquivos do jogo. */
function entradaDaTorre(nivelDe: (t: TorreSim) => number, t: TorreSim) {
  if (t.paragon) { const e = entradaParagon(t.id); return e && { ...e, l: linhasNoGrau(e.l, t.paragon) }; }
  return t.tipo === 'heroi' ? entradaHeroi(t.id, nivelDe(t)) : entradaMacaco(t.id, t.cp);
}
/**
 * Buffs que o macaco t recebe (data/forca.json, tirados do dados-buffs.json do jogo): Vila (Tambores da Selva, Treinamento
 * Primário, Chamado às Armas), poção do Alquimista, heróis e habilidades de zona (pela parte do tempo em que ficam ligadas),
 * o Tiro Rápido do próprio herói. Buff igual não soma (vale o maior), como no jogo.
 * nivelDe = nível de cada herói; hab = quantas vezes mais rápido as habilidades recarregam.
 */
function buffsRecebidos(torres: TorreSim[], t: TorreSim, nivelDe: (t: TorreSim) => number, hab = 1, doadores: TorreSim[] = torres): BuffRecebido[] {
  const entradaDaTorre_ = (x: TorreSim) => entradaDaTorre(nivelDe, x);
  const cat = t.tipo === 'macaco' ? macacoPorId(t.id)?.categoria : undefined;
  const out: BuffRecebido[] = [];
  for (const v of doadores.includes(t) ? doadores : [...doadores, t]) {
    const e = entradaDaTorre_(v);
    if (!e?.b) continue;
    for (const b of e.b) {
      if (b.so_eu ? v !== t : v === t && !b.si) continue;
      if (b.cat && !(cat && b.cat.includes(cat))) continue;
      if (b.nao_cat && cat && b.nao_cat.includes(cat)) continue;
      if (b.ids && !b.ids.includes(t.id)) continue;
      if (v !== t && !perto(v, t, b.raio)) continue;
      let up = b.h ? Math.min(1, b.up * hab) : b.up;
      if (b.k === 'brew') {
        if (b.brew?.ign.includes(t.id)) continue;
        const alvo = entradaDaTorre_(t);
        if (!alvo?.l.length) continue;
        const noAlcance = torres.filter((o) => o !== v && !b.brew!.ign.includes(o.id) && perto(v, o, b.raio) && (entradaDaTorre_(o)?.l.length ?? 0) > 0).length;
        up = uptimePocao(b, alvo.l, noAlcance);
      }
      const de = v === t ? 'Habilidade' : v.tipo === 'heroi' ? heroiPorId(v.id)?.nome.pt ?? v.id : `${macacoPorId(v.id)?.nome.pt ?? v.id} #${v.idx}`;
      if (up > 0) out.push({ b, up, de });
    }
  }
  return out;
}
function buffsPara(ctx: Contexto, torres: TorreSim[], t: TorreSim, doadores?: TorreSim[]): Recebido {
  return juntarBuffs(buffsRecebidos(torres, t, (x) => nivelDaTorre(ctx, x), modsDe(ctx, null, [0, 0, 0]).hab, doadores));
}
/**
 * Alcance do macaco no mapa (com os upgrades e a Vila) e a lista de buffs que ele está recebendo, pra mostrar ao tocar nele.
 * alcance null = mapa todo. Vila: +10% de alcance pra quem está no raio (Bloons Wiki, Monkey Village).
 */
const memoAlcance = new Map<string, number | null>();
/** Alcance do macaco com os upgrades (herói: com o nível), sem a Vila. null = mapa todo. */
function alcanceBase(t: TorreSim, nivel: number): number | null {
  if (t.paragon) return entradaParagon(t.id)?.alcance ?? null;
  const k = `${t.tipo}:${t.id}:${t.cp.join('')}:${t.tipo === 'heroi' ? nivel : 0}`;
  if (memoAlcance.has(k)) return memoAlcance.get(k)!;
  let alc: number | null = null;
  if (t.tipo === 'heroi') {
    const h = heroiPorId(t.id);
    alc = num(h?.stats.alcance);
    for (const nv of h?.niveis ?? []) if (nv.nivel <= nivel) { const a = (nv.muda as Record<string, unknown> | undefined)?.alcance; if (a === 'infinito') alc = null; else if (num(a) !== null) alc = num(a); }
  } else {
    const m = macacoPorId(t.id);
    alc = !m || m.stats.alcance === 'infinito' ? null : num(m.stats.alcance);
    // mesma ordem da força: caminhos menores primeiro, o principal por último
    if (m) for (const i of [0, 1, 2].sort((a, b) => t.cp[a] - t.cp[b])) for (let k = 0; k < t.cp[i]; k++) {
      const a = m.caminhos[i].upgrades[k].muda.alcance;
      if (a === 'infinito') alc = null; else if (num(a) !== null) alc = num(a);
    }
  }
  memoAlcance.set(k, alc);
  return alc;
}
export function alcanceEBuffs(t: TorreSim, torres: TorreSim[], nivel = 1): { alcance: number | null; base: number | null; buffs: string[] } {
  if (t.tipo === 'macaco' && !macacoPorId(t.id)) return { alcance: null, base: null, buffs: [] };
  let alc = alcanceBase(t, nivel);
  const base = alc;
  const buffs: string[] = [];
  const vilas = torres.filter((v) => v !== t && v.tipo === 'macaco' && v.id === VILA && noRaio(v, t));
  if (vilas.length && alc !== null) { alc = alc * 1.1; buffs.push('Vila: +10% de alcance'); }
  // velocidade, perfuração, dano e poção: os mesmos buffs que entram na conta de força (arquivos do jogo)
  for (const x of buffsRecebidos(torres, t, () => nivel)) buffs.push(textoBuff(x)); // nível do herói da estratégia nessa rodada
  const desc = Math.max(0, ...vilas.map((v) => (v.cp[2] >= 2 ? 15 : v.cp[2] >= 1 ? 10 : 0)));
  if (desc) buffs.push(`Vila: ${desc}% de desconto nos upgrades até tier 3`);
  if (vilas.some((v) => v.cp[1] >= 2)) buffs.push('Vila (Scanner Radar): vê Camo');
  if (vilas.some((v) => v.cp[1] >= 3)) buffs.push('Vila (Agência de Inteligência): estoura todo tipo de balão');
  return { alcance: alc, base, buffs };
}

/** Espaço que o macaco ocupa no chão com os upgrades que ele tem (ex.: Super Macaco 4-x-x = Templo do Sol, bem maior). */
export function tamanhoNoChao(t: TorreSim): Tamanho {
  if (t.tipo === 'heroi') return heroiPorId(t.id)?.tamanho ?? TAMANHO_PADRAO;
  const m = macacoPorId(t.id);
  if (!m) return TAMANHO_PADRAO;
  const versao = `${m.id.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('')}-${t.cp.join('')}`;
  return m.tamanho_upgrades?.find((u) => u.versao === versao)?.tamanho ?? m.tamanho ?? TAMANHO_PADRAO;
}

/** Desconto da Vila no upgrade (Negócios Símios 10%, Comércio Símio +5%), só até o tier 3 e no raio. */
function descontoVila(torres: TorreSim[], t: TorreSim, tier: number) {
  if (tier > 3) return 0;
  let d = 0;
  for (const v of torres) if (v !== t && v.tipo === 'macaco' && v.id === VILA && noRaio(v, t)) d = Math.max(d, v.cp[2] >= 2 ? 0.15 : v.cp[2] >= 1 ? 0.1 : 0);
  return d;
}

const NOME_REQ: Record<string, string> = {
  camo: 'Camo', lead: 'Chumbo', purple: 'Roxo', black: 'Preto', white: 'Branco', frozen: 'Congelado', moab: 'MOAB', lead_e_preto: 'Chumbo + Preto no mesmo ataque',
};

/** Quais grupos de balões a defesa NÃO dá conta, com o motivo. */
function faltasCobertura(ctx: Contexto, torres: TorreSim[], grupos: Grupo[]): { grupo: Grupo; falta: string[] }[] {
  const caps = torres.map((t) => capsTorre(ctx, t));
  const ataca = torres.map((t) => { const f = forcaTorre(ctx, t); return f.normal > 0 || f.moab > 0; });
  const apoio = new Set<string>();
  caps.forEach((c) => c.apoio.forEach((a) => apoio.add(a)));
  // quem tira camo (e enxerga camo) deixa os balões visíveis pra todo mundo
  const camoGlobal = apoio.has('apoio_camo') || caps.some((c) => c.proprias.has('remove_camo') && c.proprias.has('camo'));
  const efetivas = caps.map((c, i) => {
    const s = new Set(c.proprias);
    if (apoio.has('apoio_camo')) s.add('camo');
    if (apoio.has('apoio_lead')) s.add('lead');
    if (apoio.has('apoio_todos')) ['lead', 'purple', 'black', 'white', 'frozen', 'lead_e_preto'].forEach((k) => s.add(k));
    return ataca[i] ? s : null;
  });
  const out: { grupo: Grupo; falta: string[] }[] = [];
  for (const g of grupos) {
    const precisaCamo = g.req.has('camo') && !camoGlobal;
    const candidatas = efetivas.filter((s): s is Set<string> => s !== null && (!precisaCamo || s.has('camo')));
    const falta: string[] = [];
    if (candidatas.length === 0) falta.push(precisaCamo ? 'Camo' : 'nenhum macaco que ataca');
    else for (const r of g.req) if (r !== 'camo' && !candidatas.some((s) => s.has(r))) falta.push(NOME_REQ[r] + (precisaCamo ? ' (num macaco que vê Camo)' : ''));
    if (falta.length) out.push({ grupo: g, falta });
  }
  return out;
}

function forcaDefesa(ctx: Contexto, torres: TorreSim[]): Forca {
  return juntarDefesa(ctx, torres, partesDefesa(ctx, torres));
}
/** Quanto de longe a torre mexe na força dos outros (buffs e Vila). 0 = não dá buff; Infinity = no mapa todo. */
function raioDeBuff(ctx: Contexto, c: TorreSim): number {
  const e = entradaDaTorre((x) => nivelDaTorre(ctx, x), c);
  let r = 0;
  for (const b of e?.b ?? []) r = Math.max(r, b.raio > 0 ? b.raio : Infinity);
  if (c.tipo === 'macaco' && c.id === VILA) r = Math.max(r, raioVila(c.cp));
  return r;
}
/**
 * Força de cada torre (com buffs e o lugar). Com `base` (o mesmo time antes de uma mudança), só refaz a conta das torres
 * novas e das que estão no raio de buff de quem mudou (o resto é igual): a busca da melhor compra testa muitas mudanças.
 */
function partesDefesa(ctx: Contexto, torres: TorreSim[], base?: { torres: TorreSim[]; partes: Map<TorreSim, Forca> }): Map<TorreSim, Forca> {
  // quem dá buff (o resto não precisa ser olhado em cada macaco) e quem não ataca (Fazenda, Vila sem ataque: força 0)
  const nivelDe = (x: TorreSim) => nivelDaTorre(ctx, x);
  const doadores = torres.filter((v) => entradaDaTorre(nivelDe, v)?.b);
  let refazer: (t: TorreSim) => boolean = () => true;
  if (base) {
    const antes = new Set(base.torres), agora = new Set(torres);
    const mudou = [...torres.filter((t) => !antes.has(t)), ...base.torres.filter((t) => !agora.has(t))];
    const alcance: { c: TorreSim; r: number }[] = [];
    for (const c of mudou) { const r = raioDeBuff(ctx, c); if (r > 0) alcance.push({ c, r }); }
    // poção do Alquimista: depende de quantos estão no alcance dele; se quem mudou está perto dele, refaz quem ele alcança
    for (const a of doadores) {
      if (a.id !== ALQUIMISTA || !antes.has(a)) continue;
      const r = raioDeBuff(ctx, a);
      if (mudou.some((c) => perto(a, c, r))) alcance.push({ c: a, r });
    }
    refazer = (t) => !antes.has(t) || alcance.some(({ c, r }) => perto(c, t, r));
  }
  const out = new Map<TorreSim, Forca>();
  for (const t of torres) {
    const ja = base?.partes.get(t);
    if (ja && !refazer(t)) { out.set(t, ja); continue; }
    const e = t.tipo === 'macaco' ? entradaDaTorre(nivelDe, t) : null;
    if (e && !e.l.length) { out.set(t, FORCA_ZERO); continue; }
    const k = fatorPosicao(ctx, t, torres);
    const ft = forcaTorre(ctx, t, torres, doadores);
    out.set(t, k < 1 ? escalarForca(ft, k) : ft);
  }
  return out;
}
function juntarDefesa(ctx: Contexto, torres: TorreSim[], partes: Map<TorreSim, Forca>): Forca {
  let f = FORCA_ZERO;
  for (const t of torres) { const p = partes.get(t); if (p && p !== FORCA_ZERO) f = somarForca(f, p); }
  if (ctx.calib > 1) f = escalarForca(f, 1 / ctx.calib);
  return comLentidao(f, bonusLentidao(torres.map((t) => lentidaoDaTorre(ctx, t))));
}
/** Itens de lentidão/atordoar da torre na montagem (ou nível) dela. */
const memoLentidao = new WeakMap<TorreSim, { sig: string; v: ReturnType<typeof itensLentidao> }>();
function lentidaoDaTorre(ctx: Contexto, t: TorreSim) {
  // guarda até mudar a montagem ou o nível (a conta pede isso a cada compra testada)
  const sig = `${t.cp.join('')}:${t.paragon ?? 0}:${t.tipo === 'heroi' ? nivelDaTorre(ctx, t) : 0}`;
  const c = memoLentidao.get(t);
  if (c && c.sig === sig) return c.v;
  const v = lentidaoDaTorre_(ctx, t);
  memoLentidao.set(t, { sig, v });
  return v;
}
function lentidaoDaTorre_(ctx: Contexto, t: TorreSim) {
  return itensLentidao(t.tipo, t.id, chaveLentidao(t.tipo, t.cp, t.tipo === 'heroi' ? nivelDaTorre(ctx, t) : undefined, !!t.paragon));
}
/** "Cola #2 0-0-3", "Etienne #1 (nível 7)": como a torre aparece nos avisos da rodada. */
function nomeTorre(ctx: Contexto, t: TorreSim) {
  return `${t.tipo === 'heroi' ? heroiPorId(t.id)?.nome.pt : macacoPorId(t.id)?.nome.pt} #${t.idx}${t.tipo === 'heroi' ? ` (nível ${nivelDaTorre(ctx, t)})` : t.paragon ? ' (Paragon)' : ` ${t.cp.join('-')}`}`;
}
/** Balões mais lentos ficam mais tempo no alcance: a força do time sobe um pouco (n = comuns, m = MOABs; até +15%). */
function comLentidao(f: Forca, b: { n: number; m: number }): Forca {
  if (b.n <= 0 && b.m <= 0) return f;
  const kn = 1 + b.n, km = 1 + b.m;
  return {
    normal: f.normal * kn, ceramica: f.ceramica * kn, semMoabN: (f.semMoabN ?? 0) * kn, semMoabC: (f.semMoabC ?? 0) * kn,
    moab: f.moab * km, mk: f.mk?.map((x) => x * km), smk: f.smk?.map((x) => x * km), lm: km,
  };
}
/** BAD e chefões ignoram lentidão e atordoar comuns: nessas rodadas a parte de MOAB fica sem o bônus. */
const rodadaSemBonusMoab = (r: InfoRodada) => !!r.chefe || r.grupos.some((g) => g.balao.id === 'bad');
function semBonusMoab(f: Forca): Forca {
  const k = f.lm ?? 1;
  if (k <= 1) return f;
  return { ...f, moab: f.moab / k, mk: f.mk?.map((x) => x / k), smk: f.smk?.map((x) => x / k), lm: 1 };
}
const escalarForca = (f: Forca, k: number): Forca => ({
  normal: f.normal * k, ceramica: f.ceramica * k, moab: f.moab * k, mk: f.mk?.map((x) => x * k), smk: f.smk?.map((x) => x * k),
  semMoabN: (f.semMoabN ?? 0) * k, semMoabC: (f.semMoabC ?? 0) * k,
});

/* ======================= Posição contando na força ======================= */
/**
 * Quanto da força o macaco usa no lugar onde está: pista que o alcance dele pega ÷ a que ele pegaria no melhor lugar do mapa
 * (a conta de força supõe o melhor lugar). Alcance do mapa todo, sem posição ou mapa sem as áreas do jogo = 1.
 * O alcance conta os upgrades, o nível do herói e os +10% da Vila.
 */
const PESO_FIXO_POSICAO = 0.5;
const memoFator = new WeakMap<Contexto, Map<string, number>>();
function fatorPosicao(ctx: Contexto, t: TorreSim, torres: TorreSim[]): number {
  if (!ctx.pos || !t.pos || !ctx.pos.pontosPista) return 1;
  const nivel = t.tipo === 'heroi' ? nivelDaTorre(ctx, t) : 0;
  const vilaPerto = torres.some((v) => v !== t && v.tipo === 'macaco' && v.id === VILA && noRaio(v, t));
  // a conta pergunta isso muitas vezes pra mesma torre: guarda até mudar o crosspath, o nível ou a Vila
  const sig = t.cp[0] * 1e6 + t.cp[1] * 1e4 + t.cp[2] * 100 + nivel + (vilaPerto ? 1e8 : 0) + (t.paragon ?? 0) * 1e9;
  const c = memoTorre.get(t);
  if (c && c.sig === sig) return c.f;
  const f = fatorPosicao_(ctx as Contexto & { pos: Posicionador }, t as TorreSim & { pos: [number, number] }, nivel, vilaPerto);
  memoTorre.set(t, { sig, f });
  return f;
}
const memoTorre = new WeakMap<TorreSim, { sig: number; f: number }>();
function fatorPosicao_(ctx: Contexto & { pos: Posicionador }, t: TorreSim & { pos: [number, number] }, nivel: number, vila: boolean): number {
  const base = alcanceBase(t, nivel);
  if (base === null || base <= 0) return 1;
  const R = Math.round(base * (vila ? 1.1 : 1));
  let memo = memoFator.get(ctx);
  if (!memo) { memo = new Map(); memoFator.set(ctx, memo); }
  const k = `${t.tipo}:${t.id}:${R}:${t.pos[0]},${t.pos[1]}`;
  const ja = memo.get(k);
  if (ja !== undefined) return ja;
  const m = t.tipo === 'heroi' ? heroiPorId(t.id) : macacoPorId(t.id);
  const onde = (m?.onde_coloca || 'terra') as Onde;
  const quem = { id: t.id, categoria: (m as Macaco | undefined)?.categoria, classe_tamanho: m?.classe_tamanho ?? null };
  const kMelhor = `melhor:${t.id}:${R}`;
  let melhor = memo.get(kMelhor);
  if (melhor === undefined) {
    // o melhor lugar do mapa do começo, sem outros macacos (num lugar liberado por remoção pode passar disso: vale 1)
    melhor = ctx.pos.melhorLugar(onde, m?.tamanho ?? TAMANHO_PADRAO, R, [], quem)?.nota ?? 0;
    memo.set(kMelhor, melhor);
  }
  // metade da força não depende do lugar: com fila de balões o macaco atira o tempo todo enquanto a fila passa;
  // a outra metade (balão sozinho, o fim da fila, MOAB) depende de quanto tempo cada balão fica no alcance
  const f = melhor > 0 ? PESO_FIXO_POSICAO + (1 - PESO_FIXO_POSICAO) * Math.min(1, ctx.pos.pistaNoAlcance(t.pos[0], t.pos[1], R) / melhor) : 1;
  memo.set(k, f);
  return f;
}
/** Quantas vezes a força dá conta da rodada: o pedaço mais apertado dela (ver janelasDe). */
function folgaForca(_ctx: Contexto, f0: Forca, r: InfoRodada): number {
  const f = rodadaSemBonusMoab(r) ? semBonusMoab(f0) : f0;
  let menor = Infinity;
  for (const w of r.janelas) menor = Math.min(menor, folgaJanela(w, f));
  for (const a of r.arvores) menor = Math.min(menor, folgaArvore(a, f));
  return menor;
}

/* ======================= Posições no mapa ======================= */
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LARGURA_JOGO = 300; // o mapa do BTD6 tem ~300 unidades de largura (alcance do Dart = 32)

function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
interface Celula { nome: string; x: number; y: number; dist: number }
function celulasDoMapa(mapa: Mapa): { celulas: Celula[]; pontos: [number, number][] } | null {
  if (!mapa.caminho) return null;
  const { colunas, linhas } = mapa.grade;
  const segs: [number, number, number, number][] = [];
  const pontos: [number, number][] = [];
  for (const tr of mapa.caminho) {
    const p = tr.map(([x, y]) => [(x / 100) * colunas, (y / 100) * linhas] as [number, number]);
    for (let i = 0; i + 1 < p.length; i++) {
      segs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]]);
      const n = Math.ceil(Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) / 0.1);
      for (let k = 0; k < n; k++) pontos.push([p[i][0] + ((p[i + 1][0] - p[i][0]) * k) / n, p[i][1] + ((p[i + 1][1] - p[i][1]) * k) / n]);
    }
  }
  const celulas: Celula[] = [];
  for (let c = 0; c < colunas; c++) for (let l = 0; l < linhas; l++) {
    const x = c + 0.5, y = l + 0.5;
    const dist = Math.min(...segs.map((s) => distSeg(x, y, ...s)));
    celulas.push({ nome: `${LETRAS[c]}${l + 1}`, x, y, dist });
  }
  return { celulas, pontos };
}

function escolherCelula(mapa: Mapa, alcance: number | string | null, usadas: Set<string>, cache: ReturnType<typeof celulasDoMapa>): string | null {
  if (!cache) return null;
  const livres = cache.celulas.filter((c) => c.dist >= 0.75 && !usadas.has(c.nome));
  if (!livres.length) return null;
  const a = num(alcance);
  if (alcance === 'infinito' || a === null) {
    // alcance infinito: qualquer lugar serve, deixa os lugares bons pros outros
    const longe = livres.filter((c) => c.dist >= 2).sort((x, y) => x.dist - y.dist);
    return (longe[0] || livres[livres.length - 1]).nome;
  }
  const raio = Math.max(1.2, (a / LARGURA_JOGO) * mapa.grade.colunas);
  let melhor = livres[0], nota = -1;
  for (const c of livres) {
    const n = cache.pontos.filter(([x, y]) => Math.hypot(x - c.x, y - c.y) <= raio).length;
    if (n > nota) { nota = n; melhor = c; }
  }
  return melhor.nome;
}

/* ======================= Estratégia ======================= */
export type TipoAcao = 'colocar' | 'upgrade' | 'heroi' | 'remover' | 'paragon';
export interface Acao {
  rodada: number;
  tipo: TipoAcao;
  torre: number; // idx da torre (0 no "remover")
  id: string; // macaco/herói; no "remover" = nome do obstáculo no jogo
  caminho?: number;
  tier?: number;
  nomeUpgrade?: string;
  cpDepois: Crosspath | null;
  preco: number;
  posicao: string;
  celula: string | null;
  pos: [number, number] | null;
  dinheiroAntes: number;
  dinheiroDepois: number;
  motivo: string;
  semFolga: boolean;
}
export type Status = 'verde' | 'amarelo' | 'vermelho';
export interface RodadaSim {
  rodada: number;
  dinheiroInicio: number;
  gasto: number;
  dinheiroFim: number; // depois de gastar, antes da renda
  renda: number;
  forca: number; // folga de força (× vida)
  vidaNormal: number;
  vidaMoab: number;
  status: Status;
  motivos: string[];
  ameacas: string[];
  nivelHeroi?: number; // nível do herói no fim da rodada (quando a estratégia usa herói)
  perigosa?: boolean; // rodada perigosa (ameaça nova ou pico de vida): no CHIMPS o plano pede mais folga nela
}
export interface Estrategia {
  id: string;
  nome: string;
  descricao: string;
  acoes: Acao[];
  rodadas: RodadaSim[];
  torres: TorreSim[];
  vermelhas: number;
  amarelas: number;
  tiposDiferentes: number;
  gastoTotal: number;
  /** Quantos níveis de upgrade foram comprados no total (pontuação "menos níveis"). */
  niveis: number;
  /** Estratégia da comunidade: passos que a conta do site não conseguiu pagar na rodada do guia. */
  atrasos?: string[];
}
export interface Resultado {
  estrategias: Estrategia[];
  xpConta: number;
  testadas: number;
  avisos: string[];
  mkAtivos: string[];
  mkNoCalculo: string[];
  erro?: string;
  /** Partida em andamento: a mesma defesa sem comprar mais nada. */
  soComOQueTem?: Estrategia;
  /** Só com `opcoes.parte`: as estratégias que esta parte simulou, com o número da variante (pra juntar na mesma ordem). */
  parte?: { i: number; e: Estrategia }[];
}
/** Pra dividir a conta entre vários Web Workers: `parte` = [esta, de quantas]; `prontas` = juntar o que as partes simularam. */
export interface OpcoesGerar { parte?: [number, number]; prontas?: { i: number; e: Estrategia }[]; soComOQueTem?: Estrategia }

/** Um passo de estratégia da comunidade: antes da rodada X, coloque/suba o macaco até "ate". */
export interface PassoGuia { antes_da_rodada: number; tipo: 'macaco' | 'heroi'; id: string; n?: number; ate?: number[]; mira?: string; onde?: string }
export interface EstrategiaComunidade { id: string; nome: string; mapa: string; modo: string; fonte: string; autor: string; versao_jogo: string; resultado_no_jogo: string; passos: PassoGuia[] }
interface Variante { id: string; nome: string; descricao: string; foco: string | null; heroi: string | null; semComprar?: boolean; passos?: PassoGuia[]; favoritas?: { id: string; cp: Crosspath }[]; /** de onde vêm as montagens (padrão: as favoritas do dono) */ origemFavoritas?: string }

/** Monta o contexto (preços, MK, modo) a partir do formulário. */
function contexto(d: Desafio, areas: AreasMapa | null, chefes: ArquivoChefes | null): Contexto | string {
  const mapa = mapaPorId(d.mapa);
  if (!mapa) return 'Escolha um mapa.';
  const modo = modoEfetivo(d);
  if (modo.indisponivel) return modo.indisponivel;
  let chefe: Contexto['chefe'] = null;
  if (modo.id === 'chefe') {
    const c = chefes?.chefoes.find((x) => x.id === d.chefe?.id);
    if (!c || !d.chefe) return 'Escolha o chefão.';
    const n = Math.max(1, Math.min(5, d.chefe.tiers));
    const pctOk = (x: number | undefined) => (typeof x === 'number' && x >= 5 && x <= 10000 ? x / 100 : 1);
    chefe = { c, tiers: d.chefe.elite ? c.elite : c.normal, n, jogadores: Math.max(1, Math.min(4, d.chefe.jogadores || 1)), elite: d.chefe.elite, vidaMult: pctOk(d.chefe.vida_pct), velMult: pctOk(d.chefe.vel_pct) };
  }
  if (d.rodada_final < d.rodada_inicial) return 'A rodada final tem que ser maior ou igual à inicial.';
  if (d.rodada_inicial < 1 || d.rodada_final > 140) return 'As rodadas vão de 1 a 140 (depois disso o jogo sorteia as rodadas).';
  let mult = 1;
  if (d.modificadores.dinheiro_dobro && !modo.chimps) mult *= 2; // CHIMPS não deixa usar Dinheiro Dobrado
  if (modo.metade) mult *= 0.5;
  const efeitos = efeitosMK(pontosMKAtivos(d));
  const doMapa = areas && areas.id === mapa.id ? areas : null;
  const pos = doMapa ? criarPosicionador(doMapa) : null;
  // obstáculos removíveis: só os normais que já estão no mapa no começo (os que aparecem depois, interruptores,
  // os que demoram rodadas e os prédios de Altas Finanças ficam fora)
  const pctRemover = d.modificadores.custo_remover_pct === undefined ? 100 : d.modificadores.custo_remover_pct;
  const removiveis: Removivel[] = doMapa && pctRemover !== null && !doMapa.removiveis_constroem
    ? doMapa.removiveis.filter((r) => r.tipo === 'normal' && r.aparece_no_inicio && !r.easter_egg && r.areas_liberadas.length && r.preco_por_dificuldade)
      .map((r) => ({
        nome: r.nome, preco: Math.round((r.preco_por_dificuldade![DIF_REMOVER[d.dificuldade]] * pctRemover) / 100),
        lado: r.posicao?.lado ?? '', celula: r.posicao ? celulaDe(r.posicao.centro[0], r.posicao.centro[1], mapa.grade) : null, aviso: r.obs_dados ?? null,
      }))
    : [];
  const memoPos = new Map<string, Posicionador>();
  const posCom = (nomes: string[]) => {
    if (!doMapa) return null;
    if (!nomes.length) return pos;
    const k = [...nomes].sort().join('|');
    if (!memoPos.has(k)) memoPos.set(k, criarPosicionador(doMapa, nomes));
    return memoPos.get(k)!;
  };
  const agua = pos ? pos.temAgua : mapa.agua; // com as áreas do jogo: tem água livre pra macaco no começo da partida?
  // tempo que um vermelho leva pra atravessar: com as áreas do jogo = pista na tela ÷ velocidade do vermelho (25 por segundo);
  // senão o "comprimento_rbs" do wiki. Nos dois casos dividido pela velocidade da dificuldade (Médio 1,1×, Difícil 1,25×).
  const { vel, moab_rodada } = regrasDeVelocidade(d);
  const comp = doMapa && doMapa.caminho_confiavel !== false ? doMapa.comprimento_na_tela ?? comprimentoNaTela(doMapa) : 0;
  // "base" = tempo no Fácil (velocidade 1). O tempo do wiki é do Médio (1,1×), por isso × 1,1.
  const base = comp > 0 ? comp / (VELOCIDADE_BALOES.Red || 25) / (doMapa?.velocidade_mapa ?? 1) : (tempoWiki(mapa) ?? TEMPO_PADRAO_S) * VEL_MEDIO;
  const tempo = (base / vel) * (100 / Math.max(10, d.modificadores.velocidade_baloes_pct));
  const objetivo: Pontuacao = d.pontuacao ?? 'nenhuma';
  return { objetivo, d, dif: d.dificuldade, mapa, efeitos, tempo, multRenda: mult, semRenda: !!modo.sem_renda, categorias: modo.categorias || null, pos, agua, moabRodada: moab_rodada, vel, chefe, removiveis, posCom, calib: Math.max(1, d.calibracao ?? 1) };
}

/** Tempo de travessia do wiki ("comprimento_rbs"); abaixo de 5 s não é um valor de verdade (ex.: Equilíbrio = 1). */
const VEL_MEDIO = 1.1; // velocidade dos balões no Médio (arquivos do jogo)
const tempoWiki = (m: Mapa) => (m.comprimento_rbs && m.comprimento_rbs >= 5 ? m.comprimento_rbs : null);

/** Quanto da pista aparece na tela (média das pistas que os balões comuns usam no começo), em unidades do mapa. */
function comprimentoNaTela(a: AreasMapa): number {
  const lista = caminhosAtivos(a).map((c) => {
    let L = 0;
    for (let i = 0; i + 1 < c.pontos.length; i++) {
      const [x1, z1] = c.pontos[i], [x2, z2] = c.pontos[i + 1];
      const d = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(d));
      for (let k = 0; k < n; k++) {
        const x = x1 + ((x2 - x1) * (k + 0.5)) / n, z = z1 + ((z2 - z1) * (k + 0.5)) / n;
        if (x >= X_MIN && x <= X_MAX && z >= Z_MIN && z <= Z_MAX) L += d / n;
      }
    }
    return L;
  });
  return lista.length ? lista.reduce((s, x) => s + x, 0) / lista.length : 0;
}

function macacosLiberados(ctx: Contexto): Macaco[] {
  return MACACOS.filter((m) => {
    const c = ctx.d.macacos[m.id];
    if (!c?.liberado) return false;
    if (ctx.categorias && !ctx.categorias.includes(m.categoria)) return false;
    if (m.onde_coloca === 'agua' && ctx.agua === false) return false;
    if (m.id === FAZENDA_ID) return false; // renda: tem passo próprio no simular (fazendaLiberada)
    return true;
  });
}

function simular(ctx: Contexto, v: Variante, rodadas: Map<number, InfoRodada>): Estrategia {
  const d = ctx.d;
  const liberados = macacosLiberados(ctx);
  const torres: TorreSim[] = [];
  const acoes: Acao[] = [];
  const linhas: RodadaSim[] = [];
  const usadas = new Set<string>();
  const cache = celulasDoMapa(ctx.mapa);
  const upgradesComprados = new Set<string>();
  const categoriasCompradas = new Set<string>();
  let dinheiro = d.dinheiro_inicial;
  for (const e of ctx.efeitos) if (e.tipo === 'dinheiro_inicial') dinheiro += e.valor;
  let gastoTotal = 0;

  // "Máximo de macacos" do desafio (conta o herói): com o mapa cheio, ninguém novo entra
  const cheio = () => d.max_macacos != null && d.max_macacos > 0 && torres.length >= d.max_macacos;
  const limite = (id: string) => (cheio() ? 0 : d.macacos[id]?.limite ?? MAX_COPIAS_PADRAO);
  const alvoForca = ctx.objetivo === 'menos_dinheiro' || ctx.objetivo === 'menos_niveis' ? FOLGA_PONTUACAO : FOLGA_FORCA;
  // sem poder perder vida (CHIMPS, 1 vida, "nenhuma vida perdida"): rodada perigosa pede 2× a vida dela
  const rigoroso = !!modoEfetivo(d).chimps || d.vidas <= 1 || !!d.modificadores.nenhuma_vida_perdida;
  const alvoDe = (x: InfoRodada) => (rigoroso && x.perigosa ? Math.max(alvoForca, FOLGA_PERIGOSA) : alvoForca);
  const qtd = (id: string) => torres.filter((t) => t.tipo === 'macaco' && t.id === id).length;
  const tierMax = (id: string) => d.macacos[id]?.tier_max ?? [5, 5, 5];
  // Fazenda de Bananas: liberada no desafio, "Renda extra" ligada, modo com renda (fora do CHIMPS), categoria permitida
  // e sem pontuação de menos dinheiro/menos níveis (a fazenda gasta dinheiro e níveis pra render)
  const fazendaM = macacoPorId(FAZENDA_ID);
  const fazendaLiberada = !!fazendaM && !!d.macacos[FAZENDA_ID]?.liberado && d.modificadores.renda_extra !== false && !ctx.semRenda
    && !modoEfetivo(d).chimps && !(ctx.categorias && !ctx.categorias.includes(fazendaM.categoria))
    && ctx.objetivo !== 'menos_dinheiro' && ctx.objetivo !== 'menos_niveis' && !v.passos && !v.semComprar;

  const ocupados: Ocupado[] = [];
  // macacos sacrificados pro Paragon: saem do mapa, mas continuam na estratégia (com "ate") pra tela mostrar até quando ficaram
  const sacrificados: TorreSim[] = [];
  const novoIdx = () => torres.length + sacrificados.length + 1;
  /** Quanto já foi gasto num macaco (preço + upgrades), pro grau do Paragon. */
  const investido = (t: TorreSim) => {
    const m = macacoPorId(t.id)!;
    let g = m.preco[ctx.dif];
    for (let i = 0; i < 3; i++) for (let k = 0; k < t.cp[i]; k++) g += m.caminhos[i].upgrades[k].preco[ctx.dif];
    return g;
  };
  /** Compra o Paragon: sacrifica todos os macacos desse tipo e põe o Paragon no lugar do primeiro tier 5. */
  const comprarParagon = (rodada: number, m: Macaco, preco: number, semFolga: boolean) => {
    const sac = torres.filter((t) => t.tipo === 'macaco' && t.id === m.id && !t.paragon);
    const grau = grauParagon(sac.reduce((s2, t) => s2 + investido(t), 0), preco, sac.filter((t) => t.cp.includes(5)).length, d.modificadores.limite_excelencia ?? null);
    const lugar = sac.find((t) => t.cp.includes(5) && t.pos) ?? sac.find((t) => t.pos) ?? sac[0];
    for (const t of sac) {
      torres.splice(torres.indexOf(t), 1);
      t.ate = rodada - 1;
      sacrificados.push(t);
      if (t.pos) { const k = ocupados.findIndex((o) => o.x === t.pos![0] && o.z === t.pos![1]); if (k >= 0) ocupados.splice(k, 1); }
    }
    const t: TorreSim = { idx: novoIdx(), tipo: 'macaco', id: m.id, cp: [5, 5, 5], celula: lugar?.celula ?? null, pos: lugar?.pos ?? null, posicao: lugar?.posicao ?? '', desde: rodada, paragon: grau };
    if (t.pos) ocupados.push({ x: t.pos[0], z: t.pos[1], tamanho: m.tamanho ?? TAMANHO_PADRAO });
    torres.push(t);
    const nome = PARAGONS[m.id]?.nome.pt ?? PARAGONS[m.id]?.nome.en ?? `Paragon do ${m.nome.pt}`;
    acoes.push({ rodada, tipo: 'paragon', torre: t.idx, id: m.id, tier: grau, nomeUpgrade: nome, cpDepois: null, preco, posicao: t.posicao, celula: t.celula, pos: t.pos,
      dinheiroAntes: dinheiro, dinheiroDepois: dinheiro - preco, semFolga,
      motivo: `Os três tier 5 do ${m.nome.pt} estão no mapa: o Paragon junta todos (${sac.map((x) => `#${x.idx} ${x.cp.join('-')}`).join(', ')}) num só e fica no grau ${grau} pelo dinheiro que já foi gasto neles${d.modificadores.limite_excelencia ? ` (limite de excelência ${d.modificadores.limite_excelencia})` : ''}.` });
    dinheiro -= preco; gastoTotal += preco;
  };
  // obstáculos removidos nesta estratégia e o posicionador que vale depois deles
  const removidos: string[] = [];
  let posAtual = ctx.pos;
  let rodadaAtual = d.rodada_inicial, reservaAtual = 0;
  /** Paga pra remover um obstáculo quando não sobra lugar ou quando o lugar liberado pega bem mais pista.
   * "preco" = o que o macaco vai custar (o dinheiro tem que dar pros dois, guardando a reserva da rodada). */
  const talvezRemover = (m: { id: string; nome: { pt: string } }, onde: Onde, tamanho: Tamanho, alcance: number | null, quem: Quem, preco: number) => {
    if (!posAtual || v.passos || !ctx.removiveis.length) return;
    const apoio = m.id === VILA || m.id === ALQUIMISTA;
    const agora = posAtual.melhorLugar(onde, tamanho, alcance, ocupados, quem);
    const semLugar = !agora;
    if (!semLugar && (alcance === null || apoio)) return; // alcance infinito e apoio não precisam de pista perto
    let melhor: { r: Removivel; nota: number } | null = null;
    for (const r of ctx.removiveis) {
      if (removidos.includes(r.nome)) continue;
      if (dinheiro - preco - r.preco < (semLugar ? 0 : reservaAtual)) continue;
      const lugar = ctx.posCom([...removidos, r.nome])?.melhorLugar(onde, tamanho, alcance, ocupados, quem);
      if (!lugar) continue;
      const ganho = lugar.nota / Math.max(1, agora?.nota ?? 0) - 1;
      const vale = semLugar || (lugar.nota >= agora!.nota * GANHO_REMOVER && lugar.nota - agora!.nota >= GANHO_REMOVER_MIN && ganho * preco * INVESTIMENTO_REMOVER >= r.preco);
      // o que mais rende; empate = o mais barato
      if (vale && (!melhor || lugar.nota > melhor.nota || (lugar.nota === melhor.nota && r.preco < melhor.r.preco))) melhor = { r, nota: lugar.nota };
    }
    if (!melhor) return;
    const { r } = melhor;
    removidos.push(r.nome);
    posAtual = ctx.posCom(removidos);
    const qual = `${r.lado ? `(${r.lado}${r.celula ? `, casa ${r.celula}` : ''})` : r.celula ? `da casa ${r.celula}` : r.nome}`;
    const porque = semLugar
      ? `Não sobrou lugar livre pro ${m.nome.pt}: remover o obstáculo ${qual} abre espaço pra ele.`
      : `Com o obstáculo ${qual} fora, o ${m.nome.pt} fica num lugar que pega ${Math.round((melhor.nota / Math.max(1, agora!.nota) - 1) * 100)}% mais pista do que o melhor lugar livre de agora.`;
    acoes.push({ rodada: rodadaAtual, tipo: 'remover', torre: 0, id: r.nome, cpDepois: null, preco: r.preco, posicao: qual, celula: r.celula, pos: null,
      dinheiroAntes: dinheiro, dinheiroDepois: dinheiro - r.preco, motivo: `${porque}${r.aviso ? ' ⚠ Os arquivos do jogo não dizem com certeza o que fica livre embaixo dele: confira no jogo.' : ''}`, semFolga: dinheiro - r.preco - preco < reservaAtual });
    dinheiro -= r.preco; gastoTotal += r.preco;
  };
  const posicaoPara = (m: { id: string; nome: { pt: string }; onde_coloca?: string; tamanho?: Tamanho; categoria?: string; classe_tamanho?: string; stats: { alcance: number | string | null } }, preco: number | null = null): { celula: string | null; pos: [number, number] | null; texto: string } => {
    const onde = (m.onde_coloca || 'terra') as Onde;
    if (posAtual) {
      // mapa com as áreas do jogo: lugar livre de verdade, onde o alcance pega mais pista
      // fazenda não ataca: vai longe da pista, deixando os lugares bons pros outros (como alcance infinito)
      const alcance = m.stats.alcance === 'infinito' || m.id === FAZENDA_ID ? null : num(m.stats.alcance);
      const tamanho = m.tamanho ?? TAMANHO_PADRAO;
      const quem = { id: m.id, categoria: m.categoria, classe_tamanho: m.classe_tamanho ?? null };
      if (preco !== null) talvezRemover(m, onde, tamanho, alcance, quem, preco);
      // a Vila vai onde pega mais macacos no raio dela (o buff só vale pra quem está perto)
      // o Alquimista também: a poção só vale pra quem está no alcance dele
      const p = m.id === VILA ? lugarVila() : m.id === ALQUIMISTA && torres.some((t) => t.pos) ? lugarApoio(ALQUIMISTA, alcance ?? 45) : posAtual.escolher(onde, tamanho, alcance, ocupados, quem);
      if (!p) return { celula: null, pos: null, texto: onde === 'agua' ? 'Na água (não sobrou lugar livre na água)' : 'Sem lugar livre perto da pista' };
      ocupados.push({ x: p[0], z: p[1], tamanho });
      const c = celulaDe(p[0], p[1], ctx.mapa.grade);
      return { celula: c, pos: p, texto: posAtual.terreno(p[0], p[1]) === 'agua' ? `${c} (na água)` : c };
    }
    if (onde === 'agua') return { celula: null, pos: null, texto: 'Na água (escolha um ponto na água perto da pista)' };
    const c = escolherCelula(ctx.mapa, m.stats.alcance, usadas, cache);
    if (c) { usadas.add(c); return { celula: c, pos: null, texto: c }; }
    return { celula: null, pos: null, texto: ctx.mapa.caminho ? 'Perto da pista (sem casa livre na grade)' : 'Perto da pista, no começo do caminho (mapa sem caminho traçado)' };
  };

  // onde uma Vila nova ficaria: o lugar livre que deixa mais macacos que atacam dentro do raio
  function lugarVila(): [number, number] | null {
    return lugarApoio(VILA, 40);
  }
  // onde um macaco de apoio (Vila, Alquimista) fica: o lugar livre que deixa mais macacos que atacam dentro do raio dele
  function lugarApoio(id: string, raio: number): [number, number] | null {
    const v = macacoPorId(id);
    if (!posAtual || !v) return null;
    const alvos = torres.filter((t) => t.pos && forcaTorre(ctx, t).normal > 0).map((t) => t.pos!);
    return posAtual.escolherPerto((v.onde_coloca || 'terra') as Onde, v.tamanho ?? TAMANHO_PADRAO, raio, alvos, ocupados, { id: v.id, categoria: v.categoria, classe_tamanho: v.classe_tamanho ?? null });
  }

  // passos: colocar / subir tier
  const precoColocar = (m: Macaco) => precoBase(ctx, m, qtd(m.id) === 0, !categoriasCompradas.has(m.categoria));
  const colocar = (rodada: number, m: Macaco, motivo: string, semFolga: boolean, gratis = false) => {
    const preco = gratis ? 0 : precoColocar(m);
    const pos = posicaoPara(m, preco);
    const t: TorreSim = { idx: novoIdx(), tipo: 'macaco', id: m.id, cp: [0, 0, 0], celula: pos.celula, pos: pos.pos, posicao: pos.texto, desde: rodada };
    torres.push(t);
    categoriasCompradas.add(m.categoria);
    acoes.push({ rodada, tipo: 'colocar', torre: t.idx, id: m.id, cpDepois: [0, 0, 0], preco, posicao: pos.texto, celula: pos.celula, pos: pos.pos, dinheiroAntes: dinheiro, dinheiroDepois: dinheiro - preco, motivo, semFolga });
    dinheiro -= preco; gastoTotal += preco;
    return t;
  };
  const precoSubir = (t: TorreSim, i: number) => {
    const p = precoUpgrade(ctx, macacoPorId(t.id)!, i, t.cp[i] + 1, !upgradesComprados.has(`${t.id}:${i}:${t.cp[i] + 1}`));
    const desc = descontoVila(torres, t, t.cp[i] + 1);
    return desc ? redondo5(p * (1 - desc)) : p;
  };
  const podeSubir = (t: TorreSim, i: number) => {
    if (t.tipo !== 'macaco' || t.paragon) return false;
    const novo = [...t.cp] as Crosspath; novo[i]++;
    if (!(novo[i] <= 5 && novo[i] <= tierMax(t.id)[i] && crosspathValido(novo))) return false;
    // no jogo, cada caminho só pode ter UM tier 5 por tipo de macaco (ex.: só um Cospe Tachinha 5-x-x).
    // O Paragon (guardado como 5-5-5) não conta: ele já juntou os tier 5 dele.
    if (novo[i] === 5 && torres.some((o) => o.idx !== t.idx && o.tipo === 'macaco' && o.id === t.id && !o.paragon && o.cp[i] === 5)) return false;
    // upgrade que deixa o macaco maior no chão (Templo do Sol...): só se não for encostar em outro
    if (t.pos) {
      const depois = tamanhoNoChao({ ...t, cp: novo });
      if (JSON.stringify(depois) !== JSON.stringify(tamanhoNoChao(t))
        && torres.some((o) => o !== t && o.pos && encostam({ x: t.pos![0], z: t.pos![1], tamanho: depois }, { x: o.pos[0], z: o.pos[1], tamanho: tamanhoNoChao(o) }))) return false;
    }
    return true;
  };
  const subir = (rodada: number, t: TorreSim, i: number, motivo: string, semFolga: boolean) => {
    const m = macacoPorId(t.id)!;
    const preco = precoSubir(t, i);
    t.cp = [...t.cp] as Crosspath; t.cp[i]++;
    upgradesComprados.add(`${t.id}:${i}:${t.cp[i]}`);
    const u = m.caminhos[i].upgrades[t.cp[i] - 1];
    acoes.push({ rodada, tipo: 'upgrade', torre: t.idx, id: t.id, caminho: i, tier: t.cp[i], nomeUpgrade: u.nome.pt, cpDepois: [...t.cp] as Crosspath, preco, posicao: t.posicao, celula: t.celula, pos: t.pos, dinheiroAntes: dinheiro, dinheiroDepois: dinheiro - preco, motivo, semFolga });
    dinheiro -= preco; gastoTotal += preco;
  };

  // partida em andamento: os macacos que você já pôs entram de graça, do jeito que estão
  const andamento = d.em_andamento?.ativo ? d.em_andamento : null;
  if (andamento) {
    for (const x of andamento.torres) {
      if (x.tipo === 'heroi') {
        const h = heroiPorId(x.id);
        if (!h) continue;
        const pos = x.pos ? { celula: celulaDe(x.pos[0], x.pos[1], ctx.mapa.grade), pos: x.pos, texto: 'onde você pôs' } : posicaoPara(h);
        torres.push({ idx: novoIdx(), tipo: 'heroi', id: h.id, cp: [0, 0, 0], celula: pos.celula, pos: pos.pos, posicao: pos.texto, desde: d.rodada_inicial, xp: xpDoNivel(h, Math.max(1, x.nivel ?? 1)) });
        continue;
      }
      const m = macacoPorId(x.id);
      if (!m) continue;
      if (x.pos) ocupados.push({ x: x.pos[0], z: x.pos[1], tamanho: m.tamanho ?? TAMANHO_PADRAO });
      const pos = x.pos ? { celula: celulaDe(x.pos[0], x.pos[1], ctx.mapa.grade), pos: x.pos, texto: 'onde você pôs' } : posicaoPara(m);
      torres.push({ idx: novoIdx(), tipo: 'macaco', id: m.id, cp: [...x.cp] as Crosspath, celula: pos.celula, pos: pos.pos, posicao: pos.texto, desde: d.rodada_inicial });
      categoriasCompradas.add(m.categoria);
      for (let i = 0; i < 3; i++) for (let t = 1; t <= x.cp[i]; t++) upgradesComprados.add(`${m.id}:${i}:${t}`);
    }
  }

  // macaco grátis do Conhecimento Símio (só 1 por partida)
  const gratis = ctx.efeitos.find((e) => e.tipo === 'torre_gratis' && liberados.some((m) => m.id === e.torre)) as { torre: string } | undefined;
  if (gratis && !cheio() && !andamento && !v.passos) colocar(d.rodada_inicial, macacoPorId(gratis.torre)!, 'Macaco grátis do Conhecimento Símio: não custa nada, então entra logo na primeira rodada.', false, true);

  let proximoGuia = 0;
  const atrasos: string[] = [];
  let heroiPendente = v.heroi && !v.semComprar && !v.passos && !torres.some((t) => t.tipo === 'heroi') ? heroiPorId(v.heroi) : null;
  // plano de cobertura em andamento: torre-alvo e crosspath-alvo
  let plano: { torre: TorreSim | null; macaco: Macaco; alvo: Crosspath; motivo: string; custo: number } | null = null;

  const fim = d.rodada_final;
  for (let r = d.rodada_inicial; r <= fim; r++) {
    const info = rodadas.get(r);
    if (!info) continue;
    const inicio = dinheiro;
    // reserva da rodada: 15% do dinheiro do começo dela (não 15% do que sobra a cada compra)
    const reserva = inicio * FOLGA_DINHEIRO;
    rodadaAtual = r; reservaAtual = reserva;
    const cabe = (preco: number) => dinheiro - preco >= reserva;
    // sem poder perder vida, olha 3 rodadas pra frente (compra antes da rodada difícil chegar)
    const proximas = [info, ...[1, 2, 3].slice(0, rigoroso ? 3 : 1).map((k) => rodadas.get(r + k))].filter((x): x is InfoRodada => !!x);
    const gruposJanela = proximas.flatMap((x) => x.grupos);
    let gastouSemFolga = false;
    let parouPor = '';
    let guard = 0;

    // 1) herói (se a variante usa um): coloca assim que der
    if (heroiPendente && cheio()) heroiPendente = null;
    if (heroiPendente) {
      const p = precoHeroi(ctx, heroiPendente);
      if (cabe(p)) {
        const pos = posicaoPara(heroiPendente, p);
        const t: TorreSim = { idx: novoIdx(), tipo: 'heroi', id: heroiPendente.id, cp: [0, 0, 0], celula: pos.celula, pos: pos.pos, posicao: pos.texto, desde: r, xp: xpDoNivel(heroiPendente, nivelHeroi(ctx)) };
        torres.push(t);
        acoes.push({ rodada: r, tipo: 'heroi', torre: t.idx, id: heroiPendente.id, cpDepois: null, preco: p, posicao: pos.texto, celula: pos.celula, pos: pos.pos, dinheiroAntes: dinheiro, dinheiroDepois: dinheiro - p, motivo: `Herói desta estratégia: entra assim que o dinheiro dá, pra ajudar desde o começo (no jogo ele ganha XP e fica mais forte; a conta faz ele subir de nível com o XP de cada rodada).`, semFolga: false });
        dinheiro -= p; gastoTotal += p;
        heroiPendente = null;
      }
    }

    // estratégia da comunidade: faz os passos do guia na ordem, quando o dinheiro deixa (sem reserva), e nada mais
    if (v.passos) {
      guard = 999;
      while (proximoGuia < v.passos.length && v.passos[proximoGuia].antes_da_rodada <= r) {
        const p = v.passos[proximoGuia];
        if (p.tipo === 'heroi') {
          const h = heroiPorId(p.id);
          const preco = h ? precoHeroi(ctx, h) : 0;
          if (!h || preco > dinheiro) break;
          const pos = posicaoPara(h);
          const t: TorreSim = { idx: novoIdx(), tipo: 'heroi', id: h.id, cp: [0, 0, 0], celula: pos.celula, pos: pos.pos, posicao: pos.texto, desde: r, xp: xpDoNivel(h, nivelHeroi(ctx)), mira: p.mira };
          torres.push(t);
          acoes.push({ rodada: r, tipo: 'heroi', torre: t.idx, id: h.id, cpDepois: null, preco, posicao: pos.texto, celula: pos.celula, pos: pos.pos, dinheiroAntes: dinheiro, dinheiroDepois: dinheiro - preco, motivo: `Passo do guia${p.onde ? `: ${p.onde}` : ''}.`, semFolga: false });
          dinheiro -= preco; gastoTotal += preco;
        } else {
          const m = macacoPorId(p.id);
          if (!m) { proximoGuia++; continue; }
          const copias = torres.filter((t) => t.tipo === 'macaco' && t.id === p.id);
          let t = copias[(p.n ?? 1) - 1];
          if (!t) {
            if (precoColocar(m) > dinheiro) break;
            t = colocar(r, m, `Passo do guia${p.onde ? `: ${p.onde}` : ''}.`, false);
            if (p.mira) t.mira = p.mira;
          }
          const alvo = (p.ate ?? [0, 0, 0]) as Crosspath;
          let faltou = false;
          for (const i of [0, 1, 2].sort((a, b) => alvo[a] - alvo[b])) {
            while (t.cp[i] < alvo[i]) {
              // o guia pede um tier 5 num caminho que outro macaco igual já tem: o jogo não deixa
              if (t.cp[i] + 1 === 5 && torres.some((o) => o.idx !== t!.idx && o.tipo === 'macaco' && o.id === t!.id && !o.paragon && o.cp[i] === 5)) {
                atrasos.push(`${m.nome.pt} ${alvo.join('-')}: o jogo só deixa um tier 5 por caminho de cada macaco, e outro ${m.nome.pt} já tem 5 nesse caminho (passo pulado)`);
                break;
              }
              if (precoSubir(t, i) > dinheiro) { faltou = true; break; }
              subir(r, t, i, `Passo do guia: ${t.cp.join('-')} → ${alvo.join('-')}.`, false);
            }
            if (faltou) break;
          }
          if (faltou) break;
        }
        if (r > p.antes_da_rodada) atrasos.push(`${p.tipo === 'heroi' ? heroiPorId(p.id)?.nome.pt : `${macacoPorId(p.id)?.nome.pt} ${(p.ate ?? []).join('-')}`}: o guia compra antes da rodada ${p.antes_da_rodada}; pela conta do site o dinheiro só deu na ${r}`);
        proximoGuia++;
      }
    }
    // montagens favoritas do dono: coloca e sobe até a montagem dele assim que o dinheiro deixa (com a reserva de sempre)
    for (const f of v.favoritas ?? []) {
      const m = macacoPorId(f.id);
      if (!m || !liberados.some((x) => x.id === f.id)) continue;
      let t = torres.find((x) => x.tipo === 'macaco' && x.id === f.id && x.favorita);
      if (!t) {
        if (qtd(f.id) >= limite(f.id) || !cabe(precoColocar(m))) continue;
        t = colocar(r, m, v.origemFavoritas ? `${v.origemFavoritas}: ${m.nome.pt} ${f.cp.join('-')}. Entra logo e vai subindo até ela.` : `Sua montagem favorita: ${m.nome.pt} ${f.cp.join('-')}. Entra logo e vai subindo até ela.`, false);
        t.favorita = true;
      }
      for (const i of [0, 1, 2].sort((a, b) => f.cp[b] - f.cp[a])) {
        while (t.cp[i] < f.cp[i] && podeSubir(t, i) && cabe(precoSubir(t, i))) subir(r, t, i, v.origemFavoritas ? `Rumo ao ${m.nome.pt} ${f.cp.join('-')} (${v.origemFavoritas.toLowerCase()}).` : `Rumo à sua favorita ${m.nome.pt} ${f.cp.join('-')}.`, false);
      }
    }
    if (v.semComprar) guard = 999; // "só com o que já tenho": não compra nada
    // 2) cobertura: detectar/estourar tudo desta rodada e da próxima
    while (guard++ < 40) {
      const faltas = faltasCobertura(ctx, torres, gruposJanela);
      if (!faltas.length) { plano = null; break; }
      if (!plano) {
        plano = planejarCobertura(ctx, liberados, torres, gruposJanela, faltas.length, limite, qtd);
        if (plano) {
          // por quê: qual balão, em que rodada, o que falta e por que esse macaco
          const agora = faltasCobertura(ctx, torres, info.grupos);
          const f = (agora.length ? agora : faltas)[0];
          const rr = agora.length ? r : r + 1;
          const semAtacante = f.falta.includes('nenhum macaco que ataca');
          const problema = semAtacante
            ? `ainda não tem macaco que estoure ${torres.length ? 'eles' : 'nada'}`
            : `ninguém tem ${f.falta.join(' + ')}`;
          const nome = plano.macaco.nome.pt, cp = plano.alvo.join('-');
          const solucao = plano.torre
            ? `subir o ${nome} #${plano.torre.idx}, que já está no mapa, até ${cp} (${fmtDinheiro(plano.custo)} nas compras)`
            : plano.alvo.every((t) => t === 0)
              ? `colocar um ${nome} (${fmtDinheiro(plano.custo)})`
              : `colocar um ${nome} e subir até ${cp} (${fmtDinheiro(plano.custo)} no total)`;
          plano.motivo = `Na rodada ${rr} vêm ${f.grupo.qtd}× ${nomeGrupo(f.grupo)} e ${problema}. O jeito mais barato de resolver é ${solucao}.`;
        }
      }
      if (!plano) break;
      // executa o próximo passo do plano
      const urgente = faltasCobertura(ctx, torres, info.grupos).length > 0; // falta já nesta rodada
      const passo = proximoPasso(plano);
      if (!passo) { plano = null; continue; }
      const preco = passo.tipo === 'colocar' ? precoColocar(plano.macaco) : precoSubir(plano.torre!, passo.caminho!);
      const cabeComFolga = cabe(preco);
      if (!(cabeComFolga || (urgente && preco <= dinheiro))) break;
      if (!cabeComFolga) gastouSemFolga = true;
      if (passo.tipo === 'colocar') plano.torre = colocar(r, plano.macaco, plano.motivo, !cabeComFolga);
      else subir(r, plano.torre!, passo.caminho!, plano.motivo, !cabeComFolga);
    }

    // 3) força: chegar a 1,5× a vida desta rodada e da próxima
    while (guard++ < 80) {
      const defesaAgora = forcaDefesa(ctx, torres);
      const alvo = Math.min(...proximas.map((x) => folgaForca(ctx, defesaAgora, x)));
      if (proximas.every((x) => folgaForca(ctx, defesaAgora, x) >= alvoDe(x))) break;
      const alvoAqui = Math.max(...proximas.map(alvoDe));
      const urgente = folgaForca(ctx, forcaDefesa(ctx, torres), info) < 1;
      // foco sem mais nada pra comprar (tudo no máximo): o resto vai pro melhor macaco pelo preço
      // orçamento pra pacote de upgrade: o dinheiro de agora + o que entra nas próximas 4 rodadas
      const orcamento = dinheiro + [0, 1, 2, 3].reduce((soma, k) => soma + (rodadas.get(r + k)?.renda ?? 0), 0);
      const buscar = (orc: number, max = Infinity) => melhorCompraDeForca(ctx, v, liberados, torres, proximas, limite, qtd, podeSubir, precoSubir, precoColocar, lugarVila, alvoDe, orc, max, investido)
        ?? (v.foco ? melhorCompraDeForca(ctx, { ...v, foco: null }, liberados, torres, proximas, limite, qtd, podeSubir, precoSubir, precoColocar, lugarVila, alvoDe, orc, max, investido) : null);
      let melhor = buscar(orcamento);
      // a melhor compra é cara demais e a rodada já está em perigo: não dá pra esperar juntar, compra o melhor que cabe agora
      if (melhor && melhor.preco > dinheiro && urgente) melhor = buscar(dinheiro, dinheiro) ?? melhor;
      if (!melhor) { parouPor = 'nada mais aumenta a força (macacos no limite de upgrade ou de quantidade)'; break; }
      const cabeComFolga = cabe(melhor.preco);
      if (!(cabeComFolga || (urgente && melhor.preco <= dinheiro))) {
        const nomeCompra = melhor.tipo === 'paragon' ? `o Paragon do ${melhor.macaco!.nome.pt}` : melhor.tipo === 'colocar' ? `colocar ${melhor.macaco!.nome.pt}` : `${macacoPorId(melhor.torre!.id)!.caminhos[melhor.caminho!].upgrades[melhor.torre!.cp[melhor.caminho!]].nome.pt} no ${macacoPorId(melhor.torre!.id)!.nome.pt} #${melhor.torre!.idx}`;
        parouPor = `juntando dinheiro pra ${nomeCompra} (${fmtDinheiro(melhor.preco)})`;
        break;
      }
      if (!cabeComFolga) gastouSemFolga = true;
      const pior = proximas.reduce((a, b) => (folgaForca(ctx, forcaDefesa(ctx, torres), b) < folgaForca(ctx, forcaDefesa(ctx, torres), a) ? b : a));
      const contra = pior.vidaMoab > 0 ? 'os MOABs e os balões' : 'os balões';
      if (melhor.tipo === 'paragon') comprarParagon(r, melhor.macaco!, melhor.preco, !cabeComFolga);
      else if (melhor.tipo === 'colocar') colocar(r, melhor.macaco!, '', !cabeComFolga);
      else subir(r, melhor.torre!, melhor.caminho!, '', !cabeComFolga);
      const depois = folgaForca(ctx, forcaDefesa(ctx, torres), pior);
      if (melhor.tipo !== 'paragon') acoes[acoes.length - 1].motivo = `Falta força contra ${contra} da rodada ${pior.rodada}: a defesa aguenta ${fmtX2(alvo)} da vida dela e o ideal é ${fmtX2(alvoAqui)}${alvoAqui > alvoForca ? ' (rodada perigosa e não pode perder vida)' : ''}. Com esta compra vai pra ${fmtX2(depois)}. Entre tudo que dá pra comprar, foi o que dá mais força pelo preço${melhor.tipo === 'colocar' ? ' (macaco novo só ganha de upgrade quando rende bem mais)' : ''}.`;
    }

    // 3b) fazenda: com a defesa já folgada nesta rodada e nas próximas, compra fazenda/upgrade que se paga até o fim
    if (fazendaLiberada && guard < 999) {
      for (let k = 0; k < 6; k++) {
        const defesa = forcaDefesa(ctx, torres);
        if (faltasCobertura(ctx, torres, gruposJanela).length || !proximas.every((x) => folgaForca(ctx, defesa, x) >= alvoDe(x))) break;
        const resta = fim - r; // rodadas que ainda pagam (a renda desta entra no fim dela)
        const antes = rendaFazendas(ctx, torres);
        let melhor: { t: TorreSim | null; i: number; preco: number; ganho: number } | null = null;
        const testar = (t: TorreSim | null, i: number, preco: number, depois: TorreSim[]) => {
          const ganho = rendaFazendas(ctx, depois) - antes;
          if (ganho <= 0 || !cabe(preco) || ganho * (resta + 1) < preco * FAZENDA_MARGEM) return;
          if (!melhor || ganho / preco > melhor.ganho / melhor.preco) melhor = { t, i, preco, ganho };
        };
        if (qtd(FAZENDA_ID) < limite(FAZENDA_ID)) {
          const nova: TorreSim = { idx: 0, tipo: 'macaco', id: FAZENDA_ID, cp: [0, 0, 0], celula: null, pos: null, posicao: '', desde: r };
          testar(null, -1, precoColocar(fazendaM!), [...torres, nova]);
        }
        for (const t of torres) if (t.id === FAZENDA_ID) for (let i = 0; i < 3; i++) {
          if (!podeSubir(t, i)) continue;
          const cp = [...t.cp] as Crosspath; cp[i]++;
          testar(t, i, precoSubir(t, i), torres.map((o) => (o === t ? { ...t, cp } : o)));
        }
        if (!melhor) break;
        const { t, i, preco, ganho } = melhor as { t: TorreSim | null; i: number; preco: number; ganho: number };
        const porque = `As próximas rodadas já estão com folga, então sobra dinheiro pra renda: ${t ? 'este upgrade' : 'esta fazenda'} rende mais ${fmtDinheiro(ganho)} por rodada e se paga em ${Math.ceil(preco / ganho)} rodada(s) (faltam ${resta + 1} até o fim).`;
        if (t) subir(r, t, i, porque, false);
        else colocar(r, fazendaM!, porque, false);
      }
    }

    // 4) checagem da rodada
    const faltas = faltasCobertura(ctx, torres, info.grupos);
    const folga = folgaForca(ctx, forcaDefesa(ctx, torres), info);
    const motivos: string[] = [];
    for (const f of faltas) motivos.push(`${f.grupo.qtd}× ${nomeGrupo(f.grupo)}: falta ${f.falta.join(', ')}`);
    if (info.chefe) {
      // quanto da vida do chefe a defesa tira no tempo que tem (só o dano em MOAB conta)
      const fc = (semBonusMoab(forcaDefesa(ctx, torres)).moab * info.chefe.tempo) / (info.chefe.vida + info.chefe.lacaiosMoab);
      if (fc < FOLGA_FORCA) motivos.push(`${info.chefe.nome}: a defesa tira ${fmtX2(fc)} da vida dele em ${fmtS(info.chefe.tempo)} (precisa de 1× pra derrubar até a rodada ${info.chefe.ate}; o ideal é ${fmtX2(FOLGA_FORCA)})`);
    }
    // rodada com Camo: mostra quem vê (pra conferir no jogo que essa torre está lá e alcança a pista)
    if (info.grupos.some((g) => g.req.has('camo')) && !faltas.some((f) => f.falta.some((x) => x.startsWith('Camo')))) {
      const veem = torres.filter((t) => { const c = capsTorre(ctx, t); return (c.proprias.has('camo') && forcaTorre(ctx, t).normal > 0) || c.apoio.has('apoio_camo'); })
        .map((t) => `${t.tipo === 'heroi' ? heroiPorId(t.id)?.nome.pt : macacoPorId(t.id)?.nome.pt} #${t.idx}${t.tipo === 'heroi' ? ` (nível ${nivelDaTorre(ctx, t)})` : t.paragon ? ' (Paragon)' : ` ${t.cp.join('-')}`}`);
      if (veem.length) motivos.push(`👁 Camo nesta rodada: quem vê é ${veem.join(', ')}`);
    }
    // quem deixa os balões lentos (ou atordoa, congela, empurra) nesta rodada e quanto isso soma na força
    const lentas = torres.map((t) => ({ t, its: lentidaoDaTorre(ctx, t) })).filter((x) => resumoLentidao(x.its));
    const bonus = bonusLentidao(lentas.map((x) => x.its));
    if (lentas.length && (info.perigosa || folga < alvoDe(info)) && bonus.n + bonus.m > 0) {
      const semBad = rodadaSemBonusMoab(info);
      const quem = lentas.slice(0, 4).map(({ t, its }) => `${nomeTorre(ctx, t)} (${resumoLentidao(its)})`);
      motivos.push(`🐌 Deixa os balões lentos: ${quem.join(', ')}: +${Math.round(bonus.n * 100)}% de força nos comuns${bonus.m > 0 && !semBad ? `, +${Math.round(bonus.m * 100)}% nos MOABs` : ''}${semBad ? ' (BAD e chefões ignoram)' : ''}`);
    }
    // rodada de MOAB apertada e ninguém deixa MOAB lento: sugere quem faz isso (entre os macacos liberados)
    if (info.vidaMoab > info.vidaNormal && folga < alvoDe(info) && !(bonus.m > 0) && !rodadaSemBonusMoab(info)) {
      const ok = LENTIDAO.melhores_moab.filter((x) => {
        const c = d.macacos[x.id];
        return c?.liberado && x.montagem.split('-').every((v, i) => Number(v) <= c.tier_max[i]) && liberados.some((m) => m.id === x.id);
      }).slice(0, 2);
      if (ok.length) motivos.push(`💡 MOAB mais lento ajuda nesta rodada: ${ok.map((x) => `${macacoPorId(x.id)?.nome.pt} ${x.montagem} (${x.texto.replace(/^Zona: /, '')})`).join(' ou ')}`);
    }
    if (folga < 1 && parouPor) motivos.push(`o plano está ${parouPor}`);
    if (folga < 1) motivos.push(`a defesa deste plano só dá conta de ${Math.round(folga * 100)}% da vida dos balões antes de eles chegarem no fim: com este plano, balões passam${d.vidas <= 1 ? ' (com 1 vida, perde)' : ''}`);
    let status: Status = faltas.length || folga < 1 ? 'vermelho' : 'verde';
    if (status === 'verde' && folga < alvoDe(info)) { status = 'amarelo'; motivos.push(`Pouca folga de força (${fmtX(folga)}, o ideal é ${fmtX2(alvoDe(info))}${alvoDe(info) > alvoForca ? ': rodada perigosa' : ''})`); }
    if (status === 'verde' && gastouSemFolga) { status = 'amarelo'; motivos.push('Teve que gastar quase todo o dinheiro (menos de 15% de reserva)'); }
    // poderes liberados (fora do CHIMPS): sugere um poder pra rodada apertada (nomes do jogo; custam Dinheiro Macaco, não entram na conta)
    if (status !== 'verde' && d.modificadores.poderes && !modoEfetivo(d).chimps) {
      const camo = faltas.some((f) => f.falta.some((x) => x.startsWith('Camo')));
      const p = camo ? 'Armadilha de Camuflados (tira o Camo dos primeiros balões que passam)'
        : info.vidaMoab > info.vidaNormal ? 'Mina MOAB (explode em 10 MOABs) ou Super Tempestade de Macacos (dano em todos da tela)'
          : 'Impulso Símio (todos os macacos atacam 2× mais rápido por 15 s) ou Espinhos no fim da pista';
      motivos.push(`💡 Poder que ajuda nesta rodada: ${p}`);
    }
    const gasto = inicio - dinheiro;
    const heroi = torres.find((t) => t.tipo === 'heroi');
    // o herói ganha o XP da rodada no fim dela
    // (mapa Intermediário ×1,1, Avançado ×1,2, Expert ×1,3: dados-respostas-chimps.json, pelo wiki)
    if (heroi) heroi.xp = (heroi.xp ?? 0) + xpHeroiRodada(r) * (REGRAS_XP.bonus_mapa[ctx.mapa.dificuldade] ?? 1);
    const renda = info.renda + rendaFazendas(ctx, torres);
    linhas.push({ rodada: r, dinheiroInicio: inicio, gasto, dinheiroFim: dinheiro, renda, forca: folga, vidaNormal: info.vidaNormal, vidaMoab: info.vidaMoab, status, motivos, ameacas: info.ameacas, nivelHeroi: heroi ? nivelDaTorre(ctx, heroi) : undefined, perigosa: info.perigosa });
    dinheiro += renda;
  }

  const vermelhas = linhas.filter((l) => l.status === 'vermelho').length;
  const amarelas = linhas.filter((l) => l.status === 'amarelo').length;
  return {
    id: v.id, nome: v.nome, descricao: v.descricao, acoes, rodadas: linhas, torres: [...torres, ...sacrificados].sort((a, b) => a.idx - b.idx),
    vermelhas, amarelas, tiposDiferentes: new Set(torres.map((t) => t.id)).size, gastoTotal,
    niveis: acoes.filter((a) => a.tipo === 'upgrade').length,
    atrasos: atrasos.length ? atrasos : undefined,
  };
}

const fmtX = (x: number) => (Number.isFinite(x) ? x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '×' : '∞');
const fmtX2 = (x: number) => (Number.isFinite(x) ? x.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + '×' : '∞');
const fmtS = (s: number) => s.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' s';
function nomeGrupo(g: Grupo) {
  const p = g.props.map((x) => ({ camo: 'Camo', regrow: 'Regrow', fortified: 'Fortificado' }[x] || x));
  return [g.balao.nome.pt, ...p].join(' ');
}

function proximoPasso(plano: { torre: TorreSim | null; alvo: Crosspath }): { tipo: 'colocar' | 'upgrade'; caminho?: number } | null {
  if (!plano.torre) return { tipo: 'colocar' };
  const cp = plano.torre.cp;
  // sobe primeiro o caminho que vai mais longe (é onde costuma estar a detecção nova)
  const ordem = [0, 1, 2].filter((i) => cp[i] < plano.alvo[i]).sort((a, b) => plano.alvo[b] - plano.alvo[a]);
  return ordem.length ? { tipo: 'upgrade', caminho: ordem[0] } : null;
}

/** Escolhe o jeito mais barato de cobrir o que falta: macaco novo num crosspath ou upgrade num que já está no mapa. */
function planejarCobertura(
  ctx: Contexto, liberados: Macaco[], torres: TorreSim[], grupos: Grupo[], faltandoAgora: number,
  limite: (id: string) => number, qtd: (id: string) => number,
): { torre: TorreSim | null; macaco: Macaco; alvo: Crosspath; motivo: string; custo: number } | null {
  let melhor: { torre: TorreSim | null; macaco: Macaco; alvo: Crosspath; custo: number; resolve: number; niveis: number } | null = null;
  for (const m of liberados) {
    const max = ctx.d.macacos[m.id].tier_max;
    const existentes = torres.filter((t) => t.tipo === 'macaco' && t.id === m.id && !t.paragon);
    const opcoesBase: (TorreSim | null)[] = [...existentes, ...(qtd(m.id) < limite(m.id) ? [null] : [])];
    for (const base of opcoesBase) {
      const de = base ? base.cp : ([0, 0, 0] as Crosspath);
      for (let a = de[0]; a <= max[0]; a++) for (let b = de[1]; b <= max[1]; b++) for (let c = de[2]; c <= max[2]; c++) {
        const alvo: Crosspath = [a, b, c];
        if (!crosspathValido(alvo)) continue;
        // só um tier 5 por caminho de cada macaco no mapa
        if (alvo.some((t5, i) => t5 === 5 && existentes.some((o) => o !== base && o.cp[i] === 5))) continue;
        let custo = base ? 0 : m.preco[ctx.dif];
        for (let i = 0; i < 3; i++) for (let t = de[i]; t < alvo[i]; t++) custo += m.caminhos[i].upgrades[t].preco[ctx.dif];
        if (base && custo === 0) continue;
        const teste: TorreSim = { idx: -1, tipo: 'macaco', id: m.id, cp: alvo, celula: null, pos: null, posicao: '', desde: 0 };
        const resto = base ? torres.map((t) => (t === base ? teste : t)) : [...torres, teste];
        const resolve = faltandoAgora - faltasCobertura(ctx, resto, grupos).length;
        if (resolve <= 0) continue;
        const niveis = alvo.reduce((s2, t, i) => s2 + t - de[i], 0);
        const mais = ctx.objetivo === 'menos_niveis'
          ? !melhor || resolve > melhor.resolve || (resolve === melhor.resolve && (niveis < melhor.niveis || (niveis === melhor.niveis && custo < melhor.custo)))
          : !melhor || resolve > melhor.resolve || (resolve === melhor.resolve && custo < melhor.custo);
        if (mais) melhor = { torre: base, macaco: m, alvo, custo, resolve, niveis };
      }
    }
  }
  if (!melhor) return null;
  const faltas = faltasCobertura(ctx, torres, grupos).flatMap((f) => f.falta);
  return { torre: melhor.torre, macaco: melhor.macaco, alvo: melhor.alvo, custo: melhor.custo, motivo: 'Precisa de ' + [...new Set(faltas)].join(', ') };
}

/** Quanto uma compra "custa" pra estratégia: dinheiro; com "menos níveis", cada upgrade custa 1 nível e colocar macaco não custa nível. */
function custoPontos(ctx: Contexto, tipo: 'colocar' | 'upgrade', preco: number) {
  if (ctx.objetivo === 'menos_niveis') return (tipo === 'upgrade' ? 1 : 0.05) + preco / 200000;
  return Math.max(1, preco);
}

function melhorCompraDeForca(
  ctx: Contexto, v: Variante, liberados: Macaco[], torres: TorreSim[], proximas: InfoRodada[],
  limite: (id: string) => number, qtd: (id: string) => number,
  podeSubir: (t: TorreSim, i: number) => boolean, precoSubir: (t: TorreSim, i: number) => number, precoColocar: (m: Macaco) => number,
  lugarVila: () => [number, number] | null, alvoDe: (x: InfoRodada) => number, orcamento = Infinity, maxPreco = Infinity,
  investido: (t: TorreSim) => number = () => 0,
): { tipo: 'colocar' | 'upgrade' | 'paragon'; macaco?: Macaco; torre?: TorreSim; caminho?: number; preco: number } | null {
  const partesBase = partesDefesa(ctx, torres);
  const atual = juntarDefesa(ctx, torres, partesBase);
  // o que as próximas rodadas pedem de cada tipo (o pedaço mais apertado), com a folga que o plano quer
  const precisa = { normal: 0, ceramica: 0, moab: 0 };
  for (const x of proximas) for (const k of ['normal', 'ceramica', 'moab'] as const) precisa[k] = Math.max(precisa[k], x.precisa[k] * alvoDe(x));
  const PESO = { normal: 1, ceramica: 1, moab: 1.5 };
  const nota = (f: Forca) => {
    let g = 0;
    for (const k of ['normal', 'ceramica', 'moab'] as const) if (precisa[k] > 0) g += (Math.min(f[k], Math.max(0, precisa[k] - atual[k])) / precisa[k]) * PESO[k];
    return g;
  };
  const menos = (a: Forca, b: Forca): Forca => ({ normal: a.normal - b.normal, ceramica: a.ceramica - b.ceramica, moab: a.moab - b.moab });
  let melhor: { tipo: 'colocar' | 'upgrade' | 'paragon'; macaco?: Macaco; torre?: TorreSim; caminho?: number; preco: number; valor: number } | null = null;
  const pode = (id: string) => !v.foco || v.foco.split('+').includes(id);
  const delta = (outras: TorreSim[]) => menos(juntarDefesa(ctx, outras, partesDefesa(ctx, outras, { torres, partes: partesBase })), atual);
  // Vila: o ganho é o buff nos vizinhos. Conta o pacote até os Tambores da Selva (2-x-x), que é onde o buff aparece.
  const vilaLiberada = liberados.find((m) => m.id === VILA);
  for (const t of torres) {
    if (t.tipo !== 'macaco' || t.id !== VILA) continue;
    for (let i = 0; i < 3; i++) {
      if (!podeSubir(t, i)) continue;
      const teste: TorreSim = { ...t, cp: [...t.cp] as Crosspath };
      let custo = 0;
      do { custo += precoSubir(teste, i); teste.cp[i]++; } while (i === 0 && teste.cp[0] < 2 && podeSubir(teste, 0));
      const ganho = nota(delta(torres.map((x) => (x === t ? teste : x))));
      const valor = ganho / custoPontos(ctx, 'upgrade', custo);
      if (ganho > 0 && precoSubir(t, i) <= maxPreco && (!melhor || valor > melhor.valor)) melhor = { tipo: 'upgrade', torre: t, caminho: i, preco: precoSubir(t, i), valor };
    }
  }
  if (vilaLiberada && !v.foco && qtd(VILA) < limite(VILA) && torres.filter((t) => t.tipo === 'macaco' && t.id !== VILA).length >= 3) {
    const teste: TorreSim = { idx: -1, tipo: 'macaco', id: VILA, cp: [0, 0, 0], celula: null, pos: lugarVila(), posicao: '', desde: 0 };
    let custo = precoColocar(vilaLiberada);
    while (teste.cp[0] < 2 && podeSubir(teste, 0)) { custo += precoSubir(teste, 0); teste.cp[0]++; }
    const ganho = nota(delta([...torres, teste]));
    const valor = (ganho / custoPontos(ctx, 'colocar', custo)) * 0.85;
    if (ganho > 0 && precoColocar(vilaLiberada) <= maxPreco && (!melhor || valor > melhor.valor)) melhor = { tipo: 'colocar', macaco: vilaLiberada, preco: precoColocar(vilaLiberada), valor };
  }
  for (const t of torres) {
    if (t.tipo !== 'macaco' || !pode(t.id) || t.id === VILA) continue;
    const m = macacoPorId(t.id)!;
    const buff = buffsPara(ctx, torres, t);
    const antes = forcaMacaco(ctx, m, t.cp, buff);
    // macaco que dá buff (Alquimista com poção, Vila): o ganho conta a defesa toda
    const daBuff = (cp: Crosspath) => !!entradaMacaco(t.id, cp)?.b?.some((b) => !b.so_eu);
    for (let i = 0; i < 3; i++) {
      if (!podeSubir(t, i)) continue;
      // pacote: subir 1, 2, 3... tiers no mesmo caminho e ver quanto rende no fim (o tier 4/5 costuma ser o pulo grande).
      // Vale o melhor pacote pelo preço; compra o 1º passo agora e o plano continua juntando dinheiro pros próximos.
      const teste: TorreSim = { ...t, cp: [...t.cp] as Crosspath };
      let custo = 0;
      const preco = precoSubir(t, i);
      while (podeSubir(teste, i)) {
        custo += precoSubir(teste, i);
        teste.cp[i]++;
        const ganho = daBuff(teste.cp) || daBuff(t.cp)
          ? nota(delta(torres.map((x) => (x === t ? { ...teste, cp: [...teste.cp] as Crosspath } : x))))
          : nota(menos(forcaMacaco(ctx, m, teste.cp, buff), antes));
        // pacote de mais de um tier: só conta se cabe no dinheiro que vem nas próximas rodadas
        if (teste.cp[i] - t.cp[i] > 1 && custo > orcamento) break;
        const valor = ganho / custoPontos(ctx, 'upgrade', custo);
        if (ganho > 0 && preco <= maxPreco && (!melhor || valor > melhor.valor)) melhor = { tipo: 'upgrade', torre: t, caminho: i, preco, valor };
      }
    }
  }
  // Paragon: o pacote até ter os três tier 5 (5-x-x, x-5-x, x-x-5) do mesmo macaco + o preço do Paragon.
  // Ganho = a defesa com o Paragon no lugar de todos os macacos desse tipo. Compra o 1º passo agora (como os pacotes de tier).
  for (const m of liberados) {
    const precoP = PARAGONS[m.id]?.preco[ctx.dif];
    if (!precoP || precoP > orcamento || !entradaParagon(m.id) || !pode(m.id) || ctx.d.macacos[m.id].tier_max.some((x) => x < 5)) continue;
    if (torres.some((t) => t.paragon && t.id === m.id)) continue; // um Paragon de cada macaco
    const doTipo = torres.filter((t) => t.tipo === 'macaco' && t.id === m.id && !t.paragon);
    // só pensa no Paragon de um macaco que a estratégia já investiu (algum com tier 4+): começar do zero quase nunca compensa
    if (!doTipo.some((t) => t.cp.some((x) => x >= 4))) continue;
    // quem vira o tier 5 de cada caminho: o que já está mais alto nele e ainda pode chegar a 5 (crosspath válido)
    const usados = new Set<TorreSim>();
    let custo = 0, primeiro: { tipo: 'colocar' | 'upgrade'; torre?: TorreSim; caminho?: number; preco: number } | null = null;
    const novos: TorreSim[] = [];
    let falhou = false;
    for (const i of [0, 1, 2]) {
      const chega = (t: TorreSim) => { const c = [...t.cp] as Crosspath; c[i] = 5; return crosspathValido(c); };
      const cand = doTipo.filter((t) => !usados.has(t) && chega(t)).sort((a, b) => b.cp[i] - a.cp[i])[0];
      if (cand) {
        usados.add(cand);
        const teste: TorreSim = { ...cand, cp: [...cand.cp] as Crosspath };
        while (teste.cp[i] < 5) {
          if (teste.cp[i] === cand.cp[i] && !podeSubir(cand, i)) { falhou = true; break; }
          const p = precoSubir(teste, i);
          if (!primeiro) primeiro = { tipo: 'upgrade', torre: cand, caminho: i, preco: p };
          custo += p; teste.cp[i]++;
        }
        novos.push(teste);
      } else {
        if (qtd(m.id) + novos.filter((t) => t.idx === -1).length >= limite(m.id)) { falhou = true; break; }
        const p = precoColocar(m);
        if (!primeiro) primeiro = { tipo: 'colocar', preco: p };
        custo += p;
        for (let k = 0; k < 5; k++) custo += m.caminhos[i].upgrades[k].preco[ctx.dif];
        const cp: Crosspath = [0, 0, 0]; cp[i] = 5;
        novos.push({ idx: -1, tipo: 'macaco', id: m.id, cp, celula: null, pos: null, posicao: '', desde: 0 });
      }
      if (falhou) break;
    }
    if (falhou || custo + precoP > orcamento) continue;
    const sac = [...doTipo.filter((t) => !usados.has(t)), ...novos];
    const gasto = sac.reduce((s2, t) => s2 + (t.idx === -1 ? 0 : investido(doTipo.find((x) => x.idx === t.idx)!)), 0) + custo;
    const grau = grauParagon(gasto, precoP, sac.filter((t) => t.cp.includes(5)).length, ctx.d.modificadores.limite_excelencia ?? null);
    const par: TorreSim = { idx: -2, tipo: 'macaco', id: m.id, cp: [5, 5, 5], celula: null, pos: null, posicao: '', desde: 0, paragon: grau };
    const ganho = nota(delta([...torres.filter((t) => !(t.tipo === 'macaco' && t.id === m.id)), par]));
    const valor = ganho / custoPontos(ctx, 'upgrade', custo + precoP);
    const passo = primeiro ?? { tipo: 'paragon' as const, preco: precoP };
    if (ganho > 0 && passo.preco <= maxPreco && (!melhor || valor > melhor.valor)) melhor = { ...passo, macaco: m, valor };
  }
  // muitas torres fracas perdem pra poucas bem upadas: cada macaco a mais (passando de 6) vale 8% menos
  const penalTorres = ctx.objetivo === 'menos_niveis' ? 1 : Math.pow(0.92, Math.max(0, torres.filter((t) => t.tipo === 'macaco').length - 6));
  for (const m of liberados) {
    if (!pode(m.id) || qtd(m.id) >= limite(m.id)) continue;
    const ganho = nota(forcaMacaco(ctx, m, [0, 0, 0]));
    const preco = precoColocar(m);
    // macaco novo vale um pouco menos que upgrade (estratégia mais simples), a não ser que a pontuação seja "menos níveis"
    const valor = (ganho / custoPontos(ctx, 'colocar', preco)) * (ctx.objetivo === 'menos_niveis' ? 1 : 0.85) * penalTorres;
    if (ganho > 0 && preco <= maxPreco && (!melhor || valor > melhor.valor)) melhor = { tipo: 'colocar', macaco: m, preco, valor };
  }
  return melhor;
}

/* ======================= Fazenda de Bananas ======================= */
const FAZENDA_ID = 'banana-farm';
/** Quanto uma fazenda dessa montagem rende por rodada (antes dos buffs das outras fazendas e do Dinheiro Dobrado). */
function rendaUmaFazenda(cp: Crosspath): number {
  const f = FAZENDA[cp.join('-')];
  if (!f) return 0;
  // banco: guarda as bananas e rende juros; a conta supõe que você coleta a cada rodada (1 rodada de juros)
  return f.bananas * f.valor * (1 + f.bonus) * (f.banco ? 1 + f.banco.juros : 1) + f.fixo;
}
/** Renda de todas as fazendas na rodada: Central de Bananas (×1,25 em todas) e Mercado Central (+10% cada, até 10). */
function rendaFazendas(ctx: Contexto, torres: TorreSim[]): number {
  const fz = torres.filter((t) => t.tipo === 'macaco' && t.id === FAZENDA_ID);
  if (!fz.length) return 0;
  const central = Math.max(1, ...fz.map((t) => FAZENDA[t.cp.join('-')]?.central ?? 1));
  const mercados = fz.filter((t) => (FAZENDA[t.cp.join('-')]?.mercado ?? 1) > 1).length;
  const soma = fz.reduce((s, t) => s + rendaUmaFazenda(t.cp), 0);
  return Math.round(soma * central * 1.1 ** Math.min(10, mercados) * ctx.multRenda);
}
/** Margem: o que a compra da fazenda rende até a última rodada tem que dar 1,5× o preço. */
const FAZENDA_MARGEM = 1.5;

/* ======================= Mira de cada macaco ======================= */
// No jogo cada macaco escolhe em quem atirar: Primeiro (o mais perto da saída), Último, Perto e Forte (o mais forte: MOAB, Cerâmica).
// A conta de força não muda com a mira; isto é a sugestão do jeito que os jogadores costumam usar.
const MIRA_FIXA: Record<string, string> = {
  'tack-shooter': 'não tem (atira pra todo lado): coloque colado na pista, onde ela faz curva',
  'ice-monkey': 'não tem (congela em volta): coloque colado na pista',
  'monkey-village': 'não tem: deixe os macacos que atacam dentro do raio dela',
  'banana-farm': 'não tem',
  'spike-factory': 'Normal; mude pra Perto se ela estiver no fim da pista (última defesa)',
  'monkey-ace': 'Circular ou Oito, passando por cima da pista',
  'heli-pilot': 'Perseguir; ou Travar em cima do começo da pista',
  'mortar-monkey': 'escolha o ponto: mire onde os balões passam juntos (curva perto da entrada)',
  'dartling-gunner': 'segue o cursor/ponto: deixe apontado pro começo da pista',
  'monkey-sub': 'Primeiro (com Submergir, fica sem mira e só tira Camo)',
  'beast-handler': 'Primeiro; o pássaro/dinossauro grande em Forte quando vierem MOABs',
};
function sugerirMira(t: TorreSim): string | undefined {
  if (t.tipo === 'heroi') return t.id === 'etienne' ? 'Etienne: Zona (padrão) cobre a pista inteira; no CHIMPS deixe em Zona' : 'Primeiro; Forte quando vierem MOABs';
  if (MIRA_FIXA[t.id]) return MIRA_FIXA[t.id];
  const m = macacoPorId(t.id);
  if (!m) return undefined;
  const comprados = [0, 1, 2].flatMap((i) => m.caminhos[i].upgrades.slice(0, t.cp[i]));
  const moab = comprados.some((u) => /moab|zomg|bfb|forte|strong/i.test(`${u.efeito ?? ''} ${u.descricao_jogo ?? ''} ${u.nome.pt}`));
  if (t.id === 'sniper-monkey') return moab ? 'Forte (o dano grande dele é pra MOAB)' : 'Primeiro';
  return moab ? 'Forte (os upgrades dele são bons contra MOAB e Cerâmica)' : 'Primeiro (pega quem está perto de sair)';
}

/** Força estimada de uma montagem (pra diagnóstico): estouros/s e dano/s em MOAB, sem buff. */
export function forcaDeMontagem(id: string, cp: Crosspath, d: Desafio = desafioPadrao()): Forca {
  const m = macacoPorId(id);
  const ctx = contexto(d, null, null);
  return m && typeof ctx !== 'string' ? forcaMacaco(ctx, m, cp) : FORCA_ZERO;
}

/** Diagnóstico de uma rodada (pros testes): força de cada macaco (com buffs) e o pedaço da rodada que mais aperta. */
export function diagnosticoRodada(d: Desafio, areas: AreasMapa | null, e: Estrategia, rodada: number) {
  const ctx = contexto(d, areas, null);
  if (typeof ctx === 'string') return null;
  const info = infoRodadas(ctx).get(rodada);
  if (!info) return null;
  // a defesa do jeito que estava naquela rodada (montagem pelas compras até ela; o herói com o XP até ali)
  const naRodada = e.torres.filter((t) => t.desde <= rodada).map((t) => {
    const ult = e.acoes.filter((a) => a.torre === t.idx && a.rodada <= rodada && a.cpDepois).at(-1);
    return { ...t, cp: (ult?.cpDepois ?? t.cp) as Crosspath };
  });
  const xp = (r: number) => { let s = 0; for (let k = d.rodada_inicial; k < r; k++) s += xpHeroiRodada(k) * (REGRAS_XP.bonus_mapa[ctx.mapa.dificuldade] ?? 1); return s; };
  for (const t of naRodada) if (t.tipo === 'heroi') t.xp = xp(rodada) - xp(t.desde);
  const f = forcaDefesa(ctx, naRodada);
  const pior = info.janelas.reduce<Janela | null>((a, w) => (!a || folgaJanela(w, f) < folgaJanela(a, f) ? w : a), null);
  return {
    folga: folgaForca(ctx, f, info), total: f, janela: pior, arvore: Math.min(Infinity, ...info.arvores.map((a) => folgaArvore(a, f))), precisa: info.precisa, tempo: info.tempo,
    torres: naRodada.map((t) => ({ id: t.id, cp: t.cp.join('-'), nivel: t.tipo === 'heroi' ? nivelDaTorre(ctx, t) : undefined, forca: forcaTorre(ctx, t, naRodada), buffs: buffsRecebidos(naRodada, t, (x) => nivelDaTorre(ctx, x)).map(textoBuff) })),
  };
}

/** Segue uma estratégia da comunidade (que já venceu no jogo) e mostra o que a conta do site acha dela. */
export function testarEstrategiaComunidade(est: EstrategiaComunidade, areas: AreasMapa | null): { d: Desafio; r: Resultado } {
  const d = { ...desafioParaModo({ ...desafioPadrao(), mapa: est.mapa }, est.modo), herois: [] as string[] };
  const ctx = contexto(d, areas, null);
  const base: Resultado = { estrategias: [], xpConta: 0, testadas: 1, avisos: [], mkAtivos: [], mkNoCalculo: [] };
  if (typeof ctx === 'string') return { d, r: { ...base, erro: ctx } };
  const e = simular(ctx, { id: est.id, nome: est.nome, descricao: `Guia de ${est.autor}. No jogo: ${est.resultado_no_jogo}.`, foco: null, heroi: null, passos: est.passos }, infoRodadas(ctx));
  for (const t of e.torres) t.mira ??= sugerirMira(t);
  const vermelhas = e.rodadas.filter((x) => x.status === 'vermelho').map((x) => x.rodada);
  const avisos = [
    `Esta estratégia VENCEU no jogo (${est.autor}, ${est.versao_jogo}). Cada rodada vermelha aqui é um lugar onde a conta do site está pessimista demais: ${vermelhas.length ? `rodadas ${vermelhas.join(', ')}` : 'nenhuma, a conta concorda com o jogo'}.`,
    ...(e.atrasos ?? []).map((a) => `💰 ${a}.`),
    `Fonte: ${est.fonte}`,
  ];
  return { d, r: { ...base, estrategias: [e], avisos } };
}

/* ======================= Gerar e ordenar ======================= */
/** Pontuação da estratégia (quanto menor, melhor); null quando o desafio não tem pontuação que dê pra calcular. */
export function valorPontuacao(p: Pontuacao | undefined, e: Estrategia): number | null {
  if (p === 'menos_dinheiro') return e.gastoTotal;
  if (p === 'menos_niveis') return e.niveis;
  return null;
}
export const fmtPontuacao = (p: Pontuacao | undefined, v: number) => (p === 'menos_dinheiro' ? fmtDinheiro(v) : `${v.toLocaleString('pt-BR')} ${v === 1 ? 'nível' : 'níveis'}`);

/** areas = data/areas/<id>.json do mapa (null se o mapa ainda não tem as áreas do jogo). */
export function gerarEstrategias(d0: Desafio, areas: AreasMapa | null = null, chefes: ArquivoChefes | null = null, op: OpcoesGerar = {}): Resultado {
  // partida em andamento: o plano começa na rodada em que você está, com o dinheiro e as vidas de agora
  const a = d0.em_andamento?.ativo ? d0.em_andamento : null;
  const d: Desafio = a ? { ...d0, rodada_inicial: Math.max(d0.rodada_inicial, a.rodada), dinheiro_inicial: a.dinheiro, vidas: a.vidas } : d0;
  const ctx = contexto(d, areas, chefes);
  const mkAtivos = pontosMKAtivos(d);
  const base: Resultado = { estrategias: [], xpConta: 0, testadas: 0, avisos: [], mkAtivos, mkNoCalculo: MK.filter((p) => p.simulador && mkAtivos.includes(p.id)).map((p) => p.id) };
  if (typeof ctx === 'string') return { ...base, erro: ctx };
  const liberados = macacosLiberados(ctx);
  if (!liberados.length) return { ...base, erro: 'Nenhum macaco liberado pode ser usado (confira a lista, o modo e se o mapa tem água).' };

  const rodadas = infoRodadas(ctx);
  const modo = modoEfetivo(d);
  // partida em andamento com dois macacos iguais com tier 5 no mesmo caminho: o jogo não deixa, deve ser erro de digitação
  const repetidos = a ? [...new Set(a.torres.filter((x) => x.tipo !== 'heroi').flatMap((x, k, l) => [0, 1, 2]
    .filter((i) => x.cp[i] === 5 && l.some((y, j) => j !== k && y.id === x.id && y.tipo !== 'heroi' && y.cp[i] === 5))
    .map(() => macacoPorId(x.id)?.nome.pt ?? x.id)))] : [];
  const avisos: string[] = [];
  if (repetidos.length) avisos.push(`Partida em andamento: ${repetidos.join(', ')} aparece com tier 5 no mesmo caminho em dois macacos. O jogo só deixa um tier 5 por caminho de cada macaco: confira o crosspath que você digitou.`);
  if (modo.nota) avisos.push(modo.nota);
  if (d.origem) avisos.push(`Regras puxadas do jogo: ${d.origem}.`);
  const mb = modoBase(d);
  if (mb) avisos.push(`Baseado no modo ${mb.nome_pt ?? mb.nome}: ${[mb.sem_renda && 'não ganha dinheiro nenhum (só o inicial)', mb.metade && 'ganha metade do dinheiro', mb.moab_pct && `MOABs com ${mb.moab_pct}% de vida`, mb.id === 'abr' && 'rodadas alternativas (ABR)', mb.id === 'impoppable' && 'preços do Inestourável', mb.id === 'reverse' && 'os balões entram pelo outro lado (a conta é a mesma)', mb.categorias && `só ${mb.categorias.join(', ')}`, mb.chimps && 'regras do CHIMPS'].filter(Boolean).join('; ') || 'mesmas regras do Padrão'}.`);
  if (ctx.pos) avisos.push(`Posições com as áreas e o tamanho de cada macaco tirados dos arquivos do jogo. Um vermelho leva ${fmtS(ctx.tempo)} pra atravessar a pista nessa dificuldade.`);
  if (ctx.calib > 1) avisos.push(`Ajuste das suas partidas ligado: a força de toda estratégia foi dividida por ${fmtX2(ctx.calib)} (a conta dava esse tanto nas rodadas em que vazou no seu jogo).`);
  if (ctx.pos) avisos.push('O lugar conta na força: um macaco que pega menos pista no alcance do que pegaria no melhor lugar do mapa perde até metade da força (a outra metade fica, porque com fila de balões ele atira enquanto a fila passa). Macaco que alcança o mapa todo não perde nada.');
  else if (!ctx.mapa.caminho) avisos.push(`O mapa ${ctx.mapa.nome.pt} ainda não tem caminho traçado: as posições são só uma orientação (perto da pista).`);
  else avisos.push(`O mapa ${ctx.mapa.nome.pt} ainda não tem as áreas do jogo: as casas sugeridas só fogem da pista (não sabem de árvore, pedra ou água).`);
  const semMedida = !(ctx.pos && areas?.caminho_confiavel !== false) && !tempoWiki(ctx.mapa);
  if (semMedida) avisos.push(`Não tenho o tempo de travessia desse mapa: usei ${TEMPO_PADRAO_S} s (antes da velocidade da dificuldade).`);
  if (ctx.pos && areas?.caminho_confiavel === false) avisos.push('O caminho dos balões desse mapa veio incompleto dos arquivos do jogo: as posições usam a área da pista e o tempo de travessia vem do wiki.');
  if (ctx.chefe) {
    const ch = ctx.chefe;
    const tiers = Array.from({ length: ch.n }, (_, i) => rodadas.get(40 + 20 * i)?.chefe).filter((x): x is InfoChefe => !!x);
    avisos.push(`${ch.c.nome.pt}${ch.elite ? ' Elite' : ''}${ch.jogadores > 1 ? ` com ${ch.jogadores} jogadores (+${(ch.jogadores - 1) * 20}% de vida)` : ''}: ${tiers.map((t) => `tier ${t.tier} na rodada ${t.de} precisa perder ${Math.round(t.vida).toLocaleString('pt-BR')} de vida em ${fmtS(t.tempo)}`).join('; ')}. O tempo é o menor entre ele atravessar a pista e as 20 rodadas que o jogo dá.`);
    if (ch.vidaMult !== 1 || ch.velMult !== 1) avisos.push(`Regras deste evento: chefão com ${Math.round(ch.vidaMult * 100)}% de vida e ${Math.round(ch.velMult * 100)}% de velocidade (já na conta).`);
    avisos.push('Na conta do chefão entram: vida, armadura/escudo das caveiras, a cura do Lych e os balões e lacaios que ele solta. Só o dano em MOAB conta contra ele. Rodada de cada tier pelo wiki (não está nos arquivos).');
    const t = ch.tiers[0];
    const fora = [...new Set([...t.passivos.filter((x) => !/imunidades do BAD/.test(x)), ...t.habilidades.flatMap((h) => h.textos).filter((x) => !/^solta|se cura|lápide/.test(x)), ...t.caveiras.flatMap((c) => c.textos).filter((x) => /atordoa|imune a uma categoria|rouba|destrói|reflete|invulnerável$/.test(x))])].slice(0, 5);
    if (fora.length) avisos.push(`Fora da conta (o jogo faz, o simulador não): ${fora.join('; ')}.`);
    if (t.nao_estouram.length) avisos.push(`${ch.c.nome.pt} não leva dano de ${t.nao_estouram.join(', ')}: a estratégia garante alguém que estoura ${t.exige.filter((x) => x !== 'moab').map((x) => NOME_REQ[x] ?? x).join(' e ') || 'MOAB'}.`);
  }
  const md = d.modificadores;
  if (d.max_macacos) avisos.push(`Máximo de ${d.max_macacos} macacos no mapa (contando o herói): o plano nunca passa disso.`);
  if (md.todos_camo) avisos.push('Todos são camuflados: a estratégia precisa de quem vê Camo em todas as rodadas.');
  if (md.todos_regen || (md.regeneracao_pct ?? 100) !== 100) avisos.push(`Regeneradores${md.regeneracao_pct && md.regeneracao_pct !== 100 ? ` (regeneração ${md.regeneracao_pct}%)` : ''}: a conta soma as camadas que cada um recupera (1 a cada 3 s × o modificador) enquanto a defesa estoura ele sozinho. Numa fila grande, os que escapam e regeneram não entram: deixe mais folga.`);
  if ((md.velocidade_moab_pct ?? 100) !== 100) avisos.push(`MOABs a ${md.velocidade_moab_pct}% da velocidade: o tempo pra derrubar cada MOAB mudou na conta.`);
  if (md.nenhuma_vida_perdida) avisos.push('Nenhuma vida perdida: qualquer balão que passar perde o desafio. Rodada amarela aqui é perigosa: reforce antes.');
  const guardadas = [
    (md.recarga_habilidade_pct ?? 100) !== 100 && `recarga de habilidade ${md.recarga_habilidade_pct}%`,
    md.custo_remover_pct === null && 'remover obstáculo desabilitado',
    md.sem_continuar && 'sem continuações',
    md.sem_recompensa_100 && 'sem recompensa na rodada 100',
    md.via_rapida === false && 'via rápida desabilitada',
    md.limite_excelencia && `limite de excelência ${md.limite_excelencia}`,
    d.reliquias?.trim() && `relíquias (${d.reliquias.trim()})`,
  ].filter(Boolean);
  if (guardadas.length) avisos.push(`Regras guardadas, mas que não mudam a conta: ${guardadas.join(', ')}.`);
  if (ctx.objetivo === 'menos_dinheiro') avisos.push(`Pontuação "menos dinheiro": as estratégias gastam o mínimo, mirando ${fmtX2(FOLGA_PONTUACAO)} de força em vez de ${fmtX2(FOLGA_FORCA)}. A primeira da lista é a que gasta menos sem rodada vermelha.`);
  if (ctx.objetivo === 'menos_niveis') avisos.push(`Pontuação "menos níveis": cada upgrade conta 1 nível e colocar macaco não conta. As estratégias preferem mais macacos sem upgrade${d.max_macacos ? ` (até o máximo de ${d.max_macacos})` : ''}.`);
  if (ctx.objetivo === 'menos_tempo') avisos.push('Pontuação "menos tempo": o site não calcula tempo de partida. Use a estratégia com mais folga e acelere o jogo.');
  if (d.rodada_final >= FREEPLAY_DESDE) avisos.push(`Rodadas ${FREEPLAY_DESDE}+: contei as regras de Freeplay (Supercerâmica, MOABs com mais vida e balões mais rápidos). Mesmo assim é a parte mais difícil: deixe folga.`);
  const herois = d.herois.map(heroiPorId).filter((h): h is Heroi => !!h && !(h.onde_coloca === 'agua' && ctx.agua === false));
  const usaAgua = liberados.some((m) => m.onde_coloca === 'agua') || herois.some((h) => h.onde_coloca === 'agua');
  if (usaAgua && ctx.agua === null) avisos.push('Não sei se esse mapa tem água: macacos de água podem não caber.');
  if (usaAgua && ctx.mapa.agua_nota) avisos.push(`Água neste mapa: ${ctx.mapa.agua_nota}`);
  if (ctx.agua === false) {
    for (const h of d.herois.map(heroiPorId)) if (h?.onde_coloca === 'agua') avisos.push(`O ${h.nome.pt} fica de fora: ele só vai na água e este mapa não tem água pra macaco.`);
  }

  // variantes: equilibrada, foco em cada um dos melhores atacantes, e com herói
  const atacantes = liberados
    .map((m) => { const f = forcaMacaco(ctx, m, [0, 0, 0]); return { m, valor: (f.normal + f.moab) / m.preco[ctx.dif] }; })
    .filter((x) => x.valor > 0)
    .sort((a, b) => b.valor - a.valor);
  const variantes: Variante[] = [{ id: 'equilibrada', nome: 'Equilibrada', descricao: 'Usa o macaco que der mais força pelo preço em cada momento.', foco: null, heroi: null }];
  // as favoritas do dono (montagens + herói favorito)
  const favs = (d.montagens_favoritas ?? []).filter((f) => liberados.some((m) => m.id === f.id) && f.cp.every((t, i) => t <= (d.macacos[f.id]?.tier_max[i] ?? 5)));
  const heroiFav = (d.herois_favoritos ?? []).find((id) => herois.some((h) => h.id === id)) ?? null;
  if (favs.length) variantes.push({ id: 'favoritas', nome: `Suas favoritas (${favs.map((f) => `${macacoPorId(f.id)!.nome.pt} ${f.cp.join('-')}`).join(', ')}${heroiFav ? ` + ${heroiPorId(heroiFav)!.nome.pt}` : ''})`, descricao: 'Começa com as montagens que você mais usa e completa com o melhor pelo preço.', foco: null, heroi: heroiFav, favoritas: favs });
  // o que o Bloons Wiki recomenda pra este mapa (uma montagem por macaco, a mais alta; montagem 0-0-0 = só "o macaco", fica de fora)
  const rec = RECOMENDADOS_WIKI.mapas[d.mapa];
  if (rec) {
    const porId = new Map<string, Crosspath>();
    for (const x of rec.montagens) {
      const cp = x.cp as Crosspath;
      if (!cp.some((t) => t > 0) || !crosspathValido(cp) || !liberados.some((m) => m.id === x.id) || cp.some((t, i) => t > (d.macacos[x.id]?.tier_max[i] ?? 5))) continue;
      const ja = porId.get(x.id);
      if (!ja || cp.reduce((a, b) => a + b, 0) > ja.reduce((a, b) => a + b, 0)) porId.set(x.id, cp);
    }
    const mont = [...porId].slice(0, 4).map(([id, cp]) => ({ id, cp }));
    const h = rec.herois.find((id) => herois.some((x) => x.id === id)) ?? null;
    if (mont.length) variantes.push({
      id: 'wiki', nome: `Recomendada pelo Bloons Wiki (${mont.map((f) => `${macacoPorId(f.id)!.nome.pt} ${f.cp.join('-')}`).join(', ')}${h ? ` + ${heroiPorId(h)!.nome.pt}` : ''})`,
      descricao: `Os macacos e o herói que a página do mapa no Bloons Wiki recomenda (${rec.pagina}). Completa com o melhor pelo preço.`,
      foco: null, heroi: h, favoritas: mont, origemFavoritas: 'Recomendado pelo Bloons Wiki',
    });
  }
  // duplas dos 3 melhores atacantes (é assim que muita estratégia de CHIMPS funciona: dois macacos fazem a força)
  const top = atacantes.slice(0, 3).map((x) => x.m);
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) variantes.push({ id: `dupla-${top[i].id}-${top[j].id}`, nome: `Foco em ${top[i].nome.pt} + ${top[j].nome.pt}`, descricao: `A força vem do ${top[i].nome.pt} e do ${top[j].nome.pt}; os outros entram pra detectar/estourar o que falta.`, foco: `${top[i].id}+${top[j].id}`, heroi: null });
  for (const { m } of atacantes.slice(0, 4)) variantes.push({ id: 'foco-' + m.id, nome: 'Foco em ' + m.nome.pt, descricao: `A força vem do ${m.nome.pt}; os outros macacos entram pra detectar/estourar o que falta ou quando ele já está no máximo.`, foco: m.id, heroi: null });
  const heroisBons = herois
    .map((h) => { const f = forcaHeroi(ctx, h); return { h, valor: (f.normal + f.moab) / h.preco[ctx.dif] }; })
    .sort((a, b) => b.valor - a.valor).slice(0, 3);
  // herói favorito do dono (ex.: Etienne) entra sempre, mesmo se não estiver entre os 3 que mais rendem no nível 1
  for (const id of d.herois_favoritos ?? []) {
    const h = herois.find((x) => x.id === id);
    if (h && !heroisBons.some((x) => x.h.id === id)) heroisBons.push({ h, valor: 0 });
  }
  for (const { h } of heroisBons) {
    variantes.push({ id: 'heroi-' + h.id, nome: 'Equilibrada + ' + h.nome.pt, descricao: `Coloca o herói ${h.nome.pt} assim que der e completa com o melhor macaco pelo preço.`, foco: null, heroi: h.id });
    if (atacantes[0]) variantes.push({ id: `heroi-${h.id}-foco-${atacantes[0].m.id}`, nome: `${h.nome.pt} + ${atacantes[0].m.nome.pt}`, descricao: `Herói ${h.nome.pt} e força vinda do ${atacantes[0].m.nome.pt}.`, foco: atacantes[0].m.id, heroi: h.id });
  }

  const simularComMira = (v: Variante) => {
    const e = simular(ctx, v, rodadas);
    for (const t of e.torres) {
      t.mira = sugerirMira(t);
      const ac = e.acoes.find((x) => x.torre === t.idx && (x.tipo === 'colocar' || x.tipo === 'heroi'));
      if (ac && t.mira) ac.motivo += ` 🎯 Mira: ${t.mira}`;
    }
    return e;
  };
  const semComprar: Variante = { id: 'so-o-que-tem', nome: 'Só com o que você já tem', descricao: 'Sem comprar mais nada daqui pra frente.', foco: null, heroi: null, semComprar: true };
  if (op.parte) {
    // só uma parte das variantes (Web Worker): devolve cru, quem chamou junta tudo com `prontas`
    const [k, n] = op.parte;
    const parte = variantes.map((v, i) => ({ v, i })).filter(({ i }) => i % n === k).map(({ v, i }) => ({ i, e: simularComMira(v) }));
    return { ...base, avisos, parte, testadas: variantes.length, soComOQueTem: a && k === 0 ? simular(ctx, semComprar, rodadas) : undefined };
  }
  const todas = op.prontas ? [...op.prontas].sort((x, y) => x.i - y.i).map((x) => x.e) : variantes.map(simularComMira);
  // partida em andamento: também mostra o que acontece se você não comprar mais nada
  const soComOQueTem = a ? op.soComOQueTem ?? (op.prontas ? undefined : simular(ctx, semComprar, rodadas)) : undefined;
  // ordem: menos rodadas vermelhas; entre as que têm vermelhas, a que chega mais perto (mais força nelas); depois menos amarelas e a mais simples
  const perto = (e: Estrategia) => e.rodadas.filter((x) => x.status === 'vermelho').reduce((s, x) => s + Math.min(1, Number.isFinite(x.forca) ? x.forca : 1), 0);
  const pontos = (e: Estrategia) => valorPontuacao(ctx.objetivo, e) ?? 0;
  todas.sort((a, b) => a.vermelhas - b.vermelhas || perto(b) - perto(a) || pontos(a) - pontos(b) || a.amarelas - b.amarelas || a.tiposDiferentes - b.tiposDiferentes || a.acoes.length - b.acoes.length || a.gastoTotal - b.gastoTotal);
  const vistas = new Set<string>();
  const unicas = todas.filter((e) => {
    const chave = e.acoes.map((a) => `${a.rodada}${a.tipo}${a.id}${a.caminho ?? ''}`).join('|');
    if (vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  });

  // macaco que fica maior com o upgrade (ex.: Super Macaco 4-x-x = Templo do Sol): avisa pra deixar espaço
  for (const e of unicas.slice(0, 3)) for (const t of e.torres) {
    const m = t.tipo === 'macaco' ? macacoPorId(t.id) : null;
    const maior = m?.tamanho_upgrades?.find((u) => u.versao === `${m.id.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('')}-${t.cp.join('')}`);
    if (m && maior) avisos.push(`${e.nome}: o ${m.nome.pt} #${t.idx} chega em ${t.cp.join('-')} e passa a ocupar um ${textoTamanho(maior.tamanho)} (arquivos do jogo). Deixe espaço em volta dele.`);
  }

  let xp = 0;
  for (const r of rodadasDe(d)) if (r.rodada >= d.rodada_inicial && r.rodada <= d.rodada_final) xp += r.xp;
  xp = Math.round(xp * (REGRAS_XP.bonus_mapa[ctx.mapa.dificuldade] ?? 1));
  if (a) avisos.unshift(`Partida em andamento: o plano começa na rodada ${d.rodada_inicial} com ${fmtDinheiro(d.dinheiro_inicial)} e os ${a.torres.length} macacos que você já pôs (sem cobrar por eles).${a.torres.some((t) => !t.pos) ? ' Quem está sem lugar marcado foi posto pelo site no melhor lugar livre: a Vila só ajuda quem está no raio dela.' : ''}`);
  return { ...base, estrategias: unicas.slice(0, 3), xpConta: xp, testadas: variantes.length, avisos, soComOQueTem };
}

