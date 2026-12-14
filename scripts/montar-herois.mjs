// Monta data/heroes.json (wiki em .wiki-cache/ + scripts/traducoes-herois.json)
import fs from 'node:fs';
import { infobox, limparWiki } from './wiki.mjs';
import { upgradesDoWikitext } from './baixar-torres.mjs';
import { HEROIS, paginaHeroi } from './baixar-herois.mjs';
import { aplicarHeroi } from './dados-jogo.mjs';

const trad = JSON.parse(fs.readFileSync('scripts/traducoes-herois.json', 'utf8'));
const id = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const TODAS = ['camo', 'lead', 'purple', 'black', 'white', 'frozen', 'moab'];

function precoDoInfobox(campo) {
  const t = limparWiki(campo || '').split(/Hero Favors|\| \| :/)[0];
  const pega = (dif) => {
    const m = t.match(new RegExp(`\\$\\s*([\\d,]+)\\s*\\(${dif}`, 'i'));
    return m ? Number(m[1].replace(/,/g, '')) : null;
  };
  return { easy: pega('Easy'), medium: pega('Medium'), hard: pega('Hard'), impoppable: pega('Impoppable') };
}

const herois = [];
for (const nome of HEROIS) {
  const t = trad[nome];
  const p = await paginaHeroi(nome);
  const ib = infobox(p.conteudo);
  const niveisWiki = upgradesDoWikitext(p.conteudo).filter((u) => /^Level \d+$/.test(u.name));
  if (niveisWiki.length !== 20 || t.niveis.length !== 20) throw new Error('Níveis incompletos: ' + nome);
  const habilidades = limparWiki(ib.abilities || '').split('|').map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = s.match(/^(.*?)\s*\(Level (\d+)\+?\)/);
    return m ? { nivel: Number(m[2]), nome: m[1].trim() } : { nivel: null, nome: s };
  });
  for (const h of habilidades) {
    if (h.nivel === null) {
      const i = niveisWiki.findIndex((u) => limparWiki(u.description || '').includes(h.nome));
      if (i >= 0) h.nivel = i + 1;
    }
  }
  const caps = Object.fromEntries(TODAS.map((k) => [k, t.caps.includes(k)]));
  const verif = ['nome.pt'];
  if (t.caps_verificar) verif.push('capacidades');
  if (Object.values(t.stats).every((v) => v === null)) verif.push('stats');
  const preco = precoDoInfobox(ib.cost);
  if (Object.values(preco).some((v) => v === null)) verif.push('preco');
  herois.push({
    id: id(nome),
    nome: { en: nome, pt: nome },
    estilo: t.estilo,
    onde_coloca: t.onde_coloca || 'terra',
    preco,
    capacidades: caps,
    stats: t.stats,
    ...(t.renda_por_rodada ? { renda_por_rodada: t.renda_por_rodada } : {}),
    niveis: niveisWiki.map((u, i) => ({
      nivel: i + 1,
      xp: i === 0 ? 0 : Number(String(u.cost || '').replace(/[^\d]/g, '')) || null,
      descricao_jogo: limparWiki(u.description) || null,
      efeito: t.niveis[i],
      efeito_wiki: limparWiki(u.effect) || null,
      muda: {},
      ganha: t.ganha[String(i + 1)] || [],
    })),
    habilidades,
    fontes: ['docs/regras-base.md', `https://bloons.fandom.com/wiki/${encodeURIComponent(p.titulo.replace(/ /g, '_'))}`],
    verificar: verif.length > 0,
    verificar_campos: verif,
  });
}

// nome oficial em português, tamanho no chão, onde coloca e preço: arquivos do jogo (scripts/dados-jogo.mjs)
for (const h of herois) if (!aplicarHeroi(h)) console.warn(`⚠ ${h.nome.en}: não está no BloonsTD6-mapas/dados-gerais.json`);

fs.writeFileSync('data/heroes.json', JSON.stringify({
  _sobre: 'Heróis do Bloons TD 6. Nome em português, tamanho no chão, onde coloca e preço (sem Hero Favors): arquivos do jogo (BloonsTD6-mapas/dados-gerais.json). Níveis e "xp" de cada nível (XP de herói pra chegar nele): Bloons Wiki.',
  versao_jogo: '58.2',
  consultado_em: new Date().toISOString().slice(0, 10),
  herois,
}, null, 2) + '\n');
console.log('Heróis:', herois.length, herois.map((h) => `${h.id} $${h.preco.medium}`).join(', '));
