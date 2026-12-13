// Regras pra colocar um macaco à mão no mapa (tela Mapas): mesmas do jogo e do Desafio.
// Terra/água conforme o macaco, não pode na pista nem em lugar proibido, respeita as áreas que só aceitam alguns macacos
// e não pode encostar em outro macaco. O espaço no chão de cada macaco vem dos arquivos do jogo.
import { heroiPorId, macacoPorId } from '../dados';
import type { Tamanho } from '../tipos';
import { TAMANHO_PADRAO, X_MAX, X_MIN, Z_MAX, Z_MIN, encostam, type Ocupado, type Onde, type Posicionador, type Quem } from './areas';

export interface Torre { id: string; tipo: 'towers' | 'heroes' }
export interface InfoTorre { nome: string; onde: Onde; tamanho: Tamanho; quem: Quem }

export function infoTorre(t: Torre): InfoTorre {
  if (t.tipo === 'heroes') {
    const h = heroiPorId(t.id);
    return { nome: h?.nome.pt ?? t.id, onde: h?.onde_coloca ?? 'terra', tamanho: h?.tamanho ?? TAMANHO_PADRAO, quem: { id: t.id, classe_tamanho: h?.classe_tamanho } };
  }
  const m = macacoPorId(t.id);
  return { nome: m?.nome.pt ?? t.id, onde: m?.onde_coloca ?? 'terra', tamanho: m?.tamanho ?? TAMANHO_PADRAO, quem: { id: t.id, categoria: m?.categoria, classe_tamanho: m?.classe_tamanho } };
}

/** % da imagem -> coordenada do jogo (o contrário do paraPct). */
export const deJogo = (pct: [number, number]): [number, number] => [X_MIN + (pct[0] / 100) * (X_MAX - X_MIN), Z_MAX - (pct[1] / 100) * (Z_MAX - Z_MIN)];

export interface Vizinho extends Ocupado { nome: string }

/** Por que o macaco não pode ficar nesse ponto (null = pode). */
export function motivo(pos: Posicionador, t: InfoTorre, x: number, z: number, outros: Vizinho[]): string | null {
  if (!pos.cabe(t.onde, t.tamanho, x, z, t.quem)) {
    const chao = pos.terreno(x, z);
    if (chao === 'pista') return 'Aí é a pista dos balões.';
    if (chao === 'proibido') return 'Aí não pode colocar macaco (árvore, pedra, parede ou fora do mapa).';
    if (chao === 'agua' && t.onde === 'terra') return `${t.nome} não vai na água.`;
    if (chao === 'terra' && t.onde === 'agua') return `${t.nome} só vai na água.`;
    // o meio do macaco está num chão bom, mas a beirada pega a pista/proibido, ou é uma área com regra
    return pos.cabe(t.onde, { formato: 'circulo', raio: 1 }, x, z, t.quem)
      ? `Não cabe aqui: ${t.nome} fica encostado na pista ou num lugar proibido.`
      : 'Esse lugar só aceita alguns macacos.';
  }
  const bate = outros.find((o) => encostam(o, { x, z, tamanho: t.tamanho }));
  return bate ? `Encosta no ${bate.nome}.` : null;
}

/** Lugar bom mais perto do toque (até 7 unidades): no celular o dedo raramente acerta o ponto exato. */
export function lugarPerto(pos: Posicionador, t: InfoTorre, x: number, z: number, outros: Vizinho[]): [number, number] | null {
  if (!motivo(pos, t, x, z, outros)) return [x, z];
  for (let r = 1; r <= 7; r++) {
    const n = Math.max(8, Math.round(r * 6));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const px = x + r * Math.cos(a), pz = z + r * Math.sin(a);
      if (!motivo(pos, t, px, pz, outros)) return [Math.round(px * 10) / 10, Math.round(pz * 10) / 10];
    }
  }
  return null;
}
