// Lê BloonsTD6-mapas/dados-mapas.json (tirado dos arquivos do jogo pelo assistente que mexe no jogo do dono)
// e gera os dados de áreas que o site usa.
// Uso: node scripts/montar-areas-mapas.mjs
//
// Gera:
//  - data/areas/<id>.json: caminhos, áreas (pista, água, terra, proibido) e objetos removíveis, em coordenadas do jogo.
//    O site só baixa o arquivo do mapa quando precisa (não pesa o carregamento).
//  - data/areas-indice.json: quais mapas têm áreas, com o nome em português que o jogo usa.
//  - scripts/caminhos-mapas.json: o caminho principal em % da imagem (é o que o montar-mapas.mjs lê).
//  - data/maps.json: atualiza caminho, caminho_fonte e nome.pt desses mapas (o mesmo que o montar-mapas.mjs faria).
import fs from 'node:fs';

const ORIGEM = 'BloonsTD6-mapas/dados-mapas.json';
const src = JSON.parse(fs.readFileSync(ORIGEM, 'utf8'));
const maps = JSON.parse(fs.readFileSync('data/maps.json', 'utf8'));
const caminhos = fs.existsSync('scripts/caminhos-mapas.json') ? JSON.parse(fs.readFileSync('scripts/caminhos-mapas.json', 'utf8')) : {};

// mesmo jeito de montar id do montar-mapas.mjs (a partir do nome em inglês)
const slug = (s) => s.toLowerCase().replace(/[#']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// quando o arquivo do jogo não traz o nome em inglês: id interno do jogo -> id do site
const POR_ID_INTERNO = { tutorial: 'monkey-meadow', intheloop: 'in-the-loop', skulltweak: 'skull-tweak' };

const r1 = (n) => Math.round(n * 10) / 10;
const pts = (lista) => lista.map(([x, z]) => [r1(x), r1(z)]);
// coordenada do jogo -> % da imagem do mapa (como_ler do arquivo; conferido no Monkey Meadow contra o caminho traçado à mão)
const pct = ([x, z]) => [r1(((x + 155) / 310) * 100), r1(((115 - z) / 230) * 100)];

// simplifica a linha (Douglas-Peucker): o maps.json só precisa do desenho; o caminho completo fica em data/areas/<id>.json
function simplificar(p, tol) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]];
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  let iMax = 0, dMax = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs(dy * p[i][0] - dx * p[i][1] + b[0] * a[1] - b[1] * a[0]) / l;
    if (d > dMax) { dMax = d; iMax = i; }
  }
  if (dMax <= tol) return [a, b];
  return [...simplificar(p.slice(0, iMax + 1), tol).slice(0, -1), ...simplificar(p.slice(iMax), tol)];
}

// caminho que os balões comuns usam no começo (os de MOAB/chefe são cópias no modo normal)
function caminhosPrincipais(m) {
  const ativos = m.caminhos.filter((c) => c.ativo_no_inicio);
  const porUso = ativos.filter((c) => (c.usado_por ? /todos|bal/i.test(c.usado_por) : !/MOAB|BOSS/i.test(c.nome)));
  return porUso.length ? porUso : ativos;
}

fs.mkdirSync('data/areas', { recursive: true });
const indice = {};
const avisos = [];
for (const m of src.mapas) {
  const id = (m.nome_en && slug(m.nome_en)) || POR_ID_INTERNO[m.id_interno];
  const mapa = maps.mapas.find((x) => x.id === id);
  if (!mapa) { avisos.push(`Não achei no maps.json: ${m.nome} (${m.id_interno}${m.nome_en ? ', ' + m.nome_en : ''})`); continue; }
  const saida = {
    _sobre: `Áreas do mapa ${mapa.nome.en}, tiradas dos arquivos do jogo (${ORIGEM}). Coordenadas do jogo: x de -155 (esquerda) a 155 (direita), z de -115 (baixo) a 115 (cima). Em % da imagem do mapa: x% = (x + 155) / 310 × 100; y% = (115 - z) / 230 × 100. Regra: começa no terreno_padrao, por cima terra/água, depois proibido, depois pista; a camada de cima vale. Área "desligada" só vale quando um evento do mapa liga ela. Gerado por scripts/montar-areas-mapas.mjs.`,
    versao_jogo: src.versao_jogo ?? null,
    fonte: ORIGEM,
    id,
    id_interno: m.id_interno,
    numero_no_jogo: m.numero,
    nome_pt: m.nome,
    terreno_padrao: m.terreno_padrao,
    caminhos: m.caminhos.map((c) => ({
      nome: c.nome, ativo_no_inicio: !!c.ativo_no_inicio, usado_por: c.usado_por ?? null, quando: c.quando ?? null, pontos: pts(c.pontos),
    })),
    areas: m.areas.map((a) => ({
      nome: a.nome, tipo: a.tipo, desligada: !!a.desligada, quando: a.quando ?? null,
      poligonos: a.poligonos.map(pts), circulos: a.circulos.map(([x, z, r]) => [r1(x), r1(z), r1(r)]),
    })),
    removiveis: m.removiveis || [],
  };
  fs.writeFileSync(`data/areas/${id}.json`, JSON.stringify(saida) + '\n');
  indice[id] = { nome_pt: m.nome, numero_no_jogo: m.numero };

  const trilhas = caminhosPrincipais(m).map((c) => simplificar(c.pontos.map(pct), 0.3));
  caminhos._sobre = 'Caminho de cada mapa: traçado à mão ou tirado dos arquivos do jogo (scripts/montar-areas-mapas.mjs). Pontos [x, y] em % da imagem public/img/maps/<id>.png, na ordem em que os balões andam. Uma trilha por entrada.';
  caminhos[id] = { fonte: `Arquivos do jogo (${ORIGEM}), caminho dos balões comuns no começo da partida.`, trilhas };
  mapa.caminho = trilhas;
  mapa.caminho_fonte = caminhos[id].fonte;
  mapa.nome.pt = m.nome;
  mapa.verificar_campos = mapa.verificar_campos.filter((c) => c !== 'caminho' && c !== 'nome.pt');
  mapa.verificar = mapa.verificar_campos.length > 0;
}

fs.writeFileSync('data/areas-indice.json', JSON.stringify({
  _sobre: 'Mapas que têm as áreas do jogo em data/areas/<id>.json (gerado por scripts/montar-areas-mapas.mjs).',
  mapas: indice,
}, null, 2) + '\n');
fs.writeFileSync('scripts/caminhos-mapas.json', JSON.stringify(caminhos, null, 2) + '\n');
fs.writeFileSync('data/maps.json', JSON.stringify(maps, null, 2) + '\n');
console.log('Mapas com áreas:', Object.keys(indice).length, Object.entries(indice).map(([id, v]) => `${v.numero_no_jogo} ${v.nome_pt} → ${id}`).join(' | '));
if (avisos.length) console.log('⚠ ' + avisos.join('\n⚠ '));
