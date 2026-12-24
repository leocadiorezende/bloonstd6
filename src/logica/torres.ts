// Contas sobre macacos: o que um x-y-z detecta/estoura, quanto custa e quem dá conta de cada balão.
import type { Balao, Cap, Dificuldade, Macaco } from '../tipos';
import { BALOES, MACACOS, balaoPorId } from '../dados';

export type Crosspath = [number, number, number];
export const CAPS: Cap[] = ['camo', 'lead', 'purple', 'black', 'white', 'frozen', 'moab'];
/** Todas, incluindo a especial 'lead_e_preto' (mesmo ataque fura chumbo e estoura preto). */
export const CAPS_TODAS: Cap[] = [...CAPS, 'lead_e_preto'];

/** Regra do jogo: no máximo 2 caminhos usados, e só um deles passa do tier 2. */
export function crosspathValido([a, b, c]: Crosspath): boolean {
  const usados = [a, b, c].filter((t) => t > 0);
  if (usados.length > 2) return false;
  return [a, b, c].filter((t) => t > 2).length <= 1;
}

export function todosCrosspaths(maxPorCaminho: Crosspath = [5, 5, 5]): Crosspath[] {
  const out: Crosspath[] = [];
  for (let a = 0; a <= maxPorCaminho[0]; a++)
    for (let b = 0; b <= maxPorCaminho[1]; b++)
      for (let c = 0; c <= maxPorCaminho[2]; c++) if (crosspathValido([a, b, c])) out.push([a, b, c]);
  return out;
}

export function precoTotal(m: Macaco, cp: Crosspath, dif: Dificuldade): number {
  let total = m.preco[dif];
  cp.forEach((tier, i) => {
    for (let t = 0; t < tier; t++) total += m.caminhos[i].upgrades[t].preco[dif];
  });
  return total;
}

export interface CapsTorre {
  proprias: Set<string>; // camo, lead... + remove_camo
  apoio: Set<string>; // apoio_camo, apoio_lead, apoio_todos
}

export function capsDe(m: Macaco, cp: Crosspath): CapsTorre {
  const proprias = new Set<string>(CAPS_TODAS.filter((k) => m.capacidades[k]));
  const apoio = new Set<string>();
  cp.forEach((tier, i) => {
    for (let t = 0; t < tier; t++) {
      for (const g of m.caminhos[i].upgrades[t].ganha) (g.startsWith('apoio_') ? apoio : proprias).add(g);
    }
  });
  return { proprias, apoio };
}

/** Tudo que precisa pra estourar o balão inteiro (ele e todos os filhos). */
export function exigenciasCompletas(b: Balao, props: string[] = []): Set<Cap> {
  const req = new Set<Cap>();
  const visitar = (bb: Balao, p: string[]) => {
    bb.exige.forEach((e) => req.add(e));
    if (p.includes('camo')) req.add('camo');
    for (const f of bb.filhos) {
      const fb = balaoPorId(f.id);
      if (fb) visitar(fb, [...p, ...(f.props || [])]);
    }
  };
  visitar(b, props);
  return req;
}

export function daConta(caps: Set<string>, req: Set<Cap>): boolean {
  for (const r of req) if (!caps.has(r)) return false;
  return true;
}

export interface Solucao {
  macaco: Macaco;
  crosspath: Crosspath;
  preco: number;
}

/** Pra cada macaco, o crosspath mais barato que sozinho dá conta do balão. */
export function quemDaConta(b: Balao, dif: Dificuldade, props: string[] = []): Solucao[] {
  const req = exigenciasCompletas(b, props);
  const out: Solucao[] = [];
  for (const m of MACACOS) {
    let melhor: Solucao | null = null;
    for (const cp of todosCrosspaths()) {
      if (!daConta(capsDe(m, cp).proprias, req)) continue;
      const p = precoTotal(m, cp, dif);
      if (!melhor || p < melhor.preco) melhor = { macaco: m, crosspath: cp, preco: p };
    }
    if (melhor) out.push(melhor);
  }
  return out.sort((x, y) => x.preco - y.preco);
}

/** Primeiro tier (sozinho no caminho) em que o macaco passa a ter a capacidade. */
export function primeiroTierCom(m: Macaco, cap: string): { caminho: number; tier: number; nome: string } | 'base' | null {
  if ((CAPS_TODAS as string[]).includes(cap) && m.capacidades[cap as Cap]) return 'base';
  let melhor: { caminho: number; tier: number; nome: string } | null = null;
  m.caminhos.forEach((c, i) => {
    const u = c.upgrades.find((uu) => uu.ganha.includes(cap));
    if (u && (!melhor || u.tier < melhor.tier)) melhor = { caminho: i, tier: u.tier, nome: u.nome.pt };
  });
  return melhor;
}

export const BALOES_ORDEM = BALOES;
export const fmtCrosspath = (cp: Crosspath) => cp.join('-');
export const fmtDinheiro = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : '$' + n.toLocaleString('pt-BR');
