// Baixa do Bloons Wiki, pra cada macaco (uso pessoal, autorizado pelo dono em 12/12/2026):
//  - ícone de cada upgrade        -> public/img/upgrades/<macaco>/<caminho>-<tier>.png   (caminho 0 = cima, 1 = meio, 2 = baixo)
//  - aparência em cada tier       -> public/img/aparencia/<macaco>/<x-y-z>.png          (0-0-0 e os 15 tiers)
//  - cenas de crosspath do wiki   -> public/img/aparencia/<macaco>/<x-y-z>-crosspaths.png (várias combinações lado a lado)
// e grava a lista em data/imagens-upgrades.json. Não sobrescreve imagem que já existe.
// Uso: node scripts/baixar-imagens-upgrades.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pagina, infobox } from './wiki.mjs';
import { TORRES, paginaTorre, upgradesDoWikitext } from './baixar-torres.mjs';

const UA = { 'User-Agent': 'btd6-site-pessoal/1.0 (uso local)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const idTorre = (s) => s.toLowerCase().replace(/[#']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const arquivoDe = (v) => (v || '').match(/([^[\]|:=\n<>]+\.(png|jpg|jpeg|webp|gif))/i)?.[1]?.trim();

async function api(params) {
  for (let t = 1; t <= 4; t++) {
    try {
      const r = await fetch('https://bloons.fandom.com/api.php?' + new URLSearchParams({ format: 'json', ...params }), { headers: UA });
      if (r.ok) return await r.json();
    } catch {}
    await sleep(800 * t);
  }
  throw new Error('API do wiki não respondeu');
}

async function baixar(arquivo, destino, largura) {
  if (fs.existsSync(destino)) return 'já existe';
  const d = await api({ action: 'query', titles: 'File:' + arquivo, prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: String(largura) });
  const info = Object.values(d.query.pages)[0]?.imageinfo?.[0];
  if (!info) return 'sem imagem no wiki';
  const url = info.width > largura ? info.thumburl || info.url : info.url;
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) {
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        fs.writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
        await sleep(80);
        return 'ok';
      }
    } catch {}
    await sleep(800 * t);
  }
  return 'erro ao baixar';
}

// todas as imagens "XYZ-Nome.png" do wiki (aparências e cenas de crosspath)
async function listaAparencias() {
  const out = [];
  let cont = {};
  for (let i = 0; i < 30; i++) {
    const d = await api({ action: 'query', list: 'allimages', aifrom: '000-', aito: '556', ailimit: '500', ...cont });
    out.push(...d.query.allimages.map((x) => x.name));
    if (!d.continue) break;
    cont = d.continue;
  }
  return out.filter((n) => /^[0-5]{3}-[A-Za-z]+\.(png|jpg|jpeg|webp)$/i.test(n));
}

const towers = JSON.parse(fs.readFileSync('data/towers.json', 'utf8')).macacos;
const todas = await listaAparencias();
const saida = {};
const falhas = [];
let ok = 0;

for (const nome of TORRES) {
  const id = idTorre(nome);
  const m = towers.find((t) => t.id === id);
  if (!m) { falhas.push(`${nome}: não está no towers.json`); continue; }
  const w = (await paginaTorre(nome, 'wikitext')).conteudo;
  const ups = upgradesDoWikitext(w);
  const reg = { icones: {}, tiers: {}, crosspaths: {}, nomes_arquivo: {} };

  // 1) ícones dos upgrades + aparência de cada tier (vem da página do upgrade)
  for (let c = 0; c < 3; c++) {
    for (let t = 1; t <= 5; t++) {
      const u = m.caminhos[c].upgrades[t - 1];
      const doWiki = ups.find((x) => x.name.toLowerCase() === u.nome.en.toLowerCase()) || ups[c * 5 + t - 1];
      const icone = arquivoDe(doWiki?.image);
      if (icone) {
        const r = await baixar(icone, `public/img/upgrades/${id}/${c}-${t}.png`, 128);
        if (r === 'ok' || r === 'já existe') { reg.icones[`${c}-${t}`] = true; ok++; } else falhas.push(`${nome} ${u.nome.en} (ícone): ${r}`);
      } else falhas.push(`${nome} ${u.nome.en}: sem ícone na página do macaco`);

      let p = await pagina(doWiki?.link || u.nome.en, 'wikitext');
      if (p.erro) p = await pagina(`${u.nome.en} (BTD6)`, 'wikitext');
      const aparencia = p.erro ? null : arquivoDe(infobox(p.conteudo).image);
      const cp = [0, 0, 0]; cp[c] = t;
      const chave = cp.join('-');
      if (aparencia) {
        const r = await baixar(aparencia, `public/img/aparencia/${id}/${chave}.png`, 320);
        if (r === 'ok' || r === 'já existe') { reg.tiers[chave] = true; reg.nomes_arquivo[chave] = aparencia; ok++; } else falhas.push(`${nome} ${chave} (aparência): ${r}`);
      } else falhas.push(`${nome} ${chave}: sem imagem de aparência na página do upgrade`);
    }
  }

  // 2) base 0-0-0 e cenas de crosspath: descobre o "nome de arquivo" do macaco (ex.: DartMonkey)
  const chaveArq = Object.values(reg.nomes_arquivo).map((f) => f.match(/^\d{3}-([A-Za-z]+)\./)?.[1]).find(Boolean);
  if (chaveArq) {
    const base = todas.find((f) => f.startsWith('000-' + chaveArq + '.'));
    if (base) {
      const r = await baixar(base, `public/img/aparencia/${id}/0-0-0.png`, 320);
      if (r === 'ok' || r === 'já existe') { reg.tiers['0-0-0'] = true; ok++; } else falhas.push(`${nome} 0-0-0: ${r}`);
    }
    // tiers sem imagem na página do upgrade: tenta o arquivo "XYZ-Nome.png" direto
    for (let c = 0; c < 3; c++) for (let t = 1; t <= 5; t++) {
      const cp = [0, 0, 0]; cp[c] = t;
      const chave = cp.join('-');
      if (reg.tiers[chave]) continue;
      const f = todas.find((x) => x.startsWith(cp.join('') + '-' + chaveArq + '.'));
      if (!f) continue;
      const r = await baixar(f, `public/img/aparencia/${id}/${chave}.png`, 320);
      if (r === 'ok' || r === 'já existe') { reg.tiers[chave] = true; ok++; falhas.splice(falhas.findIndex((x) => x.startsWith(`${nome} ${chave}:`)), 1); }
    }
    for (const f of todas) {
      const mm = f.match(/^(\d)(\d)(\d)-([A-Za-z]+?)(Crosspaths|Crosspathing)\./);
      if (!mm || !(chaveArq.includes(mm[4]) || mm[4].includes(chaveArq))) continue;
      const chave = `${mm[1]}-${mm[2]}-${mm[3]}`;
      const r = await baixar(f, `public/img/aparencia/${id}/${chave}-crosspaths.png`, 640);
      if (r === 'ok' || r === 'já existe') { reg.crosspaths[chave] = true; ok++; } else falhas.push(`${nome} ${f}: ${r}`);
    }
  } else falhas.push(`${nome}: não achei o nome de arquivo das aparências`);

  delete reg.nomes_arquivo;
  saida[id] = { icones: Object.keys(reg.icones).sort(), tiers: Object.keys(reg.tiers).sort(), crosspaths: Object.keys(reg.crosspaths).sort() };
  console.log(`${nome}: ${saida[id].icones.length} ícones, ${saida[id].tiers.length} aparências, ${saida[id].crosspaths.length} cenas de crosspath`);
}

fs.writeFileSync('data/imagens-upgrades.json', JSON.stringify({
  _sobre: 'Quais imagens de upgrade existem em public/img/upgrades e public/img/aparencia (gerado por scripts/baixar-imagens-upgrades.mjs, imagens do Bloons Wiki).',
  consultado_em: new Date().toISOString().slice(0, 10), fonte: 'https://bloons.fandom.com', macacos: saida,
}, null, 1) + '\n');
console.log('\nImagens ok:', ok, '| falhas:', falhas.length ? '\n - ' + falhas.join('\n - ') : 'nenhuma');
