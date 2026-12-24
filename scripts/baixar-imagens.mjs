// Baixa imagens do Bloons Wiki pra public/img/<tipo>/<id>.png (uso pessoal, autorizado pelo dono do site em 12/12/2026).
// Não sobrescreve imagem que já existe (as suas ficam). Uso: node scripts/baixar-imagens.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pagina, infobox } from './wiki.mjs';
import { TORRES, paginaTorre } from './baixar-torres.mjs';
import { HEROIS, paginaHeroi } from './baixar-herois.mjs';
import { MAPAS, paginaMapa } from './baixar-mapas.mjs';

const id = (s) => s.toLowerCase().replace(/[#']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const nomeArquivo = (ib) => ((ib.image || ib.image1 || '').match(/([^[\]|:=\n<>]+\.(png|jpg|jpeg|webp|gif))/i) || [])[1]?.trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function baixar(arquivo, destino, largura) {
  if (fs.existsSync(destino)) return 'já existe';
  const u = 'https://bloons.fandom.com/api.php?' + new URLSearchParams({ action: 'query', titles: 'File:' + arquivo, prop: 'imageinfo', iiprop: 'url', iiurlwidth: String(largura), format: 'json' });
  const d = await (await fetch(u, { headers: { 'User-Agent': 'btd6-site-pessoal/1.0' } })).json();
  const info = Object.values(d.query.pages)[0]?.imageinfo?.[0];
  if (!info) return 'sem imagem no wiki';
  const r = await fetch(info.thumburl || info.url, { headers: { 'User-Agent': 'btd6-site-pessoal/1.0' } });
  if (!r.ok) return 'erro ' + r.status;
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
  await sleep(120);
  return 'ok';
}

const BALOES = {
  red: 'Red Bloon', blue: 'Blue Bloon', green: 'Green Bloon', yellow: 'Yellow Bloon', pink: 'Pink Bloon', black: 'Black Bloon',
  white: 'White Bloon', purple: 'Purple Bloon', lead: 'Lead Bloon', zebra: 'Zebra Bloon', rainbow: 'Rainbow Bloon', ceramic: 'Ceramic Bloon',
  'super-ceramic': 'Super Ceramic Bloon', moab: 'MOAB', bfb: 'BFB', zomg: 'ZOMG', ddt: 'DDT', bad: 'BAD',
};

const res = { ok: 0, falhas: [] };
const anota = (tipo, nome, r) => { if (r === 'ok' || r === 'já existe') res.ok++; else res.falhas.push(`${tipo} ${nome}: ${r}`); };

for (const n of TORRES) {
  const arq = nomeArquivo(infobox((await paginaTorre(n, 'wikitext')).conteudo));
  anota('macaco', n, arq ? await baixar(arq, `public/img/towers/${id(n)}.png`, 256) : 'sem nome de imagem');
}
for (const n of HEROIS) {
  const arq = nomeArquivo(infobox((await paginaHeroi(n)).conteudo));
  anota('herói', n, arq ? await baixar(arq, `public/img/heroes/${id(n)}.png`, 256) : 'sem nome de imagem');
}
for (const [bid, pag] of Object.entries(BALOES)) {
  const p = await pagina(pag);
  const arq = p.erro ? null : nomeArquivo(infobox(p.conteudo));
  anota('balão', bid, arq ? await baixar(arq, `public/img/bloons/${bid}.png`, 256) : 'sem nome de imagem');
}
for (const lista of Object.values(MAPAS)) {
  for (const n of lista) {
    const p = await paginaMapa(n);
    const arq = p ? nomeArquivo(infobox(p.conteudo)) : null;
    anota('mapa', n, arq ? await baixar(arq, `public/img/maps/${id(n)}.png`, 1024) : 'sem nome de imagem');
  }
}
console.log('Imagens ok:', res.ok, '| falhas:', res.falhas.length ? '\n - ' + res.falhas.join('\n - ') : 'nenhuma');
