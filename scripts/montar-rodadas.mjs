// Monta data/rounds.json a partir da tabela "Rounds (BTD6)" do Bloons Wiki (rodadas normais 1 a 140)
import fs from 'node:fs';
import { pagina, htmlParaTexto } from './wiki.mjs';

const p = await pagina('Rounds (BTD6)', 'text');
const h = p.conteudo;
const tabela = h.slice(h.indexOf('<table'), h.indexOf('</table>') + 8);
const linhas = [...tabela.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((m) =>
  [...m[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => htmlParaTexto(c[1]).replace(/\s+/g, ' ').trim()),
);

const TIPOS = {
  red: 'red', blue: 'blue', green: 'green', yellow: 'yellow', pink: 'pink', black: 'black', white: 'white', purple: 'purple',
  lead: 'lead', zebra: 'zebra', rainbow: 'rainbow', ceramic: 'ceramic', moab: 'moab', bfb: 'bfb', zomg: 'zomg', ddt: 'ddt', bad: 'bad',
};
const num = (s) => (s ? Number(String(s).replace(/[$,]/g, '')) : null);

function lerSpawns(texto) {
  const limpo = texto.replace(/\(.*?\)/g, '').trim();
  const out = [];
  const problemas = [];
  for (const parte of limpo.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = parte.match(/^(\d+)?\s*(.+)$/);
    const qtd = m[1] ? Number(m[1]) : 1;
    const palavras = m[2].toLowerCase().replace(/s$/, '').split(/\s+/);
    const tipo = TIPOS[palavras[palavras.length - 1].replace(/s$/, '')];
    const props = palavras.slice(0, -1).filter((w) => ['camo', 'regrow', 'fortified'].includes(w));
    if (!tipo || props.length !== palavras.length - 1) { problemas.push(parte); continue; }
    out.push({ id: tipo, qtd, props });
  }
  return { baloes: out, problemas };
}

function xpRodada(r) {
  if (r <= 20) return 40 + 20 * (r - 1);
  if (r <= 50) return 420 + 40 * (r - 20);
  return xpRodada(50) + 90 * (r - 50);
}

function ameacas(baloes, rodada) {
  const a = new Set();
  for (const b of baloes) {
    if (b.props.includes('camo') || b.id === 'ddt' || b.id === 'bad') a.add('camo');
    if (b.props.includes('fortified')) a.add('fortified');
    if (b.props.includes('regrow')) a.add('regrow');
    if (b.id === 'lead' || b.id === 'ddt' || b.id === 'bad') a.add('lead');
    if (b.id === 'purple') a.add('purple');
    if (['black', 'zebra', 'rainbow', 'ceramic', 'moab', 'bfb', 'zomg', 'lead'].includes(b.id)) a.add('black');
    if (['white', 'zebra', 'rainbow', 'ceramic', 'moab', 'bfb', 'zomg'].includes(b.id)) a.add('white');
    if (b.id === 'ceramic') a.add(rodada >= 81 ? 'super_ceramic' : 'ceramic');
    if (['moab', 'bfb', 'zomg', 'ddt', 'bad'].includes(b.id)) a.add('moab');
    if (['bfb', 'zomg', 'bad'].includes(b.id)) a.add('bfb');
    if (['zomg', 'bad'].includes(b.id)) a.add('zomg');
    if (b.id === 'ddt' || b.id === 'bad') a.add('ddt');
    if (b.id === 'bad') a.add('bad');
  }
  return [...a];
}

const rodadas = [];
const avisos = [];
for (const l of linhas) {
  const r = Number(l[0]);
  if (!Number.isInteger(r) || l.length < 6 || r > 140) continue;
  const { baloes, problemas } = lerSpawns(l[1]);
  if (problemas.length) avisos.push(`Rodada ${r}: não entendi "${problemas.join('; ')}"`);
  const nota = (l[1].match(/\((.*?)\)/) || [])[1] || null;
  rodadas.push({
    rodada: r,
    texto_wiki: l[1],
    baloes,
    xp: xpRodada(r),
    rbe: num(l[2]),
    dinheiro_estouros: num(l[3]),
    // a coluna "Total" do wiki corta o bônus da 51 em diante; o certo é estouros + 100 + rodada (ver _sobre)
    dinheiro_total: num(l[3]) !== null ? num(l[3]) + 100 + r : r === 1 ? num(l[4]) - 650 : num(l[4]),
    ameacas: ameacas(baloes, r),
    ...(nota ? { nota } : {}),
    verificar: problemas.length > 0,
    verificar_campos: problemas.length ? ['baloes'] : [],
  });
}

fs.writeFileSync('data/rounds.json', JSON.stringify({
  _sobre: 'Rodadas normais do Bloons TD 6 (modo Standard), da tabela "Rounds (BTD6)" do Bloons Wiki. dinheiro_estouros = dinheiro dos balões estourados (já com a taxa de fim de jogo). dinheiro_total = estouros + bônus de fim de rodada (100 + número da rodada). O bônus não sofre a taxa por estouro: assim dizem o texto do wiki, a calculadora do topper64 e o bot Cyber Quincy (github.com/hemisemidemipresent/cyberquincy, igual nas rodadas 1 a 100). A coluna "Total" da tabela do wiki corta o bônus da 51 em diante e por isso não é usada. Na rodada 1 o wiki soma os $650 iniciais; aqui eles foram tirados. Depois da rodada 140 o jogo sorteia as rodadas, por isso elas não estão aqui. Rodadas alternativas (ABR) e Apopalypse não estão incluídas.',
  versao_jogo: '58.2',
  consultado_em: new Date().toISOString().slice(0, 10),
  fonte: 'https://bloons.fandom.com/wiki/Rounds_(BTD6)',
  regras_xp: {
    fonte: 'https://bloons.fandom.com/wiki/Experience_Points',
    xp_rodada: 'rodada 1 = 40; +20 por rodada até a 20; +40 por rodada da 21 à 50; +90 por rodada da 51 em diante',
    bonus_mapa: { Beginner: 1.0, Intermediate: 1.1, Advanced: 1.2, Expert: 1.3 },
    freeplay: '30% até a rodada 100, 10% depois (depois de vencer e continuar)',
    xp_torre: 'o XP da rodada é dividido entre os macacos pelo dinheiro gasto em cada um (herói não conta)',
  },
  regras_dinheiro: {
    bonus_fim_rodada: '100 + número da rodada (não sofre a taxa_por_estouro)',
    por_estouro: 1,
    taxa_por_estouro: [{ a_partir: 51, pct: 50 }, { a_partir: 61, pct: 20 }, { a_partir: 86, pct: 10 }, { a_partir: 101, pct: 5 }, { a_partir: 121, pct: 4 }],
  },
  rodadas,
}, null, 2) + '\n');
console.log('Rodadas:', rodadas.length, '| avisos:', avisos.length ? '\n - ' + avisos.join('\n - ') : 'nenhum');
