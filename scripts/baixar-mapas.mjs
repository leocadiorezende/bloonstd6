// Baixa as páginas dos mapas do Bloons Wiki (lista do docs/regras-base.md)
import { pagina, infobox, limparWiki } from './wiki.mjs';

export const MAPAS = {
  Beginner: ['Monkey Meadow', 'In the Loop', 'Tree Stump', 'Town Center', 'Cubism', 'Four Circles', 'Hedge', 'End of the Road', 'Logs', 'Frozen Over', 'Alpine Run', 'Park Path', 'Carved', 'Winter Park', 'Candy Falls', 'Lotus Island', 'Skates', 'Resort', 'The Cabin', 'Scrapyard', 'One Two Tree', 'Middle of the Road', 'Tinkerton', 'Spa Pits', "Three Mines 'Round", 'Skull Tweak'],
  Intermediate: ['Cracked', 'Streambed', 'Chutes', 'Rake', 'Spice Islands', 'Firing Range', 'Downstream', 'Haunted', 'Moon Landing', 'KartsNDarts', 'Spring Spring', "Adora's Temple", 'Bazaar', 'Encrypted', 'Balance', 'Bloonarius Prime', 'Quiet Street', 'Quarry', 'Covered Garden', 'Polyphemus', 'Water Park', 'Sulfur Springs', 'Luminous Cove', 'Ancient Portal', 'Lost Crevasse', 'Scrapyard Derby'],
  Advanced: ['Off the Coast', 'Cornfield', 'Underground', 'High Finance', 'Another Brick', 'Peninsula', "Pat's Pond", 'Cargo', 'Spillway', 'Geared', 'Mesa', 'X Factor', 'Sunken Columns', 'Midnight Mansion', 'Erosion', 'Dark Path', 'Castle Revenge', 'Last Resort', 'Enchanted Glade', 'Sunset Gulch', 'Party Parade', 'Mushroom Grotto', 'Ascent', 'Ship Capture'],
  Expert: ['Flooded Valley', 'Infernal', 'Bloody Puddles', 'Workshop', 'Quad', 'Dark Castle', 'Muddy Puddles', '#Ouch', 'Glacial Trail', 'Dark Dungeons', 'Sanctuary', 'Ravine', 'Tricky Tracks'],
};

export async function paginaMapa(nome) {
  for (const t of [nome === '#Ouch' ? 'Ouch' : nome, `${nome} (BTD6)`, `${nome} (map)`]) {
    const p = await pagina(t);
    if (!p.erro && /Infobox[ _/]Track/i.test(p.conteudo)) return p;
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [dif, lista] of Object.entries(MAPAS)) {
    for (const n of lista) {
      const p = await paginaMapa(n);
      if (!p) { console.log('FALTA', dif, n); continue; }
      const ib = infobox(p.conteudo);
      const f = (k) => limparWiki(ib[k.toLowerCase()] || '').slice(0, 60);
      console.log([dif, n, p.titulo, f('Difficulty'), f('Debut'), f('Water?'), f('Entrances'), f('Exits'), f('Removable Object?')].join(' | '));
    }
  }
}
