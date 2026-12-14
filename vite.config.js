import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

// Lista das imagens que existem em public/img/<tipo>/<id>.png.
// O site importa "virtual:imagens" e só pede imagem que existe (nas outras usa o ícone colorido).
// Funciona rodando local e no link do GitHub Pages (a lista vai junto no build).
function listaImagens() {
  const ID = 'virtual:imagens';
  const ler = () => {
    const out = {};
    for (const tipo of ['towers', 'heroes', 'bloons', 'maps', 'bosses', 'paragons']) {
      const pasta = path.resolve('public/img', tipo);
      out[tipo] = fs.existsSync(pasta)
        ? fs.readdirSync(pasta).filter((f) => f.toLowerCase().endsWith('.png')).map((f) => f.slice(0, -4))
        : [];
    }
    return out;
  };
  return {
    name: 'lista-imagens',
    resolveId: (id) => (id === ID ? '\0' + ID : null),
    load: (id) => (id === '\0' + ID ? `export default ${JSON.stringify(ler())};` : null),
  };
}

// No link (GitHub Pages) o site fica em /bloonstd6/; rodando local fica em /.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? process.env.BASE || '/bloonstd6/' : '/',
  plugins: [react(), tailwindcss(), listaImagens()],
}));
