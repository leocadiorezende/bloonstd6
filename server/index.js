// Servidor local: entrega o site (via Vite) e, na etapa 5, a rota de perguntas pra IA.
// Rodar com: npm run dev
import express from 'express';
import { createServer as criarVite } from 'vite';
import { exec } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Lê a chave da IA do arquivo .env (se existir). A chave fica só aqui no servidor.
try {
  process.loadEnvFile?.('.env');
} catch {
  // sem .env: tudo bem, o site funciona sem IA
}

const PORTA = Number(process.env.PORTA) || 5173;
const app = express();
app.use(express.json({ limit: '200kb' }));

app.get('/api/status', (_req, res) => {
  res.json({ ia_configurada: Boolean(process.env.ANTHROPIC_API_KEY) });
});

// Lista as imagens que você colocou em public/img/<tipo>/<id>.png
// (assim o site só pede imagens que existem e usa o ícone colorido nas outras)
app.get('/api/imagens', (_req, res) => {
  const base = path.resolve('public/img');
  const out = {};
  for (const tipo of ['towers', 'heroes', 'bloons', 'maps']) {
    const pasta = path.join(base, tipo);
    out[tipo] = fs.existsSync(pasta)
      ? fs.readdirSync(pasta).filter((f) => f.toLowerCase().endsWith('.png')).map((f) => f.slice(0, -4))
      : [];
  }
  res.json(out);
});

const vite = await criarVite({ server: { middlewareMode: true }, appType: 'spa' });
app.use(vite.middlewares);

app.listen(PORTA, '127.0.0.1', () => {
  const url = `http://localhost:${PORTA}`;
  console.log(`\n  🎈 Site do BTD6 rodando em ${url}\n  (pra desligar: aperte Ctrl + C nesta janela)\n`);
  if (!process.env.NAO_ABRIR) {
    const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
    exec(cmd, () => {});
  }
});
