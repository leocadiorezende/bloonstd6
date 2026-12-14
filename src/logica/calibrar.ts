// Partidas do dono: "vazou na rodada X" no jogo. Serve pra acertar a conta do site com o que acontece de verdade.
// Fica só no navegador (localStorage). Fator = mediana da força que a conta dava nas rodadas em que vazou (só as que a
// conta achava que davam conta, força ≥ 1×): com o ajuste ligado, a força de toda estratégia é dividida por ele.
import { useEffect, useState } from 'react';

export interface Vazamento {
  quando: string; // data (ISO)
  mapa: string;
  modo: string;
  dificuldade: string;
  rodada: number;
  forca: number; // força que a conta do site dava nessa rodada (× vida)
  estrategia: string;
}
const CHAVE = 'btd6:vazamentos';
const EVENTO = 'btd6:vazamentos-mudou';
/** O ajuste nunca passa disso (um vazamento por erro de clique não deixa a conta pessimista demais). */
export const FATOR_MAX = 3;

export function lerVazamentos(): Vazamento[] {
  try { return JSON.parse(localStorage.getItem(CHAVE) || '[]') as Vazamento[]; } catch { return []; }
}
function salvar(l: Vazamento[]) {
  localStorage.setItem(CHAVE, JSON.stringify(l));
  window.dispatchEvent(new Event(EVENTO));
}
export const anotarVazamento = (v: Omit<Vazamento, 'quando'>) => salvar([...lerVazamentos(), { ...v, quando: new Date().toISOString() }]);
export const apagarVazamento = (i: number) => salvar(lerVazamentos().filter((_, k) => k !== i));

/** Fator de ajuste: mediana da força nas rodadas que vazaram com a conta dizendo ≥ 1×. Sem nenhuma = 1 (sem ajuste). */
export function fatorCalibracao(l: Vazamento[]): number {
  const xs = l.map((v) => v.forca).filter((x) => Number.isFinite(x) && x >= 1).sort((a, b) => a - b);
  if (!xs.length) return 1;
  const m = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
  return Math.min(FATOR_MAX, Math.round(m * 100) / 100);
}

/** Lista de vazamentos que atualiza sozinha quando você anota ou apaga um (em qualquer tela). */
export function useVazamentos(): Vazamento[] {
  const [l, setL] = useState(lerVazamentos);
  useEffect(() => {
    const f = () => setL(lerVazamentos());
    window.addEventListener(EVENTO, f);
    window.addEventListener('storage', f);
    return () => { window.removeEventListener(EVENTO, f); window.removeEventListener('storage', f); };
  }, []);
  return l;
}
