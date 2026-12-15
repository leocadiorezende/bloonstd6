// Busca os eventos do jogo na Ninja Kiwi (mesma conta do site) e grava public/eventos-nk.json, que vai junto no site.
// Assim o "🎮 Agora no jogo" funciona mesmo quando o navegador não consegue falar com a Ninja Kiwi.
// Roda sozinho no scripts/publicar.mjs. À mão:
// npx rolldown scripts/buscar-eventos.ts --file .wiki-cache/buscar-eventos.mjs --format esm --platform node && node .wiki-cache/buscar-eventos.mjs
import fs from 'node:fs';
import { buscarEventos } from '../src/logica/ninjaKiwi';

let ev = await buscarEventos(true);
for (let k = 0; k < 2 && ev.falhas.length; k++) {
  console.log(`não veio: ${ev.falhas.join(', ')}; tentando de novo...`);
  await new Promise((ok) => setTimeout(ok, 3000));
  ev = await buscarEventos(true);
}
if (!ev.diarios.length && !ev.chefes.length && !ev.odisseias.length) {
  console.log('A Ninja Kiwi não respondeu: o arquivo antigo fica como está.');
} else {
  fs.writeFileSync('public/eventos-nk.json', JSON.stringify(ev) + '\n');
  console.log(`public/eventos-nk.json: ${ev.diarios.length} desafios, ${ev.chefes.length} chefão, ${ev.odisseias.length} odisseia, ${ev.corridas.length} corrida${ev.falhas.length ? ` (não veio: ${ev.falhas.join(', ')})` : ''}`);
}
