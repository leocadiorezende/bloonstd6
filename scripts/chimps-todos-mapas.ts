// CHIMPS em todos os mapas: testa, em cada mapa, o guia da comunidade (se tiver), as receitas da comunidade (moldes) e a
// melhor estratégia do próprio site. Gera data/chimps-mapas.json (a tela do Desafio mostra a lista).
// Rodar (leva uns 6 minutos):
// npx rolldown scripts/chimps-todos-mapas.ts --file .wiki-cache/chimps-todos-mapas.mjs --format esm --platform node && node .wiki-cache/chimps-todos-mapas.mjs
import fs from 'node:fs';
import comunidade from '../data/estrategias-comunidade.json';
import { MAPAS } from '../src/dados';
import { desafioPadrao, desafioParaModo, gerarEstrategias, testarEstrategiaComunidade, type Estrategia, type EstrategiaComunidade } from '../src/logica/simulador';

const areas = (id: string) => (fs.existsSync(`data/areas/${id}.json`) ? JSON.parse(fs.readFileSync(`data/areas/${id}.json`, 'utf8')) : null);
const C = comunidade as unknown as { estrategias: EstrategiaComunidade[]; moldes: Omit<EstrategiaComunidade, 'mapa'>[] };

interface Nota { id: string; nome: string; vermelhas: number; amarelas: number; menor: number; primeira_vermelha: number | null; torres: string[]; fora: number }
const notaDe = (id: string, nome: string, e: Estrategia | undefined): Nota | null => {
  if (!e) return null;
  const v = e.rodadas.filter((x) => x.status === 'vermelho');
  return {
    id, nome, vermelhas: v.length, amarelas: e.amarelas, menor: Math.round(Math.min(...e.rodadas.map((x) => x.forca)) * 100) / 100,
    primeira_vermelha: v[0]?.rodada ?? null,
    torres: e.torres.filter((t) => !t.ate).map((t) => (t.tipo === 'heroi' ? t.id : `${t.id} ${t.cp.join('-')}`)),
    fora: e.torres.filter((t) => t.celula === null && t.pos === null).length,
  };
};
const pior = (a: Nota) => a.vermelhas * 1000 + a.amarelas;

const saida: Record<string, { guias: Nota[]; moldes: Nota[]; site: Nota | null; melhor: string | null }> = {};
const t0 = Date.now();
for (const mapa of MAPAS) {
  const a = areas(mapa.id);
  const guias = C.estrategias.filter((e) => e.mapa === mapa.id && e.modo === 'chimps')
    .map((e) => notaDe(e.id, e.nome, testarEstrategiaComunidade(e, a).r.estrategias[0])).filter((x): x is Nota => !!x);
  const moldes = C.moldes.map((m) => notaDe(m.id, m.nome, testarEstrategiaComunidade({ ...m, mapa: mapa.id } as EstrategiaComunidade, a).r.estrategias[0])).filter((x): x is Nota => !!x);
  const r = gerarEstrategias(desafioParaModo({ ...desafioPadrao(), mapa: mapa.id }, 'chimps'), a);
  const site = notaDe(r.estrategias[0]?.id ?? 'site', r.estrategias[0]?.nome ?? '', r.estrategias[0]);
  // guia que venceu no jogo vem primeiro; senão, a que a conta acha melhor (empate: a da comunidade)
  const candidatas = [...moldes, ...(site ? [site] : [])].sort((x, y) => pior(x) - pior(y));
  const melhor = guias[0]?.id ?? candidatas[0]?.id ?? null;
  saida[mapa.id] = { guias, moldes, site, melhor };
  console.log(`${mapa.id}: guia ${guias.map((g) => g.vermelhas).join('/') || '-'} · moldes ${moldes.map((m) => m.vermelhas).join('/')} · site ${site?.vermelhas ?? '-'} (${site?.nome ?? r.erro}) → ${melhor} [${Math.round((Date.now() - t0) / 1000)} s]`);
}
fs.writeFileSync('data/chimps-mapas.json', JSON.stringify({
  _sobre: 'Gerado por scripts/chimps-todos-mapas.ts (não editar à mão). Em cada mapa, no CHIMPS: guias da comunidade daquele mapa, as receitas da comunidade (moldes) e a melhor estratégia do site, com quantas rodadas vermelhas/amarelas a conta do site dá. "melhor" = o guia, se tiver; senão a de menos vermelhas (empate: a da comunidade).',
  gerado_em: new Date().toISOString().slice(0, 10),
  mapas: saida,
}) + '\n');
console.log(`Arquivo: data/chimps-mapas.json · ${Object.keys(saida).length} mapas · ${Math.round((Date.now() - t0) / 1000)} s`);
