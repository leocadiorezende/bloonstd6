// Eventos do jogo direto da Ninja Kiwi (Open Data API, https://data.ninjakiwi.com): desafio diário, desafio avançado,
// chefão, odisseia, corrida e Território Contestado. As regras vêm prontas do jogo, sem print e sem IA.
// A API deixa o site (leocadiorezende.github.io) e o localhost lerem direto do navegador.
import { HEROIS, MACACOS, MAPAS } from '../dados';
import { aplicarLeitura, type LeituraPrint } from './lerPrint';
import { fimDoEventoChefe, type Desafio } from './simulador';
import { donoTemDinheiroDobrado } from './preferencias';

export const API_NK = 'https://data.ninjakiwi.com/btd6';
const GUARDA = 'btd6:nk-cache';
const BOA = 'btd6:nk-ultima-boa'; // última busca que veio inteira (fica entre visitas)
/** Cópia que vai junto no site (public/eventos-nk.json, feita no publicar): funciona mesmo se o navegador não alcança a Ninja Kiwi. */
async function copiaDoSite(): Promise<EventosNK | null> {
  try {
    if (typeof window === 'undefined') return null;
    const r = await fetch(`${import.meta.env.BASE_URL}eventos-nk.json`, { cache: 'no-cache' });
    return r.ok ? ((await r.json()) as EventosNK) : null;
  } catch { return null; }
}
const VALIDADE_MS = 10 * 60 * 1000; // 10 minutos: abrir a tela de novo não pede tudo outra vez

/** Regras de um jogo (desafio, ilha da odisseia, chefão, corrida): mesmo formato em todos. */
export interface JogoNK {
  name: string; id?: string; map: string; mapURL?: string; mode: string; difficulty: string;
  disableDoubleCash: boolean; disableInstas: boolean; disableMK: boolean; disablePowers: boolean; disableSelling: boolean;
  startingCash: number; abilityCooldownReductionMultiplier: number; leastCashUsed: number; leastTiersUsed: number; noContinues: boolean;
  removeableCostMultiplier: number; roundSets: string[]; lives: number; maxLives: number; startRound: number; endRound: number; maxTowers: number; maxParagons: number;
  _bloonModifiers: { speedMultiplier: number; moabSpeedMultiplier: number; bossSpeedMultiplier: number; regrowRateMultiplier: number; healthMultipliers: { bloons: number; moabs: number; boss: number }; allCamo: boolean; allRegen: boolean };
  _towers?: TorreNK[];
  plays?: number; wins?: number;
}
export interface TorreNK { tower: string; max: number; path1NumBlockedTiers: number; path2NumBlockedTiers: number; path3NumBlockedTiers: number; isHero: boolean }

export interface DiarioNK { tipo: 'Standard' | 'Advanced' | 'coop'; nome: string; id: string; criado: number; ate: number; jogo: JogoNK | null }
export interface ChefeNK { id: string; nome: string; chefe: string; imagem: string; inicio: number; fim: number; pontuacao: string; pontuacaoElite: string; normal: JogoNK | null; elite: JogoNK | null }
export interface OdisseiaNK {
  id: string; nome: string; descricao: string; inicio: number; fim: number;
  dificuldades: Partial<Record<'easy' | 'medium' | 'hard', { extrema: boolean; assentos: number; noBarco: number; vidas: number; torres: TorreNK[]; padrao: { name: string; quantity: number }[]; ilhas: JogoNK[] }>>;
}
export interface CorridaNK { id: string; nome: string; inicio: number; fim: number; jogo: JogoNK | null }
export interface TerritorioNK { id: string; inicio: number; fim: number }
export interface EventosNK { buscado: number; diarios: DiarioNK[]; chefes: ChefeNK[]; odisseias: OdisseiaNK[]; corridas: CorridaNK[]; territorios: TerritorioNK[]; falhas: string[]; /** partes que vieram da última cópia boa (a Ninja Kiwi não respondeu agora) */ daCopia?: { partes: string[]; de: number } }

/* ---------- nomes do jogo → ids do site ---------- */
const nz = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const ID_TORRE = new Map<string, string>([...MACACOS.map((m) => [nz(m.nome.en), m.id] as const), ...HEROIS.map((h) => [nz(h.nome.en), h.id] as const)]);
const ID_MAPA = new Map(MAPAS.map((m) => [nz(m.nome.en), m.id] as const));
export const idTorreNK = (nome: string) => ID_TORRE.get(nz(nome)) ?? null;
export const idMapaNK = (nome: string) => ID_MAPA.get(nz(nome)) ?? null;
/** Modo do jogo → modo do site em que o desafio é baseado (null = Padrão). */
const MODO_NK: Record<string, string> = {
  deflation: 'deflation', primaryonly: 'primary-only', militaryonly: 'military-only', reverse: 'reverse', magiconly: 'magic-only', magicmonkeysonly: 'magic-only',
  doublemoabhealth: 'double-hp-moabs', halfcash: 'half-cash', alternatebloonsrounds: 'abr', impoppable: 'impoppable', clicks: 'chimps', apopalypse: 'apopalypse',
};
export const modoNK = (modo: string) => MODO_NK[nz(modo)] ?? null;
const DIF_NK: Record<string, Desafio['dificuldade']> = { easy: 'easy', medium: 'medium', hard: 'hard', impoppable: 'impoppable' };
export const NOME_MODO_NK: Record<string, string> = {
  standard: 'Padrão', deflation: 'Esvaziamento', primaryonly: 'Só Primários', militaryonly: 'Só Militares', reverse: 'Reverso', magiconly: 'Apenas Mágicos', magicmonkeysonly: 'Apenas Mágicos',
  doublemoabhealth: 'MOABs de Vida em Dobro', halfcash: 'Metade do Dinheiro', alternatebloonsrounds: 'Rodadas Alternativas', impoppable: 'Inestourável', clicks: 'CHIMPS', apopalypse: 'Estouralipse',
};
export const NOME_DIF_NK: Record<string, string> = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil', impoppable: 'Inestourável' };
export const nomeModoNK = (j: JogoNK) => `${NOME_DIF_NK[nz(j.difficulty)] ?? j.difficulty} · ${NOME_MODO_NK[nz(j.mode)] ?? j.mode}`;
export const nomeMapaNK = (j: JogoNK) => MAPAS.find((m) => m.id === idMapaNK(j.map))?.nome.pt ?? j.map;
const PONTUACAO_NK: Record<string, Desafio['pontuacao']> = { leastcash: 'menos_dinheiro', leasttiers: 'menos_niveis', gametime: 'menos_tempo' };
export const NOME_PONTUACAO_NK: Record<string, string> = { leastcash: 'menos dinheiro', leasttiers: 'menos níveis', gametime: 'menos tempo' };

/* ---------- buscar ---------- */
// A API às vezes fica sem responder (em testes, 1 a cada 4 pedidos travava 30 s): cada tentativa espera até 8 s e tenta 3 vezes.
async function pegar<T>(url: string, tentativas = 3): Promise<T> {
  let erro: unknown;
  for (let k = 0; k < tentativas; k++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (!r.ok) throw new Error(`código ${r.status}`);
      const j = (await r.json()) as { success: boolean; error: string | null; body: T };
      if (!j.success) throw new Error(j.error ?? 'sem dados');
      return j.body;
    } catch (e) {
      erro = e;
      if (k + 1 < tentativas) await new Promise((ok) => setTimeout(ok, 600 * (k + 1)));
    } finally { clearTimeout(t); }
  }
  throw erro;
}
const talvez = async <T>(url: string): Promise<T | null> => { try { return await pegar<T>(url); } catch { return null; } };
const DIA_MS = 24 * 3600 * 1000;

/** Busca tudo que está valendo agora (e o próximo de cada, quando a API já mostra). `forcar` = ignora a cópia guardada. */
let buscando: Promise<EventosNK> | null = null;
export function buscarEventos(forcar = false): Promise<EventosNK> {
  // duas telas pedindo ao mesmo tempo (aviso do topo e "Agora no jogo"): uma busca só
  if (buscando && !forcar) return buscando;
  const p = buscarEventos_(forcar).finally(() => { if (buscando === p) buscando = null; });
  buscando = p;
  return p;
}
async function buscarEventos_(forcar: boolean): Promise<EventosNK> {
  if (!forcar) {
    try {
      const g = JSON.parse(sessionStorage.getItem(GUARDA) || 'null') as EventosNK | null;
      if (g && Date.now() - g.buscado < VALIDADE_MS) return g;
    } catch { /* sem cópia */ }
  }
  const agora = Date.now();
  const falhas: string[] = [];
  const marca = (parte: string) => { if (!falhas.includes(parte)) falhas.push(parte); };
  const vale = (x: { start?: number; end?: number; inicio?: number; fim?: number }) => (x.end ?? x.fim ?? 0) > agora; // ainda não acabou (valendo ou vai começar)
  const [diariosL, chefesL, odisseiasL, corridasL, ctL] = await Promise.all([
    talvez<{ name: string; id: string; createdAt: number; metadata: string }[]>(`${API_NK}/challenges/filter/daily`),
    talvez<{ id: string; name: string; bossType: string; bossTypeURL: string; start: number; end: number; normalScoringType: string; eliteScoringType: string; metadataStandard: string; metadataElite: string }[]>(`${API_NK}/bosses`),
    talvez<{ id: string; name: string; description: string; start: number; end: number; metadata_easy: string; metadata_medium: string; metadata_hard: string }[]>(`${API_NK}/odyssey`),
    talvez<{ id: string; name: string; start: number; end: number; metadata: string }[]>(`${API_NK}/races`),
    talvez<{ id: string; start: number; end: number }[]>(`${API_NK}/ct`),
  ]);
  if (!diariosL) marca('desafios diários');
  if (!chefesL) marca('chefão');
  if (!odisseiasL) marca('odisseia');
  if (!corridasL) marca('corrida');
  if (!ctL) marca('Território Contestado');

  // desafios: o mais novo de cada tipo (Diário, Avançado, Coop); cada um vale 1 dia
  const diarios: DiarioNK[] = [];
  // (o Coop fica de fora: a API não devolve as regras dele)
  for (const tipo of ['Standard', 'Advanced'] as const) {
    const x = (diariosL ?? []).filter((c) => c.name.toLowerCase().startsWith(tipo.toLowerCase())).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (x) {
      const jogo = await talvez<JogoNK>(x.metadata);
      if (!jogo) marca('desafios diários');
      diarios.push({ tipo, nome: x.name, id: x.id, criado: x.createdAt, ate: x.createdAt + DIA_MS, jogo });
    }
  }
  const chefes: ChefeNK[] = await Promise.all((chefesL ?? []).filter(vale).slice(0, 2).map(async (c) => {
    const [normal, elite] = await Promise.all([talvez<JogoNK>(c.metadataStandard), talvez<JogoNK>(c.metadataElite)]);
    if (!normal || !elite) marca('chefão');
    return { id: c.id, nome: c.name, chefe: c.bossType, imagem: c.bossTypeURL, inicio: c.start, fim: c.end, pontuacao: c.normalScoringType, pontuacaoElite: c.eliteScoringType, normal, elite };
  }));
  const odisseias: OdisseiaNK[] = await Promise.all((odisseiasL ?? []).filter(vale).slice(0, 2).map(async (o) => {
    const dificuldades: OdisseiaNK['dificuldades'] = {};
    await Promise.all((['easy', 'medium', 'hard'] as const).map(async (k) => {
      const m = await talvez<{ isExtreme: boolean; maxMonkeySeats: number; maxMonkeysOnBoat: number; startingHealth: number; _availableTowers: TorreNK[]; _defaultTowers: { name: string; quantity: number }[]; maps: string }>(o[`metadata_${k}`]);
      if (!m) { marca('odisseia'); return; }
      const ilhas = await talvez<JogoNK[]>(m.maps);
      if (!ilhas) marca('odisseia');
      dificuldades[k] = { extrema: m.isExtreme, assentos: m.maxMonkeySeats, noBarco: m.maxMonkeysOnBoat, vidas: m.startingHealth, torres: m._availableTowers ?? [], padrao: m._defaultTowers ?? [], ilhas: ilhas ?? [] };
    }));
    return { id: o.id, nome: o.name, descricao: o.description, inicio: o.start, fim: o.end, dificuldades };
  }));
  const corridas: CorridaNK[] = await Promise.all((corridasL ?? []).filter(vale).sort((a, b) => a.start - b.start).slice(0, 1).map(async (c) => {
    const jogo = await talvez<JogoNK>(c.metadata);
    if (!jogo) marca('corrida');
    return { id: c.id, nome: c.name, inicio: c.start, fim: c.end, jogo };
  }));
  const territorios: TerritorioNK[] = (ctL ?? []).filter(vale).sort((a, b) => a.start - b.start).slice(0, 1).map((c) => ({ id: c.id, inicio: c.start, fim: c.end }));
  let ev: EventosNK = { buscado: agora, diarios, chefes, odisseias, corridas, territorios, falhas };
  // o que não veio agora (ou veio sem os detalhes): usa a última cópia boa (deste navegador ou a que vai junto no site), a mais nova
  if (falhas.length) {
    try {
      let boa: EventosNK | null = null;
      try { boa = JSON.parse(localStorage.getItem(BOA) || 'null') as EventosNK | null; } catch { /* nada guardado */ }
      const doSite = await copiaDoSite();
      if (doSite && (!boa || doSite.buscado > boa.buscado)) boa = doSite;
      if (boa) {
        const usou: string[] = [];
        const ainda = <X extends { fim?: number; ate?: number }>(l: X[]) => l.filter((x) => (x.fim ?? x.ate ?? 0) > agora);
        if (falhas.includes('desafios diários')) {
          const validos = ainda(boa.diarios).filter((x) => x.jogo);
          if (validos.length) { ev.diarios = validos; usou.push('desafios diários'); }
        }
        if (falhas.includes('chefão')) {
          const validos = ainda(boa.chefes).filter((x) => x.normal && x.elite);
          if (validos.length) { ev.chefes = validos; usou.push('chefão'); }
        }
        if (falhas.includes('odisseia')) {
          const validos = ainda(boa.odisseias).filter((x) => Object.keys(x.dificuldades).length === 3 && Object.values(x.dificuldades).every((d) => d.ilhas.length > 0));
          if (validos.length) { ev.odisseias = validos; usou.push('odisseia'); }
        }
        if (falhas.includes('corrida')) {
          const validos = ainda(boa.corridas).filter((x) => x.jogo);
          if (validos.length) { ev.corridas = validos; usou.push('corrida'); }
        }
        if (falhas.includes('Território Contestado') && ainda(boa.territorios).length) { ev.territorios = ainda(boa.territorios); usou.push('Território Contestado'); }
        if (usou.length) ev = { ...ev, falhas: falhas.filter((f) => !usou.includes(f)), daCopia: { partes: usou, de: boa.buscado } };
      }
    } catch { /* sem cópia boa */ }
  }
  // só guarda (e vira "cópia boa") quando veio tudo, inclusive os detalhes: falha não fica guardada
  if (!falhas.length) {
    try { sessionStorage.setItem(GUARDA, JSON.stringify(ev)); localStorage.setItem(BOA, JSON.stringify(ev)); } catch { /* cheio */ }
  }
  return ev;
}

/* ---------- regras do jogo → formulário do site ---------- */
/** Lista de macacos e heróis do jogo no formato da leitura do print. */
function macacosDe(torres: TorreNK[]): Pick<LeituraPrint, 'macacos' | 'herois'> {
  const mac = torres.filter((t) => !t.isHero && t.max !== 0).map((t) => ({ id: idTorreNK(t.tower), tier_max: [5 - t.path1NumBlockedTiers, 5 - t.path2NumBlockedTiers, 5 - t.path3NumBlockedTiers], limite: t.max < 0 ? null : t.max }))
    .filter((x): x is { id: string; tier_max: number[]; limite: number | null } => !!x.id && MACACOS.some((m) => m.id === x.id));
  const qualquer = torres.some((t) => t.tower === 'ChosenPrimaryHero' && t.max !== 0);
  const herois = torres.filter((t) => t.isHero && t.max !== 0 && t.tower !== 'ChosenPrimaryHero').map((t) => idTorreNK(t.tower)).filter((x): x is string => !!x && HEROIS.some((h) => h.id === x));
  return { macacos: mac, herois: qualquer || herois.length === HEROIS.length ? 'todos' : herois.length ? herois : 'nenhum' };
}

/** Monta o desafio do site com as regras de um jogo da Ninja Kiwi. `torres` = lista do barco (odisseia), quando o jogo não traz a dele. */
export function desafioDoJogo(d0: Desafio, j: JogoNK, opcoes: { tipo?: 'dia' | 'chefe'; origem: string; torres?: TorreNK[]; chefe?: { id: string; elite: boolean }; semDinheiroDobrado?: boolean }): { d: Desafio; mudou: string[] } {
  const b = j._bloonModifiers;
  // Dinheiro Dobrado (dados-regras-modos.json, wiki): dobra o dinheiro inicial; desligado no CHIMPS, corridas, chefão ranqueado
  // e nos desafios com "Sem Dinheiro Dobrado". A tela do jogo mostra o valor sem dobrar.
  const semDobro = j.disableDoubleCash || !!opcoes.semDinheiroDobrado || modoNK(j.mode) === 'chimps';
  // a preferência é do dono: o evento só pode proibir o uso, não apagar o que ele tem
  const dono = donoTemDinheiroDobrado(true);
  const dobra = dono && !semDobro;
  const pct = (x: number | undefined) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 100) : null);
  const pont = j.leastCashUsed >= 0 ? 'menos_dinheiro' : j.leastTiersUsed >= 0 ? 'menos_niveis' : undefined;
  const leitura: LeituraPrint = {
    tipo: opcoes.tipo ?? 'dia',
    modo_base: modoNK(j.mode),
    mapa: idMapaNK(j.map),
    dificuldade: DIF_NK[nz(j.difficulty)] ?? null,
    max_macacos: j.maxTowers > 0 && j.maxTowers < 9999 ? j.maxTowers : null,
    dinheiro_inicial: j.startingCash * (dobra ? 2 : 1),
    vidas: j.lives,
    rodada_inicial: j.startRound,
    rodada_final: j.endRound,
    ...macacosDe(j._towers?.length ? j._towers : opcoes.torres ?? []),
    modificadores: {
      velocidade_baloes_pct: pct(b?.speedMultiplier), velocidade_moab_pct: pct(b?.moabSpeedMultiplier), regeneracao_pct: pct(b?.regrowRateMultiplier),
      vida_baloes_pct: pct(b?.healthMultipliers?.bloons), vida_moab_pct: pct(b?.healthMultipliers?.moabs), recarga_habilidade_pct: pct(j.abilityCooldownReductionMultiplier),
      custo_remover_pct: j.removeableCostMultiplier < 0 ? 'desabilitado' : pct(j.removeableCostMultiplier),
    },
    regras: {
      conhecimento_simio: !j.disableMK, poderes: !j.disablePowers, vender: !j.disableSelling, continuar: !j.noContinues,
      dinheiro_dobrado: !semDobro,
      todos_camo: !!b?.allCamo, todos_regen: !!b?.allRegen,
      nenhuma_vida_perdida: j.lives === 1 && j.maxLives === 1,
      limite_excelencia: null, // a Open Data API não manda o grau máximo; não herda o de outro desafio
    },
    pontuacao: pont ?? 'nenhuma', recorde: null, reliquias: '',
  };
  const { d, mudou } = aplicarLeitura(d0, leitura);
  d.origem = opcoes.origem;
  if (dobra) mudou.push(`Dinheiro Dobrado: a tela do jogo mostra $${j.startingCash.toLocaleString('pt-BR')}, com o seu Dinheiro Dobrado você começa com $${(j.startingCash * 2).toLocaleString('pt-BR')}`);
  if (opcoes.tipo === 'chefe' && opcoes.chefe) {
    // tiers pelo número de rodadas (o evento dá 20 rodadas por tier depois da 40)
    const tiers = Math.min(5, Math.max(1, Math.floor((j.endRound - 59) / 20) + 1));
    const vida_pct = pct(b?.healthMultipliers?.boss) ?? 100, vel_pct = pct(b?.bossSpeedMultiplier) ?? 100;
    d.chefe = { id: opcoes.chefe.id, elite: opcoes.chefe.elite, tiers, jogadores: d.chefe?.jogadores ?? 1, vida_pct, vel_pct };
    d.rodada_final = Math.min(j.endRound, fimDoEventoChefe(tiers));
    if (vida_pct !== 100) mudou.push(`Vida do chefão: ${vida_pct}%`);
    if (b?.bossSpeedMultiplier && b.bossSpeedMultiplier !== 1) mudou.push(`Velocidade do chefão: ${pct(b.bossSpeedMultiplier)}%`);
  }
  if (j.maxParagons >= 0 && j.maxParagons < 10) mudou.push(`Paragons no máximo: ${j.maxParagons}`);
  return { d, mudou };
}

/** Pontuação do chefão no formato do site. */
export const pontuacaoNK = (tipo: string) => PONTUACAO_NK[nz(tipo)] ?? 'nenhuma';

/** "até seg, 15/12 às 05:53" no horário do celular. */
export function fmtAte(ms: number): string {
  return new Date(ms).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '').replace(' ', ', ').replace(/(\d{2}\/\d{2}),? /, '$1 às ');
}
/** "faltam 2 dias e 5 h" / "faltam 3 h" / "acabou". */
export function fmtFalta(ms: number, agora = Date.now()): string {
  const s = ms - agora;
  if (s <= 0) return 'acabou';
  const h = Math.floor(s / 3600000), dd = Math.floor(h / 24);
  if (dd >= 1) return `faltam ${dd} dia${dd > 1 ? 's' : ''}${h % 24 ? ` e ${h % 24} h` : ''}`;
  if (h >= 1) return `faltam ${h} h`;
  return `faltam ${Math.max(1, Math.floor(s / 60000))} min`;
}
