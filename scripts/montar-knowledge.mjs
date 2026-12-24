// Monta data/knowledge.json (Conhecimento Símio / Monkey Knowledge) a partir do Bloons Wiki.
// Uso: node scripts/montar-knowledge.mjs
// - Tabelas da página "Monkey Knowledge (BTD6)" (134 pontos antigos).
// - Os 11 pontos do update 58.0 ainda não estão nas tabelas: vêm das páginas de cada um.
// - Efeito pro simulador vem de scripts/knowledge-extra.json (escrito à mão).
// - Se existir BloonsTD6-mapas/dados-conhecimento.json (arquivos do jogo), nome/texto PT oficiais e requisitos vêm de lá.
import fs from 'node:fs';
import { pagina, limparWiki } from './wiki.mjs';
import { aplicarConhecimentoJogo } from './dados-jogo.mjs';

const extra = JSON.parse(fs.readFileSync('scripts/knowledge-extra.json', 'utf8'));
const slug = (s) => s.toLowerCase().replace(/&#39;|'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ARVORES = { Primary: 'Primary', Military: 'Military', Magic: 'Magic', Support: 'Support', Heroes: 'Heroes', Powers: 'Powers' };

const c = (await pagina('Monkey Knowledge (BTD6)')).conteudo;
const pontos = [];
const secoes = [...c.matchAll(/^===\s*(\w+) Knowledge\s*===\s*$/gm)];
secoes.forEach((s, i) => {
  const arvore = ARVORES[s[1]];
  const fim = i + 1 < secoes.length ? secoes[i + 1].index : c.indexOf('==Strategy==');
  const tabela = c.slice(s.index, fim);
  for (const linha of tabela.split(/\n\|-\s*\n/).slice(1)) {
    const celulas = linha.split(/\n\|\s?/).map((x) => x.replace(/^\|\s?/, '').trim());
    const nome = celulas[0].match(/anchored\|\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/)?.[1];
    if (!nome) continue;
    const pre = celulas[1] || '';
    const preLimpo = pre.split(/<br\s*\/?>/).map((x) => limparWiki(x).replace(/^\s*$/, '')).filter(Boolean);
    const pontosMin = Number(preLimpo.find((x) => /Knowledge Points?/.test(x))?.match(/(\d+)/)?.[1] || 0);
    const mm = Number(pre.match(/Monkey Money BTD6\}\}\s*([\d,]+)/)?.[1]?.replace(',', '') || 0);
    const requisitos = preLimpo.filter((x) => !/Knowledge Points?|No additional requirement|^\d[\d,]*$/.test(x)).map(slug).map((r) => extra.apelidos?.[r] || r);
    const nomeEn = limparWiki(nome).replace(/ \(BTD6\)$/, '');
    pontos.push({
      id: slug(nomeEn), nome: { en: nomeEn, pt: nomeEn }, arvore, requisitos, pontos_na_arvore: pontosMin, custo_mm: mm,
      efeito_wiki: limparWiki(celulas[2] || ''), nota_wiki: limparWiki(celulas[3] || '').replace(/^-$/, '') || null,
      adicionado_em: null,
    });
  }
});

// Pontos do 58.0 (lista do "Version History" da mesma página)
const hist = c.slice(c.indexOf(';58.0'));
let arvoreAtual = null;
for (const l of hist.split('\n').slice(1)) {
  if (/^\}\}/.test(l) || /^;/.test(l)) break;
  const a = l.match(/^\*\*(\w+):/); if (a) { arvoreAtual = a[1]; continue; }
  const n = l.match(/^\*\*\*\[\[([^\]]+)\]\]/); if (!n) continue;
  const nomeEn = n[1];
  const pag = await pagina(nomeEn);
  const texto = limparWiki((pag.conteudo || '').replace(/\{\{BASEPAGENAME\}\}/g, nomeEn).split(/==Gallery==|==Trivia==|==Strategy==/)[0].replace(/\{\{(?:stub|incomplete|notice[^}]*)\}\}/gi, '').replace(/\{\{[Qq]uote\|([^|}]*)\|[^}]*\}\}/, 'Descrição no jogo: "$1" '));
  pontos.push({
    id: slug(nomeEn), nome: { en: nomeEn, pt: nomeEn }, arvore: arvoreAtual, requisitos: [], pontos_na_arvore: null, custo_mm: null,
    efeito_wiki: texto.replace(/\s+/g, ' ').trim(), nota_wiki: null, adicionado_em: '58.0',
  });
}

const faltando = Object.keys(extra.pontos).filter((id) => !pontos.some((p) => p.id === id));
if (faltando.length) console.warn('⚠ Em knowledge-extra.json mas não no wiki:', faltando);

for (const p of pontos) {
  const e = extra.pontos[p.id] || {};
  if (e.pt) p.nome.pt = e.pt;
  p.efeito = e.efeito || p.efeito_wiki;
  p.simulador = e.simulador || null;
  const campos = [];
  if (!e.pt_confirmado) campos.push('nome.pt');
  if (p.adicionado_em === '58.0') campos.push('efeito', 'requisitos');
  Object.assign(p, { verificar: campos.length > 0, verificar_campos: campos, fontes: ['https://bloons.fandom.com/wiki/Monkey_Knowledge_(BTD6)'] });
}

const novos = pontos.filter((p) => p.adicionado_em === '58.0').map((p) => p.id);
const saida = {
  _sobre: 'Pontos de Monkey Knowledge (Conhecimento Símio). "simulador" diz como o ponto entra na conta do Desafio do Dia (null = não entra). Gerado por scripts/montar-knowledge.mjs.',
  versao_jogo: '58.2', consultado_em: new Date().toISOString().slice(0, 10), fonte: 'https://bloons.fandom.com/wiki/Monkey_Knowledge_(BTD6)',
  ultimo_update: { versao: '58.0', data: '2026-12-01', pontos_novos: novos },
  pontos,
};
// arquivos do jogo (Parte 5), se existirem: nome/texto oficiais, requisitos e efeitos com valores
const doJogo = aplicarConhecimentoJogo(saida);
fs.writeFileSync('data/knowledge.json', JSON.stringify(saida, null, 2) + '\n');
if (doJogo) console.log(`Com os dados do jogo: ${doJogo.aplicados} pontos; simulador diferente do jogo: ${doJogo.simulador_diferente.length}; texto com outro número: ${doJogo.texto_diferente.length}`);
const porArvore = Object.groupBy(pontos, (p) => p.arvore);
console.log('Pontos:', pontos.length, Object.fromEntries(Object.entries(porArvore).map(([k, v]) => [k, v.length])), '· novos 58.0:', novos.length, '· entram no simulador:', pontos.filter((p) => p.simulador).length, '· ⚠ verificar:', pontos.filter((p) => p.verificar).length);
