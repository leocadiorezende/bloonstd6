// Aplica BloonsTD6-mapas/dados-rodadas.json (Parte 4, arquivos do jogo) nos dados do site, sem baixar nada do wiki.
// Uso: node scripts/aplicar-rodadas.mjs
// - data/rounds.json: balões, RBE, dinheiro e duração das rodadas normais (mesma estrutura de antes + "texto" e "duracao_s").
// - data/rounds-abr.json: as 140 Rodadas Alternativas (ABR), no mesmo formato.
// A lógica fica em scripts/dados-jogo.mjs (o montar-rodadas.mjs usa a mesma, assim rodar o wiki de novo não desfaz).
// Rodar duas vezes dá o mesmo arquivo.
import fs from 'node:fs';
import { RODADAS_JOGO, aplicarRodadasJogo, montarRodadasAbr } from './dados-jogo.mjs';

if (!RODADAS_JOGO) { console.error('Falta BloonsTD6-mapas/dados-rodadas.json'); process.exit(1); }
const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const gravar = (f, j) => fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');

const normais = ler('data/rounds.json');
const diferencas = aplicarRodadasJogo(normais);
gravar('data/rounds.json', normais);
const abr = montarRodadasAbr(normais);
gravar('data/rounds-abr.json', abr);

const problemas = [...normais.rodadas, ...abr.rodadas].filter((r) => r.verificar).map((r) => r.rodada);
console.log(`Rodadas normais: ${normais.rodadas.length} · ABR: ${abr.rodadas.length} (modo ABR: ${abr.rodada_inicial_do_modo} a ${abr.rodada_final_do_modo})`);
console.log(`Balão que o site não conhece: ${problemas.length ? 'rodadas ' + problemas.join(', ') : 'nenhum'}`);
const conf = RODADAS_JOGO.conferencia?.rodadas ?? [];
console.log(`Conferência do outro assistente com o bloonswiki: ${conf.filter((c) => c.bate).length} de ${conf.length} rodadas batem`);
console.log(`Diferenças com o que vinha do Bloons Wiki (fandom): ${diferencas.length}${diferencas.length ? '\n - ' + diferencas.join('\n - ') : ''}`);
