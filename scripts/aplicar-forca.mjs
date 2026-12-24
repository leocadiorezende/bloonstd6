// Aplica a resposta do pedido do CHIMPS (BloonsTD6-mapas/dados-buffs.json, dados-habilidades.json, dados-invocacoes.json,
// dados-respostas-chimps.json + dados-macacos.json/extra) e gera data/forca.json: as linhas de ataque e os buffs de cada
// montagem (todas as 64 de cada macaco, com crosspath) e de cada nível dos heróis. A conta de força do Desafio usa isso.
// Uso: node scripts/aplicar-forca.mjs   (a lógica fica em scripts/dados-jogo.mjs; rodar duas vezes dá o mesmo arquivo)
import fs from 'node:fs';
import { BUFFS_JOGO, HABILIDADES_JOGO, MACACOS_JOGO, montarForca } from './dados-jogo.mjs';

if (!MACACOS_JOGO || !BUFFS_JOGO || !HABILIDADES_JOGO) { console.error('Faltam arquivos em BloonsTD6-mapas/ (dados-macacos, dados-buffs, dados-habilidades)'); process.exit(1); }
const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const { arquivo, resumo } = montarForca(ler('data/towers.json'), ler('data/heroes.json'));
fs.writeFileSync('data/forca.json', JSON.stringify(arquivo) + '\n');
console.log(`Montagens: ${resumo.montagens} · linhas de ataque: ${resumo.linhas} · buffs: ${resumo.buffs} · habilidades: ${resumo.habilidades}`);
if (resumo.sem_par.length) console.log(`Sem par nos arquivos do jogo: ${resumo.sem_par.join(', ')}`);
console.log(`Arquivo: data/forca.json (${(fs.statSync('data/forca.json').size / 1024).toFixed(0)} KB)`);
