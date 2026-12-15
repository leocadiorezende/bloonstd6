// Web Worker: roda uma parte das estratégias fora da tela (a tela não trava e vários rodam ao mesmo tempo).
import { gerarEstrategias, type Desafio } from './simulador';
import type { AreasMapa, ArquivoChefes } from '../tipos';

self.onmessage = (ev: MessageEvent<{ d: Desafio; areas: AreasMapa | null; chefes: ArquivoChefes | null; parte: [number, number] }>) => {
  const { d, areas, chefes, parte } = ev.data;
  try {
    const r = gerarEstrategias(d, areas, chefes, { parte });
    (self as unknown as Worker).postMessage({ ok: true, parte: r.parte ?? [], erro: r.erro, soComOQueTem: r.soComOQueTem });
  } catch (e) {
    (self as unknown as Worker).postMessage({ ok: false, erro: String((e as Error)?.message ?? e) });
  }
};
