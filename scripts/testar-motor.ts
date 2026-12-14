// Teste do motor sem navegador. Rodar:
// npx rolldown scripts/testar-motor.ts --file .wiki-cache/testar-motor.mjs --format esm --platform node && node .wiki-cache/testar-motor.mjs
import fs from 'node:fs';
import { MACACOS, RODADAS, mapaPorId } from '../src/dados';
import * as dados from '../src/dados';
import { desafioDeTeste, desafioPadrao, desafioParaModo, gerarEstrategias, modoPorId, type Desafio } from '../src/logica/simulador';
import type { AreasMapa, ArquivoChefes } from '../src/tipos';
const CHEFES = JSON.parse(fs.readFileSync('data/chefoes.json', 'utf8')) as ArquivoChefes;

const areas = (id: string): AreasMapa | null => {
  const f = `data/areas/${id}.json`;
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const ok = (cond: boolean, texto: string) => console.log(`${cond ? '✅' : '❌'} ${texto}`);

// 1) upgrades
const ups = MACACOS.flatMap((m) => m.caminhos.flatMap((c) => c.upgrades));
ok(ups.length === 405 && ups.every((u) => u.nome.pt && u.preco.medium > 0), `upgrades com nome PT e preço: ${ups.filter((u) => u.nome.pt && u.preco.medium > 0).length} de ${ups.length}`);
const infinito = MACACOS.filter((m) => m.stats.alcance === 'infinito').map((m) => m.id);
ok(['sniper-monkey', 'dartling-gunner', 'mortar-monkey'].every((id) => infinito.includes(id)), `alcance infinito: ${infinito.join(', ')}`);

// 2) modos
ok(!!modoPorId('apopalypse').indisponivel, 'Apopalypse indisponível');
ok(!modoPorId('abr').indisponivel, `ABR disponível (${modoPorId('abr').nota ?? ''})`);
ok(modoPorId('half-cash').dinheiro === 325, `Half Cash começa com $${modoPorId('half-cash').dinheiro}`);

// 3) vida de cada rodada calculada pelo motor = RBE do arquivo (normais e ABR)
const RODADAS_ABR = (dados as unknown as { RODADAS_ABR?: typeof RODADAS }).RODADAS_ABR;
function conferirVida(modo: string, lista: typeof RODADAS | undefined, nome: string) {
  if (!lista) { console.log(`— ${nome}: lista não existe neste código`); return; }
  const d: Desafio = { ...desafioPadrao(), modo, rodada_inicial: 1, rodada_final: 140, dificuldade: 'hard' };
  for (const id of Object.keys(d.macacos)) d.macacos[id] = { liberado: id === 'dart-monkey', tier_max: [0, 0, 0], limite: 1 };
  d.herois = [];
  const r = gerarEstrategias(d, null);
  const e = r.estrategias[0];
  if (!e) { console.log(`❌ ${nome}: ${r.erro}`); return; }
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

// 5) os 4 desafios
function rodar(nome: string, d: Desafio) {
  const t = Date.now();
  const r = gerarEstrategias(d, areas(d.mapa));
  if (r.erro) { console.log(`❌ ${nome}: ${r.erro}`); return; }
  const e = r.estrategias[0];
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
  if (r.erro) { console.log(`❌ ${nome}: ${r.erro}`); return; }
  const e = r.estrategias[0];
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
