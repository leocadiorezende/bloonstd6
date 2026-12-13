// Aplica BloonsTD6-mapas/dados-gerais.json (arquivos do jogo) nos dados do site, sem baixar nada do wiki.
// Uso: node scripts/aplicar-dados-gerais.mjs
// Faz o mesmo que o montar-torres.mjs e o montar-herois.mjs fazem no fim (scripts/dados-jogo.mjs),
// e gera data/modos.json (regras de cada modo).
import fs from 'node:fs';
import { GERAIS, FONTE_JOGO, MACACOS_JOGO, EXTRA_JOGO, RESUMO_EXTRA, aplicarHeroi, aplicarTorre, montarModos, precoPorDificuldade } from './dados-jogo.mjs';

if (!GERAIS) { console.error('Falta BloonsTD6-mapas/dados-gerais.json'); process.exit(1); }
const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const gravar = (f, j) => fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');

const torres = ler('data/towers.json');
const semJogo = torres.macacos.filter((t) => !aplicarTorre(t)).map((t) => t.id);
gravar('data/towers.json', torres);

const herois = ler('data/heroes.json');
const heroisSem = herois.herois.filter((h) => !aplicarHeroi(h)).map((h) => h.id);
gravar('data/heroes.json', herois);

const modos = montarModos();
gravar('data/modos.json', {
  _sobre: 'Regras de cada modo do jogo (dinheiro inicial, vidas, rodadas, multiplicadores de preço e de velocidade dos balões, venda e regras extras), tiradas dos arquivos do jogo. "nota" e "indisponivel" são textos do site. Gerado por scripts/aplicar-dados-gerais.mjs.',
  versao_jogo: GERAIS.versao_jogo, fonte: FONTE_JOGO,
  velocidade_baloes: Object.fromEntries(GERAIS.baloes.map((b) => [b.nome_en, b.velocidade_base])),
  modos,
});

// conferência: o preço que a regra calcula bate com o preço que o jogo mostra?
const erros = GERAIS.macacos_e_herois.filter((x) => x.preco_base > 0).filter((x) => {
  const p = precoPorDificuldade(x.preco_base);
  return p.easy !== x.preco_por_dificuldade.facil || p.hard !== x.preco_por_dificuldade.dificil || p.impoppable !== x.preco_por_dificuldade.impoppable;
}).map((x) => x.nome_en);
console.log(`Macacos: ${torres.macacos.length - semJogo.length} com dados do jogo${semJogo.length ? ' (sem: ' + semJogo.join(', ') + ')' : ''}`);
console.log(`Heróis: ${herois.herois.length - heroisSem.length} com dados do jogo${heroisSem.length ? ' (sem: ' + heroisSem.join(', ') + ')' : ''}`);
console.log(`Modos: ${modos.length}`);
console.log(`Regra de preço x preço do jogo: ${erros.length ? '⚠ diferente em ' + erros.join(', ') : 'bate em todos'}`);

// Parte 3 (dados-macacos.json): já aplicada dentro do aplicarTorre/aplicarHeroi. Resumo:
if (MACACOS_JOGO) {
  const ups = torres.macacos.flatMap((t) => t.caminhos.flatMap((c) => c.upgrades));
  const semNumero = ups.filter((u) => !['dano', 'perfuracao', 'projeteis', 'recarga_s'].some((k) => u.muda[k] !== undefined)).length;
  const conferir = ups.filter((u) => u.verificar_campos.includes('efeito')).length;
  if (EXTRA_JOGO) console.log(`Extra: ${RESUMO_EXTRA.montagens} montagens/níveis completados, ${RESUMO_EXTRA.ataques_novos} ataques novos (feras, drones, lança, trituração)${RESUMO_EXTRA.sem_par.length ? '; sem par: ' + RESUMO_EXTRA.sem_par.join(', ') : ''}`);
  const semHeroi = MACACOS_JOGO.herois.filter((g) => !herois.herois.some((h) => h.nome.en === g.nome.en)).map((g) => g.nome.en);
  console.log(`Upgrades: ${ups.length} com nome PT, preço e XP do jogo; ${semNumero} sem mudança nos números do ataque principal; ${conferir} com o texto "efeito" pra conferir (o jogo tem outro número)`);
  if (semHeroi.length) console.log(`Heróis do jogo que o site não tem: ${semHeroi.join(', ')}`);
}
