// Publica o site no link do GitHub Pages: https://leocadiorezende.github.io/bloonstd6/
// Uso: node scripts/publicar.mjs
// O que faz: gera o site (npm run build), copia a pasta dist/ pro branch gh-pages e envia pro GitHub.
// Nada de chave da IA vai junto: o build só tem o site e os dados.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rodar = (cmd, cwd = '.') => execSync(cmd, { cwd, stdio: 'inherit' });
const saida = (cmd, cwd = '.') => execSync(cmd, { cwd, encoding: 'utf8' }).trim();

// Antes de buscar na Ninja Kiwi, aproveita a cópia de eventos que já está publicada no gh-pages.
// Assim, se a API estiver fora, a publicação local não volta para uma cópia velha que ficou no código.
function trazerEventosDoSite() {
  const ler = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  try {
    if (saida('git ls-remote --heads origin gh-pages') === '') return;
    saida('git fetch --depth=1 origin gh-pages');
    const remoto = JSON.parse(saida('git show FETCH_HEAD:eventos-nk.json'));
    const local = ler('public/eventos-nk.json');
    if (remoto && (!local || (remoto.buscado ?? 0) > (local.buscado ?? 0))) {
      fs.writeFileSync('public/eventos-nk.json', JSON.stringify(remoto) + '\n');
      console.log('eventos-nk.json: usando a cópia mais nova que já estava no site.');
    }
  } catch { console.log('Não deu pra conferir os eventos do site publicado: vou usar o arquivo local.'); }
}
trazerEventosDoSite();

// eventos do jogo de agora (desafio do dia, chefão, odisseia...) vão junto no site: public/eventos-nk.json
try {
  rodar('npx rolldown scripts/buscar-eventos.ts --file .wiki-cache/buscar-eventos.mjs --format esm --platform node --log-level silent');
  rodar('node .wiki-cache/buscar-eventos.mjs');
} catch { console.log('Não deu pra buscar os eventos da Ninja Kiwi agora: vai o arquivo de antes.'); }
rodar('npm run build');
fs.writeFileSync('dist/.nojekyll', ''); // o GitHub Pages entrega os arquivos como estão

const pasta = path.resolve('.wiki-cache/gh-pages');
if (!fs.existsSync(path.join(pasta, '.git'))) {
  fs.rmSync(pasta, { recursive: true, force: true });
  saida('git worktree prune');
  const existe = saida('git ls-remote --heads origin gh-pages') !== '';
  if (existe) {
    rodar('git fetch origin gh-pages');
    rodar(`git worktree add -B gh-pages "${pasta}" origin/gh-pages`);
  } else {
    rodar(`git worktree add --orphan -b gh-pages "${pasta}"`);
  }
}

// a tarefa automática do GitHub (eventos do jogo) também publica: começa da versão mais nova do gh-pages
if (saida('git ls-remote --heads origin gh-pages') !== '') {
  rodar('git fetch origin gh-pages', pasta);
  rodar('git reset -q --hard origin/gh-pages', pasta);
}
for (const f of fs.readdirSync(pasta)) if (f !== '.git') fs.rmSync(path.join(pasta, f), { recursive: true, force: true });
fs.cpSync('dist', pasta, { recursive: true });

rodar('git add -A', pasta);
if (saida('git status --porcelain', pasta) === '') {
  console.log('\nNada mudou desde a última publicação.');
} else {
  const origem = saida('git rev-parse --short HEAD');
  rodar(`git commit -q -m "Publicar site (código ${origem})"`, pasta);
  rodar('git push origin gh-pages', pasta);
  console.log('\n✅ Publicado. Em 1 ou 2 minutos aparece em https://leocadiorezende.github.io/bloonstd6/');
}
