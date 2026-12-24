// Gera as estratégias em Web Workers: divide as variantes entre até 4 workers ao mesmo tempo e junta na mesma ordem
// (o resultado é igual ao de rodar tudo direto). Sem Worker no navegador, ou se der erro, roda direto como antes.
import { gerarEstrategias, type Desafio, type Estrategia, type Resultado } from './simulador';
import type { AreasMapa, ArquivoChefes } from '../tipos';

const quantos = () => Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));

function direto(d: Desafio, areas: AreasMapa | null, chefes: ArquivoChefes | null): Promise<Resultado> {
  return new Promise((ok) => setTimeout(() => ok(gerarEstrategias(d, areas, chefes)), 30));
}

/** Mesmo que gerarEstrategias, sem travar a tela. `parar` cancela (os workers são encerrados). */
export async function gerarNoFundo(d: Desafio, areas: AreasMapa | null, chefes: ArquivoChefes | null, parar?: AbortSignal): Promise<Resultado | null> {
  if (typeof Worker === 'undefined') return direto(d, areas, chefes);
  const n = quantos();
  const workers: Worker[] = [];
  const fim = () => workers.forEach((w) => w.terminate());
  try {
    const partes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise<{ parte: { i: number; e: Estrategia }[]; erro?: string; soComOQueTem?: Estrategia }>((ok, falha) => {
      const w = new Worker(new URL('./motor.worker.ts', import.meta.url), { type: 'module' });
      workers.push(w);
      w.onmessage = (ev) => (ev.data.ok ? ok(ev.data) : falha(new Error(ev.data.erro)));
      w.onerror = (ev) => falha(new Error(ev.message || 'erro no worker'));
      parar?.addEventListener('abort', () => falha(new DOMException('cancelado', 'AbortError')));
      w.postMessage({ d, areas, chefes, parte: [k, n] });
    })));
    fim();
    const erro = partes.find((p) => p.erro)?.erro;
    if (erro) return gerarEstrategias(d, areas, chefes); // erro de formulário: a mensagem vem igual (e é rápido)
    return gerarEstrategias(d, areas, chefes, { prontas: partes.flatMap((p) => p.parte), soComOQueTem: partes[0]?.soComOQueTem });
  } catch (e) {
    fim();
    if ((e as Error).name === 'AbortError') return null;
    console.info('Worker falhou, calculando direto:', (e as Error).message);
    return direto(d, areas, chefes);
  }
}
