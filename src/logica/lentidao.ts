// Lentidão, atordoar, congelar e empurrar (data/lentidao.json, arquivos do jogo; scripts/aplicar-lentidao.mjs).
// Na força do Desafio vira um bônus pequeno pro time todo: efeitos com o mesmo id do jogo não somam (vale o maior),
// os diferentes somam, e o total fica em no máximo +15% (comuns) e +15% (MOABs). BAD e chefões: sem bônus.
import { LENTIDAO, type ItemLentidao } from '../dados';

export const MAX_LENTIDAO = 0.15;

/** Chave da montagem no data/lentidao.json: "0-0-2", "paragon" ou "n5" (nível do herói). */
export const chaveLentidao = (tipo: 'macaco' | 'heroi', cp: readonly number[], nivel?: number, paragon?: boolean) =>
  tipo === 'heroi' ? `n${nivel ?? 1}` : paragon ? 'paragon' : cp.join('-');

const memo = new Map<string, ItemLentidao[]>();
/** Itens de lentidão de um macaco/herói numa montagem (lista vazia = não deixa lento nem atordoa). */
export function itensLentidao(tipo: 'macaco' | 'heroi', id: string, chave: string): ItemLentidao[] {
  const k = `${tipo}:${id}:${chave}`;
  let r = memo.get(k);
  if (!r) {
    const lista = (tipo === 'heroi' ? LENTIDAO.herois : LENTIDAO.macacos)[id] ?? [];
    r = lista.filter((it) => it.montagens.includes(chave));
    memo.set(k, r);
  }
  return r;
}

export interface BonusLentidao { n: number; m: number }
/** Bônus do time: maior valor de cada efeito (mesmo id não soma), soma dos diferentes, até MAX_LENTIDAO. */
export function bonusLentidao(itens: ItemLentidao[][]): BonusLentidao {
  const n = new Map<string, number>(), m = new Map<string, number>();
  for (const lista of itens) for (const it of lista) for (const e of it.ef) {
    if (e.n > (n.get(e.id) ?? 0)) n.set(e.id, e.n);
    if (e.m > (m.get(e.id) ?? 0)) m.set(e.id, e.m);
  }
  let sn = 0, sm = 0;
  for (const v of n.values()) sn += v;
  for (const v of m.values()) sm += v;
  return { n: Math.min(MAX_LENTIDAO, sn), m: Math.min(MAX_LENTIDAO, sm) };
}

const NOME_EFEITO: Record<string, string> = { zona: 'deixa lento (zona)', lento: 'deixa lento', cola: 'cola', atordoa: 'atordoa', congela: 'congela', empurra: 'empurra', sopra: 'sopra', aleija: 'Aleijar MOAB' };
/** O que os itens fazem, em poucas palavras ("cola, atordoa"), só dos efeitos que valem algo. */
export function resumoLentidao(itens: ItemLentidao[], moab = false): string {
  const ks = new Set<string>();
  for (const it of itens) for (const e of it.ef) if ((moab ? e.m : Math.max(e.n, e.m)) > 0) ks.add(NOME_EFEITO[e.k] ?? e.k);
  return [...ks].join(', ');
}
