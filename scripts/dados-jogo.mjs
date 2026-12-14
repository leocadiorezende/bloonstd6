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
  aplicarMacacoJogo(t);
  return true;
}

/** Herói do heroes.json: nome, onde coloca, tamanho e preço do jogo. */
export function aplicarHeroi(h) {
  const j = noJogo(h.id, h.nome.en);
  if (!j) return false;
  aplicarComum(h, j);
  aplicarHeroiJogo(h);
  return true;
}

// ---------- Parte 3: stats de cada upgrade e níveis dos heróis (BloonsTD6-mapas/dados-macacos.json) ----------
const ARQ_M = 'BloonsTD6-mapas/dados-macacos.json';
export const MACACOS_JOGO = fs.existsSync(ARQ_M) ? JSON.parse(fs.readFileSync(ARQ_M, 'utf8')) : null;
export const FONTE_MACACOS = `${ARQ_M} (arquivos do jogo, versão ${MACACOS_JOGO?.versao_jogo ?? '?'})`;

// Complemento (dados-macacos-extra.json): ataques corrigidos (estilhaços do Atirador), pode_estourar corrigido (Camo do Sub,
// armadilhas sem dano), feras/drones/espírito (sub_torres) e ataques fora do AttackModel (lança do Corvus, trituração do Sucateiro).
const ARQ_X = 'BloonsTD6-mapas/dados-macacos-extra.json';
export const EXTRA_JOGO = fs.existsSync(ARQ_X) ? JSON.parse(fs.readFileSync(ARQ_X, 'utf8')) : null;
export const FONTE_EXTRA = `${ARQ_X} (arquivos do jogo, versão ${EXTRA_JOGO?.versao_jogo ?? '?'})`;
export const RESUMO_EXTRA = { montagens: 0, ataques_novos: 0, sem_par: [] };

/** Ataques especiais que contam na força: os que têm ataque próprio, menos os condicionais (Templo), os que são pra outros macacos
 *  (Silas), as magias do Corvus (gastam mana) e a zona do Necromante (só alcance). A trituração do Sucateiro vira um ataque:
 *  a cada shredRate s, 1 acerto em cada balão guardado (até maxCapacity) ao mesmo tempo. shredBloonHits é quantos acertos
 *  o balão leva antes de ser solto (não é acerto a mais por trituração): resposta do outro assistente em 13/12, por dedução
 *  (os arquivos não dizem; ver como_ler.sucateiro do dados-macacos-extra.json). Auras sem recarga ficam de fora. */
function ataquesDoEspecial(es, alcance) {
  if (es.condicional || es.para_outros_macacos || /^magia do Corvus/.test(es.origem) || /attackUsedForRange/.test(es.origem)) return [];
  if (es.ataque) return [{ ...es.ataque, extra: es.origem }];
  const v = es.valores_do_comportamento || {};
  if (es.projetil && v.shredRate) {
    return [{
      nome: es.origem, extra: es.origem, alcance, mira_camo: !!es.projetil.acerta_camo, atravessa_paredes: false,
      armas: [{ recarga_s: v.shredRate, projeteis_por_tiro: 1, projetil: { ...es.projetil, perfuracao: v.maxCapacity || es.projetil.perfuracao || 1 } }],
    }];
  }
  return [];
}

function juntarExtra() {
  if (!MACACOS_JOGO || !EXTRA_JOGO) return;
  for (const x of EXTRA_JOGO.macacos) {
    const m = MACACOS_JOGO.macacos.find((y) => y.id === x.id) || MACACOS_JOGO.herois.find((y) => y.id === x.id);
    for (const e of x.montagens) {
      const b = !m ? null : e.nivel !== undefined ? m.niveis?.find((n) => n.nivel === e.nivel)
        : e.montagem === '0-0-0' ? m.montagem_0_0_0 : m.caminhos?.flatMap((c) => c.upgrades).find((u) => u.montagem === e.montagem);
      if (!b) { RESUMO_EXTRA.sem_par.push(`${x.id} ${e.montagem ?? e.nivel}`); continue; }
      RESUMO_EXTRA.montagens++;
      if (e.ataques_corrigidos && e.ataques) b.ataques = e.ataques;
      const novos = [
        ...(e.sub_torres || []).flatMap((s) => (s.ataques || []).map((a) => ({ ...a, extra: `${s.origem}: ${s.nome}` }))),
        ...(e.ataques_especiais || []).flatMap((es) => ataquesDoEspecial(es, b.alcance)),
      ];
      RESUMO_EXTRA.ataques_novos += novos.length;
      b.ataques = [...(b.ataques || []), ...novos];
      if (e.pode_estourar_com_especiais) b.pode_estourar = e.pode_estourar_com_especiais;
      else if (e.pode_estourar) b.pode_estourar = e.pode_estourar;
      b.com_extra = true;
    }
  }
}
juntarExtra();
const PERF_MAX_ESCOLHA = 6; // mesma trava do simulador (PERFURACAO_MAX) pra escolher o ataque principal
const INFINITO = 1e6; // 9999999 no jogo = infinito (alcance no mapa todo, perfuração ilimitada)
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const LIMITADAS = ['EmissionsPerRoundFilter', 'NecroEmissionFilter', 'LimitByHauntSpell', 'JungleVineLimitProjectile', 'LimitProjectile', 'PsiLimitProjectile'];
const CAP_JOGO = { camo: 'camo', chumbo: 'lead', roxo: 'purple', preto: 'black', branco: 'white', congelado: 'frozen', moab: 'moab' };

/** Projéteis que causam dano (o próprio ou os sub-projéteis, ex.: a explosão da bomba), com quantos saem por tiro. */
function danosos(p, mult = 1, out = []) {
  if (!p) return out;
  if ((p.dano || 0) > 0) out.push({ p, mult });
  for (const s of p.sub_projeteis || []) danosos(s.projetil, mult * (s.quantidade || 1), out);
  return out;
}

/** Cada arma de dano da montagem (sem habilidades). A arma que só dispara junto com outra (FireWhenAlternateWeaponIsReady) usa a recarga da outra. */
function armasDe(b) {
  const lista = [];
  for (const a of b?.ataques || []) {
    const alternada = a.armas.find((w) => (w.extras || []).includes('FireAlternateWeapon'));
    for (const w of a.armas) {
      const ex = (w.extras || []).filter((e) => typeof e === 'string');
      const acompanha = ex.includes('FireWhenAlternateWeaponIsReady');
      const rec = acompanha && alternada ? alternada.recarga_s : w.recarga_s;
      for (const { p, mult } of danosos(w.projetil)) {
        const n = (w.projeteis_por_tiro || 1) * mult;
        // arma com filtro de MOAB (só MOAB, ou o míssil anti-MOAB do Ás) não serve de ataque principal contra balão comum
        const soMoab = [...(p.so_acerta || []), ...(p.nao_acerta || [])].some((x) => /MOAB/i.test(x)) || p.dano >= INFINITO;
        const perfEsc = Math.min(p.perfuracao >= INFINITO ? PERF_MAX_ESCOLHA : p.perfuracao || 1, PERF_MAX_ESCOLHA);
        lista.push({
          ataque: a, arma: w, rec, n, p, acompanha, soMoab,
          // armas que só disparam algumas vezes (por rodada, por estouro, por feitiço): não contam como ataque principal
          limitada: ex.some((e) => LIMITADAS.includes(e)),
          valor: rec > 0 ? (p.dano * perfEsc * n) / rec : 0,
        });
      }
    }
  }
  return lista;
}

/** Ataque principal da montagem: de cada ataque vale a primeira arma de dano (no Apache Prime a 3ª arma é um gatilho de 0,05 s);
 *  entre os ataques, o que mais estoura por segundo (dano × perfuração até 6 × projéteis ÷ recarga). Ex.: Pistoleiro com rifle.
 *  Pula arma que só dispara junto com outra, arma limitada e arma de MOAB. */
function principal(b) {
  const todas = armasDe(b);
  const boas = todas.filter((w) => !w.acompanha && !w.soMoab && !w.limitada && w.rec > 0);
  const lista = boas.length ? boas : todas.filter((w) => w.rec > 0);
  if (!lista.length) return null;
  // dentro da arma, o projétil que mais rende (Ezili e Geraldo: o tiro acerta 1 e o respingo acerta 5)
  const maior = (l) => l.reduce((a, x) => (x.valor > a.valor ? x : a));
  const primeiraDeCada = lista.filter((w) => lista.find((x) => x.ataque === w.ataque) === w)
    .map((w) => maior(lista.filter((x) => x.arma === w.arma)));
  const w = maior(primeiraDeCada);
  return {
    dano: w.p.dano,
    perfuracao: w.p.perfuracao >= INFINITO ? 'infinito' : w.p.perfuracao,
    projeteis: w.n,
    recarga_s: r4(w.rec),
    // alcance do macaco = o círculo do jogo; "infinito" só quando o ataque de sempre (o 1º) mira no mapa todo (Atirador, Arma de Dardos, Morteiro).
    // As lâminas que giram em volta do Senhor das Lâminas também têm 9999999, mas não são alcance.
    alcance: b.ataques[0]?.alcance >= INFINITO && !b.ataques[0].de_aeronave ? 'infinito' : b.alcance,
    tipo_dano: w.p.tipo_dano ? [w.p.tipo_dano] : [],
  };
}

/** Capacidades do site a partir do pode_estourar do jogo. lead_e_preto = um MESMO projétil de dano estoura chumbo e preto (o DDT exige). */
function capsJogo(b) {
  const c = Object.fromEntries(Object.entries(CAP_JOGO).map(([k, v]) => [v, !!b.pode_estourar?.[k]]));
  // Camo: vale o pode_estourar corrigido do dados-macacos-extra.json (Sub 0-0-0 não vê; armadilha sem dano não conta).
  c.lead_e_preto = armasDe(b).some((w) => !(w.p.nao_estoura || []).includes('chumbo') && !(w.p.nao_estoura || []).includes('preto'));
  c.lead_e_preto = c.lead_e_preto && c.lead && c.black;
  return c;
}
const algumaCap = (c) => Object.values(c).some(Boolean);

const STATS = ['dano', 'perfuracao', 'projeteis', 'recarga_s', 'alcance'];
function diferenca(antes, agora) {
  const muda = {};
  if (!agora) return muda;
  for (const k of STATS) if (agora[k] !== (antes?.[k] ?? null)) muda[k] = agora[k];
  if (agora.tipo_dano.join() !== (antes?.tipo_dano || []).join() && agora.tipo_dano.length) muda.tipo_dano = agora.tipo_dano;
  return muda;
}
const statsDoSite = (s) => Object.fromEntries(STATS.map((k) => [k, s[k]]));
const ORDEM_CAPS = ['camo', 'lead', 'purple', 'black', 'white', 'frozen', 'moab', 'lead_e_preto'];
const novas = (antes, agora) => ORDEM_CAPS.filter((k) => agora[k] && !antes[k]);
// o que não vem do pode_estourar (texto do jogo: apoio pros outros macacos, tirar Camo) continua
const extrasDoTexto = (g) => (g || []).filter((x) => x.startsWith('apoio_') || x === 'remove_camo');
const DIF_SITE = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [DIF[k], v]));
const tirarVerif = (o, campos) => {
  o.verificar_campos = (o.verificar_campos || []).filter((c) => !campos.includes(c));
  o.verificar = o.verificar_campos.length > 0;
};
const comFonte = (o, extra) => { o.fontes = [...o.fontes.filter((f) => !f.startsWith(ARQ_M) && !f.startsWith(ARQ_X)), FONTE_MACACOS, ...(extra ? [FONTE_EXTRA] : [])]; };

/** Upgrades do towers.json com os dados do jogo: nome PT oficial, textos PT/EN, preço, XP, números do ataque principal e o que passa a estourar. */
export function aplicarMacacoJogo(t) {
  const j = MACACOS_JOGO?.macacos.find((x) => x.nome.en === t.nome.en);
  if (!j) return false;
  const base = j.montagem_0_0_0;
  const pBase = principal(base);
  const capBase = capsJogo(base);
  // Sucateiro de balões: o dano fica num comportamento próprio e o pode_estourar vem todo false. Aí ficam os números e capacidades do wiki.
  const semDanoNoJogo = !pBase && !algumaCap(capBase) && !!t.stats.dano;
  const usarCaps = !semDanoNoJogo;
  if (pBase) {
    t.stats = statsDoSite(pBase);
    t.tipo_dano = [...new Set(armasDe(base).map((w) => w.p.tipo_dano).filter(Boolean))];
    if (pBase.tipo_dano[0]) t.tipo_dano = [pBase.tipo_dano[0], ...t.tipo_dano.filter((x) => x !== pBase.tipo_dano[0])];
  } else if (t.stats.alcance !== 'infinito') t.stats.alcance = base.alcance;
  if (usarCaps) t.capacidades = capBase;
  t.descricao_jogo = j.descricao.en;
  t.descricao_jogo_pt = j.descricao.pt;
  for (let c = 0; c < 3; c++) {
    let antes = pBase, capAntes = usarCaps ? capBase : { ...t.capacidades };
    for (let i = 0; i < 5; i++) {
      const u = t.caminhos[c].upgrades[i];
      const g = j.caminhos[c].upgrades[i];
      if (g.nome.en.toLowerCase() !== u.nome.en.toLowerCase()) console.warn(`⚠ ${t.nome.en} ${g.montagem}: jogo "${g.nome.en}" x site "${u.nome.en}"`);
      u.nome.pt = g.nome.pt;
      u.descricao_jogo = g.descricao.en;
      u.descricao_jogo_pt = g.descricao.pt;
      u.preco = DIF_SITE(g.preco_por_dificuldade);
      u.xp_desbloqueio = g.xp_para_desbloquear;
      const agora = principal(g);
      // Sem ataque de dano na exportação (Cola: dano só contínuo; Domador de Feras: as feras não vêm; Sucateiro): fica o "muda" do wiki.
      if (agora && !semDanoNoJogo) {
        // o "efeito" (texto PT do site) foi escrito com os números do wiki: se o jogo diz outro número, marca pra conferir o texto
        if (STATS.slice(0, 4).some((k) => typeof u.muda[k] === 'number' && typeof agora[k] === 'number' && Math.abs(u.muda[k] - agora[k]) > 0.01)
          && !u.verificar_campos.includes('efeito')) u.verificar_campos.push('efeito');
        u.muda = diferenca(antes, agora);
        antes = agora;
      }
      // montagem sem nenhum ataque na exportação, mas o macaco ataca (Domador de Feras 1-0-0 em diante): o que estoura fica o do site
      const semAtaques = !g.ataques?.length && !!pBase;
      if (usarCaps && !semAtaques) {
        const cap = capsJogo(g);
        u.ganha = [...novas(capAntes, cap), ...extrasDoTexto(u.ganha)];
        capAntes = cap;
      }
      tirarVerif(u, ['nome.pt', ...(usarCaps && !semAtaques ? ['ganha'] : [])]);
    }
  }
  t.verificar = t.verificar_campos.length > 0 || t.caminhos.some((c) => c.upgrades.some((u) => u.verificar));
  comFonte(t, [j.montagem_0_0_0, ...j.caminhos.flatMap((c) => c.upgrades)].some((b) => b.com_extra));
  return true;
}

/** Heróis do heroes.json: stats do nível 1, XP e textos de cada nível, números que mudam e o que passa a estourar (dados do jogo). */
export function aplicarHeroiJogo(h) {
  const j = MACACOS_JOGO?.herois.find((x) => x.nome.en === h.nome.en);
  if (!j) return false;
  const n1 = j.niveis.find((n) => n.nivel === 1);
  const p1 = principal(n1);
  if (p1) h.stats = statsDoSite(p1);
  const cap1 = capsJogo(n1);
  // Etienne (drones), Corvus (lança), Silas: o dano não vem nos ataques da exportação. Aí ficam as capacidades do site.
  // Psi: sem ataque de dano direto (o dano dele é contínuo), então também fica o do site.
  const usarCaps = (algumaCap(cap1) && !!p1) || !algumaCap(h.capacidades);
  if (usarCaps) h.capacidades = cap1;
  h.descricao_jogo = j.descricao.en;
  h.descricao_jogo_pt = j.descricao.pt;
  let antes = p1, capAntes = usarCaps ? cap1 : { ...h.capacidades };
  for (const nv of h.niveis) {
    const g = j.niveis.find((n) => n.nivel === nv.nivel);
    if (!g || g.faltando_no_arquivo) continue;
    nv.xp = nv.nivel === 1 ? 0 : g.xp_deste_nivel;
    nv.xp_total = nv.nivel === 1 ? 0 : g.xp_total;
    if (g.descricao) { nv.descricao_jogo = g.descricao.en; nv.descricao_jogo_pt = g.descricao.pt; }
    if (nv.nivel > 1) {
      const agora = principal(g);
      if (agora) { nv.muda = diferenca(antes, agora); antes = agora; }
      if (usarCaps && (g.ataques?.length || !p1)) {
        const cap = capsJogo(g);
        nv.ganha = [...novas(capAntes, cap), ...extrasDoTexto(nv.ganha)];
        capAntes = cap;
      }
    }
  }
  tirarVerif(h, [...(p1 ? ['stats'] : []), ...(usarCaps ? ['capacidades'] : [])]);
  comFonte(h, j.niveis.some((b) => b.com_extra));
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
  abr: { nota: 'Rodadas Alternativas (ABR): outros balões em cada rodada (lista "AlternateRoundSet" dos arquivos do jogo, em data/rounds-abr.json). Camo, chumbo e MOAB aparecem mais cedo.' },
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

// ---------- rodadas (Parte 4: BloonsTD6-mapas/dados-rodadas.json) ----------
const ARQ_RODADAS = 'BloonsTD6-mapas/dados-rodadas.json';
export const RODADAS_JOGO = fs.existsSync(ARQ_RODADAS) ? JSON.parse(fs.readFileSync(ARQ_RODADAS, 'utf8')) : null;
export const FONTE_RODADAS = `${ARQ_RODADAS} (arquivos do jogo, versão ${RODADAS_JOGO?.versao_jogo ?? '?'})`;

/** XP de conta da rodada (fórmula do wiki; o jogo não guarda isso nos arquivos). */
export function xpRodada(r) {
  if (r <= 20) return 40 + 20 * (r - 1);
  if (r <= 50) return 420 + 40 * (r - 20);
  return xpRodada(50) + 90 * (r - 50);
}

/** O que a defesa precisa dar conta na rodada (camo, chumbo, MOAB...), pelos balões dela. */
export function ameacasRodada(baloes, rodada) {
  const a = new Set();
  for (const b of baloes) {
    if (b.props.includes('camo') || b.id === 'ddt' || b.id === 'bad') a.add('camo');
    if (b.props.includes('fortified')) a.add('fortified');
    if (b.props.includes('regrow')) a.add('regrow');
    if (b.id === 'lead' || b.id === 'ddt' || b.id === 'bad') a.add('lead');
    if (b.id === 'purple') a.add('purple');
    if (['black', 'zebra', 'rainbow', 'ceramic', 'moab', 'bfb', 'zomg', 'lead'].includes(b.id)) a.add('black');
    if (['white', 'zebra', 'rainbow', 'ceramic', 'moab', 'bfb', 'zomg'].includes(b.id)) a.add('white');
    if (b.id === 'ceramic') a.add(rodada >= 81 ? 'super_ceramic' : 'ceramic');
    if (['moab', 'bfb', 'zomg', 'ddt', 'bad'].includes(b.id)) a.add('moab');
    if (['bfb', 'zomg', 'bad'].includes(b.id)) a.add('bfb');
    if (['zomg', 'bad'].includes(b.id)) a.add('zomg');
    if (b.id === 'ddt' || b.id === 'bad') a.add('ddt');
    if (b.id === 'bad') a.add('bad');
  }
  return [...a];
}

const IDS_BALAO = new Set(['red', 'blue', 'green', 'yellow', 'pink', 'black', 'white', 'purple', 'lead', 'zebra', 'rainbow', 'ceramic', 'moab', 'bfb', 'zomg', 'ddt', 'bad']);
const PROP_PT = { camo: 'Camo', regrow: 'Regenerador', fortified: 'Fortificado' };
const ORDEM_PROPS = ['camo', 'regrow', 'fortified'];
const chaveGrupo = (b) => `${b.id}|${b.props.join(',')}`;

/** Grupos do jogo → balões do site ({ id, qtd, props }), juntando o mesmo balão que aparece em mais de um grupo. */
export function baloesDoJogo(grupos) {
  const out = [];
  const problemas = [];
  for (const g of grupos) {
    const id = g.balao.toLowerCase();
    if (!IDS_BALAO.has(id)) { problemas.push(g.balao); continue; }
    const props = g.propriedades.map((p) => p.toLowerCase()).sort((a, b) => ORDEM_PROPS.indexOf(a) - ORDEM_PROPS.indexOf(b));
    const b = { id, qtd: g.quantidade, props };
    const igual = out.find((x) => chaveGrupo(x) === chaveGrupo(b));
    if (igual) igual.qtd += b.qtd; else out.push(b);
  }
  return { baloes: out, problemas };
}

/** Texto em português dos balões da rodada (ex.: "6 Azul, 5 Azul Regenerador, 15 Vermelho"). */
export function textoRodada(grupos, baloes) {
  const nomePt = Object.fromEntries(grupos.map((g) => [g.balao.toLowerCase(), g.nome_pt]));
  return baloes.map((b) => `${b.qtd} ${nomePt[b.id] ?? b.id}${b.props.map((p) => ' ' + (PROP_PT[p] ?? p)).join('')}`).join(', ');
}

/** Uma rodada do arquivo do jogo no formato de data/rounds.json. `antiga` = a rodada que já existia (guarda o texto e a nota do wiki). */
export function rodadaDoJogo(rj, antiga = null) {
  const { baloes, problemas } = baloesDoJogo(rj.grupos);
  const estouros = rj.dinheiro_estouros;
  return {
    rodada: rj.rodada,
    texto: textoRodada(rj.grupos, baloes),
    ...(antiga?.texto_wiki ? { texto_wiki: antiga.texto_wiki } : {}),
    baloes,
    xp: rj.xp_wiki ?? xpRodada(rj.rodada),
    rbe: rj.rbe,
    dinheiro_estouros: estouros,
    // bônus de fim de rodada = 100 + rodada (Mods do jogo), sem a taxa por estouro
    dinheiro_total: Math.round((estouros + (rj.bonus_fim_de_rodada ?? 100 + rj.rodada)) * 10) / 10,
    ameacas: ameacasRodada(baloes, rj.rodada),
    duracao_s: rj.duracao_s,
    ...(antiga?.nota ? { nota: antiga.nota } : {}),
    verificar: problemas.length > 0,
    verificar_campos: problemas.length ? ['baloes'] : [],
  };
}

const SOBRE_JOGO = 'Balões de cada rodada, RBE (vida total, contando os filhos e as regras da 81+), dinheiro dos estouros (já com a taxa por estouro da rodada) e duração (segundo em que sai o último balão, em velocidade 1x) tirados dos arquivos do jogo (Rounds/, Bloons/, IncomeSets/). dinheiro_total = estouros + bônus de fim de rodada (100 + rodada; o bônus não sofre a taxa). XP da rodada: fórmula do wiki (o jogo não guarda nos arquivos). "texto" = balões da rodada em português; "texto_wiki" = como o Bloons Wiki escreve. Depois da rodada 140 o jogo sorteia as rodadas.';

/** Aplica as rodadas normais do jogo em data/rounds.json (objeto inteiro). Devolve as diferenças com o que tinha antes. */
export function aplicarRodadasJogo(arquivo) {
  if (!RODADAS_JOGO) return null;
  const diferencas = [];
  const porNumero = new Map(arquivo.rodadas.map((r) => [r.rodada, r]));
  arquivo.rodadas = RODADAS_JOGO.rodadas_normais.map((rj) => {
    const antiga = porNumero.get(rj.rodada) ?? null;
    const nova = rodadaDoJogo(rj, antiga);
    if (antiga) {
      const conta = (bs) => bs.map((b) => `${b.qtd} ${b.id}${b.props.length ? ' ' + b.props.join('+') : ''}`).sort().join(', ');
      const mudou = [];
      if (conta(antiga.baloes) !== conta(nova.baloes)) mudou.push(`balões: wiki "${conta(antiga.baloes)}" → jogo "${conta(nova.baloes)}"`);
      if (antiga.rbe !== nova.rbe) mudou.push(`RBE ${antiga.rbe} → ${nova.rbe}`);
      if (antiga.dinheiro_estouros !== nova.dinheiro_estouros) mudou.push(`estouros $${antiga.dinheiro_estouros} → $${nova.dinheiro_estouros}`);
      if (antiga.xp !== nova.xp) mudou.push(`XP ${antiga.xp} → ${nova.xp}`);
      if (mudou.length) diferencas.push(`Rodada ${rj.rodada}: ${mudou.join('; ')}`);
    }
    return nova;
  });
  arquivo._sobre = 'Rodadas normais do Bloons TD 6 (Standard, Reverso, CHIMPS e os outros modos com a lista padrão). ' + SOBRE_JOGO;
  arquivo.versao_jogo = RODADAS_JOGO.versao_jogo;
  arquivo.fonte = FONTE_RODADAS;
  arquivo.fonte_texto_wiki = 'https://bloons.fandom.com/wiki/Rounds_(BTD6)';
  return diferencas;
}

/** Monta data/rounds-abr.json (Rodadas Alternativas de Balões), no mesmo formato do rounds.json. */
export function montarRodadasAbr(base) {
  if (!RODADAS_JOGO?.rodadas_abr) return null;
  const abr = RODADAS_JOGO.rodadas_abr;
  return {
    _sobre: `Rodadas Alternativas de Balões (ABR), lista "AlternateRoundSet" do jogo. O modo ABR é do Difícil: rodadas ${abr.rodada_inicial_do_modo} a ${abr.rodada_final_do_modo}; as rodadas seguintes aparecem se continuar no Jogo Livre. ` + SOBRE_JOGO,
    versao_jogo: RODADAS_JOGO.versao_jogo,
    fonte: FONTE_RODADAS,
    rodada_inicial_do_modo: abr.rodada_inicial_do_modo,
    rodada_final_do_modo: abr.rodada_final_do_modo,
    regras_xp: base.regras_xp,
    regras_dinheiro: base.regras_dinheiro,
    rodadas: abr.rodadas.map((rj) => rodadaDoJogo(rj)),
  };
}

// ---------- Conhecimento Símio (Parte 5: BloonsTD6-mapas/dados-conhecimento.json) ----------
const ARQ_CONHECIMENTO = 'BloonsTD6-mapas/dados-conhecimento.json';
export const CONHECIMENTO_JOGO = fs.existsSync(ARQ_CONHECIMENTO) ? JSON.parse(fs.readFileSync(ARQ_CONHECIMENTO, 'utf8')) : null;
export const FONTE_CONHECIMENTO = `${ARQ_CONHECIMENTO} (arquivos do jogo, versão ${CONHECIMENTO_JOGO?.versao_jogo ?? '?'})`;
const slugMK = (s) => s.toLowerCase().replace(/&#39;|'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** O número que o simulador usa bate com o valor do jogo? Devolve o texto da diferença (ou null). */
function conferirSimulador(sim, efeitos) {
  const lista = Array.isArray(sim) ? sim : [sim];
  const achar = (regra) => efeitos.filter((e) => e.regra.startsWith(regra));
  const dif = [];
  lista.forEach((s, i) => {
    let jogo;
    if (s.tipo === 'velocidade') jogo = achar('WeaponReloadPercentageMod')[0]?.multiplier * 100;
    else if (s.tipo === 'perfuracao') jogo = achar('ProjectilePierceMod')[0]?.amount;
    else if (s.tipo === 'desconto_upgrade') jogo = achar('UpgradeCostMod')[i]?.amountReduced ?? -(efeitos[0]?.models?.[0]?.discountAdditive ?? NaN);
    else if (s.tipo === 'desconto_base' || s.tipo === 'desconto_primeiro') jogo = achar('SimTowerDiscountMod')[0]?.subtraction;
    else if (s.tipo === 'desconto_base_pct' || s.tipo === 'desconto_primeiro_pct') jogo = achar('SimTowerDiscountMod')[0]?.multiplier * 100;
    else if (s.tipo === 'dinheiro_inicial') jogo = achar('StartingCashMod')[0]?.addition;
    else if (s.tipo === 'heroi_nivel_inicial') jogo = (achar('HeroXpInjectionMod')[0]?.levels ?? NaN) + 1;
    else return; // capacidade / torre grátis: sem número pra comparar
    const site = s.tipo === 'heroi_nivel_inicial' ? s.nivel : s.tipo === 'velocidade' || s.tipo.endsWith('_pct') ? s.pct : s.valor;
    if (!(Math.abs(jogo - site) < 0.01)) dif.push(`${s.tipo}: site ${site}, jogo ${Number.isFinite(jogo) ? Math.round(jogo * 100) / 100 : '?'}`);
  });
  return dif.length ? dif.join('; ') : null;
}

/** Aplica nomes, textos, requisitos e efeitos do jogo em data/knowledge.json (objeto inteiro). Devolve o resumo. */
export function aplicarConhecimentoJogo(arquivo) {
  if (!CONHECIMENTO_JOGO) return null;
  const jogo = CONHECIMENTO_JOGO.conhecimento_simio;
  const porId = new Map(jogo.map((k) => [k.id, k]));
  const idSite = (k) => slugMK(k.nome.en);
  const resumo = { aplicados: 0, sem_par: [], simulador_diferente: [], texto_diferente: [] };
  for (const p of arquivo.pontos) {
    const k = jogo.find((x) => idSite(x) === p.id);
    if (!k) { resumo.sem_par.push(p.id); continue; }
    p.nome = { en: k.nome.en, pt: k.nome.pt };
    p.arvore = k.categoria;
    p.ordem = k.ordem;
    p.requisitos = k.pre_requisitos.map((r) => (porId.has(r.id) ? idSite(porId.get(r.id)) : slugMK(r.id)));
    p.pontos_na_arvore = k.pontos_na_arvore_necessarios;
    p.custo_mm = k.custo_dinheiro_macaco;
    p.efeito = k.descricao.pt;
    p.descricao_jogo = k.descricao.en;
    p.efeitos_jogo = k.efeitos;
    const campos = [];
    const dif = p.simulador ? conferirSimulador(p.simulador, k.efeitos) : null;
    // desconto em $ que não aparece no texto do jogo (ex.: texto diz 100, o modificador tira 50)
    const valores = k.efeitos.flatMap((e) => [e.amountReduced, e.subtraction, e.addition]).filter((v) => typeof v === 'number' && v >= 5);
    const textoErrado = valores.filter((v) => !new RegExp(`(^|\\D)${v}(\\D|$)`).test(k.descricao.pt.replace(/\./g, '')));
    const notas = [];
    // o outro assistente conferiu: vale o valor do modificador (o texto PT do jogo está desatualizado) → não precisa conferir de novo
    if (textoErrado.length && k.obs_texto) p.efeito = `${k.descricao.pt} (O texto em português do jogo está desatualizado: o valor certo é ${textoErrado.join(', ')}, como no texto em inglês.)`;
    if (dif) { campos.push('simulador'); notas.push(`O número da conta não bate com o do jogo (${dif}).`); resumo.simulador_diferente.push(`${p.id}: ${dif}`); }
    if (textoErrado.length && !k.obs_texto) { campos.push('efeito'); notas.push(`O texto do jogo não fala em ${textoErrado.join(', ')}, mas é esse o valor do modificador (a conta usa o valor).`); resumo.texto_diferente.push(`${p.id}: valor ${textoErrado.join(', ')} · texto "${k.descricao.pt}"`); }
    if (notas.length) p.nota_verificar = notas.join(' '); else delete p.nota_verificar;
    p.verificar = campos.length > 0;
    p.verificar_campos = campos;
    p.fontes = [FONTE_CONHECIMENTO, 'https://bloons.fandom.com/wiki/Monkey_Knowledge_(BTD6)'];
    resumo.aplicados++;
  }
  // ordem da árvore no jogo
  const ARV = ['Primary', 'Military', 'Magic', 'Support', 'Heroes', 'Powers'];
  arquivo.pontos.sort((a, b) => ARV.indexOf(a.arvore) - ARV.indexOf(b.arvore) || (a.ordem ?? 999) - (b.ordem ?? 999));
  arquivo._sobre = 'Pontos de Conhecimento Símio (Monkey Knowledge). Nome e texto oficiais (PT/EN), árvore, ordem, requisitos, pontos na árvore, custo em Dinheiro Macaco e "efeitos_jogo" (modificadores com os valores) tirados dos arquivos do jogo. "efeito_wiki" = texto do Bloons Wiki. "simulador" diz como o ponto entra na conta do Desafio do Dia (null = não entra; escrito à mão em scripts/knowledge-extra.json e conferido com os valores do jogo). Gerado por scripts/montar-knowledge.mjs ou scripts/aplicar-conhecimento.mjs.';
  arquivo.versao_jogo = CONHECIMENTO_JOGO.versao_jogo;
  arquivo.fonte = FONTE_CONHECIMENTO;
  return resumo;
}

// ---------- Chefões (Parte 6: BloonsTD6-mapas/dados-chefoes.json) ----------
const ARQ_CHEFOES = 'BloonsTD6-mapas/dados-chefoes.json';
export const CHEFOES_JOGO = fs.existsSync(ARQ_CHEFOES) ? JSON.parse(fs.readFileSync(ARQ_CHEFOES, 'utf8')) : null;
export const FONTE_CHEFOES = `${ARQ_CHEFOES} (arquivos do jogo, versão ${CHEFOES_JOGO?.versao_jogo ?? '?'})`;

const BASES_BALAO = ['Red', 'Blue', 'Green', 'Yellow', 'Pink', 'Black', 'White', 'Purple', 'Lead', 'Zebra', 'Rainbow', 'Ceramic', 'Moab', 'Bfb', 'Zomg', 'Ddt', 'Bad'];
/** "CeramicFortified" → { id: 'ceramic', props: ['fortified'] }; lacaio do chefe (MiniLych3, Tombstone1...) → null. */
function balaoDoTipo(tipo) {
  const base = BASES_BALAO.find((b) => tipo.startsWith(b));
  if (!base) return null;
  const resto = tipo.slice(base.length);
  const props = ['Regrow', 'Fortified', 'Camo'].filter((p) => resto.includes(p)).map((p) => p.toLowerCase());
  if (resto.replace(/Regrow|Fortified|Camo/g, '') !== '') return null;
  return { id: base.toLowerCase(), props: props.sort((a, b) => ORDEM_PROPS.indexOf(a) - ORDEM_PROPS.indexOf(b)) };
}
const PROP_CAP = { chumbo: 'lead', roxo: 'purple', preto: 'black', branco: 'white', congelado: 'frozen' };

/** Um tier do chefe no formato do site: números pra conta + textos pra tela. */
function tierDoChefe(t, lacaios) {
  const lacaio = (id) => lacaios.find((l) => l.id_jogo === id);
  const soltos = [];
  const incertos = [];
  let pausa = 0, armadura = 0;
  let cura = null;
  const solto = (a, vezes, origem) => {
    const v = a.valores || {};
    const tipo = v.bloonType;
    if (!tipo) return;
    const qtd = v.spawnCount ?? v.initialSpawnPackSize ?? null;
    if (!qtd) { incertos.push(`${origem}: ${a.texto} (o arquivo não diz quantos)`); return; }
    const b = balaoDoTipo(tipo);
    const l = b ? null : lacaio(tipo);
    if (!b && !l) { incertos.push(`${origem}: ${a.texto} (balão sem ficha)`); return; }
    soltos.push({
      ...(b ? { balao: b.id, props: b.props } : { lacaio: tipo, vida: l.vida, moab: (l.tags || []).includes('Moabs') }),
      qtd, ...vezes, origem,
    });
    if (a.acao === 'SpawnBloonsUntilArmourBreaks') incertos.push(`${origem}: depois dos ${qtd} primeiros, solta mais 1 a cada ${v.timeBetweenSpawns} s até a armadura quebrar (não entra na conta)`);
  };
  for (const c of t.caveiras.lista) {
    for (const a of c.acoes) {
      pausa += a.valores?.pauseMovementDuration ?? 0;
      if (a.acao === 'GenerateArmour') armadura += a.valores?.amount ?? 0;
      if (a.acao === 'GenerateShield') armadura += a.valores?.amount ?? 0;
      solto(a, { vezes: 1 }, `caveira de ${c.porcentagem_da_vida}%`);
    }
  }
  for (const h of t.habilidades) {
    const q = h.quando;
    const porPct = /a cada 1% de vida|provavelmente a cada 1%/.test(q);
    const aCada = Number(q.match(/a cada ([\d.]+) s/)?.[1]) || null;
    const umaVez = /^quando /.test(q);
    for (const a of h.acoes) {
      if (umaVez) pausa += a.valores?.pauseMovementDuration ?? 0;
      if (a.acao === 'HealSelf' && aCada && a.valores?.healPercent) cura = { pct: a.valores.healPercent * 100, a_cada_s: aCada };
      if (!a.valores?.bloonType) continue;
      if (porPct) solto(a, { por_pct: 1 }, q);
      else if (aCada) solto(a, { a_cada_s: aCada }, q);
      else if (umaVez) solto(a, { vezes: 1 }, q);
      else incertos.push(`${q}: ${a.texto} (não sei quantas vezes acontece: não entra na conta)`);
    }
  }
  return {
    tier: t.tier, vida: t.vida, velocidade: t.velocidade, velocidade_x_vermelho: t.velocidade_x_vermelho, raio: t.raio,
    camo: !!t.camo, fortificado: !!t.fortificado,
    exige: ['moab', ...(t.camo ? ['camo'] : []), ...t.propriedades.map((p) => PROP_CAP[p]).filter(Boolean)],
    propriedades: t.propriedades, nao_estouram: t.tipos_de_dano_que_nao_estouram,
    invulneravel_de_inicio: !!t.invulneravel_de_inicio,
    pausa_s: Math.round(pausa * 100) / 100, armadura, cura,
    soltos, incertos,
    caveiras: t.caveiras.lista.map((c) => ({ pct: c.porcentagem_da_vida, textos: c.acoes.map((a) => a.texto) })),
    habilidades: t.habilidades.map((h) => ({ quando: h.quando, textos: h.acoes.map((a) => a.texto) })),
    passivos: (t.passivos || []).map((p) => p.texto),
  };
}

/** data/chefoes.json: os 7 chefões, normal e Elite, tiers 1 a 5, e as regras do evento. */
export function montarChefoes() {
  if (!CHEFOES_JOGO) return null;
  const ev = CHEFOES_JOGO.regras_do_evento;
  return {
    _sobre: 'Chefões (Boss Bloons) dos arquivos do jogo: vida (solo), velocidade (vermelho = 25 por segundo), caveiras, habilidades e lacaios de cada tier, normal e Elite. "soltos" = balões e lacaios que ele solta (vezes = uma vez; por_pct = a cada 1% de vida perdida; a_cada_s = de tempos em tempos), usados na conta do Desafio. "incertos" = o que o arquivo não deixa contar. Rodada de cada tier, dinheiro, vidas e mapa do evento NÃO estão nos arquivos (vêm do servidor): o site usa o wiki (tier 1 na rodada 40, depois a cada 20). Gerado por scripts/aplicar-chefoes.mjs.',
    versao_jogo: CHEFOES_JOGO.versao_jogo,
    fonte: FONTE_CHEFOES,
    regras: {
      texto: ev.texto_oficial, resumo: ev.texto_oficial.resumo,
      rodada_primeiro_tier: 40, rodadas_entre_tiers: 20, rodadas_pra_derrotar: 20, vida_coop_por_jogador_pct: 20,
      fonte_rodadas: 'Bloons Wiki (não está nos arquivos do jogo)',
    },
    chefoes: CHEFOES_JOGO.chefoes.map((c) => ({
      // nome PT do jogo às vezes vem em minúscula ("cascavel-diamante"): só a primeira letra vira maiúscula
      id: c.id.toLowerCase(), id_jogo: c.id, ordem: c.ordem_no_jogo, nome: { ...c.nome, pt: c.nome.pt.charAt(0).toUpperCase() + c.nome.pt.slice(1) }, titulo: c.titulo, descricao: c.descricao,
      normal: c.normal.map((t) => tierDoChefe(t, c.lacaios || [])),
      elite: c.elite.map((t) => tierDoChefe(t, c.lacaios || [])),
      diferencas_elite: c.diferencas_elite,
      lacaios: (c.lacaios || []).filter((l) => l.vida < 1e8).map((l) => ({ id_jogo: l.id_jogo, vida: l.vida, velocidade_x_vermelho: l.velocidade_x_vermelho })),
    })),
  };
}
