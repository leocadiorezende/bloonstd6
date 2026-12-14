// Aplica BloonsTD6-mapas/dados-chefoes.json (Parte 6, arquivos do jogo): gera data/chefoes.json pro site.
// Uso: node scripts/aplicar-chefoes.mjs   (a lógica fica em scripts/dados-jogo.mjs; rodar duas vezes dá o mesmo arquivo)
import fs from 'node:fs';
import { CHEFOES_JOGO, montarChefoes } from './dados-jogo.mjs';

if (!CHEFOES_JOGO) { console.error('Falta BloonsTD6-mapas/dados-chefoes.json'); process.exit(1); }
const saida = montarChefoes();
fs.writeFileSync('data/chefoes.json', JSON.stringify(saida, null, 2) + '\n');
for (const c of saida.chefoes) {
  const t = c.normal[0], e = c.elite[0];
  const inc = [...new Set([...c.normal, ...c.elite].flatMap((x) => x.incertos))].length;
  console.log(`${c.nome.pt.padEnd(16)} normal ${c.normal.map((x) => x.vida.toLocaleString('pt-BR')).join(' / ')} · elite ${c.elite.map((x) => x.vida.toLocaleString('pt-BR')).join(' / ')} · exige ${t.exige.join('+')} · soltos t1 ${t.soltos.length}/${e.soltos.length} · fora da conta ${inc}`);
}
console.log(`Chefões: ${saida.chefoes.length} · arquivo: data/chefoes.json (${(fs.statSync('data/chefoes.json').size / 1024).toFixed(0)} KB)`);
