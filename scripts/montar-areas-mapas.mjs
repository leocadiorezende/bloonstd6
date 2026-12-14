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

// Pistas que os balões comuns usam no começo da partida, no modo normal ("principal").
// Fica de fora: pista só de MOAB ou de chefão (são cópias), e pista que só liga depois (rodada X, easter egg, portal...).
const soDeChefeOuMoab = (u) => /^(só )?(chefões|MOABs)|^nenhum bal/i.test(u || '');
const valeNoInicio = (q) => !q || /^sempre(?! que)/i.test(q) || /começa assim/i.test(q);
// Trechos em sequência que os dados não ligam com "é a continuação de" (o balão passa por um portal e reaparece em outro lugar).
const CONTINUA = { 'ancient-portal': { PathRight: ['PathTopL'], PathLeft: ['PathTopL'] } };
let continuaDoMapa = {};
function caminhosPrincipais(m) {
  const lista = m.caminhos.filter((c) => c.ativo_no_inicio && (c.usado_por ? !soDeChefeOuMoab(c.usado_por) && valeNoInicio(c.quando) : !/MOAB|BOSS/i.test(c.nome)));
  if (lista.length) return lista;
  const ativos = m.caminhos.filter((c) => c.ativo_no_inicio);
  return ativos.length ? ativos : m.caminhos;
}

// Comprimento da pista que aparece na tela (x -155..155, z -115..115), em unidades do mapa
function naTela(pontos) {
  let L = 0;
  for (let i = 0; i + 1 < pontos.length; i++) {
    const [x1, z1] = pontos[i], [x2, z2] = pontos[i + 1];
    const d = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(d));
    for (let k = 0; k < n; k++) {
      const x = x1 + ((x2 - x1) * (k + 0.5)) / n, z = z1 + ((z2 - z1) * (k + 0.5)) / n;
      if (x >= -155 && x <= 155 && z >= -115 && z <= 115) L += d / n;
    }
  }
  return L;
}
// Rota inteira de um balão: pista + as pistas que continuam ela ("é a continuação de: X"); média quando ele se divide.
const paisDe = (c) => [...(c.usado_por?.match(/continuação de: (.*)$/)?.[1] ?? '').split(',').map((s) => s.trim()).filter(Boolean), ...(continuaDoMapa[c.nome] || [])];
function comprimentoRota(lista) {
  const nomes = new Set(lista.map((c) => c.nome));
  const filhos = new Map();
  for (const c of lista) for (const p of paisDe(c)) if (nomes.has(p)) filhos.set(p, [...(filhos.get(p) || []), c]);
  const raizes = lista.filter((c) => !paisDe(c).some((p) => nomes.has(p)));
  const L = (c, vistos) => {
    if (vistos.has(c.nome)) return 0;
    const f = filhos.get(c.nome) || [], v = new Set([...vistos, c.nome]);
    return naTela(c.pontos) + (f.length ? f.reduce((s, x) => s + L(x, v), 0) / f.length : 0);
  };
  return raizes.length ? raizes.reduce((s, c) => s + L(c, new Set()), 0) / raizes.length : 0;
}

// Áreas que só aceitam alguns macacos
const CATEGORIA = { suporte: 'Support', 'mágicos': 'Magic', magicos: 'Magic', 'primários': 'Primary', primarios: 'Primary', militares: 'Military' };
const soCategorias = (t) => (t ? Object.entries(CATEGORIA).filter(([k]) => t.includes(k)).map(([, v]) => v) : null);
const TAMANHO = { pequeno: 'pequeno', 'médio': 'medio', medio: 'medio', grande: 'grande', 'extra grande': 'extra_grande' };
function soTamanhos(a) {
  const lista = a.so_tamanhos_lista ?? (a.so_tamanhos ? a.so_tamanhos.replace(/^.*?:\s*/, '').split(',').map((s) => TAMANHO[s.trim()]).filter(Boolean) : null);
  return !lista || lista.length >= 4 ? null : lista; // os 4 tamanhos = sem restrição
}
// "nao_aceita": "macacos grandes, macacos extra grandes" (classes) ou "Super Macaco, Heli Piloto" (macacos)
const TORRES = [...JSON.parse(fs.readFileSync('data/towers.json', 'utf8')).macacos, ...JSON.parse(fs.readFileSync('data/heroes.json', 'utf8')).herois];
const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const APELIDO = { 'heli piloto': 'heli-pilot' };
const CLASSE_PLURAL = { 'pequenos': 'pequeno', 'medios': 'medio', 'grandes': 'grande', 'extra grandes': 'extra_grande' };
function naoAceita(t, avisos, onde) {
  if (!t) return null;
  const classes = [], ids = [];
  for (const parte of t.split(',').map((p) => sem(p)).filter(Boolean)) {
    const c = parte.match(/^macacos (.+)$/)?.[1];
    if (c && CLASSE_PLURAL[c]) { classes.push(CLASSE_PLURAL[c]); continue; }
    const id = APELIDO[parte] ?? TORRES.find((x) => sem(x.nome.pt) === parte || sem(x.nome.en) === parte)?.id;
    if (id) ids.push(id); else avisos.push(`${onde}: não entendi "${parte}" em nao_aceita`);
  }
  return { classes, ids };
}
// velocidade própria do mapa ("os balões andam 1,5x mais rápido")
const velocidadeDoMapa = (m) => { const v = (m.o_que_muda || []).join(' ').match(/balões andam ([\d,]+)x mais rápido/i)?.[1]; return v ? Number(v.replace(',', '.')) : 1; };
// mapa em que a área de pista não cobre o caminho (Erosão): a faixa do caminho vale como pista
const pistaPeloCaminho = (m) => /considere a faixa do caminho dos balões como pista/i.test((m.o_que_muda || []).join(' '));
// removíveis ao contrário (Altas Finanças: paga pra construir)
const removiveisConstroem = (m) => /pra CONSTRUIR/.test((m.o_que_muda || []).join(' '));
// maior trecho que aparece na tela (pontos vêm de ~2 em 2 unidades; trecho muito grande = caminho com buraco)
function maiorTrechoNaTela(p) {
  let max = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[i + 1];
    const dentro = (x, z) => x >= -155 && x <= 155 && z >= -115 && z <= 115;
    if (dentro(x1, z1) || dentro(x2, z2)) max = Math.max(max, Math.hypot(x2 - x1, z2 - z1));
  }
  return max;
}

fs.mkdirSync('data/areas', { recursive: true });
const indice = {};
const avisos = [];
const diferentes = [];
for (const m of src.mapas) {
  const id = (m.nome_en && slug(m.nome_en)) || POR_ID_INTERNO[m.id_interno];
  const mapa = maps.mapas.find((x) => x.id === id);
  if (!mapa) { avisos.push(`Não achei no maps.json: ${m.nome} (${m.id_interno}${m.nome_en ? ', ' + m.nome_en : ''})`); continue; }
  continuaDoMapa = CONTINUA[id] || {};
  const principais = new Set(caminhosPrincipais(m).map((c) => c.nome));
  // Comprimento da rota de um balão: soma os trechos em sequência ("é a continuação de") e faz a média das pistas que se revezam.
  // Caminho confiável: os pontos não têm buraco na tela (as curvas já vêm calculadas de ~2 em 2 unidades).
  const listaPrincipal = m.caminhos.filter((c) => principais.has(c.nome));
  const comp = comprimentoRota(listaPrincipal);
  const vel = velocidadeDoMapa(m);
  // tempo do wiki é do Médio (balões 1,1× mais rápidos que no Fácil, onde o vermelho anda 25 por segundo)
  const razao = mapa.comprimento_rbs ? comp / 25 / 1.1 / vel / mapa.comprimento_rbs : null;
  const buraco = Math.max(...listaPrincipal.map((c) => maiorTrechoNaTela(c.pontos)));
  const confiavel = comp >= 50 && buraco <= 12;
  if (!confiavel) avisos.push(`${m.numero} ${m.nome}: caminho parece quebrado (trecho de ${Math.round(buraco)} unidades sem ponto, ${Math.round(comp)} na tela). O site usa a área da pista no lugar.`);
  if (confiavel && razao !== null && (razao < 0.85 || razao > 1.4)) diferentes.push(`${m.numero} ${m.nome}: ${(comp / 25 / 1.1 / vel).toFixed(1)} s pelo caminho do jogo × ${mapa.comprimento_rbs} s no wiki (Médio)`);
  const saida = {
    _sobre: `Áreas do mapa ${mapa.nome.en}, tiradas dos arquivos do jogo (${ORIGEM}). Coordenadas do jogo: x de -155 (esquerda) a 155 (direita), z de -115 (baixo) a 115 (cima). Em % da imagem do mapa: x% = (x + 155) / 310 × 100; y% = (115 - z) / 230 × 100. Regra: num ponto vale a área mais alta ("altura"); empate: terra < água < proibido < pista; onde nenhuma área cobre, vale o terreno_padrao. Área "desligada" só vale quando um evento do mapa liga ela. "principal" = pista dos balões comuns no começo da partida. "comprimento_na_tela" = quanto da rota de um balão aparece na tela (soma os trechos em sequência; média das pistas que se revezam). "velocidade_mapa" = o mapa acelera os balões. "pista_pelo_caminho" = a faixa do caminho vale como pista mesmo onde a área diz outra coisa (Erosão). Gerado por scripts/montar-areas-mapas.mjs.`,
    versao_jogo: src.versao_jogo ?? null,
    fonte: ORIGEM,
    id,
    id_interno: m.id_interno,
    numero_no_jogo: m.numero,
    nome_pt: m.nome,
    dificuldade_no_jogo: m.dificuldade ?? null,
    tem_agua_no_jogo: m.tem_agua_segundo_o_jogo ?? null,
    terreno_padrao: m.terreno_padrao,
    comprimento_na_tela: r1(comp),
    caminho_confiavel: confiavel,
    ...(vel !== 1 ? { velocidade_mapa: vel } : {}),
    ...(pistaPeloCaminho(m) ? { pista_pelo_caminho: true } : {}),
    ...(removiveisConstroem(m) ? { removiveis_constroem: true } : {}),
    ordem_das_pistas: m.ordem_das_pistas ?? null,
    o_que_muda: m.o_que_muda ?? [],
    caminhos: m.caminhos.map((c) => ({
      nome: c.nome, ativo_no_inicio: !!c.ativo_no_inicio, principal: principais.has(c.nome), usado_por: c.usado_por ?? null, quando: c.quando ?? null, pontos: pts(simplificar(c.pontos, 0.2)),
    })),
    areas: m.areas.map((a) => ({
      nome: a.nome, tipo: a.tipo, altura: a.altura ?? 0, desligada: !!a.desligada, quando: a.quando ?? null, bloqueia_visao: !!a.bloqueia_visao,
      ...(soCategorias(a.so_para)?.length ? { so_categorias: soCategorias(a.so_para) } : {}),
      ...(soTamanhos(a) ? { so_tamanhos: soTamanhos(a) } : {}),
      ...(a.nao_aceita ? (() => { const n = naoAceita(a.nao_aceita, avisos, `${m.nome} / ${a.nome}`); return { ...(n.classes.length ? { nao_tamanhos: n.classes } : {}), ...(n.ids.length ? { nao_macacos: n.ids } : {}) }; })() : {}),
      ...(a.bonus_para_macacos_aqui?.length ? { bonus: a.bonus_para_macacos_aqui } : {}),
      poligonos: a.poligonos.map(pts), circulos: a.circulos.map(([x, z, r]) => [r1(x), r1(z), r1(r)]),
    })),
    removiveis: (m.removiveis || []).map((r) => ({
      nome: r.nome, tipo: r.tipo ?? null, preco_por_dificuldade: r.preco_por_dificuldade ?? null, preco_base: r.preco_base ?? null,
      aparece_no_inicio: r.aparece_no_inicio ?? true, quando_aparece: r.quando_aparece ?? null, easter_egg: !!r.easter_egg,
      posicao: r.posicao ?? null, vira_depois_de_remover: r.vira_depois_de_remover ?? null, areas_liberadas: r.areas_liberadas ?? [],
      ...(r.obs_dados ? { obs_dados: r.obs_dados } : {}),
      ...(r.rodadas_para_terminar ? { rodadas_para_terminar: r.rodadas_para_terminar } : {}),
      ...(r.dinheiro_que_devolve ? { dinheiro_que_devolve: r.dinheiro_que_devolve } : {}),
      ...(r.aumento_de_preco ? { aumento_de_preco: r.aumento_de_preco } : {}),
    })),
  };
  fs.writeFileSync(`data/areas/${id}.json`, JSON.stringify(saida) + '\n');
  indice[id] = { nome_pt: m.nome, numero_no_jogo: m.numero };

  mapa.nome.pt = m.nome;
  if (typeof m.tem_agua_segundo_o_jogo === 'boolean') mapa.agua = m.tem_agua_segundo_o_jogo; // o jogo manda
  mapa.verificar_campos = mapa.verificar_campos.filter((c) => c !== 'nome.pt');
  caminhos._sobre = 'Caminho de cada mapa: traçado à mão ou tirado dos arquivos do jogo (scripts/montar-areas-mapas.mjs). Pontos [x, y] em % da imagem public/img/maps/<id>.png, na ordem em que os balões andam. Uma trilha por entrada.';
  if (confiavel) {
    const trilhas = listaPrincipal.map((c) => simplificar(c.pontos.map(pct), 0.8)); // só pro desenho de reserva: o caminho completo fica em data/areas
    caminhos[id] = { fonte: `Arquivos do jogo (${ORIGEM}), caminho dos balões comuns no começo da partida.`, trilhas };
    mapa.caminho = trilhas;
    mapa.caminho_fonte = caminhos[id].fonte;
    mapa.verificar_campos = mapa.verificar_campos.filter((c) => c !== 'caminho');
  } else if (caminhos[id]?.fonte?.startsWith('Arquivos do jogo')) {
    // caminho do jogo quebrado: tira o que tinha vindo de uma versão anterior dos dados
    delete caminhos[id];
    mapa.caminho = null;
    mapa.caminho_fonte = null;
    if (!mapa.verificar_campos.includes('caminho')) mapa.verificar_campos.push('caminho');
  }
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
if (diferentes.length) console.log('ℹ Tempo de travessia bem diferente do wiki (o site usa o do jogo):\n  ' + diferentes.join('\n  '));
