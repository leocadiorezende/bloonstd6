// Atualiza todos os dados do site a partir dos arquivos que o outro assistente sobe em BloonsTD6-mapas/
// (passo a passo da extração no PC do dono: BloonsTD6-mapas/kit-continuacao/como-extrair.txt).
// Uso: npm run atualizar   (= node scripts/atualizar.mjs)
// Roda os aplicadores na ordem certa. Cada um dá o mesmo arquivo se rodar duas vezes, então dá pra rodar sempre.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const PASSOS = [
  ['aplicar-dados-gerais.mjs', 'dados-gerais.json + dados-macacos.json', 'macacos, heróis, balões, modos'],
  ['montar-areas-mapas.mjs', 'dados-mapas.json', 'áreas e caminhos dos mapas'],
  ['aplicar-rodadas.mjs', 'dados-rodadas.json', 'rodadas normais e ABR'],
  ['aplicar-conhecimento.mjs', 'dados-conhecimento.json', 'Conhecimento Símio'],
  ['aplicar-chefoes.mjs', 'dados-chefoes.json', 'chefões'],
  ['aplicar-forca.mjs', 'dados-buffs/habilidades/invocações/paragons', 'força de cada montagem'],
  ['aplicar-renda.mjs', 'dados-renda-e-zonas.json', 'renda da Fazenda de Bananas'],
  ['aplicar-lentidao.mjs', 'dados-lentidao.json + dados-sheriff.json', 'lentidão, atordoar e Sheriff'],
];

const versao = (() => {
  try { return JSON.parse(fs.readFileSync('BloonsTD6-mapas/dados-gerais.json', 'utf8')).versao_jogo ?? '?'; } catch { return '?'; }
})();
console.log(`Arquivos do jogo em BloonsTD6-mapas/ (versão ${versao})\n`);

let falhou = 0;
for (const [script, de, o_que] of PASSOS) {
  process.stdout.write(`▶ ${o_que} (${de})... `);
  try {
    const saida = execFileSync(process.execPath, [`scripts/${script}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    console.log('ok');
    const ultima = saida.trim().split('\n').filter(Boolean).slice(-2);
    for (const l of ultima) console.log(`   ${l}`);
  } catch (e) {
    falhou++;
    console.log('ERRO');
    console.log(`   ${String(e.stderr || e.message).trim().split('\n').slice(-3).join('\n   ')}`);
  }
}

// o que mudou nos dados do site (precisa do git)
try {
  const mudou = execFileSync('git', ['status', '--short', 'data/', 'scripts/caminhos-mapas.json'], { encoding: 'utf8' }).trim();
  console.log(mudou ? `\nArquivos que mudaram:\n${mudou}` : '\nNada mudou nos dados do site.');
} catch { /* sem git: tudo bem */ }
console.log(falhou ? `\n⚠ ${falhou} passo(s) com erro: veja acima.` : '\n✅ Tudo atualizado. Depois: testes (docs/HANDOFF.md, "Como testar") e publicar.');
process.exit(falhou ? 1 : 0);
