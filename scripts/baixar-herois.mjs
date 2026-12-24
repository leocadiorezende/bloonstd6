// Baixa as páginas dos heróis do Bloons Wiki e mostra os níveis (pra revisão/tradução)
import { pagina, infobox, limparWiki } from './wiki.mjs';
import { upgradesDoWikitext } from './baixar-torres.mjs';

export const HEROIS = [
  'Quincy', 'Gwendolin', 'Striker Jones', 'Obyn Greenfoot', 'Captain Churchill', 'Benjamin', 'Ezili', 'Pat Fusty',
  'Adora', 'Admiral Brickell', 'Etienne', 'Sauda', 'Psi', 'Geraldo', 'Corvus', 'Rosalia', 'Silas', "Dan D'Monke",
];

export async function paginaHeroi(nome, prop = 'wikitext') {
  for (const t of [`${nome} (BTD6)`, nome, `${nome} the Ice Shaper`]) {
    const p = await pagina(t, prop);
    if (!p.erro && /Infobox[ _]Hero/i.test(p.conteudo.slice(0, 4000))) return p;
    if (!p.erro && prop === 'text' && p.conteudo.length > 5000) return p;
  }
  throw new Error('Herói não encontrado: ' + nome);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const h of HEROIS) {
    const p = await paginaHeroi(h);
    const ib = infobox(p.conteudo);
    const niveis = upgradesDoWikitext(p.conteudo).filter((u) => /^Level \d+/.test(u.name));
    console.log(`## ${h} [${p.titulo}] niveis=${niveis.length} | custo: ${limparWiki(ib.cost)} | hab: ${limparWiki(ib.abilities)}`);
    for (const n of niveis) console.log(`${n.name.replace('Level ', '')} :: ${limparWiki(n.description)}`);
  }
}
