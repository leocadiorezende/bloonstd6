// Dados tirados dos arquivos do jogo (BloonsTD6-mapas/dados-gerais.json, exportação do GameModel feita pelo assistente
// que mexe no jogo do dono): nome oficial em português, tamanho no chão, onde coloca, preço e regras de cada modo.
// Usado pelo montar-torres.mjs, montar-herois.mjs e aplicar-dados-gerais.mjs. Ferramenta de manutenção, não faz parte do site.
import fs from 'node:fs';

const ARQ = 'BloonsTD6-mapas/dados-gerais.json';
export const GERAIS = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : null;
export const FONTE_JOGO = `${ARQ} (arquivos do jogo, versão ${GERAIS?.versao_jogo ?? '?'})`;

// Preço por dificuldade: preço do Médio × multiplicador, arredondado pro múltiplo de 5 mais próximo, empate vai pro par (regra do jogo).
export const MULT_PRECO = { easy: 0.85, medium: 1, hard: 1.08, impoppable: 1.08 * 1.12 };
export function arred5Jogo(x) {
  const q = Math.round((x / 5) * 1e6) / 1e6; // tira o ruído de ponto flutuante (350 × 0,85 = 297,4999...)
  const f = Math.floor(q);
  const n = Math.abs(q - f - 0.5) < 1e-6 ? (f % 2 === 0 ? f : f + 1) : Math.round(q);
  return n * 5;
}
export const precoPorDificuldade = (medio) => ({
  easy: arred5Jogo(medio * MULT_PRECO.easy), medium: medio, hard: arred5Jogo(medio * MULT_PRECO.hard), impoppable: arred5Jogo(medio * MULT_PRECO.impoppable),
});

const slug = (s) => s.toLowerCase().replace(/[#'.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DIF = { facil: 'easy', medio: 'medium', dificil: 'hard', impoppable: 'impoppable' };
const ONDE = (lista) => (lista.includes('terra') && lista.includes('agua') ? 'ambos' : lista.includes('agua') ? 'agua' : 'terra');
const forma = (t) => (t.formato === 'circulo' ? { formato: 'circulo', raio: t.raio } : { formato: 'retangulo', largura_x: t.largura_x, largura_z: t.largura_z });

export function noJogo(id, nomeEn) {
  return GERAIS?.macacos_e_herois.find((x) => x.nome_en === nomeEn || slug(x.nome_en) === id) ?? null;
}

function aplicarComum(alvo, j) {
  alvo.nome.pt = j.nome_pt;
  alvo.onde_coloca = ONDE(j.onde_pode_colocar);
  alvo.tamanho = forma(j.tamanho_no_chao);
  // classe de tamanho (pequeno, medio, grande, extra_grande): algumas áreas só aceitam algumas classes.
  // O jogo não guarda a classe; o outro assistente calculou pelo tamanho no chão (raio até 6 = pequeno, 7 = medio, 8 a 11 = grande, retângulo = extra_grande).
  if (j.classe_tamanho) alvo.classe_tamanho = j.classe_tamanho;
  if (j.muda_em_upgrades?.length) {
    alvo.tamanho_upgrades = j.muda_em_upgrades.map((u) => ({ versao: u.versao, tamanho: forma(u.tamanho), onde_coloca: ONDE(u.onde), ...(u.classe_tamanho ? { classe_tamanho: u.classe_tamanho } : {}) }));
  }
  alvo.preco = Object.fromEntries(Object.entries(j.preco_por_dificuldade).map(([k, v]) => [DIF[k], v]));
  alvo.verificar_campos = (alvo.verificar_campos || []).filter((c) => c !== 'nome.pt' && c !== 'preco');
  alvo.verificar = alvo.verificar_campos.length > 0 || !!alvo.caminhos?.some((c) => c.upgrades.some((u) => u.verificar));
  if (!alvo.fontes.includes(FONTE_JOGO)) alvo.fontes = [...alvo.fontes.filter((f) => !f.startsWith(ARQ)), FONTE_JOGO];
}

/** Macaco do towers.json: nome, onde coloca, tamanho, preço base do jogo; upgrades com o preço por dificuldade na regra do jogo. */
export function aplicarTorre(t) {
  const j = noJogo(t.id, t.nome.en);
  for (const c of t.caminhos) for (const u of c.upgrades) u.preco = precoPorDificuldade(u.preco.medium);
  if (!j) return false;
  aplicarComum(t, j);
  return true;
}

/** Herói do heroes.json: nome, onde coloca, tamanho e preço do jogo. */
export function aplicarHeroi(h) {
  const j = noJogo(h.id, h.nome.en);
  if (!j) return false;
  aplicarComum(h, j);
  return true;
}

// ---------- modos ----------
const ID_MODO = {
  'facil:padrao': 'easy-standard', 'facil:so_primarios': 'primary-only', 'facil:deflacao': 'deflation',
  'medio:padrao': 'medium-standard', 'medio:so_militares': 'military-only', 'medio:apopalypse': 'apopalypse', 'medio:reverso': 'reverse',
  'dificil:padrao': 'hard-standard', 'dificil:so_magicos': 'magic-only', 'dificil:moab_vida_dobrada': 'double-hp-moabs',
  'dificil:meio_dinheiro': 'half-cash', 'dificil:abr': 'abr', 'dificil:impoppable': 'impoppable', 'dificil:chimps': 'chimps',
};
const DIF_PT = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };
const CATEGORIA = { primario: 'Primary', militar: 'Military', magico: 'Magic', suporte: 'Support' };
// textos do site (o jogo não traz): o que o simulador faz com o modo
const NOTAS = {
  deflation: { nota: 'Começa com $20.000 e não ganha mais dinheiro.' },
  reverse: { nota: 'Os balões vêm pelo caminho ao contrário: as posições sugeridas continuam valendo, mas a "entrada" vira a saída.' },
  apopalypse: { indisponivel: 'No Apopalypse os balões são sorteados a cada partida e vêm sem pausa (Bloons Wiki): não dá pra planejar rodada a rodada. Escolha outro modo.' },
  'half-cash': { nota: 'Metade do dinheiro inicial ($325), dos estouros e do bônus de fim de rodada.' },
  abr: { indisponivel: 'As rodadas alternativas (ABR) ainda não estão no site (vêm com a Parte 4 dos dados do jogo). Escolha outro modo.' },
  chimps: { nota: 'Sem renda extra, sem Conhecimento Símio, sem poderes, sem vender, sem continuar. Preços do Difícil.' },
};

export function montarModos() {
  if (!GERAIS) return null;
  const modos = [];
  for (const m of GERAIS.dificuldades_e_modos) {
    const id = ID_MODO[`${m.dificuldade}:${m.modo}`];
    if (!id) continue; // Sandbox
    const regras = m.outras_regras || [];
    const bloqueadas = regras.map((r) => r.match(/^bloqueia categoria (\w+)/)?.[1]).filter(Boolean).map((c) => CATEGORIA[c]);
    const renda = regras.map((r) => r.match(/todo dinheiro ganho x([\d.]+)/)?.[1]).find(Boolean);
    const moab = regras.map((r) => r.match(/vida do MOAB e maiores.*x([\d.]+)/)?.[1]).find(Boolean);
    const moabRodada = {};
    for (const r of regras) { const x = r.match(/Moab da rodada (\d+) com vida x([\d.]+)/); if (x) moabRodada[x[1]] = Number(x[2]); }
    const ehImpop = m.modo === 'impoppable';
    modos.push({
      id,
      nome: `${ehImpop || m.modo === 'chimps' ? '' : DIF_PT[m.dificuldade] + ' · '}${m.nome_pt}${m.nome_pt.toLowerCase() !== m.nome_en.toLowerCase() ? ` (${m.nome_en})` : ''}`,
      nome_pt: m.nome_pt, nome_en: m.nome_en,
      dif: ehImpop ? 'impoppable' : DIF[m.dificuldade],
      ini: m.rodada_inicial, fim: m.rodada_final, vidas: m.vidas, dinheiro: m.dinheiro_inicial,
      mult_preco: m.multiplicador_preco, vel: m.multiplicador_velocidade_baloes, venda: m.venda_devolve,
      ...(bloqueadas.length ? { categorias: Object.values(CATEGORIA).filter((c) => !bloqueadas.includes(c)) } : {}),
      ...(renda !== undefined && Number(renda) === 0 ? { sem_renda: true } : {}),
      ...(renda !== undefined && Number(renda) === 0.5 ? { metade: true } : {}),
      ...(moab ? { moab_pct: Math.round(Number(moab) * 100) } : {}),
      ...(Object.keys(moabRodada).length ? { moab_rodada: moabRodada } : {}),
      ...(m.modo === 'chimps' ? { chimps: true } : {}),
      ...NOTAS[id],
      regras_jogo: regras,
    });
  }
  return modos;
}
