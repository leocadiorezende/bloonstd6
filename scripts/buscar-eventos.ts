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
if (ev.falhas.length) {
  console.log(`Resposta incompleta (${ev.falhas.join(', ')}): o arquivo antigo fica como está.`);
} else if (!ev.diarios.length && !ev.chefes.length && !ev.odisseias.length && !ev.corridas.length && !ev.territorios.length) {
  console.log('A Ninja Kiwi respondeu sem eventos: o arquivo antigo fica como está.');
} else {
  // só grava se os eventos mudaram (a hora da busca sozinha não conta): sem isso o site seria publicado à toa
  const semHora = (x: unknown) => JSON.stringify({ ...(x as object), buscado: 0 });
  let antes: unknown = null;
  try { antes = JSON.parse(fs.readFileSync('public/eventos-nk.json', 'utf8')); } catch { /* primeira vez */ }
  if (antes && semHora(antes) === semHora(ev)) { console.log('Eventos iguais aos do site: nada pra atualizar.'); process.exit(0); }
  fs.writeFileSync('public/eventos-nk.json', JSON.stringify(ev) + '\n');
  console.log(`public/eventos-nk.json: ${ev.diarios.length} desafios, ${ev.chefes.length} chefão, ${ev.odisseias.length} odisseia, ${ev.corridas.length} corrida`);
}
