// Teste do motor sem navegador. Rodar:
// npx rolldown scripts/testar-motor.ts --file .wiki-cache/testar-motor.mjs --format esm --platform node && node .wiki-cache/testar-motor.mjs
import fs from 'node:fs';
import { MACACOS, RODADAS, mapaPorId } from '../src/dados';
import * as dados from '../src/dados';
import { desafioDeTeste, desafioPadrao, desafioParaModo, gerarEstrategias, modoEfetivo, modoPorId, type Desafio } from '../src/logica/simulador';
import type { AreasMapa, ArquivoChefes } from '../src/tipos';
import { desafioDoJogo } from '../src/logica/ninjaKiwi';
import { salvarDonoDinheiroDobrado } from '../src/logica/preferencias';
const CHEFES = JSON.parse(fs.readFileSync('data/chefoes.json', 'utf8')) as ArquivoChefes;

const areas = (id: string): AreasMapa | null => {
  const f = `data/areas/${id}.json`;
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
let testes = 0, falhas = 0;
const ok = (cond: boolean, texto: string) => {
  testes++;
  if (!cond) falhas++;
  console.log(`${cond ? '✅' : '❌'} ${texto}`);
};

// 1) upgrades
const ups = MACACOS.flatMap((m) => m.caminhos.flatMap((c) => c.upgrades));
ok(ups.length === 405 && ups.every((u) => u.nome.pt && u.preco.medium > 0), `upgrades com nome PT e preço: ${ups.filter((u) => u.nome.pt && u.preco.medium > 0).length} de ${ups.length}`);
const infinito = MACACOS.filter((m) => m.stats.alcance === 'infinito').map((m) => m.id);
ok(['sniper-monkey', 'dartling-gunner', 'mortar-monkey'].every((id) => infinito.includes(id)), `alcance infinito: ${infinito.join(', ')}`);

// 2) modos
ok(!!modoPorId('apopalypse').indisponivel, 'Apopalypse indisponível');
ok(!modoPorId('abr').indisponivel, `ABR disponível (${modoPorId('abr').nota ?? ''})`);
ok(modoPorId('half-cash').dinheiro === 325, `Half Cash começa com $${modoPorId('half-cash').dinheiro}`);
{
  const c = desafioParaModo(desafioPadrao(), 'chimps'); // o dono tem Dinheiro Dobrado, mas o CHIMPS não deixa usar
  ok(c.dinheiro_inicial === 650 && !c.modificadores.dinheiro_dobro, `CHIMPS começa com $${c.dinheiro_inicial} mesmo com Dinheiro Dobrado (tem que ser $650)`);
}

// 3) vida de cada rodada calculada pelo motor = RBE do arquivo (normais e ABR)
const RODADAS_ABR = (dados as unknown as { RODADAS_ABR?: typeof RODADAS }).RODADAS_ABR;
function conferirVida(modo: string, lista: typeof RODADAS | undefined, nome: string) {
  if (!lista) { console.log(`— ${nome}: lista não existe neste código`); return; }
  const d: Desafio = { ...desafioPadrao(), modo, rodada_inicial: 1, rodada_final: 140, dificuldade: 'hard' };
  for (const id of Object.keys(d.macacos)) d.macacos[id] = { liberado: id === 'dart-monkey', tier_max: [0, 0, 0], limite: 1 };
  d.herois = [];
  const r = gerarEstrategias(d, null);
  const e = r.estrategias[0];
  if (!e) { ok(false, `${nome}: ${r.erro}`); return; }
  const erradas = e.rodadas.filter((x) => { const rb = lista.find((y) => y.rodada === x.rodada)?.rbe; return rb == null || Math.abs(x.vidaNormal + x.vidaMoab - rb) > 0.5; });
  ok(erradas.length === 0, `${nome}: vida do motor = RBE do arquivo em ${e.rodadas.length - erradas.length} de ${e.rodadas.length} rodadas${erradas.length ? ' (diferentes: ' + erradas.slice(0, 8).map((x) => `${x.rodada}: ${Math.round(x.vidaNormal + x.vidaMoab)} x ${lista.find((y) => y.rodada === x.rodada)?.rbe}`).join(', ') + ')' : ''}`);
}
conferirVida('hard-standard', RODADAS, 'Rodadas normais');
conferirVida('abr', RODADAS_ABR, 'ABR');

// 4) MOAB da rodada 40 no Fácil com 2/3 da vida (616 - 200/3)
{
  const d: Desafio = { ...desafioPadrao(), modo: 'easy-standard', dificuldade: 'easy', rodada_inicial: 40, rodada_final: 40 };
  const e = gerarEstrategias(d, areas(d.mapa)).estrategias[0];
  const v = e ? e.rodadas[0].vidaNormal + e.rodadas[0].vidaMoab : NaN;
  ok(Math.abs(v - (616 - 200 / 3)) < 0.5, `MOAB r40 no Fácil: vida ${v.toFixed(1)}`);
}
// renda da rodada 51 (estouros 947,5 + bônus 151)
{
  const r51 = RODADAS.find((r) => r.rodada === 51)!;
  console.log(`ℹ rodada 51: estouros ${r51.dinheiro_estouros}, total ${r51.dinheiro_total}`);
}

// regra do jogo: só um tier 5 por caminho de cada macaco no mapa ao mesmo tempo
// (o sacrificado pro Paragon sai; o Paragon, guardado como 5-5-5, não conta)
function tier5Unico(nome: string, ests: { nome: string; torres: { tipo: string; id: string; cp: number[]; desde: number; ate?: number; paragon?: number }[]; rodadas: { rodada: number }[] }[]) {
  for (const est of ests) {
    const rep = [...new Set(est.rodadas.flatMap((l) => {
      const t5 = est.torres.filter((x) => x.tipo === 'macaco' && !x.paragon && x.desde <= l.rodada && (x.ate ?? Infinity) >= l.rodada)
        .flatMap((x) => x.cp.map((t, i) => (t === 5 ? `${x.id} caminho ${i + 1}` : null)).filter(Boolean));
      return t5.filter((x, i) => t5.indexOf(x) !== i);
    }))];
    ok(rep.length === 0, `${nome} · ${est.nome}: nenhum tier 5 repetido${rep.length ? ' (repetidos: ' + rep.join(', ') + ')' : ''}`);
  }
}
// 5) os 4 desafios
function rodar(nome: string, d: Desafio) {
  const t = Date.now();
  const r = gerarEstrategias(d, areas(d.mapa));
  if (r.erro) { ok(false, `${nome}: ${r.erro}`); return; }
  const e = r.estrategias[0];
  tier5Unico(nome, r.estrategias);
  const fora = e.torres.filter((x) => x.celula === null).length;
  console.log(`• ${nome}: ${e.vermelhas} vermelhas, ${e.amarelas} amarelas · ${e.nome} · ${e.torres.length} torres · XP ${r.xpConta} · ${Date.now() - t} ms${fora ? ` · ${fora} sem casa` : ''}`);
  return e;
}
rodar('Padrão (Campo dos Símios, Médio 1-60)', desafioPadrao());
rodar('Teste da especificação (Dart+Bumerangue+Ninja, tier 3, dinheiro em dobro)', desafioDeTeste());
rodar('CHIMPS 6-100 em Toras', { ...desafioPadrao(), mapa: 'logs', modo: 'chimps', dificuldade: 'hard', rodada_inicial: 6, rodada_final: 100, dinheiro_inicial: 650, vidas: 1, modificadores: { ...desafioPadrao().modificadores, monkey_knowledge: 'nenhum', poderes: false, vender: false, renda_extra: false } });
rodar('Ravina 1-80 (Difícil)', { ...desafioPadrao(), mapa: 'ravine', modo: 'hard-standard', dificuldade: 'hard', rodada_inicial: 1, rodada_final: 80, vidas: 100 });
rodar('ABR 3-80 no Campo dos Símios', { ...desafioPadrao(), modo: 'abr', dificuldade: 'hard', rodada_inicial: 3, rodada_final: 80, vidas: 100 });
console.log('mapa padrão existe:', !!mapaPorId('monkey-meadow'));

// 6) Evento de Chefão
function chefe(nome: string, id: string, elite: boolean, tiers: number, mapa = 'monkey-meadow') {
  const d = desafioParaModo({ ...desafioPadrao(), mapa, chefe: { id, elite, tiers, jogadores: 1 } }, 'chefe');
  const t = Date.now();
  const r = gerarEstrategias(d, areas(d.mapa), CHEFES);
  if (r.erro) { ok(false, `${nome}: ${r.erro}`); return; }
  const e = r.estrategias[0];
  tier5Unico(nome, r.estrategias);
  const comChefe = e.rodadas.filter((x) => x.rodada >= 40);
  console.log(`• ${nome}: rodadas ${d.rodada_inicial}-${d.rodada_final} · ${e.vermelhas} vermelhas, ${e.amarelas} amarelas · ${e.nome} · ${e.torres.length} torres · gasta $${e.gastoTotal} · ${Date.now() - t} ms`);
  console.log('   ' + r.avisos.filter((a) => /tier 1 na rodada/.test(a)).map((a) => a.slice(0, 260)).join(''));
  const ruim = comChefe.find((x) => x.motivos.some((m) => /tier/.test(m)));
  if (ruim) console.log(`   1ª rodada com chefão apertado: ${ruim.rodada}: ${ruim.motivos.find((m) => /tier/.test(m))}`);
}
chefe('Bloonarius normal 5 tiers', 'bloonarius', false, 5);
chefe('Bloonarius Elite 2 tiers', 'bloonarius', true, 2);
chefe('Dreadbloon normal 3 tiers', 'dreadbloon', false, 3);
chefe('Lych normal 2 tiers', 'lych', false, 2);
chefe('Blastapopoulos normal 1 tier', 'blastapopoulos', false, 1);

// 7) Regras do Desafio e Território Contestado (prints do dono, 14/12/2026)
function so(ids: string[], tier: [number, number, number] = [5, 5, 5]) {
  const p = desafioPadrao();
  return Object.fromEntries(Object.keys(p.macacos).map((id) => [id, { liberado: ids.includes(id), tier_max: tier, limite: null }]));
}
function regras(nome: string, d: Desafio) {
  const r = gerarEstrategias(d, areas(d.mapa));
  if (r.erro) { ok(false, `${nome}: ${r.erro}`); return null; }
  const e = r.estrategias[0];
  console.log(`• ${nome}: ${e.vermelhas} vermelhas, ${e.amarelas} amarelas · ${e.nome} · ${e.torres.length} torres (máx. ${d.max_macacos ?? '∞'}) · gasta $${e.gastoTotal} · ${e.niveis} níveis`);
  ok(d.max_macacos == null || r.estrategias.every((x) => x.torres.length <= d.max_macacos!), `${nome}: nenhuma estratégia passa do máximo de macacos`);
  return r;
}
const tc = ['sniper-monkey', 'monkey-ace', 'dartling-gunner', 'spike-factory', 'engineer-monkey'];
const base = { ...desafioDeTeste(), ...desafioParaModo(desafioPadrao(), 'desafio') };
const ctDinheiro = regras('TC menos dinheiro (12 macacos, $650, 1-49)', { ...base, territorio: true, pontuacao: 'menos_dinheiro', max_macacos: 12, macacos: so(tc), dinheiro_inicial: 650, rodada_inicial: 1, rodada_final: 49, vidas: 150, dificuldade: 'medium' });
const ctNormal = regras('Mesmo desafio sem pontuação', { ...base, territorio: false, pontuacao: 'nenhuma', max_macacos: 12, macacos: so(tc), dinheiro_inicial: 650, rodada_inicial: 1, rodada_final: 49, vidas: 150, dificuldade: 'medium' });
if (ctDinheiro && ctNormal) ok(ctDinheiro.estrategias[0].gastoTotal <= ctNormal.estrategias[0].gastoTotal, `menos dinheiro gasta menos ($${ctDinheiro.estrategias[0].gastoTotal} × $${ctNormal.estrategias[0].gastoTotal})`);
const ctNiveis = regras('TC menos níveis (19 macacos, 1-42)', { ...base, territorio: true, pontuacao: 'menos_niveis', max_macacos: 19, macacos: so(['boomerang-monkey', 'monkey-buccaneer', 'mortar-monkey', 'mermonkey', 'spike-factory', 'bloonscrapper']), dinheiro_inicial: 650, rodada_inicial: 1, rodada_final: 42, vidas: 150, dificuldade: 'medium' });
const ctNiveisNormal = regras('Mesmo sem pontuação', { ...base, pontuacao: 'nenhuma', max_macacos: 19, macacos: so(['boomerang-monkey', 'monkey-buccaneer', 'mortar-monkey', 'mermonkey', 'spike-factory', 'bloonscrapper']), dinheiro_inicial: 650, rodada_inicial: 1, rodada_final: 42, vidas: 150, dificuldade: 'medium' });
if (ctNiveis && ctNiveisNormal) ok(ctNiveis.estrategias[0].niveis <= ctNiveisNormal.estrategias[0].niveis, `menos níveis compra menos upgrades (${ctNiveis.estrategias[0].niveis} × ${ctNiveisNormal.estrategias[0].niveis})`);
// macacos e limites dos prints 1 a 3 (cada um 1 vez)
const LIMITES_PRINT: Record<string, [number, number, number]> = {
  'dart-monkey': [5, 5, 1], 'boomerang-monkey': [4, 5, 4], 'bomb-shooter': [5, 3, 4], 'tack-shooter': [4, 5, 5], 'ice-monkey': [1, 4, 3], 'glue-gunner': [1, 4, 2],
  'sniper-monkey': [5, 0, 5], 'monkey-sub': [1, 3, 5], 'monkey-buccaneer': [5, 3, 1], 'monkey-ace': [5, 1, 5], 'heli-pilot': [5, 1, 5], 'mortar-monkey': [5, 4, 2],
  'dartling-gunner': [4, 0, 5], 'wizard-monkey': [4, 3, 1], 'super-monkey': [5, 3, 1], alchemist: [5, 4, 4], druid: [2, 1, 5], 'monkey-village': [2, 0, 2], 'engineer-monkey': [4, 2, 5],
};
const MACACOS_ID_PRINT = Object.keys(LIMITES_PRINT);
const r765 = regras('Desafio 765.000, 4 macacos, rodada 76, todos Camo e Regeneradores, MOAB 500% vel. e 2000% vida', {
  ...base, max_macacos: 4, dinheiro_inicial: 765000, rodada_inicial: 76, rodada_final: 76, vidas: 1, dificuldade: 'medium',
  macacos: Object.fromEntries(Object.entries(so(MACACOS_ID_PRINT)).map(([id, c]) => [id, { ...c, tier_max: LIMITES_PRINT[id] ?? c.tier_max, limite: LIMITES_PRINT[id] ? 1 : null }])), herois: [],
  modificadores: { ...base.modificadores, monkey_knowledge: 'nenhum', poderes: false, vender: false, velocidade_baloes_pct: 76, velocidade_moab_pct: 500, regeneracao_pct: 1500, recarga_habilidade_pct: 50, vida_ceramica_pct: 25, vida_moab_pct: 2000, custo_remover_pct: null, todos_camo: true, todos_regen: true, nenhuma_vida_perdida: true, sem_continuar: true, sem_recompensa_100: true },
});
if (r765) ok(r765.avisos.some((a) => /Todos são camuflados/.test(a)) && r765.avisos.some((a) => /guardadas/.test(a)), 'avisos de Camo e das regras guardadas aparecem');

// 8) CHIMPS: Vila, herói subindo de nível, rodadas perigosas e partida em andamento
{
  const chimps: Desafio = { ...desafioPadrao(), mapa: 'logs', modo: 'chimps', dificuldade: 'hard', rodada_inicial: 6, rodada_final: 100, dinheiro_inicial: 650, vidas: 1, modificadores: { ...desafioPadrao().modificadores, monkey_knowledge: 'nenhum', poderes: false, vender: false, renda_extra: false } };
  const r = gerarEstrategias(chimps, areas('logs'));
  const comHeroi = r.estrategias.find((e) => e.torres.some((t) => t.tipo === 'heroi'));
  if (comHeroi) ok((comHeroi.rodadas.at(-1)?.nivelHeroi ?? 0) > 1, `herói sobe de nível (nível ${comHeroi.rodadas.at(-1)?.nivelHeroi} na rodada 100)`);
  ok(r.estrategias[0].rodadas.some((x) => x.perigosa), `rodadas perigosas marcadas: ${r.estrategias[0].rodadas.filter((x) => x.perigosa).map((x) => x.rodada).join(', ')}`);
  ok(r.estrategias.every((e) => e.acoes.filter((a) => a.tipo === 'colocar').every((a) => a.motivo.includes('Mira:'))), 'todo macaco colocado tem sugestão de mira');
  const vilas = r.estrategias.flatMap((e) => e.torres.filter((t) => t.id === 'monkey-village').map((t) => t.cp.join('-')));
  console.log('   vilas nas 3 estratégias:', vilas.join(', ') || 'nenhuma');
  const andamento = gerarEstrategias({ ...chimps, em_andamento: { ativo: true, rodada: 40, dinheiro: 3000, vidas: 1, torres: [{ tipo: 'macaco', id: 'ninja-monkey', cp: [4, 0, 2] }, { tipo: 'macaco', id: 'alchemist', cp: [3, 2, 0] }, { tipo: 'heroi', id: 'etienne', cp: [0, 0, 0], nivel: 8 }] } }, areas('logs'));
  const so = andamento.soComOQueTem;
  ok(!!so && so.acoes.length === 0 && so.rodadas[0]?.rodada === 40, `partida em andamento: "só com o que tem" começa na 40 e não compra nada (${so?.vermelhas} vermelhas, 1ª na ${so?.rodadas.find((x) => x.status === 'vermelho')?.rodada})`);
  ok(andamento.estrategias[0].rodadas[0].rodada === 40 && andamento.estrategias[0].torres.length >= 3, `partida em andamento: plano a partir da 40 com os macacos que já tem (${andamento.estrategias[0].vermelhas} vermelhas)`);
}

// 9) Leitura do print (sem IA): o JSON que a IA devolveria pro print 1 do dono vira o desafio certo
import { aplicarLeitura } from '../src/logica/lerPrint';
{
  const { d, mudou } = aplicarLeitura(desafioPadrao(), {
    tipo: 'dia', max_macacos: 4, dinheiro_inicial: 765000, vidas: 1, rodada_inicial: 76, rodada_final: 76,
    macacos: [{ id: 'dart-monkey', tier_max: [5, 5, 1], limite: 1 }, { id: 'boomerang-monkey', tier_max: [4, 5, 4], limite: 1 }, { id: 'inexistente', tier_max: [1, 1, 1] }],
    herois: 'nenhum',
    modificadores: { velocidade_baloes_pct: 76, velocidade_moab_pct: 500, regeneracao_pct: 1500, recarga_habilidade_pct: 50, vida_ceramica_pct: 25, vida_moab_pct: 2000, custo_remover_pct: 'desabilitado' },
    regras: { conhecimento_simio: false, poderes: false, vender: false, continuar: false, nenhuma_vida_perdida: true, todos_camo: true, todos_regen: true, recompensa_100: false },
  });
  ok(d.max_macacos === 4 && d.dinheiro_inicial === 765000 && d.rodada_inicial === 76 && d.vidas === 1, 'print: números do quadro');
  ok(Object.values(d.macacos).filter((c) => c.liberado).length === 2 && d.macacos['dart-monkey'].tier_max.join('-') === '5-5-1' && d.macacos['dart-monkey'].limite === 1, 'print: macacos e limites (id errado ignorado)');
  ok(d.modificadores.monkey_knowledge === 'nenhum' && d.modificadores.todos_camo === true && d.modificadores.custo_remover_pct === null && d.modificadores.vida_moab_pct === 2000, 'print: regras e modificadores');
  console.log('   o dono vê:', mudou.slice(0, 6).join(' · '));
}

// 10) Estratégia da comunidade que VENCEU no jogo: onde a conta do site discorda
import comunidade from '../data/estrategias-comunidade.json';
import { testarEstrategiaComunidade, type EstrategiaComunidade } from '../src/logica/simulador';
const GUIAS_ACERTADOS = ['gamesteed-campo-chimps'];
for (const est of (comunidade as unknown as { estrategias: EstrategiaComunidade[] }).estrategias) {
  const { r } = testarEstrategiaComunidade(est, areas(est.mapa));
  tier5Unico(est.nome, r.estrategias);
  const e = r.estrategias[0];
  if (!e) { ok(false, `${est.nome}: ${r.erro}`); continue; }
  console.log(`• ${est.nome}: ${e.vermelhas} vermelhas, ${e.amarelas} amarelas · ${e.torres.length} torres · gasta $${e.gastoTotal}`);
  // o guia do Campo já foi acertado com a conta (tem que dar 0 vermelhas); os guias novos mostram onde a conta ainda erra
  // (falta dado do jogo: Espírito da Floresta, glaives em órbita etc. — docs/pedido-outro-assistente-comportamentos.md)
  const txt = `${est.nome}: venceu no jogo, então a conta não deveria dar rodada vermelha (${e.vermelhas}; folga mais baixa ${Math.min(...e.rodadas.map((x) => x.forca)).toFixed(2)}× na rodada ${e.rodadas.reduce((a, x) => (x.forca < a.forca ? x : a)).rodada})`;
  if (GUIAS_ACERTADOS.includes(est.id)) ok(e.vermelhas === 0, txt);
  else console.log(`${e.vermelhas === 0 ? '✅' : '⚠'} ${txt}`);
  for (const l of e.rodadas.filter((x) => x.status === 'vermelho')) console.log(`   ${l.rodada}: força ${l.forca.toFixed(2)} · ${l.motivos[0]?.slice(0, 110)}`);
  for (const a of (e.atrasos ?? []).slice(0, 8)) console.log('   💰 ' + a);
}

// 11) Obstáculos removíveis: o plano paga pra remover quando não sobra lugar ou o lugar liberado pega bem mais pista
import { criarPosicionador } from '../src/logica/areas';
import { TAMANHO_PADRAO } from '../src/logica/areas';
import { heroiPorId, macacoPorId } from '../src/dados';
function obstaculos(nome: string, d: Desafio) {
  const a = areas(d.mapa)!;
  const r = gerarEstrategias(d, a);
  if (r.erro) { ok(false, `${nome}: ${r.erro}`); return []; }
  // todas as estratégias testadas (não só as 3 que aparecem): o teste é do preço e do lugar da remoção
  const testadas = (gerarEstrategias(d, a, null, { parte: [0, 1] }).parte ?? []).map((x) => x.e);
  const todas = testadas.flatMap((e) => e.acoes.filter((x) => x.tipo === 'remover').map((x) => ({ e, x })));
  const e = todas[0]?.e ?? r.estrategias[0];
  const rem = e.acoes.filter((x) => x.tipo === 'remover');
  // os macacos têm que caber no mapa depois das remoções (e só depois delas)
  const pos = criarPosicionador(a, rem.map((x) => x.id));
  const erradas = e.torres.filter((t) => {
    if (!t.pos) return false;
    const m = t.tipo === 'heroi' ? heroiPorId(t.id) : macacoPorId(t.id);
    const onde = (m?.onde_coloca || 'terra') as 'terra' | 'agua' | 'ambos';
    return !pos.cabe(onde, m?.tamanho ?? TAMANHO_PADRAO, t.pos[0], t.pos[1], { id: t.id, categoria: (m as { categoria?: string })?.categoria, classe_tamanho: m?.classe_tamanho ?? null });
  });
  console.log(`• ${nome}: ${e.vermelhas} vermelhas · ${e.torres.length} torres · remove ${rem.length} (${rem.map((x) => `r${x.rodada} ${x.posicao} $${x.preco}`).join('; ') || 'nada'}) · remoções nas estratégias testadas: ${todas.length}`);
  for (const { x } of todas.slice(0, 2)) console.log(`   🪓 ${x.motivo}`);
  ok(erradas.length === 0, `${nome}: macacos fora de lugar depois das remoções: ${erradas.length}`);
  return todas.map((t) => t.x);
}
{
  // só o Pat Fusty de herói (grande: fora dos quadros a Mansão só aceita pequeno e médio) e sem fazenda
  const base: Desafio = { ...desafioPadrao(), mapa: 'midnight-mansion', rodada_inicial: 1, rodada_final: 80, herois: ['pat-fusty'], herois_favoritos: [], modificadores: { ...desafioPadrao().modificadores, renda_extra: false } };
  const com = obstaculos('Mansão da Meia-Noite, Médio 1-80', base);
  ok(com.length > 0 && com.every((x) => x.preco === 250), `preço de remover no Médio = $250 (${[...new Set(com.map((x) => x.preco))].join(', ') || 'sem remoção'})`);
  const caro = obstaculos('Mansão, custo de remover 200%', { ...base, modificadores: { ...base.modificadores, custo_remover_pct: 200 } });
  ok(caro.length > 0 && caro.every((x) => x.preco === 500), `custo 200% = $500 (${[...new Set(caro.map((x) => x.preco))].join(', ') || 'sem remoção'})`);
  const off = obstaculos('Mansão, remover desabilitado', { ...base, modificadores: { ...base.modificadores, custo_remover_pct: null } });
  ok(off.length === 0, `remover desabilitado = nenhuma remoção (${off.length})`);
}

// 12) Fazenda de Bananas: entra fora do CHIMPS quando sobra folga, e nunca no CHIMPS
{
  const r = gerarEstrategias({ ...desafioPadrao(), rodada_final: 80 }, areas('monkey-meadow'));
  const e = r.estrategias[0];
  const fz = e.torres.filter((t) => t.id === 'banana-farm');
  console.log(`• Campo Médio 1-80 com fazenda: ${e.vermelhas} vermelhas · fazendas ${fz.map((t) => t.cp.join('-')).join(', ') || 'nenhuma'} · renda na 80: $${e.rodadas.at(-1)!.renda}`);
  ok(fz.length > 0, 'compra fazenda quando sobra folga');
  ok(r.estrategias.every((x) => [0, 1, 2].every((i) => new Set(x.torres.filter((t) => t.tipo === 'macaco' && t.cp[i] === 5).map((t) => t.id)).size === x.torres.filter((t) => t.tipo === 'macaco' && t.cp[i] === 5).length)), 'no máximo um tier 5 de cada caminho por macaco');
  const ch = gerarEstrategias({ ...desafioParaModo(desafioPadrao(), 'chimps'), mapa: 'logs' }, areas('logs'));
  ok(ch.estrategias.every((x) => !x.torres.some((t) => t.id === 'banana-farm')), 'CHIMPS: nenhuma fazenda');
}

// 13) Paragon: com dinheiro e tempo, a estratégia junta os três tier 5 e compra o Paragon (grau pelo dinheiro gasto)
{
  const d: Desafio = { ...desafioPadrao(), modo: 'hard-standard', dificuldade: 'hard', rodada_final: 140, vidas: 100, dinheiro_inicial: 650, modificadores: { ...desafioPadrao().modificadores, dinheiro_dobro: false } };
  const r = gerarEstrategias(d, areas('monkey-meadow'));
  const p = r.estrategias.flatMap((e) => e.acoes.filter((a) => a.tipo === 'paragon'));
  console.log(`• Campo Difícil 1-140: Paragons ${p.map((a) => `r${a.rodada} ${a.nomeUpgrade} grau ${a.tier}`).join(', ') || 'nenhum'}`);
  ok(p.length > 0 && p.every((a) => (a.tier ?? 0) >= 1 && (a.tier ?? 0) <= 100), 'compra Paragon com grau entre 1 e 100');
  const e = r.estrategias.find((x) => x.acoes.some((a) => a.tipo === 'paragon'));
  if (e) {
    const a = e.acoes.find((x) => x.tipo === 'paragon')!;
    const sac = e.torres.filter((t) => t.id === a.id && !t.paragon && t.desde <= a.rodada);
    ok(sac.every((t) => t.ate === a.rodada - 1), `macacos sacrificados saem do mapa na rodada do Paragon (${sac.map((t) => `#${t.idx} até ${t.ate}`).join(', ')})`);
  }
}

// 14) Partida em andamento com dois tier 5 no mesmo caminho (erro de digitação): avisa
{
  const d: Desafio = { ...desafioPadrao(), rodada_final: 60, em_andamento: { ativo: true, rodada: 40, dinheiro: 5000, vidas: 100, torres: [
    { tipo: 'macaco', id: 'tack-shooter', cp: [5, 2, 0], pos: null }, { tipo: 'macaco', id: 'tack-shooter', cp: [5, 0, 2], pos: null },
  ] } } as unknown as Desafio;
  const r = gerarEstrategias(d, areas('monkey-meadow'));
  ok(r.avisos.some((a) => a.includes('tier 5 no mesmo caminho')), 'partida em andamento: avisa tier 5 repetido');
  tier5Unico('Partida em andamento (plano a partir da 40)', r.estrategias.map((e) => ({ ...e, torres: e.torres.filter((t) => t.desde > 40) })));
}

// 15) Camo: rodada com balão Camo e ninguém que vê Camo tem que ser vermelha (conferido sem usar a conta do motor,
// só com as capacidades/upgrades dos arquivos)
import { RODADAS as RODADAS_N } from '../src/dados';
{
  const temCamo = (id: string, tipo: string, cp: number[], nivel: number) => {
    if (tipo === 'heroi') { const h = heroiPorId(id)!; return h.capacidades.camo || h.niveis.some((n) => n.nivel <= nivel && n.ganha.some((g) => g === 'camo' || g === 'apoio_camo')); }
    const m = macacoPorId(id)!;
    return !!m.capacidades.camo || m.caminhos.some((c, i) => c.upgrades.slice(0, cp[i]).some((u) => u.ganha.includes('camo') || u.ganha.includes('apoio_camo')));
  };
  const casos: [string, Desafio][] = [
    ['Padrão', desafioPadrao()],
    ['Sem heróis', { ...desafioPadrao(), herois: [], herois_favoritos: [] }],
    ['CHIMPS Toras', { ...desafioParaModo(desafioPadrao(), 'chimps'), mapa: 'logs' }],
    ['Teste da especificação', desafioDeTeste()],
  ];
  for (const [n, d] of casos) {
    const r = gerarEstrategias(d, areas(d.mapa));
    const ruins = r.estrategias.flatMap((e) => e.rodadas.filter((l) => {
      if (!RODADAS_N.find((x) => x.rodada === l.rodada)?.baloes.some((b) => b.props.includes('camo')) || l.status === 'vermelho') return false;
      return !e.torres.filter((t) => t.desde <= l.rodada && (t.ate ?? 999) >= l.rodada).some((t) => temCamo(t.id, t.tipo,
        t.paragon ? [5, 5, 5] : ([...e.acoes].reverse().find((a) => a.torre === t.idx && a.rodada <= l.rodada && a.cpDepois)?.cpDepois ?? [0, 0, 0]), l.nivelHeroi ?? 1));
    }).map((l) => `${e.nome} r${l.rodada}`));
    ok(ruins.length === 0, `${n}: toda rodada com Camo tem quem vê Camo (ou fica vermelha)${ruins.length ? ': ' + ruins.slice(0, 6).join(', ') : ''}`);
  }
}

// Desafio puxado da Ninja Kiwi (Open Data API): Desafio Avançado de 14/12/2026, Desfile da Festa, Difícil - Esvaziamento.
// Arquivo guardado em scripts/dados-teste (é a resposta da API daquele dia).
{
  const jogo = JSON.parse(fs.readFileSync('scripts/dados-teste/nk-adv303420261214.json', 'utf8'));
  const { d } = desafioDoJogo(desafioPadrao(), jogo, { origem: 'teste' });
  ok(d.modo === 'desafio' && d.regras_modo === 'deflation' && d.mapa === 'party-parade' && d.dificuldade === 'hard', `Ninja Kiwi: Desfile da Festa, Difícil, baseado no Esvaziamento (${d.mapa}, ${d.dificuldade}, ${d.regras_modo})`);
  ok(d.dinheiro_inicial === 40000 && d.vidas === 1 && d.rodada_inicial === 76 && d.rodada_final === 76, `Ninja Kiwi: $${d.dinheiro_inicial} (20.000 × Dinheiro Dobrado), ${d.vidas} vida, rodada ${d.rodada_inicial}–${d.rodada_final}`);
  ok(d.macacos['glue-gunner'].tier_max.join('-') === '3-5-5' && d.herois.length === 0 && d.modificadores.regeneracao_pct === 5, `Ninja Kiwi: Cospe Cola ${d.macacos['glue-gunner'].tier_max.join('-')}, ${d.herois.length} heróis, regeneração ${d.modificadores.regeneracao_pct}%`);
  ok(d.modificadores.monkey_knowledge === 'nenhum' && !d.modificadores.poderes && !d.modificadores.vender, 'Ninja Kiwi: sem Conhecimento, sem poderes, sem vender');
  const r = gerarEstrategias(d, areas('party-parade'));
  const e = r.estrategias[0];
  ok(!!e && e.rodadas.every((x) => x.renda === 0), `Esvaziamento no Desafio do Dia: não ganha dinheiro (${e ? e.rodadas.map((x) => x.renda).join(', ') : r.erro})`);
}

// Chefão puxado da Ninja Kiwi: Bloonarius71 (dez/2026), 110% de vida e 80% de velocidade. A conta tem que usar isso.
{
  const jogo = JSON.parse(fs.readFileSync('scripts/dados-teste/nk-chefe-bloonarius71.json', 'utf8'));
  const { d } = desafioDoJogo(desafioPadrao(), jogo, { tipo: 'chefe', origem: 'teste', chefe: { id: 'bloonarius', elite: false }, semDinheiroDobrado: true });
  ok(d.modo === 'chefe' && d.chefe?.tiers === 5 && d.chefe.vida_pct === 110 && d.chefe.vel_pct === 80 && d.dinheiro_inicial === 1000, `Ninja Kiwi chefão: ${d.chefe?.tiers} tiers, vida ${d.chefe?.vida_pct}%, velocidade ${d.chefe?.vel_pct}%, $${d.dinheiro_inicial}`);
  const um = { ...d, chefe: { ...d.chefe!, tiers: 1 }, rodada_final: 59 };
  const com = gerarEstrategias(um, areas(um.mapa), CHEFES).avisos.find((a) => a.includes('precisa perder')) ?? '';
  const sem = gerarEstrategias({ ...um, chefe: { ...um.chefe, vida_pct: 100, vel_pct: 100 } }, areas(um.mapa), CHEFES).avisos.find((a) => a.includes('precisa perder')) ?? '';
  const vida = (t: string) => Number(t.match(/perder ([\d.]+) de vida/)?.[1].replace(/\./g, '') ?? 0);
  ok(vida(com) > 0 && Math.abs(vida(com) / vida(sem) - 1.1) < 0.01, `Chefão com 110% de vida na conta: ${vida(com)} × ${vida(sem)}`);
}

// 16) Estado entre desafios e regras de modo: montar um evento não pode herdar lixo do anterior nem perder preferências do dono.
{
  const ev = JSON.parse(fs.readFileSync('public/eventos-nk.json', 'utf8'));
  const diario = ev.diarios.find((x: { jogo: unknown }) => x.jogo).jogo;
  const chefe = ev.chefes.find((x: { normal: unknown }) => x.normal).normal;
  const sujo: Desafio = {
    ...desafioPadrao(), max_macacos: 4, pontuacao: 'menos_dinheiro', recorde: 12345, reliquias: 'Relíquia antiga', territorio: true, origem: 'desafio antigo',
    em_andamento: { ativo: true, rodada: 40, dinheiro: 3000, vidas: 1, torres: [{ tipo: 'macaco', id: 'dart-monkey', cp: [2, 0, 0] }] },
  };
  const { d: limpo } = desafioDoJogo(sujo, diario, { origem: 'teste: diário limpo' });
  ok(limpo.max_macacos === null, `evento sem limite não herda o máximo de macacos (${limpo.max_macacos})`);
  ok(limpo.pontuacao === 'nenhuma' && limpo.recorde == null, `diário sem pontuação não herda pontuação/recorde (${limpo.pontuacao}, ${limpo.recorde})`);
  ok(!limpo.reliquias && !limpo.em_andamento, 'montar um evento limpa relíquias e partida em andamento antigas');
  ok(limpo.origem === 'teste: diário limpo', 'origem do evento substitui a anterior');

  // Dinheiro Dobrado é do dono; o evento só diz se pode usar. Chefão desliga sem apagar a preferência.
  const b = desafioDoJogo(desafioPadrao(), chefe, { tipo: 'chefe', origem: 'teste: chefão', chefe: { id: 'bloonarius', elite: false }, semDinheiroDobrado: true });
  ok(!b.d.modificadores.dinheiro_dobro && b.d.dinheiro_inicial === chefe.startingCash, `chefão não usa Dinheiro Dobrado ($${b.d.dinheiro_inicial})`);
  const d = desafioDoJogo(b.d, diario, { origem: 'teste: diário depois do chefão' });
  ok(d.d.modificadores.dinheiro_dobro && d.d.dinheiro_inicial === diario.startingCash * 2, `diário seguinte volta a dobrar ($${d.d.dinheiro_inicial})`);

  const ch = desafioParaModo(desafioPadrao(), 'chimps');
  ok(ch.dinheiro_inicial === 650 && !ch.modificadores.dinheiro_dobro && ch.modificadores.sem_continuar, 'CHIMPS: $650, sem Dinheiro Dobrado e sem continuar');
  const volta = desafioParaModo(ch, 'medium-standard');
  ok(volta.dinheiro_inicial === 1300 && volta.modificadores.dinheiro_dobro, `voltando ao Médio, o Dinheiro Dobrado do dono volta ($${volta.dinheiro_inicial})`);
  const boss = desafioParaModo(desafioPadrao(), 'chefe');
  ok(boss.dinheiro_inicial === 650 && !boss.modificadores.dinheiro_dobro, `chefão manual não dobra o dinheiro ($${boss.dinheiro_inicial})`);

  const baseado = { ...desafioPadrao(), modo: 'desafio', regras_modo: 'primary-only' };
  ok(modoEfetivo(baseado).categorias?.join(',') === 'Primary', 'Desafio baseado em Só Primários usa as categorias do modo efetivo');
  const modoNormal = aplicarLeitura(desafioPadrao(), { tipo: 'modo', modo_base: 'chimps', dificuldade: 'hard' }).d;
  ok(modoNormal.modo === 'chimps' && modoNormal.dinheiro_inicial === 650 && modoNormal.modificadores.sem_continuar, 'print de partida normal em CHIMPS abre o modo CHIMPS');

  // sem o item, o evento pode permitir, mas o dinheiro não dobra
  salvarDonoDinheiroDobrado(false);
  const semDono = desafioDoJogo(desafioPadrao(), diario, { origem: 'teste: sem Dinheiro Dobrado' }).d;
  ok(semDono.dinheiro_inicial === diario.startingCash && !semDono.modificadores.dinheiro_dobro, `sem o item, o diário não dobra ($${semDono.dinheiro_inicial})`);
  salvarDonoDinheiroDobrado(true);
}

console.log(`\n${testes} verificações: ${testes - falhas} ✅, ${falhas} ❌`);
if (falhas) process.exitCode = 1;
