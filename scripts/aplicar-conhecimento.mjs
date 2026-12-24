// Aplica BloonsTD6-mapas/dados-conhecimento.json (Parte 5, arquivos do jogo) no data/knowledge.json, sem baixar nada do wiki.
// Uso: node scripts/aplicar-conhecimento.mjs
// Nome e texto oficiais em português, requisitos, pontos na árvore, custo e os efeitos com os valores do jogo.
// Também confere se os números que o simulador usa (scripts/knowledge-extra.json) batem com os do jogo.
// A lógica fica em scripts/dados-jogo.mjs (o montar-knowledge.mjs usa a mesma). Rodar duas vezes dá o mesmo arquivo.
import fs from 'node:fs';
import { CONHECIMENTO_JOGO, aplicarConhecimentoJogo } from './dados-jogo.mjs';

if (!CONHECIMENTO_JOGO) { console.error('Falta BloonsTD6-mapas/dados-conhecimento.json'); process.exit(1); }
const arquivo = JSON.parse(fs.readFileSync('data/knowledge.json', 'utf8'));
// o "simulador" (como o ponto entra na conta) é escrito à mão em scripts/knowledge-extra.json
const extra = JSON.parse(fs.readFileSync('scripts/knowledge-extra.json', 'utf8'));
for (const p of arquivo.pontos) p.simulador = extra.pontos[p.id]?.simulador || null;
const r = aplicarConhecimentoJogo(arquivo);
fs.writeFileSync('data/knowledge.json', JSON.stringify(arquivo, null, 2) + '\n');
console.log(`Conhecimento Símio: ${r.aplicados} de ${arquivo.pontos.length} com dados do jogo${r.sem_par.length ? ' (sem par no jogo: ' + r.sem_par.join(', ') + ')' : ''}`);
console.log(`No jogo e não no site: ${CONHECIMENTO_JOGO.conhecimento_simio.length - r.aplicados}`);
console.log(`Simulador com número diferente do jogo: ${r.simulador_diferente.length ? '\n - ' + r.simulador_diferente.join('\n - ') : 'nenhum'}`);
console.log(`Texto do jogo com outro número: ${r.texto_diferente.length ? '\n - ' + r.texto_diferente.join('\n - ') : 'nenhum'}`);
console.log(`⚠ verificar: ${arquivo.pontos.filter((p) => p.verificar).length}`);
console.log(`Poderes no arquivo do jogo: ${CONHECIMENTO_JOGO.poderes?.length ?? 0} (ainda não usados no site: entram na etapa 5)`);
