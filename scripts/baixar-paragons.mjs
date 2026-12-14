// Baixa imagem, preço e frase dos Paragons do Bloons Wiki (uso pessoal, autorizado pelo dono do site em 12/12/2026).
// Imagens: public/img/paragons/<id-do-macaco>.png (não sobrescreve). Dados: data/paragons.json.
// Uso: node scripts/baixar-paragons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pagina, infobox } from './wiki.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// nomes em português que vieram de prints do jogo (os outros ficam em inglês até chegar o nome oficial)
const NOME_PT = { 'spike-factory': 'Fábrica de Munições Megamassivas' };
const DIF = { Easy: 'easy', Medium: 'medium', Hard: 'hard', Impoppable: 'impoppable' };

async function baixar(arquivo, destino) {
  if (fs.existsSync(destino)) return 'já existe';
  const u = 'https://bloons.fandom.com/api.php?' + new URLSearchParams({ action: 'query', titles: 'File:' + arquivo, prop: 'imageinfo', iiprop: 'url', iiurlwidth: '320', format: 'json' });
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

const torres = JSON.parse(fs.readFileSync('data/towers.json', 'utf8')).macacos.filter((m) => m.paragon);
const paragons = {};
const falhas = [];
for (const m of torres) {
  const p = await pagina(m.paragon);
  if (p.erro) { falhas.push(`${m.id}: página não achada`); continue; }
  const ib = infobox(p.conteudo);
  const preco = {};
  for (const [, valor, dif] of String(ib.cost || '').matchAll(/\$([\d,.]+)\s*\(\[\[[^\]|]*\|?(Easy|Medium|Hard|Impoppable)/g)) preco[DIF[dif]] = Number(valor.replace(/[,.]/g, ''));
  const frase = (p.conteudo.match(/\{\{quote\|([^|}]+)\|In-game description\}\}/i) || [])[1]?.trim() || null;
  const img = (String(ib.image || '').match(/([^[\]|:=\n<>]+\.(png|jpg|jpeg|webp))/i) || [])[1]?.trim();
  const r = img ? await baixar(img, `public/img/paragons/${m.id}.png`) : 'sem nome de imagem';
  if (r !== 'ok' && r !== 'já existe') falhas.push(`${m.id}: ${r}`);
  if (Object.keys(preco).length !== 4) falhas.push(`${m.id}: preço incompleto`);
  paragons[m.id] = { nome: { en: m.paragon, pt: NOME_PT[m.id] ?? null }, preco, descricao_jogo: frase };
}
fs.writeFileSync('data/paragons.json', JSON.stringify({
  _sobre: 'Paragons de cada macaco: nome, preço por dificuldade e frase do jogo (em inglês). Fonte: Bloons Wiki. "pt" = nome oficial em português quando veio de print do jogo (null = ainda não sei). Gerado por scripts/baixar-paragons.mjs.',
  fonte: 'https://bloons.fandom.com (páginas dos Paragons)',
  paragons,
}, null, 2) + '\n');
console.log('Paragons:', Object.keys(paragons).length, '| falhas:', falhas.length ? '\n - ' + falhas.join('\n - ') : 'nenhuma');
