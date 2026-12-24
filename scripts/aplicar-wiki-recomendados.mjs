// Torres e heróis que o Bloons Wiki recomenda pra cada mapa (seção "Strategy" → "Recommended towers and upgrades").
// Lê pela API do wiki (bloonswiki.com/api.php) e gera data/recomendados-wiki.json. Rodar: node scripts/aplicar-wiki-recomendados.mjs
// Guarda só o que a tabela aponta (macaco + montagem da imagem, ex. "BTD6 500-MonkeyBuccaneer.png", ou herói) e o link da página.
import fs from 'node:fs';

const MAPAS = JSON.parse(fs.readFileSync('data/maps.json', 'utf8'));
const LISTA = MAPAS.mapas ?? MAPAS;
const TORRES = JSON.parse(fs.readFileSync('data/towers.json', 'utf8')).macacos;
const HEROIS = JSON.parse(fs.readFileSync('data/heroes.json', 'utf8')).herois;
const nz = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const ID = new Map();
for (const m of TORRES) { ID.set(nz(m.nome.en), m.id); ID.set(nz(m.nome.en).replace(/monkey$/, ''), m.id); ID.set(nz(m.id), m.id); }
const HER = new Map(HEROIS.map((h) => [nz(h.nome.en), h.id]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wikitexto(titulo) {
  for (const t of [titulo, `${titulo} (BTD6)`]) {
    const u = `https://www.bloonswiki.com/api.php?action=parse&page=${encodeURIComponent(t.replace(/ /g, '_'))}&prop=wikitext&format=json&redirects=1`;
    const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (site pessoal btd6)' } });
    const j = await r.json().catch(() => null);
    if (j?.parse?.wikitext) return { texto: j.parse.wikitext['*'], pagina: j.parse.title };
  }
  return null;
}

const saida = {};
for (const mapa of LISTA) {
  const w = await wikitexto(mapa.nome.en);
  await sleep(500);
  if (!w) { console.log(`${mapa.id}: página não achada`); continue; }
  const i = w.texto.search(/===\s*Recommended towers/i);
  if (i < 0) { console.log(`${mapa.id}: sem tabela de recomendados`); continue; }
  const fimTabela = w.texto.indexOf('|}', i);
  const tabela = w.texto.slice(i, fimTabela > 0 ? fimTabela : undefined);
  const montagens = [], herois = [];
  for (const [, arq] of tabela.matchAll(/File:BTD6 ([^|\]]+)\.png/g)) {
    const cp = arq.match(/^(\d)(\d)(\d)-(.+)$/);
    if (cp) {
      const id = ID.get(nz(cp[4]));
      if (!id) { console.log(`  ${mapa.id}: macaco desconhecido ${cp[4]}`); continue; }
      const c = [Number(cp[1]), Number(cp[2]), Number(cp[3])];
      if (!montagens.some((x) => x.id === id && x.cp.join() === c.join())) montagens.push({ id, cp: c });
    } else {
      const h = HER.get(nz(arq.replace(/Portrait.*$/i, '')));
      if (h && !herois.includes(h)) herois.push(h);
    }
  }
  if (!montagens.length && !herois.length) continue;
  saida[mapa.id] = { pagina: `https://www.bloonswiki.com/${w.pagina.replace(/ /g, '_')}`, herois, montagens };
  console.log(`${mapa.id}: ${herois.join(', ') || '-'} | ${montagens.map((m) => `${m.id} ${m.cp.join('-')}`).join(', ')}`);
}
fs.writeFileSync('data/recomendados-wiki.json', JSON.stringify({
  _sobre: 'Gerado por scripts/aplicar-wiki-recomendados.mjs (não editar à mão). Em cada mapa: heróis e montagens da tabela "Recommended towers and upgrades" da página do mapa no Bloons Wiki (bloonswiki.com, conteúdo CC BY-SA). O site testa isso como a estratégia "Recomendada pelo Bloons Wiki".',
  gerado_em: new Date().toISOString().slice(0, 10),
  mapas: saida,
}, null, 1) + '\n');
console.log(`data/recomendados-wiki.json: ${Object.keys(saida).length} mapas`);
