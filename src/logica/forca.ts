// Força de um macaco com os dados do jogo (data/forca.json): soma todas as linhas de ataque da montagem (ataques,
// sub-torres, invocações, dano contínuo, bônus contra MOAB/Cerâmica e habilidades pela parte do tempo em que ficam ligadas)
// e aplica os buffs que ele recebe dos outros (Vila, poção do Alquimista, heróis, habilidades de zona).
import { FORCA } from '../dados';
import type { BuffForca, EntradaForca, LinhaForca } from '../tipos';

/** MOABs juntos: os 4 filhos de um BFB (ou de um ZOMG) saem no mesmo ponto; um tiro com perfuração pega até 4 deles. */
export const LOTE_MAX = 4;
/**
 * Estouros por segundo contra balões comuns, dano por segundo nas camadas de Cerâmica e em MOABs (o total de cada um).
 * mk[k-1] = dano por segundo em MOAB quando eles vêm em grupos de k (k = 1 é o "moab"); smk = a parte disso que vem de
 * ataque que só mira MOAB (Bomba Grudenta): não gasta tempo dos outros balões.
 * semMoabN/semMoabC = parte do "normal"/"ceramica" que vem de ataque que não acerta MOAB.
 */
export interface Forca {
  normal: number; ceramica: number; moab: number; mk?: number[]; smk?: number[]; semMoabN?: number; semMoabC?: number;
  /** Quanto a parte de MOAB foi multiplicada pela lentidão do time (1 + bônus): rodada com BAD ou chefão tira isso de volta. */
  lm?: number;
}
export const FORCA_ZERO: Forca = { normal: 0, ceramica: 0, moab: 0, mk: [0, 0, 0, 0], smk: [0, 0, 0, 0], semMoabN: 0, semMoabC: 0 };
const mkDe = (f: Forca) => f.mk ?? [f.moab, f.moab, f.moab, f.moab];
export function somarForca(a: Forca, b: Forca): Forca {
  const am = mkDe(a), bm = mkDe(b), as = a.smk ?? [0, 0, 0, 0], bs = b.smk ?? [0, 0, 0, 0];
  return {
    normal: a.normal + b.normal, ceramica: a.ceramica + b.ceramica, moab: a.moab + b.moab,
    mk: am.map((x, i) => x + bm[i]), smk: as.map((x, i) => x + bs[i]),
    semMoabN: (a.semMoabN ?? 0) + (b.semMoabN ?? 0), semMoabC: (a.semMoabC ?? 0) + (b.semMoabC ?? 0),
  };
}

/**
 * Vida que a defesa tem que tirar entre dois momentos da rodada (len segundos): balões comuns, camadas de Cerâmica e
 * MOABs (m[k-1] = vida de MOAB que vem em grupos de k).
 */
export interface Janela { len: number; n: number; c: number; m: number[] }
/** Um balão inteiro (com os filhos): cada camada com o tipo, o grupo de MOABs, o tempo de pista dela e a vida. */
export type Arvore = { cls: 'n' | 'c' | 'm'; k: number; T: number; hp: number }[] & {
  /** Regenerador: camadas que ele recupera por segundo (jogo: 1 a cada 3 s, × o modificador de regeneração). */
  rg?: number;
};
/**
 * Um balão sozinho, estourado de cima pra baixo: enquanto a defesa tira a vida de uma camada, ela anda na velocidade dela.
 * Dá conta se a soma (vida ÷ força ÷ tempo de pista) de todas as camadas não passa de 1. Devolve quantas vezes sobra (λ).
 */
export function folgaArvore(a: Arvore, f: Forca): number {
  const mk = mkDe(f);
  let s = 0;
  for (const x of a) {
    const cap = x.cls === 'n' ? f.normal : x.cls === 'c' ? f.ceramica : mk[Math.min(LOTE_MAX, Math.max(1, x.k)) - 1];
    if (x.hp <= 0) continue;
    if (cap <= 0) return 0;
    s += x.hp / (cap * x.T);
  }
  // Regenerador: enquanto a defesa estoura ele (tempo = Σ vida ÷ força), ele recupera rg camadas por segundo,
  // e cada camada de volta custa mais 1 de dano no ritmo dos balões comuns
  if (a.rg && s > 0) {
    let tempo = 0;
    for (const x of a) tempo += x.hp / Math.max(1e-9, x.cls === 'n' ? f.normal : x.cls === 'c' ? f.ceramica : mk[Math.min(LOTE_MAX, Math.max(1, x.k)) - 1]);
    const Tn = a.find((x) => x.cls !== 'm')?.T ?? a[0].T;
    if (f.normal <= 0) return 0;
    s += (tempo * a.rg) / (f.normal * Tn);
  }
  return s > 0 ? 1 / s : Infinity;
}
/**
 * Quantas vezes a defesa dá conta da vida da janela (λ). Os ataques que acertam de tudo dividem o tempo entre MOABs e o resto
 * (a conta escolhe a divisão que rende mais); quem só mira MOAB ou não acerta MOAB fica só na parte dele.
 */
export function folgaJanela(w: Janela, f: Forca): number {
  const n2 = f.semMoabN ?? 0, c2 = f.semMoabC ?? 0;
  const n0 = Math.max(0, f.normal - n2), c0 = Math.max(0, f.ceramica - c2);
  const mk = mkDe(f), smk = f.smk ?? [0, 0, 0, 0];
  const L = w.len;
  const totalM = w.m.reduce((s, x) => s + x, 0);
  const lm = (x: number) => {
    let t = 0;
    for (let k = 0; k < LOTE_MAX; k++) {
      if (!(w.m[k] > 0)) continue;
      const cap = smk[k] + Math.max(0, mk[k] - smk[k]) * x;
      if (cap <= 0) return 0;
      t += w.m[k] / cap;
    }
    return t > 0 ? L / t : Infinity;
  };
  const m0 = Math.max(...mk.map((x, k) => x - smk[k]));
  const lnc = (x: number) => {
    let s = 0;
    if (w.n > 0) { const cap = n0 * (1 - x) + n2; if (cap <= 0) return 0; s += w.n / cap; }
    if (w.c > 0) { const cap = c0 * (1 - x) + c2; if (cap <= 0) return 0; s += w.c / cap; }
    return s > 0 ? L / s : Infinity;
  };
  if (totalM <= 0) return lnc(0);
  if (w.n <= 0 && w.c <= 0) return lm(1);
  if (m0 <= 0) return Math.min(lm(0), lnc(0));
  // λ dos MOABs sobe com a parte do tempo x que vai pra eles; λ do resto desce: o melhor é onde as duas se cruzam
  if (lm(0) >= lnc(0)) return lnc(0);
  if (lm(1) <= lnc(1)) return lm(1);
  let lo = 0, hi = 1;
  for (let i = 0; i < 25; i++) { const x = (lo + hi) / 2; if (lm(x) < lnc(x)) lo = x; else hi = x; }
  return Math.min(lm(lo), lnc(lo));
}

/** O que o macaco recebe dos outros: velocidade ×, perfuração + e ×, dano + e ×, dano a mais nos zumbis. */
export interface Recebido { vel: number; perf: number; perfx: number; dano: number; danox: number; zumbi: number }
export const SEM_RECEBER: Recebido = { vel: 1, perf: 0, perfx: 1, dano: 0, danox: 1, zumbi: 0 };

export const PERFURACAO_MAX = 6; // um tiro raramente pega mais que isso de uma vez
/** Zona de dano na pista toda (trepadeiras do Espírito da Floresta): cada tique pega vários balões da fila. */
export const PERFURACAO_ZONA = 20;
/** Zumbis andam pela pista na contramão e trombam em vários MOABs da fila: contam até 3 MOABs por zumbi. */
export const PERFURACAO_MAX_MOAB_PISTA = 3;
/** Dano contínuo num balão comum: no máximo 10 (o que um balão comum e os filhos aguentam de uma vez, na conta). */
const DOT_MAX_NORMAL = 10;
const DOT_MAX_CERAMICA = 60; // uma camada de Supercerâmica
/** Ataque que destrói o balão de uma vez (cipó do Druida, Abração do Pat): vale a vida de uma Supercerâmica ou de um MOAB fortificado. */
const MATA_NORMAL = 60;
const MATA_MOAB = 400;

// a conta pergunta isso milhões de vezes: guarda numa lista por macaco (índice = a·36 + b·6 + c)
const porMacaco = new Map<string, (EntradaForca | undefined)[]>();
export function entradaMacaco(id: string, cp: readonly number[]): EntradaForca | undefined {
  let lista = porMacaco.get(id);
  if (!lista) {
    lista = new Array(216);
    for (const [k, e] of Object.entries(FORCA.macacos[id] ?? {})) { if (k === 'paragon') continue; const [a, b, c] = k.split('-').map(Number); lista[a * 36 + b * 6 + c] = e; }
    porMacaco.set(id, lista);
  }
  return lista[cp[0] * 36 + cp[1] * 6 + cp[2]];
}
/** Paragon do macaco no grau 1 (null = esse macaco não tem Paragon). */
export const entradaParagon = (id: string): EntradaForca | undefined => FORCA.macacos[id]?.paragon;
/**
 * Linhas do Paragon num grau (regras do paragonDegreeData.json, como o Bloons Wiki explica): dano +1% por grau e +1 a cada
 * 10 graus; perfuração +1% e +0,1 por grau; ataca mais rápido: recarga ÷ (1 + √(50 × (grau − 1)) %).
 */
export function linhasNoGrau(l: LinhaForca[], grau: number): LinhaForca[] {
  const g = Math.max(0, grau - 1), R = FORCA.paragon_graus;
  if (!g || !R) return l;
  const dx = 1 + (R.damagePercentPerDegree / 100) * g, dmais = Math.floor(g / R.damageIncreaseForDegrees);
  const px = 1 + (R.piercePercentPerDegree / 100) * g, pmais = R.pierceIncreasePerDegree * g;
  const vel = 1 + Math.sqrt(R.attackCooldownReductionX * g) / 100;
  return l.map((x) => ({ ...x, d: x.d > 0 ? x.d * dx + dmais : x.d, p: x.p >= 999 ? x.p : x.p * px + pmais, r: x.r / vel, ...(x.t ? { t: x.t * dx } : {}) }));
}
/** Grau do Paragon: poder do dinheiro gasto nos macacos sacrificados (1 a cada preço ÷ 20.000) + 6.000 por tier 5 além dos 3. */
export function grauParagon(gastoSacrificados: number, precoParagon: number, tier5: number, limite: number | null = null): number {
  const R = FORCA.paragon_graus;
  if (!R) return 1;
  const poder = Math.min(R.maxPowerFromMoneySpent, (gastoSacrificados * R.moneySpentOverX) / Math.max(1, precoParagon))
    + Math.min(R.maxPowerFromTier5Count, R.tier5TowersMultByX * Math.max(0, tier5 - 3));
  let g = 1;
  for (let k = 0; k < R.powerDegreeRequirements.length; k++) if (R.powerDegreeRequirements[k] <= poder) g = k + 1;
  return Math.max(1, Math.min(limite ?? 100, g, 100));
}
const porHeroi = new Map<string, (EntradaForca | undefined)[]>();
export function entradaHeroi(id: string, nivel: number): EntradaForca | undefined {
  let lista = porHeroi.get(id);
  if (!lista) {
    lista = new Array(21);
    for (const [k, e] of Object.entries(FORCA.herois[id] ?? {})) lista[Number(k)] = e;
    porHeroi.set(id, lista);
  }
  return lista[nivel];
}

/**
 * Soma as linhas. vel/perf = Conhecimento Símio do macaco; hab = quantas vezes mais rápido as habilidades recarregam
 * (regra "Recarga de habilidade %" do desafio: 50% = 2×).
 */
export function somarLinhas(linhas: LinhaForca[], rec: Recebido = SEM_RECEBER, mods = { vel: 1, perf: 0, hab: 1 }): Forca {
  const out = { normal: 0, ceramica: 0, moab: 0, mk: [0, 0, 0, 0], smk: [0, 0, 0, 0], semMoabN: 0, semMoabC: 0 };
  for (const l of linhas) {
    if (!(l.r > 0)) continue;
    const taxa = ((l.f ?? 1) * rec.vel * mods.vel * (l.h ? mods.hab : 1)) / l.r;
    if (l.mata) {
      // destrói o balão inteiro de uma vez: conta como a vida de uma Supercerâmica (comum) ou de um MOAB fortificado
      const x = taxa * l.n;
      if (l.a !== 1) { out.normal += x * MATA_NORMAL; out.ceramica += x * MATA_NORMAL; if (l.a === 2) { out.semMoabN += x * MATA_NORMAL; out.semMoabC += x * MATA_NORMAL; } }
      if (l.a !== 2) for (let k = 0; k < LOTE_MAX; k++) { out.mk[k] += x * MATA_MOAB; if (l.a === 1) out.smk[k] += x * MATA_MOAB; }
      continue;
    }
    const d = l.d > 0 ? (l.d + rec.dano + (l.z ? rec.zumbi : 0)) * rec.danox : 0;
    const pMax = l.g ? PERFURACAO_ZONA : PERFURACAO_MAX;
    const pBase = l.p >= 999 ? pMax : (l.p + (l.d > 0 ? rec.perf + mods.perf : 0)) * rec.perfx;
    const p = Math.max(1, Math.min(pMax, pBase));
    const t = l.t ?? 0;
    // dano contínuo por segundo em cada balão: o efeito de vários tiques renova quando pega de novo (não passa do ritmo dele)
    const queima = (max: number) => Math.min(taxa * l.n * Math.min(t, max), l.tps ? l.tps : Infinity);
    if (l.a !== 1) {
      const n = p * (taxa * l.n * d + queima(DOT_MAX_NORMAL));
      const dc = d > 0 && l.c ? (d + l.c[0]) * l.c[1] : d;
      const c = p * (taxa * l.n * dc + queima(DOT_MAX_CERAMICA));
      out.normal += n; out.ceramica += c;
      if (l.a === 2) { out.semMoabN += n; out.semMoabC += c; }
    }
    if (l.a !== 2) {
      const dm = d > 0 && l.m ? (d + l.m[0]) * l.m[1] : d;
      const porAcerto = taxa * l.n * (dm + (d > 0 ? l.e ?? 0 : 0)) + queima(Infinity);
      // MOABs em grupo de k: o tiro pega até k deles (até a perfuração); zumbis trombam em até 3 na fila mesmo separados
      for (let k = 1; k <= LOTE_MAX; k++) {
        const pm = Math.max(1, Math.min(pBase, l.z ? Math.max(k, PERFURACAO_MAX_MOAB_PISTA) : k));
        const m = porAcerto * pm;
        out.mk[k - 1] += m;
        if (l.a === 1) out.smk[k - 1] += m;
      }
    }
  }
  out.moab = out.mk[0];
  return out;
}

/** Um buff que chega no macaco, já com a parte do tempo em que vale. */
export interface BuffRecebido { b: BuffForca; up: number; de: string }
/** Junta os buffs: iguais (mesmo nome no jogo) não somam, vale o maior; diferentes somam (+) ou multiplicam (×). */
export function juntarBuffs(lista: BuffRecebido[]): Recebido {
  const melhor = new Map<string, { k: BuffForca['k']; ganho: number }>();
  const ganhoDe = (k: BuffForca['k'], v: number, up: number) => (k === 'vel' || k === 'perfx' || k === 'danox' ? (v - 1) * up : v * up);
  const por = (chave: string, k: BuffForca['k'], g: number) => {
    const x = melhor.get(chave);
    if (!x || g > x.ganho) melhor.set(chave, { k, ganho: g });
  };
  for (const { b, up } of lista) {
    if (b.k === 'brew' && b.brew) {
      por('brew|dano', 'dano', b.brew.d * up);
      por('brew|perf', 'perf', b.brew.p * up);
      por('brew|vel', 'vel', (b.brew.vel - 1) * up);
      continue;
    }
    por(`${b.uniq}|${b.k}`, b.k, ganhoDe(b.k, b.v, up));
  }
  const r = { ...SEM_RECEBER };
  for (const { k, ganho } of melhor.values()) {
    if (k === 'vel') r.vel *= 1 + ganho;
    else if (k === 'perfx') r.perfx *= 1 + ganho;
    else if (k === 'danox') r.danox *= 1 + ganho;
    else if (k === 'perf') r.perf += ganho;
    else if (k === 'dano') r.dano += ganho;
    else if (k === 'zumbi') r.zumbi += ganho;
  }
  return r;
}

/** Parte do tempo em que a poção do Alquimista fica num macaco: dura X s ou N tiros; ele joga uma a cada r s, revezando entre os macacos no alcance. */
export function uptimePocao(b: BuffForca, linhasDoAlvo: LinhaForca[], noAlcance: number): number {
  const p = b.brew;
  if (!p) return 0;
  if (p.dura < 0 && p.cap < 0) return 1; // Poção Permanente
  const rMin = Math.min(...linhasDoAlvo.filter((l) => !l.h && l.r > 0).map((l) => l.r), Infinity);
  const porTiros = p.cap > 0 && Number.isFinite(rMin) ? p.cap * rMin : Infinity;
  const ativo = Math.min(p.dura > 0 ? p.dura : Infinity, porTiros);
  if (!Number.isFinite(ativo)) return 1;
  const intervalo = Math.max(p.bloq, p.r * Math.max(1, noAlcance));
  return Math.min(1, ativo / Math.max(ativo, intervalo));
}

/** Texto curto do buff, pra mostrar ao tocar no macaco. */
export function textoBuff(x: BuffRecebido): string {
  const { b, up, de } = x;
  const pct = up < 0.995 ? ` (${Math.round(up * 100)}% do tempo)` : '';
  if (b.k === 'brew' && b.brew) return `${de}: poção +${b.brew.d} de dano, +${b.brew.p} de perfuração, +${Math.round((b.brew.vel - 1) * 100)}% de velocidade${pct}`;
  if (b.k === 'vel') return `${de}: +${Math.round((b.v - 1) * 100)}% de velocidade de ataque${pct}`;
  if (b.k === 'perf') return `${de}: +${b.v} de perfuração${pct}`;
  if (b.k === 'perfx') return `${de}: perfuração ×${b.v}${pct}`;
  if (b.k === 'dano') return `${de}: +${b.v} de dano${pct}`;
  if (b.k === 'danox') return `${de}: dano ×${b.v}${pct}`;
  return `${de}: zumbis com +${b.v} de dano`;
}
