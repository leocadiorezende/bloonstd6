// Baixa data/chefoes.json só quando alguma tela precisa (o arquivo é grande: vira um pedaço separado no build).
import { useEffect, useState } from 'react';
import type { ArquivoChefes } from '../tipos';

let promessa: Promise<ArquivoChefes> | null = null;
export function carregarChefoes(): Promise<ArquivoChefes> {
  promessa ??= import('../../data/chefoes.json').then((m) => m.default as unknown as ArquivoChefes);
  return promessa;
}
export function useChefoes(ligado = true): ArquivoChefes | null {
  const [c, setC] = useState<ArquivoChefes | null>(null);
  useEffect(() => { if (ligado) carregarChefoes().then(setC); }, [ligado]);
  return c;
}
/** Rodada em que cada tier aparece (pelo wiki: 40, 60, 80, 100, 120) e a última rodada pra derrotar ele. */
export const rodadaDoTier = (a: ArquivoChefes['regras'], tier: number) => a.rodada_primeiro_tier + a.rodadas_entre_tiers * (tier - 1);
