// Baixa os retratos dos chefões do Bloons Wiki pra public/img/bosses/<id>.png e <id>-elite.png
// (uso pessoal, autorizado pelo dono do site em 12/12/2026). Nunca sobrescreve imagem que já existe.
// Uso: node scripts/baixar-imagens-chefoes.mjs
import fs from 'node:fs';

const CHEFOES = JSON.parse(fs.readFileSync('data/chefoes.json', 'utf8')).chefoes;
fs.mkdirSync('public/img/bosses', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function baixar(arquivo, destino) {
  if (fs.existsSync(destino)) return 'já existe';
  const u = 'https://bloons.fandom.com/api.php?' + new URLSearchParams({ action: 'query', titles: 'File:' + arquivo, prop: 'imageinfo', iiprop: 'url', iiurlwidth: '256', format: 'json' });
  const d = await (await fetch(u, { headers: { 'User-Agent': 'btd6-site-pessoal/1.0 (uso local)' } })).json();
  const info = Object.values(d.query.pages)[0]?.imageinfo?.[0];
  if (!info) return 'não achei no wiki';
  const img = await fetch(info.thumburl || info.url);
  if (!img.ok) return `erro ${img.status}`;
  fs.writeFileSync(destino, Buffer.from(await img.arrayBuffer()));
  await sleep(300);
  return 'baixada';
}

for (const c of CHEFOES) {
  for (const [sufixo, nome] of [['', `${c.id_jogo}Portrait.png`], ['-elite', `${c.id_jogo}PortraitElite.png`]]) {
    console.log(`${c.id}${sufixo}:`, await baixar(nome, `public/img/bosses/${c.id}${sufixo}.png`));
  }
}
