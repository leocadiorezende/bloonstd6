// Gera data/fazenda.json (renda de cada montagem da Fazenda de Bananas) a partir do BloonsTD6-mapas/dados-renda-e-zonas.json.
// Uso: node scripts/aplicar-renda.mjs   (a lógica fica em scripts/dados-jogo.mjs; rodar duas vezes dá o mesmo arquivo)
import fs from 'node:fs';
import { montarFazenda } from './dados-jogo.mjs';

const f = montarFazenda();
if (!f) { console.error('Falta BloonsTD6-mapas/dados-renda-e-zonas.json (BananaFarm)'); process.exit(1); }
fs.writeFileSync('data/fazenda.json', JSON.stringify(f, null, 1) + '\n');
console.log(`Montagens da fazenda: ${Object.keys(f.montagens).length} · data/fazenda.json`);
