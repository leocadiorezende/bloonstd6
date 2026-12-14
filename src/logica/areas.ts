// Áreas do mapa (dados tirados dos arquivos do jogo, em data/areas/<id>.json):
// onde é pista, água, terra ou proibido, e onde cabe cada macaco.
// Coordenadas do jogo: x de -155 (esquerda) a 155 (direita), z de -115 (baixo) a 115 (cima).
import type { AreasMapa, CaminhoMapa, Tamanho } from '../tipos';

export const X_MIN = -155, X_MAX = 155, Z_MIN = -115, Z_MAX = 115;
/** Tamanho usado quando o macaco não tem "tamanho" no towers.json/heroes.json (o mais comum no jogo). */
export const TAMANHO_PADRAO: Tamanho = { formato: 'circulo', raio: 7 };
const meia = (t: Tamanho): [number, number] => (t.formato === 'circulo' ? [t.raio, t.raio] : [t.largura_x / 2, t.largura_z / 2]);
export const textoTamanho = (t: Tamanho) => (t.formato === 'circulo' ? `círculo de raio ${t.raio}` : `retângulo ${t.largura_x} × ${t.largura_z}`);
const PASSO = 2; // distância entre os lugares testados (unidades do jogo)

/** Coordenada do jogo -> % da imagem do mapa (conferido no Monkey Meadow contra o caminho traçado à mão). */
export const paraPct = (x: number, z: number): [number, number] => [((x - X_MIN) / (X_MAX - X_MIN)) * 100, ((Z_MAX - z) / (Z_MAX - Z_MIN)) * 100];

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Casa da grade (A1 a T12) em que fica um ponto do jogo. */
export function celulaDe(x: number, z: number, grade: { colunas: number; linhas: number }): string {
  const [px, py] = paraPct(x, z);
  const col = Math.min(grade.colunas - 1, Math.max(0, Math.floor((px / 100) * grade.colunas)));
  const lin = Math.min(grade.linhas - 1, Math.max(0, Math.floor((py / 100) * grade.linhas)));
  return `${LETRAS[col]}${lin + 1}`;
}

/** Caminhos que os balões comuns usam no começo da partida (os de MOAB/chefe são cópias no modo normal). */
export function caminhosAtivos(a: AreasMapa): CaminhoMapa[] {
  if (a.caminhos.some((c) => c.principal !== undefined)) return a.caminhos.filter((c) => c.principal); // decidido pelo montar-areas-mapas.mjs
  const ativos = a.caminhos.filter((c) => c.ativo_no_inicio);
  const comuns = ativos.filter((c) => (c.usado_por ? /todos|bal/i.test(c.usado_por) : !/MOAB|BOSS/i.test(c.nome)));
  return comuns.length ? comuns : ativos;
}

export type Terreno = 'pista' | 'agua' | 'terra' | 'proibido';
const COD: Record<Terreno, number> = { pista: 0, agua: 1, terra: 2, proibido: 3 };
const NOME: Terreno[] = ['pista', 'agua', 'terra', 'proibido'];
// num ponto vale a área mais alta; empate: terra < água < proibido < pista (como_ler do dados-mapas.json)
export const ORDEM_EMPATE: Record<string, number> = { terra: 0, agua: 1, proibido: 2, pista: 3 };
/** Áreas que valem no começo da partida, da de baixo pra de cima (a última que cobre um ponto é a que vale).
 * "removidos" = obstáculos já pagos: as áreas que eles liberam (areas_liberadas) saem da lista. */
export function areasEmOrdem(a: AreasMapa, removidos: string[] = []) {
  const fora = new Set(a.removiveis.filter((r) => removidos.includes(r.nome)).flatMap((r) => r.areas_liberadas));
  return a.areas.filter((ar) => !ar.desligada && ar.tipo in ORDEM_EMPATE && !fora.has(ar.nome))
    .map((ar, i) => ({ ar, i })).sort((p, q) => (p.ar.altura ?? 0) - (q.ar.altura ?? 0) || ORDEM_EMPATE[p.ar.tipo] - ORDEM_EMPATE[q.ar.tipo] || p.i - q.i)
    .map((p) => p.ar);
}
/** Quem vai ser colocado: algumas áreas só aceitam certas categorias ou tamanhos de macaco. */
export interface Quem { id?: string; categoria?: string; classe_tamanho?: string | null }
/** Meia largura da faixa do caminho que vale como pista nos mapas com "pista_pelo_caminho" (Erosão). */
export const MEIA_FAIXA_PISTA = 6;

function dentroPoligono(x: number, z: number, p: [number, number][]) {
  let dentro = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dentro = !dentro;
  }
  return dentro;
}

export type Onde = 'terra' | 'agua' | 'ambos';
export interface Ocupado { x: number; z: number; tamanho: Tamanho }

/** Se dois macacos se sobrepõem (círculo com círculo, retângulo com retângulo ou círculo com retângulo). */
export function encostam(a: Ocupado, b: Ocupado): boolean {
  const ta = a.tamanho, tb = b.tamanho;
  if (ta.formato === 'circulo' && tb.formato === 'circulo') return (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < (ta.raio + tb.raio) ** 2 - 1e-9;
  if (ta.formato === 'retangulo' && tb.formato === 'retangulo') {
    return Math.abs(a.x - b.x) < (ta.largura_x + tb.largura_x) / 2 - 1e-9 && Math.abs(a.z - b.z) < (ta.largura_z + tb.largura_z) / 2 - 1e-9;
  }
  const [c, r] = ta.formato === 'circulo' ? [a, b] : [b, a];
  const raio = (c.tamanho as { raio: number }).raio, [mx, mz] = meia(r.tamanho);
  const px = Math.max(r.x - mx, Math.min(c.x, r.x + mx)), pz = Math.max(r.z - mz, Math.min(c.z, r.z + mz));
  return (c.x - px) ** 2 + (c.z - pz) ** 2 < raio * raio - 1e-9;
}
export interface Posicionador {
  /** Melhor lugar livre pra um macaco: o que alcança mais pista (alcance null = infinito: um lugar fora do caminho dos outros). */
  escolher(onde: Onde, tamanho: Tamanho, alcance: number | null, ocupados: Ocupado[], quem?: Quem): [number, number] | null;
  /** Igual ao escolher, mas devolve também a nota (quantos pontos da pista o alcance pega). */
  melhorLugar(onde: Onde, tamanho: Tamanho, alcance: number | null, ocupados: Ocupado[], quem?: Quem): { pos: [number, number]; nota: number } | null;
  /** Lugar livre que deixa o maior número de alvos (outros macacos) dentro do raio. Usado pra Vila. */
  escolherPerto(onde: Onde, tamanho: Tamanho, raio: number, alvos: [number, number][], ocupados: Ocupado[], quem?: Quem): [number, number] | null;
  terreno(x: number, z: number): Terreno;
  /** Quantos pontos da pista (de 2 em 2 unidades) ficam a até R de (x, z). */
  pistaNoAlcance(x: number, z: number, R: number): number;
  /** Total de pontos da pista (a pista toda que aparece na tela). */
  pontosPista: number;
  /** Se um macaco desse tamanho cabe nesse ponto (sem contar os outros macacos). */
  cabe(onde: Onde, tamanho: Tamanho, x: number, z: number, quem?: Quem): boolean;
  temAgua: boolean;
}

/** removidos = nomes dos obstáculos (removiveis) já pagos na partida. */
export function criarPosicionador(a: AreasMapa, removidos: string[] = []): Posicionador {
  // 1) mapa de terreno, de 1 em 1 unidade
  const W = X_MAX - X_MIN + 1, H = Z_MAX - Z_MIN + 1;
  const ras = new Uint8Array(W * H).fill(COD[a.terreno_padrao] ?? COD.terra);
  const qual = new Int16Array(W * H).fill(-1); // índice (em "ordem") da área que vale no ponto
  const ordem = areasEmOrdem(a, removidos);
  ordem.forEach((ar, idx) => {
    const cod = COD[ar.tipo as Terreno];
    const marca = (x: number, z: number) => { const k = (z - Z_MIN) * W + (x - X_MIN); ras[k] = cod; qual[k] = idx; };
    for (const pol of ar.poligonos) {
      const xs = pol.map((p) => p[0]), zs = pol.map((p) => p[1]);
      for (let z = Math.max(Z_MIN, Math.floor(Math.min(...zs))); z <= Math.min(Z_MAX, Math.ceil(Math.max(...zs))); z++)
        for (let x = Math.max(X_MIN, Math.floor(Math.min(...xs))); x <= Math.min(X_MAX, Math.ceil(Math.max(...xs))); x++)
          if (dentroPoligono(x, z, pol)) marca(x, z);
    }
    for (const [cx, cz, r] of ar.circulos) {
      for (let z = Math.max(Z_MIN, Math.floor(cz - r)); z <= Math.min(Z_MAX, Math.ceil(cz + r)); z++)
        for (let x = Math.max(X_MIN, Math.floor(cx - r)); x <= Math.min(X_MAX, Math.ceil(cx + r)); x++)
          if ((x - cx) ** 2 + (z - cz) ** 2 <= r * r) marca(x, z);
    }
  });
  // Erosão: a área de pista só cobre as beiradas do gelo; a faixa do caminho dos balões vale como pista
  if (a.pista_pelo_caminho) {
    const R = MEIA_FAIXA_PISTA;
    for (const c of caminhosAtivos(a)) for (let i = 0; i + 1 < c.pontos.length; i++) {
      const [x1, z1] = c.pontos[i], [x2, z2] = c.pontos[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1)));
      for (let k = 0; k <= n; k++) {
        const px = x1 + ((x2 - x1) * k) / n, pz = z1 + ((z2 - z1) * k) / n;
        for (let z = Math.max(Z_MIN, Math.floor(pz - R)); z <= Math.min(Z_MAX, Math.ceil(pz + R)); z++)
          for (let x = Math.max(X_MIN, Math.floor(px - R)); x <= Math.min(X_MAX, Math.ceil(px + R)); x++)
            if ((x - px) ** 2 + (z - pz) ** 2 <= R * R) ras[(z - Z_MIN) * W + (x - X_MIN)] = COD.pista;
      }
    }
  }
  // área com restrição (só algumas categorias ou tamanhos de macaco, ou que recusa alguns)
  const aceitaArea = (idx: number, quem?: Quem) => {
    if (idx < 0) return true;
    const ar = ordem[idx];
    if (ar.so_categorias && !(quem?.categoria && ar.so_categorias.includes(quem.categoria))) return false;
    if (ar.so_tamanhos && !(quem?.classe_tamanho && ar.so_tamanhos.includes(quem.classe_tamanho))) return false;
    if (ar.nao_tamanhos && quem?.classe_tamanho && ar.nao_tamanhos.includes(quem.classe_tamanho)) return false;
    if (ar.nao_macacos && quem?.id && ar.nao_macacos.includes(quem.id)) return false;
    return true;
  };
  const temRestricao = ordem.some((ar) => ar.so_categorias || ar.so_tamanhos || ar.nao_tamanhos || ar.nao_macacos);
  const idxEm = (x: number, z: number) => {
    const ix = Math.round(x) - X_MIN, iz = Math.round(z) - Z_MIN;
    return ix < 0 || iz < 0 || ix >= W || iz >= H ? -1 : qual[iz * W + ix];
  };
  const codEm = (x: number, z: number) => {
    const ix = Math.round(x) - X_MIN, iz = Math.round(z) - Z_MIN;
    return ix < 0 || iz < 0 || ix >= W || iz >= H ? COD.proibido : ras[iz * W + ix];
  };

  // 2) lugares testados (de PASSO em PASSO)
  const cx: number[] = [], cz: number[] = [];
  for (let x = X_MIN; x <= X_MAX; x += PASSO) for (let z = Z_MIN; z <= Z_MAX; z += PASSO) { cx.push(x); cz.push(z); }

  // 3) pontos da pista (de 2 em 2 unidades, só a parte que aparece na tela).
  // Caminho do jogo incompleto (caminho_confiavel = false): usa a área da pista, de 3 em 3 unidades.
  const sx: number[] = [], sz: number[] = [];
  if (a.caminho_confiavel === false) {
    for (let z = Z_MIN; z <= Z_MAX; z += 3) for (let x = X_MIN; x <= X_MAX; x += 3) if (ras[(z - Z_MIN) * W + (x - X_MIN)] === COD.pista) { sx.push(x); sz.push(z); }
  } else for (const c of caminhosAtivos(a)) {
    for (let i = 0; i + 1 < c.pontos.length; i++) {
      const [x1, z1] = c.pontos[i], [x2, z2] = c.pontos[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 2));
      for (let k = 0; k < n; k++) {
        const x = x1 + ((x2 - x1) * k) / n, z = z1 + ((z2 - z1) * k) / n;
        if (x >= X_MIN && x <= X_MAX && z >= Z_MIN && z <= Z_MAX) { sx.push(x); sz.push(z); }
      }
    }
  }

  const permitido = (onde: Onde) => (onde === 'agua' ? [COD.agua] : onde === 'ambos' ? [COD.agua, COD.terra] : [COD.terra]);
  const offsets = new Map<string, [number, number][]>();
  const deslocamentos = (t: Tamanho) => {
    const k = JSON.stringify(t);
    if (!offsets.has(k)) {
      const [mx, mz] = meia(t), o: [number, number][] = [];
      for (let dz = -Math.floor(mz); dz <= Math.floor(mz); dz++) for (let dx = -Math.floor(mx); dx <= Math.floor(mx); dx++) {
        if (t.formato === 'circulo' ? dx * dx + dz * dz <= t.raio * t.raio : true) o.push([dx, dz]);
      }
      offsets.set(k, o);
    }
    return offsets.get(k)!;
  };
  const cabe = (onde: Onde, t: Tamanho, x: number, z: number, quem?: Quem) => {
    const [mx, mz] = meia(t);
    if (x - mx < X_MIN || x + mx > X_MAX || z - mz < Z_MIN || z + mz > Z_MAX) return false;
    const ok = permitido(onde);
    return deslocamentos(t).every(([dx, dz]) => ok.includes(codEm(x + dx, z + dz)) && (!temRestricao || aceitaArea(idxEm(x + dx, z + dz), quem)));
  };

  const validos = new Map<string, number[]>();
  const lugaresValidos = (onde: Onde, t: Tamanho, quem?: Quem) => {
    const k = `${onde}:${JSON.stringify(t)}:${temRestricao ? `${quem?.id}:${quem?.categoria}:${quem?.classe_tamanho}` : ''}`;
    if (!validos.has(k)) validos.set(k, cx.map((_, i) => i).filter((i) => cabe(onde, t, cx[i], cz[i], quem)));
    return validos.get(k)!;
  };
  const coberturas = new Map<number, Uint16Array>();
  const cobertura = (R: number) => {
    if (!coberturas.has(R)) {
      const c = new Uint16Array(cx.length), R2 = R * R;
      for (let i = 0; i < cx.length; i++) {
        let n = 0;
        for (let j = 0; j < sx.length; j++) if ((sx[j] - cx[i]) ** 2 + (sz[j] - cz[i]) ** 2 <= R2) n++;
        c[i] = n;
      }
      coberturas.set(R, c);
    }
    return coberturas.get(R)!;
  };

  const melhorLugar: Posicionador['melhorLugar'] = (onde, tamanho, alcance, ocupados, quem) => {
      const lugares = lugaresValidos(onde, tamanho, quem);
      const perto = alcance === null ? cobertura(30) : cobertura(alcance);
      const longe = alcance === null ? cobertura(55) : null;
      let melhor = -1, nota = -Infinity;
      for (const i of lugares) {
        if (ocupados.some((o) => encostam(o, { x: cx[i], z: cz[i], tamanho }))) continue;
        // alcance infinito: fora do alcance de 30 da pista (deixa os lugares bons pros outros), mas não no canto do mapa
        const n = alcance === null ? (perto[i] === 0 ? 100000 : 0) + longe![i] : perto[i];
        if (n > nota) { nota = n; melhor = i; }
      }
      return melhor < 0 ? null : { pos: [cx[melhor], cz[melhor]], nota };
  };
  return {
    temAgua: a.terreno_padrao === 'agua' || ras.includes(COD.agua),
    terreno: (x, z) => NOME[codEm(x, z)],
    cabe,
    melhorLugar,
    pistaNoAlcance(x, z, R) {
      const R2 = R * R;
      let n = 0;
      for (let j = 0; j < sx.length; j++) if ((sx[j] - x) ** 2 + (sz[j] - z) ** 2 <= R2) n++;
      return n;
    },
    pontosPista: sx.length,
    escolher: (onde, tamanho, alcance, ocupados, quem) => melhorLugar(onde, tamanho, alcance, ocupados, quem)?.pos ?? null,
    escolherPerto(onde, tamanho, raio, alvos, ocupados, quem) {
      // lugar livre que deixa mais alvos (outros macacos) dentro do raio; empate = mais perto do grupo
      const lugares = lugaresValidos(onde, tamanho, quem);
      const R2 = raio * raio;
      let melhor = -1, nota = -Infinity;
      for (const i of lugares) {
        if (ocupados.some((o) => encostam(o, { x: cx[i], z: cz[i], tamanho }))) continue;
        let n = 0, soma = 0;
        for (const [ax, az] of alvos) { const d2 = (ax - cx[i]) ** 2 + (az - cz[i]) ** 2; if (d2 <= R2) n++; soma += Math.sqrt(d2); }
        const v = n * 10000 - soma;
        if (v > nota) { nota = v; melhor = i; }
      }
      return melhor < 0 ? null : [cx[melhor], cz[melhor]];
    },
  };
}
