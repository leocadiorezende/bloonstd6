// Servidor local: entrega o site (via Vite) e, na etapa 5, a rota de perguntas pra IA.
// Rodar com: npm run dev
import express from 'express';
import { createServer as criarVite } from 'vite';
import { exec } from 'node:child_process';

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

// A lista de imagens agora vem do vite.config.js ("virtual:imagens"), igual local e no link.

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
