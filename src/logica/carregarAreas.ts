// Baixa as áreas de um mapa (data/areas/<id>.json) só quando a tela precisa: cada mapa vira um arquivo separado no build.
import { useEffect, useState } from 'react';
import type { AreasMapa } from '../tipos';

const ARQUIVOS = import.meta.glob<AreasMapa>('../../data/areas/*.json', { import: 'default' });
const cache = new Map<string, Promise<AreasMapa | null>>();

export function carregarAreas(id: string): Promise<AreasMapa | null> {
  const f = ARQUIVOS[`../../data/areas/${id}.json`];
  if (!f) return Promise.resolve(null);
  if (!cache.has(id)) cache.set(id, f().catch(() => null));
  return cache.get(id)!;
}

export function useAreas(id: string, ligado = true): AreasMapa | null {
  const [areas, setAreas] = useState<AreasMapa | null>(null);
  useEffect(() => {
    let vivo = true;
    setAreas(null);
    if (ligado) carregarAreas(id).then((a) => { if (vivo) setAreas(a); });
    return () => { vivo = false; };
  }, [id, ligado]);
  return areas;
}
