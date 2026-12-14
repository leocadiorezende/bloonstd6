// Baixa as páginas de todos os macacos e de todos os upgrades do Bloons Wiki pra .wiki-cache/
import { pagina } from './wiki.mjs';

export const TORRES = [
  'Dart Monkey', 'Boomerang Monkey', 'Bomb Shooter', 'Tack Shooter', 'Ice Monkey', 'Glue Gunner', 'Desperado',
  'Sniper Monkey', 'Monkey Sub', 'Monkey Buccaneer', 'Monkey Ace', 'Heli Pilot', 'Mortar Monkey', 'Dartling Gunner',
  'Wizard Monkey', 'Super Monkey', 'Ninja Monkey', 'Alchemist', 'Druid', 'Mermonkey', 'Skywarden',
  'Banana Farm', 'Spike Factory', 'Monkey Village', 'Engineer Monkey', 'Beast Handler', 'Bloonscrapper',
];

export async function paginaTorre(nome, prop) {
  for (const t of [`${nome} (BTD6)`, nome]) {
    const p = await pagina(t, prop);
    if (!p.erro && /Bloons TD 6|BTD6/.test(p.conteudo.slice(0, 3000))) return p;
  }
  throw new Error('Página não encontrada: ' + nome);
}

export function upgradesDoWikitext(w) {
  const lista = [];
  const re = /\{\{Upgrade\s*\n/g;
  let m;
  while ((m = re.exec(w))) {
    // acha o fim do template contando chaves
    let nivel = 1, j = m.index + 2;
    for (; j < w.length - 1 && nivel > 0; j++) {
      if (w[j] === '{' && w[j + 1] === '{') { nivel++; j++; }
      else if (w[j] === '}' && w[j + 1] === '}') { nivel--; j++; }
    }
    const corpo = w.slice(m.index + m[0].length, j - 1);
    const d = {};
    let chave = null;
    for (const linha of corpo.split('\n')) {
      const mm = linha.match(/^\s*\|\s*([\w-]+)\s*=\s*(.*?)\s*(\}\})?\s*$/);
      if (mm) { chave = mm[1]; d[chave] = mm[2].trim(); }
      else if (chave && linha.trim()) d[chave] += '\n' + linha.trim(); // valor em várias linhas
    }
    for (const k of Object.keys(d)) d[k] = d[k].replace(/\s*\}+\s*$/, '');
    if (d.name) lista.push(d);
  }
  return lista;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let total = 0, faltando = [];
  for (const nome of TORRES) {
    const w = await paginaTorre(nome, 'wikitext');
    await paginaTorre(nome, 'text');
    const ups = upgradesDoWikitext(w.conteudo);
    for (const u of ups) {
      const alvo = u.link || u.name;
      let p = await pagina(alvo, 'wikitext');
      if (p.erro) p = await pagina(`${u.name} (BTD6)`, 'wikitext');
      if (p.erro) faltando.push(`${nome}: ${u.name}`);
      total++;
    }
    console.log(`${nome}: ${ups.length} upgrades`);
  }
  console.log('Total de upgrades:', total, '| páginas não encontradas:', faltando.length, faltando);
}
