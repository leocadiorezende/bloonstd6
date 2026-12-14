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
    // fila de cada grupo: [balão, propriedades, quantos, segundo do 1º, segundo do último] (pra conta saber quando cada balão chega)
    grupos_tempo: rj.grupos.filter((g) => IDS_BALAO.has(g.balao.toLowerCase())).map((g) => [
      g.balao.toLowerCase(), g.propriedades.map((p) => p.toLowerCase()).sort((a, b) => ORDEM_PROPS.indexOf(a) - ORDEM_PROPS.indexOf(b)).join(','),
      g.quantidade, Math.round(g.inicio_s * 100) / 100, Math.round(g.fim_s * 100) / 100,
    ]),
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

// ---------- Força do jogo (resposta do pedido do CHIMPS, commit 9e6f170) ----------
// Arquivos: dados-buffs.json (buffs pros outros), dados-habilidades.json, dados-invocacoes.json (zumbis, sentinelas, feras),
// dados-respostas-chimps.json (como ler bonus / dano contínuo / filtro de MOAB). Gera data/forca.json:
// pra cada macaco e cada montagem válida (com crosspath) a lista de "linhas" de ataque que a conta de força soma,
// e os buffs que essa montagem dá pros outros. Os heróis vão por nível (1 a 20).
const lerJogo = (arq) => (fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : null);
export const BUFFS_JOGO = lerJogo('BloonsTD6-mapas/dados-buffs.json');
export const PARAGONS_JOGO = lerJogo('BloonsTD6-mapas/dados-paragons.json');
export const HABILIDADES_JOGO = lerJogo('BloonsTD6-mapas/dados-habilidades.json');
export const INVOCACOES_JOGO = lerJogo('BloonsTD6-mapas/dados-invocacoes.json');
export const RESPOSTAS_JOGO = lerJogo('BloonsTD6-mapas/dados-respostas-chimps.json');

const copia = (o) => JSON.parse(JSON.stringify(o));
const finito = (x) => typeof x === 'number' && Number.isFinite(x) && x < INFINITO;
const chaveAtaque = (a) => `${a.extra ?? ''}|${a.nome}`;
const ehMoab = (lista) => (lista || []).some((x) => /^MOABs/.test(x) || x === 'MOAB');
/** Montagens válidas do jogo: no máximo 2 caminhos e só um passando do tier 2. */
export function montagensValidas() {
  const out = [];
  for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) for (let c = 0; c <= 5; c++) {
    const t = [a, b, c];
    if (t.filter((x) => x > 0).length > 2 || t.filter((x) => x > 2).length > 1) continue;
    out.push(t);
  }
  return out;
}

/** Montagem de um caminho só (com o extra e as invocações já juntos). */
function montagemSimples(j, caminho, tier) {
  if (tier === 0) return j.montagem_0_0_0;
  return j.caminhos[caminho].upgrades[tier - 1];
}
function comInvocacoes(j, b) {
  const inv = INVOCACOES_JOGO?.macacos.find((x) => x.id === j.id)?.montagens.find((e) => e.montagem === b.montagem || (b === j.montagem_0_0_0 && e.montagem === '0-0-0'));
  if (!inv?.ataques || b.com_extra) return b; // o extra já corrigiu os ataques (e as invocações vêm junto)
  return { ...b, ataques: [...copia(inv.ataques), ...(b.ataques || []).filter((a) => a.extra)] };
}

/** Diferença de um caminho secundário (sec × 0-0-0) aplicada na montagem principal, do jeito que o jogo faz o crosspath:
 *  recarga multiplica pela mesma proporção; dano, perfuração e projéteis somam a diferença; ataque, arma, bônus, efeito e
 *  sub-projétil que o caminho secundário cria entram inteiros; tipo de dano novo vale se o principal não mudou o dele. */
function aplicarProjetil(B, Z, S) {
  if (!B || !Z || !S) return;
  if (finito(S.dano) && finito(Z.dano) && finito(B.dano)) B.dano = Math.max(0, B.dano + S.dano - Z.dano);
  if (finito(S.perfuracao) && finito(Z.perfuracao) && finito(B.perfuracao)) B.perfuracao = Math.max(1, B.perfuracao + S.perfuracao - Z.perfuracao);
  if (S.tipo_dano && S.tipo_dano !== Z.tipo_dano && B.tipo_dano === Z.tipo_dano) { B.tipo_dano = S.tipo_dano; B.nao_estoura = S.nao_estoura; }
  if (S.acerta_camo && !Z.acerta_camo) B.acerta_camo = true;
  const novos = (campo) => (S[campo] || []).filter((x) => !(Z[campo] || []).some((y) => JSON.stringify(y) === JSON.stringify(x)));
  for (const campo of ['bonus', 'efeitos']) { const n = novos(campo); if (n.length) B[campo] = [...(B[campo] || []), ...copia(n)]; }
  (S.sub_projeteis || []).forEach((s, i) => {
    const z = Z.sub_projeteis?.[i], b = B.sub_projeteis?.[i];
    if (z && b) aplicarProjetil(b.projetil, z.projetil, s.projetil);
    else if (!z) B.sub_projeteis = [...(B.sub_projeteis || []), copia(s)];
  });
}
function aplicarAtaque(B, Z, S) {
  if (finito(B.alcance) && finito(Z.alcance) && finito(S.alcance)) B.alcance += S.alcance - Z.alcance;
  S.armas.forEach((sw, i) => {
    const zw = Z.armas[i];
    if (!zw) { B.armas.push(copia(sw)); return; }
    // a arma do mesmo índice e as armas a mais do principal que são cópia da arma base (as outras armas de dardo do Apache)
    const alvos = [B.armas[i], ...(i === 0 ? B.armas.slice(Z.armas.length).filter((w) => w.projetil?.id === zw.projetil?.id && w.projetil?.tipo_dano === zw.projetil?.tipo_dano) : [])].filter(Boolean);
    for (const bw of alvos) aplicarArma(bw, zw, sw);
  });
}
function aplicarArma(bw, zw, sw) {
  {
    if (sw.recarga_s > 0 && zw.recarga_s > 0 && bw.recarga_s > 0 && bw.recarga_s < INFINITO) bw.recarga_s = r4(bw.recarga_s * (sw.recarga_s / zw.recarga_s));
    // tiros a mais só valem se o principal ainda atira do mesmo jeito (Mais Tachinhas não dá anel a mais no Anel de Fogo)
    if ((bw.projeteis_por_tiro || 1) === (zw.projeteis_por_tiro || 1) && (bw.emissao?.tipo ?? null) === (zw.emissao?.tipo ?? null)) {
      bw.projeteis_por_tiro = Math.max(1, (bw.projeteis_por_tiro || 1) + (sw.projeteis_por_tiro || 1) - (zw.projeteis_por_tiro || 1));
      if (sw.emissao && bw.emissao && sw.emissao.count) bw.emissao = { ...bw.emissao, count: bw.projeteis_por_tiro };
    }
    aplicarProjetil(bw.projetil, zw.projetil, sw.projetil);
    for (const pe of sw.projeteis_extras || []) {
      if ((zw.projeteis_extras || []).some((x) => x.origem === pe.origem) || (bw.projeteis_extras || []).some((x) => x.origem === pe.origem)) continue;
      bw.projeteis_extras = [...(bw.projeteis_extras || []), copia(pe)];
      if (pe.origem === 'AlternateProjectile' && !(bw.extras || []).includes('AlternateProjectile')) bw.extras = [...(bw.extras || []), 'AlternateProjectile'];
    }
    const crit = (sw.extras || []).find((e) => typeof e === 'object' && e.critico);
    if (crit && !(zw.extras || []).some((e) => typeof e === 'object' && e.critico) && !(bw.extras || []).some((e) => typeof e === 'object' && e.critico)) bw.extras = [...(bw.extras || []), copia(crit)];
  }
}
/** Ataques da montagem principal que nasceram de outro igual ao ataque base (o braço extra do Robô): recebem o mesmo crosspath. */
function irmaos(base, zero, Z) {
  const zw = Z.armas[0];
  return base.ataques.filter((a) => !zero.ataques.some((z) => chaveAtaque(z) === chaveAtaque(a)) && !a.extra
    && a.armas[0] && zw && a.armas[0].recarga_s === zw.recarga_s && a.armas[0].projetil?.id === zw.projetil?.id && a.armas[0].projetil?.tipo_dano === zw.projetil?.tipo_dano);
}
export function montagemCruzada(j, cp) {
  const zero = comInvocacoes(j, j.montagem_0_0_0);
  const principalCaminho = [0, 1, 2].reduce((a, i) => (cp[i] > cp[a] ? i : a), 0);
  const base = copia(cp[principalCaminho] ? comInvocacoes(j, montagemSimples(j, principalCaminho, cp[principalCaminho])) : zero);
  base.ataques = base.ataques || [];
  for (let q = 0; q < 3; q++) {
    if (q === principalCaminho || !cp[q]) continue;
    const sec = comInvocacoes(j, montagemSimples(j, q, cp[q]));
    if (finito(base.alcance) && finito(sec.alcance) && finito(zero.alcance)) base.alcance += sec.alcance - zero.alcance;
    for (const S of sec.ataques || []) {
      const Z = (zero.ataques || []).find((a) => chaveAtaque(a) === chaveAtaque(S));
      const Bs = base.ataques.filter((a) => chaveAtaque(a) === chaveAtaque(S));
      if (!Z) { if (!Bs.length) base.ataques.push(copia(S)); continue; }
      for (const B of [...Bs, ...irmaos(base, zero, Z)]) aplicarAtaque(B, Z, S);
    }
  }
  base.montagem = cp.join('-');
  return base;
}

// ---- linhas de força ----
// Arma que dispara de vez em quando, sem o arquivo dizer quanto: conta 1 a cada 4 tiros (Bomba de Luz do Ninja = 1 a cada 4).
const PESO_ALTERNADO = 0.25;
const PESO_LIMITADA = 0.5; // arma limitada (por rodada, por feitiço): metade
const PESO_EXTRA = { 'AlternateProjectile': PESO_ALTERNADO, 'PrinceOfDarknessEmission.alternateProjectile': PESO_ALTERNADO, 'BonusProjectileAfterInterval': PESO_ALTERNADO, 'TheBlazingSun': PESO_ALTERNADO, 'MultiEmission.secondaryProjectileModel': 1, 'DuplicateProjectilePerEmit': 1, 'LineProjectileEmission.projectileAtEndModel': 1, 'LineProjectileEmission.projectileInitialHitModel': 1 };
const CAP_TORRE_CRIADA = 6; // no máximo 6 sentinelas/torres criadas ao mesmo tempo na conta
// Torres criadas com um limite que não vem nos arquivos exportados: o Porta-Aviões (4-0-0) e a Nave Mãe (5-0-0) têm 3 aviões
// (Bloons Wiki, "Aircraft Carrier" e "Carrier Flagship": "3 separate planes"). Sem isso a conta contava 6.
const MAX_CRIADAS = { BuccaneerPlane: 3 };
const PESO_SECUNDARIA = 0.5;

// ---------- Comportamentos que causam dano e não estão nos ataques (BloonsTD6-mapas/dados-comportamentos.json) ----------
const ARQ_COMP = 'BloonsTD6-mapas/dados-comportamentos.json';
const COMP_JOGO = fs.existsSync(ARQ_COMP) ? JSON.parse(fs.readFileSync(ARQ_COMP, 'utf8')) : null;
/** Quanto da pista fica em cada faixa de distância do Druida (perto até 50, meio até 100, longe): escolha do site. */
const FAIXAS_DRUIDA = { perto: 0.15, meio: 0.2, longe: 0.65 };
/** Ataque Preventivo: 750 em cada MOAB que entra; nas rodadas de MOAB, um a cada ~3 s (escolha do site). */
const INTERVALO_PREVENTIVO = 3;
const NE_TIPO = { Sharp: ['chumbo', 'congelado'], Normal: [] };
/** Linhas a mais de uma montagem ("0-5-0" ou "Paragon") vindas dos comportamentos. */
function linhasComportamento(idJogo, chave) {
  if (!COMP_JOGO) return [];
  const out = [];
  for (const it of COMP_JOGO.itens) {
    if (it.macaco !== idJogo) continue;
    const v = it.variacoes.find((x) => x.montagens.includes(chave));
    if (!v) continue;
    if (it.n === 1) {
      // Espírito da Floresta: 3 zonas de dano contínuo na pista toda (a cada 0,5 s), pegam MOAB e Camo
      const z = v.itens.find((x) => x.resumo?.zonas)?.resumo.zonas;
      if (!z) continue;
      const media = (k) => Object.entries(FAIXAS_DRUIDA).reduce((s2, [f, peso]) => s2 + (z[f]?.[k] ?? 0) * peso, 0);
      const ne = z.longe?.nao_estoura ?? NE_TIPO[z.longe?.tipo_dano] ?? [];
      const extra = r4(media('extra_soma'));
      out.push({ o: 'Espírito da Floresta (trepadeiras na pista)', r: z.longe?.a_cada_s ?? 0.5, n: 1, d: r4(media('dano_por_tique')), p: 999, m: [extra, 1], c: [extra, 1], g: 1, ...(ne.length ? { ne } : {}) });
    } else if (it.n === 4) {
      // Ataque Preventivo: míssil de 750 em cada MOAB que entra
      const alvo = v.itens.find((x) => x.resumo?.projetil)?.resumo.projetil.sub_projeteis?.[0]?.projetil;
      if (alvo?.dano > 0) out.push({ o: 'Ataque Preventivo (míssil no MOAB que entra)', r: INTERVALO_PREVENTIVO, n: 1, d: alvo.dano, p: 1, a: 1 });
    }
  }
  return out;
}

/** Dano contínuo por aplicação: o balão leva "dano" a cada "a_cada_s" enquanto dura (Bomba Grudenta 3000/2,95 s em 3 s = 1 vez). */
function danoContinuo(p) {
  return queimadura(p).t;
}
/** t = dano contínuo por aplicação; tps = o máximo por segundo num balão quando o efeito tem vários tiques (pegar de novo
 *  renova o efeito, não soma: o Raio da Perdição acerta toda hora, mas o balão queima no ritmo do efeito). Efeito de 1 tique
 *  só (Bomba Grudenta: explode 2,95 s depois) conta inteiro a cada acerto. */
function queimadura(p) {
  let t = 0, tps = 0;
  for (const e of p.efeitos || []) {
    if (typeof e !== 'object' || e.efeito !== 'dano contínuo' || !(e.dano > 0)) continue;
    const tiques = e.a_cada_s > 0 && e.dura_s > 0 ? Math.max(1, Math.floor(e.dura_s / e.a_cada_s + 1e-9)) : 1;
    t += e.dano * Math.min(tiques, 50);
    if (tiques > 1) tps += e.dano / e.a_cada_s;
  }
  return { t, tps };
}
const FIM_DO_PROJETIL = /quando o projétil acaba|quando a perfuração acaba|quando o projétil some/;
function bonusDe(p, alvo) {
  let soma = 0, mult = 1;
  for (const b of p.bonus || []) {
    if (!b.contra) continue;
    const ok = alvo === 'moab' ? ehMoab(b.contra) : b.contra.some((c) => c === 'Cerâmica' || c === 'Ceramic');
    if (ok) { soma += b.soma || 0; mult *= b.multiplica || 1; }
  }
  return soma || mult !== 1 ? [r4(soma), r4(mult)] : null;
}
/** Bônus contra balão num estado (atordoado, com Bomba Grudenta): vale metade, se o próprio macaco causa esse estado. */
function bonusEstado(p, estados) {
  let s = 0;
  for (const b of p.bonus || []) if (b.contra_estado?.some((e) => estados.has(e))) s += (b.soma || 0) * 0.5;
  return s;
}
function estadosQueCausa(b) {
  const out = new Set();
  const ver = (p) => {
    if (!p) return;
    for (const e of p.efeitos || []) {
      if (typeof e !== 'object') continue;
      if (/atordoa/.test(e.efeito)) out.add('Stun');
      if (/congela/.test(e.efeito)) { out.add('Freeze'); out.add('Ice'); }
      if (e.id === 'StickyBombSplash' || e.id === 'MasterSticky') out.add('StickyBomb');
    }
    for (const s of p.sub_projeteis || []) ver(s.projetil);
  };
  for (const a of b.ataques || []) for (const w of a.armas || []) { ver(w.projetil); for (const pe of w.projeteis_extras || []) ver(pe.projetil); }
  return out;
}

/** Linhas de um ataque: cada projétil que causa dano (ou dano contínuo), com quantos saem por tiro e o peso. */
function linhasDoAtaque(a, ctx) {
  const out = [];
  const alvoAtk = ehMoab(a.so_mira) ? 1 : ehMoab(a.nao_mira) ? 2 : 0;
  const alternada = a.armas.find((w) => (w.extras || []).includes('FireAlternateWeapon'));
  const vistas = [];
  for (const w of a.armas || []) {
    const ex = (w.extras || []).filter((e) => typeof e === 'string');
    const acompanha = ex.includes('FireWhenAlternateWeaponIsReady');
    // secundária sem a principal do par (Bucaneiro 0-3-0): pelo arquivo ela nunca atira
    // (cada par = arma principal + secundária com o mesmo projétil; dados-comportamentos.json, item 11)
    const mesmoTiro = (x) => x !== w && !(x.extras || []).includes('FireWhenAlternateWeaponIsReady') && x.projetil?.dano === w.projetil?.dano && x.projetil?.tipo_dano === w.projetil?.tipo_dano && x.projetil?.perfuracao === w.projetil?.perfuracao;
    if (acompanha && (!alternada || !a.armas.some(mesmoTiro))) continue;
    const rec = acompanha && alternada ? alternada.recarga_s : w.recarga_s;
    if (!(rec > 0) || rec >= 9999 && !ctx.umaVez) continue;
    // a mesma arma em dois alcances (Quincy: BaseProjectile e LongProjectile, mesmos números): conta uma só
    const sig = [rec, w.projeteis_por_tiro, w.projetil?.dano, w.projetil?.perfuracao, danoContinuo(w.projetil || {})].join('|');
    const igual = vistas.find((v) => v.sig === sig);
    if (igual && igual.id !== w.projetil?.id) continue;
    vistas.push({ sig, id: w.projetil?.id });
    let peso = ex.some((e) => LIMITADAS.includes(e) && e !== 'NecroEmissionFilter') ? PESO_LIMITADA : 1;
    // secundária (o outro lado do navio do Bucaneiro): só atira em balão que está do lado dela, no máximo 1 vez por tiro
    // da principal (dados-comportamentos.json, item 11). Conta metade.
    if (acompanha) peso *= PESO_SECUNDARIA;
    const crit = (w.extras || []).find((e) => typeof e === 'object' && e.critico)?.critico;
    const cadaCrit = crit ? (String(crit.a_cada_tiros).split('-').map(Number).reduce((s, x) => s + x, 0) / String(crit.a_cada_tiros).split('-').length) : 0;
    let n = w.projeteis_por_tiro || 1;
    let perfMax = null;
    const em = w.emissao || {};
    if (em.tipo === 'NecromancerEmission') { n = ((em.minBloonsSpawnedPerWave || 1) + (em.maxBloonsSpawnedPerWave || 1)) / 2; perfMax = em.maxPiercePerBloon || null; }
    const temAlternado = ex.includes('AlternateProjectile') && (w.projeteis_extras || []).some((pe) => pe.origem === 'AlternateProjectile');
    const projs = [{ p: w.projetil, f: temAlternado ? 1 - PESO_ALTERNADO : 1, crit: crit && cadaCrit ? crit.dano / cadaCrit : 0 }];
    for (const pe of w.projeteis_extras || []) {
      const f = PESO_EXTRA[pe.origem];
      if (f) projs.push({ p: pe.projetil, f, crit: 0 });
    }
    for (const { p, f, crit: c } of projs) {
      const lista = [];
      const andar = (q, mult, alvoPai, topo) => {
        if (!q) return;
        const alvo = ehMoab(q.so_acerta) ? 1 : ehMoab(q.nao_acerta) ? 2 : alvoPai;
        const t = danoContinuo(q);
        const d = (q.dano || 0) + (topo ? c : 0);
        if (d > 0 || t > 0) {
          const perf = q.perfuracao >= INFINITO ? 999 : Math.max(1, perfMax ? Math.min(perfMax, Math.max(q.perfuracao || 1, perfMax)) : q.perfuracao || 1);
          const l = { o: a.extra ? `${a.extra}` : a.nome, r: r4(rec), n: r4(n * mult), d: r4(d), p: perf };
          // dano 9999999 = destrói o balão de uma vez (cipó do Druida, Abração do Pat): 1 balão por acerto ("mata")
          if (q.dano >= INFINITO) { l.d = 0; l.p = 1; l.mata = 1; }
          const bm = bonusDe(q, 'moab'), bc = bonusDe(q, 'ceramica'), e = bonusEstado(q, ctx.estados);
          if (bm) l.m = bm;
          if (bc) l.c = bc;
          if (e) l.e = r4(e);
          if (alvo) l.a = alvo;
          if (t) l.t = r4(t);
          if (q.anda_pela_pista) l.z = 1;
          const qd = queimadura(q);
          if (t && qd.tps) l.tps = r4(qd.tps);
          if (q.nao_estoura?.length) l.ne = q.nao_estoura;
          const pf = r4(peso * f * ctx.peso);
          if (pf !== 1) l.f = pf;
          if (ctx.hab) l.h = 1;
          lista.push(l);
        }
        // o projétil termina de um jeito só (acaba a perfuração OU acaba o tempo): dos sub-projéteis do fim, vale o mais forte
        const subs = q.sub_projeteis || [];
        const doFim = subs.filter((s) => FIM_DO_PROJETIL.test(s.quando));
        const forte = (s) => ((s.projetil?.dano || 0) + danoContinuo(s.projetil || {})) * (s.quantidade || 1) * Math.min(6, s.projetil?.perfuracao || 1);
        const fim = doFim.length ? doFim.reduce((a, s) => (forte(s) > forte(a) ? s : a)) : null;
        for (const s of subs) if (!FIM_DO_PROJETIL.test(s.quando) || s === fim) andar(s.projetil, mult * (s.quantidade || 1), alvo, false);
        // torre criada pelo projétil (sentinelas do Engenheiro): quantas ficam vivas ao mesmo tempo × os ataques dela
        for (const e of q.efeitos || []) {
          if (typeof e !== 'object' || e.efeito !== 'cria torre' || !e.ataques) continue;
          const vivas = Math.min(MAX_CRIADAS[e.torre] ?? CAP_TORRE_CRIADA, e.dura_s > 0 ? e.dura_s / rec : e.dura_rodadas ? CAP_TORRE_CRIADA : 1);
          for (const ta of e.ataques) out.push(...linhasDoAtaque({ ...ta, extra: `${a.extra ?? a.nome} → ${e.torre}` }, { ...ctx, peso: ctx.peso * vivas * mult }));
        }
      };
      andar(p, 1, alvoAtk, true);
      out.push(...lista);
    }
  }
  return out;
}

/** Todas as linhas de força de uma montagem (ou nível de herói): ataques normais, sub-torres, invocações e habilidades. */
export function linhasDaMontagem(b, habilidades = [], recargaHab = 1) {
  const estados = estadosQueCausa(b);
  const linhas = [];
  for (const a of b.ataques || []) linhas.push(...linhasDoAtaque(a, { estados, peso: 1 }));
  for (const h of habilidades) {
    if (!(h.recarga_s > 0)) continue;
    const rec = h.recarga_s * recargaHab;
    const comp = h.comportamentos || [];
    const ativa = comp.find((c) => c.tipo === 'ActivateAttack');
    const enxame = comp.find((c) => c.tipo === 'DroneSwarm');
    for (const a of h.ataques || []) {
      if (enxame) {
        const qtd = enxame.droneSupportModel?.count || 1;
        linhas.push(...linhasDoAtaque({ ...a, extra: `habilidade ${h.nome?.pt || h.nome?.en}` }, { estados, peso: (qtd * (enxame.duration || 0)) / rec, hab: true }));
        continue;
      }
      const criaTorre = comp.find((c) => c.tipo === 'AbilityCreateTower');
      const dura = ativa?.lifespan || criaTorre?.towerLifetime || h.dura_s || 0;
      const umaVez = !!ativa?.isOneShot || !(dura > 0) || a.armas.every((w) => w.recarga_s >= 9999);
      const ataque = { ...a, extra: `habilidade ${h.nome?.pt || h.nome?.en}`, armas: a.armas.map((w) => (umaVez ? { ...w, recarga_s: rec } : w)) };
      linhas.push(...linhasDoAtaque(ataque, { estados, peso: umaVez ? 1 : dura / rec, hab: true, umaVez }));
    }
    for (const c of comp) {
      if (c.tipo !== 'AbilityDamageAll' || !(c.damage > 0)) continue;
      // dano em todos os balões da tela: a conta pega 6 balões (a mesma trava de perfuração); dano 9999999 = destrói
      const so = (c.tags || []).some((x) => /Moab/i.test(x)) && c.inclusive !== false ? { a: 1 } : {};
      linhas.push(c.damage >= INFINITO
        ? { o: `habilidade ${h.nome?.pt || h.nome?.en}`, r: r4(rec), n: 6, d: 0, p: 1, mata: 1, ...so, h: 1 }
        : { o: `habilidade ${h.nome?.pt || h.nome?.en}`, r: r4(rec), n: 1, d: c.damage, p: 999, ...so, h: 1 });
    }
  }
  return linhas;
}

// ---- buffs pros outros ----
const SET_CATEGORIA = { 1: 'Primary', 2: 'Military', 4: 'Magic', 8: 'Support' };
function emQuem(v, idSite) {
  const out = {};
  for (const f of v.filters || []) {
    if (/InSet/.test(f.tipo)) {
      const cats = (f.towerSets || [f.towerSet]).flatMap((s) => Object.entries(SET_CATEGORIA).filter(([bit]) => s & Number(bit)).map(([, c]) => c));
      if (f.inclusive === false) out.nao_cat = cats; else out.cat = cats;
    }
    if (/BaseTowerId|TowerId/.test(f.tipo)) out.ids = (f.baseIds || f.towerIds || []).map(idSite).filter(Boolean);
  }
  if (v.filterTowers) out.ids = v.filterTowers.map(idSite).filter(Boolean);
  if (v.towerTypeIds) out.ids = String(v.towerTypeIds).split(',').map(idSite).filter(Boolean);
  return out;
}
/** Buffs que a montagem dá: velocidade (vel ×), perfuração (perf +, perfx ×), dano (dano +), poção do Alquimista (brew). */
export function buffsDaMontagem(idJogo, chave, alcance, idSite, recargaBrew, recargaHab = 1) {
  const m = BUFFS_JOGO?.macacos.find((x) => x.id === idJogo);
  if (!m) return [];
  const habs = HABILIDADES_JOGO?.macacos.find((x) => x.id === idJogo)?.habilidades || [];
  const recDe = (onde) => {
    const nome = onde.replace(/^habilidade: /, '');
    const h = habs.find((x) => x.montagens.includes(chave) && (x.nome?.en === nome || x.nome?.pt === nome));
    return h?.recarga_s ? h.recarga_s * recargaHab : null;
  };
  const out = [];
  for (const b of m.buffs) {
    if (!b.montagens.includes(chave)) continue;
    const v = b.valores || {};
    const hab = b.onde.startsWith('habilidade');
    const raio = v.isGlobal || v.isGlobalRange || v.range >= INFINITO ? 0 : v.customRadius > 0 ? v.customRadius : v.range > 0 && !v.useTowerRange ? v.range : alcance;
    const base = { raio: r4(raio || 0), uniq: v.mutatorId || v.mutationId || b.tipo, ...emQuem(v, idSite), ...(v.canEffectThisTower || v.canAffectThisTower || v.appliesToOwningTower ? { si: 1 } : {}) };
    let up = 1;
    if (hab) {
      const rec = recDe(b.onde);
      const dura = v.lifespan || 0;
      if (!rec || !(dura > 0)) continue;
      up = r4(Math.min(1, dura / rec));
      base.h = 1;
    }
    const add = (k, val) => out.push({ k, v: r4(val), up, ...base });
    switch (b.tipo) {
      case 'RateSupport': case 'RateSupportExplosive': if (v.multiplier > 0 && v.multiplier < 1) add('vel', 1 / v.multiplier); break;
      case 'ActivateRateSupportZone': if (v.rateModifier > 0 && v.rateModifier < 1) add('vel', 1 / v.rateModifier); break;
      case 'PierceSupport': if (v.pierce > 0) add('perf', v.pierce); break;
      case 'ActivatePierceSupportZone': if (v.pierceIncrease > 0) add('perf', v.pierceIncrease); break;
      case 'ActivateTowerDamageSupportZone': if (v.damageIncrease > 0) add('dano', v.damageIncrease); break;
      case 'CallToArms': if (v.multiplier > 1) { add('vel', v.multiplier); add('perfx', v.multiplier); } break;
      case 'TradeEmpireBuff': if (v.damageBuff > 0) out.push({ k: 'dano', v: v.damageBuff, up: 1, ...base, raio: 0, ids: ['monkey-buccaneer'] }); break;
      case 'SubCommanderSupport': if (v.pierceIncrease > 0) out.push({ k: 'perf', v: v.pierceIncrease, up: 1, ...base, ids: ['monkey-sub'], si: 1 }); if (v.damageScale > 1) out.push({ k: 'danox', v: v.damageScale, up: 1, ...base, ids: ['monkey-sub'], si: 1 }); break;
      case 'PrinceOfDarknessZombieBuff': if (v.damageIncrease > 0) out.push({ k: 'zumbi', v: v.damageIncrease, up: 1, ...base, raio: 0, ids: ['wizard-monkey'], si: 1 }); break;
      case 'AddBerserkerBrewToProjectile': {
        if (!(v.damageUp || v.pierceUp || v.rateUp)) break;
        const ign = String(v.ignoreList || '').split(',').map(idSite).filter(Boolean);
        out.push({ k: 'brew', v: 1, up: 1, ...base, raio: r4(alcance), uniq: 'BerserkerBrew',
          brew: { d: v.damageUp || 0, p: v.pierceUp || 0, vel: 1 + (v.rateUp || 0), dura: v.lifespan > 0 ? v.lifespan : -1, cap: v.cap >= INFINITO ? -1 : v.cap || -1, bloq: Math.max(0, v.rebuffBlockTime || 0), r: recargaBrew || 8, ign } });
        break;
      }
      default: break;
    }
  }
  return out;
}
/** Buffs do próprio macaco nas habilidades (Tiro Rápido do Quincy: recarga ×0,33 por 8 s a cada 60 s). */
function turbosDe(habilidades, recargaHab = 1) {
  const out = [];
  for (const h of habilidades) for (const c of h.comportamentos || []) {
    if (c.tipo !== 'Turbo' || !(c.multiplier > 0 && c.multiplier < 1) || !(c.lifespan > 0) || !(h.recarga_s > 0)) continue;
    out.push({ k: 'vel', v: r4(1 / c.multiplier), up: r4(Math.min(1, c.lifespan / (h.recarga_s * recargaHab))), raio: 0, uniq: `turbo:${h.nome?.en}`, so_eu: 1, h: 1 });
    if (c.extraDamage > 0) out.push({ k: 'dano', v: c.extraDamage, up: r4(Math.min(1, c.lifespan / (h.recarga_s * recargaHab))), raio: 0, uniq: `turbo-dano:${h.nome?.en}`, so_eu: 1, h: 1 });
  }
  return out;
}
const habilidadesDe = (idJogo, chave) => (HABILIDADES_JOGO?.macacos.find((x) => x.id === idJogo)?.habilidades || []).filter((h) => h.montagens.includes(chave));
const recargaDoBrew = (b) => (b.ataques || []).find((a) => /Brew/i.test(a.nome))?.armas?.[0]?.recarga_s ?? null;

/** data/forca.json: linhas de ataque e buffs de cada montagem (macacos) e de cada nível (heróis). torres/herois = os JSON do site. */
export function montarForca(torres, herois) {
  if (!MACACOS_JOGO) return null;
  const porNomeEn = new Map([...torres.macacos, ...herois.herois].map((x) => [x.nome.en.toLowerCase(), x.id]));
  const idSite = (idJogo) => {
    const j = MACACOS_JOGO.macacos.find((x) => x.id === idJogo) || MACACOS_JOGO.herois.find((x) => x.id === idJogo);
    return j ? porNomeEn.get(j.nome.en.toLowerCase()) ?? null : null;
  };
  const resumo = { montagens: 0, linhas: 0, buffs: 0, habilidades: 0, sem_par: [] };
  const macacos = {};
  for (const t of torres.macacos) {
    const j = MACACOS_JOGO.macacos.find((x) => x.nome.en.toLowerCase() === t.nome.en.toLowerCase());
    if (!j) { resumo.sem_par.push(t.id); continue; }
    const alcances = BUFFS_JOGO?.macacos.find((x) => x.id === j.id)?.alcance_do_macaco_por_montagem || {};
    macacos[t.id] = {};
    for (const cp of montagensValidas()) {
      const chave = cp.join('-');
      const b = montagemCruzada(j, cp);
      const habs = habilidadesDe(j.id, chave);
      const l = [...linhasDaMontagem(b, habs), ...linhasComportamento(j.id, chave)];
      const buffs = [...buffsDaMontagem(j.id, chave, alcances[chave] ?? b.alcance, idSite, recargaDoBrew(b)), ...turbosDe(habs)];
      macacos[t.id][chave] = { l, ...(buffs.length ? { b: buffs } : {}) };
      resumo.montagens++; resumo.linhas += l.length; resumo.buffs += buffs.length; resumo.habilidades += habs.length;
    }
    // Paragon no grau 1 (dados-paragons.json): mesmo formato de uma montagem; o grau é aplicado no site
    const par = PARAGONS_JOGO?.paragons.find((x) => x.macaco === j.id);
    if (par) {
      const habs = habilidadesDe(j.id, 'Paragon');
      const l = [...linhasDaMontagem(par.grau_1, habs), ...linhasComportamento(j.id, 'Paragon')];
      const buffs = [...buffsDaMontagem(j.id, 'Paragon', par.grau_1.alcance, idSite, recargaDoBrew(par.grau_1)), ...turbosDe(habs)];
      macacos[t.id].paragon = { l, ...(buffs.length ? { b: buffs } : {}), alcance: par.grau_1.alcance };
      resumo.paragons = (resumo.paragons || 0) + 1;
    }
  }
  const heroisOut = {};
  for (const h of herois.herois) {
    const j = MACACOS_JOGO.herois.find((x) => x.nome.en.toLowerCase() === h.nome.en.toLowerCase());
    if (!j) { resumo.sem_par.push(h.id); continue; }
    heroisOut[h.id] = {};
    const alcances = BUFFS_JOGO?.macacos.find((x) => x.id === j.id)?.alcance_do_macaco_por_montagem || {};
    for (const nv of j.niveis) {
      if (nv.faltando_no_arquivo) continue;
      const chave = `nivel ${nv.nivel}`;
      const habs = habilidadesDe(j.id, chave);
      const l = linhasDaMontagem(nv, habs);
      const buffs = [...buffsDaMontagem(j.id, chave, alcances[chave] ?? alcances[String(nv.nivel)] ?? nv.alcance, idSite, null), ...turbosDe(habs)];
      heroisOut[h.id][nv.nivel] = { l, ...(buffs.length ? { b: buffs } : {}) };
      resumo.montagens++; resumo.linhas += l.length; resumo.buffs += buffs.length; resumo.habilidades += habs.length;
    }
  }
  return {
    arquivo: {
      _sobre: 'Força de cada montagem tirada dos arquivos do jogo (dados-macacos.json + extra + invocações + habilidades + buffs). "l" = linhas de ataque: r = segundos entre tiros, n = projéteis por tiro, d = dano por acerto, p = perfuração (999 = sem limite), m/c = bônus [soma, multiplica] contra MOAB/Cerâmica, e = bônus contra balão atordoado/grudado (metade, quando o próprio macaco causa o estado), a = 1 só MOAB / 2 não acerta MOAB, t = dano contínuo por aplicação, z = anda pela pista (zumbis), f = peso (arma alternada 0,25, limitada 0,5, habilidade = duração ÷ recarga), h = vem de habilidade. "b" = buffs pros outros: k = vel (velocidade ×), perf (+), perfx (×), dano (+), brew (poção do Alquimista), zumbi (dano + dos zumbis); raio 0 = mapa todo; up = parte do tempo em que vale (habilidade = duração ÷ recarga); cat/ids = em quem vale; uniq = buffs iguais não somam. Crosspath = montagem do caminho principal + a diferença do caminho secundário (recarga na mesma proporção, dano/perfuração somando, ataques novos inteiros). Gerado por scripts/aplicar-forca.mjs.',
      versao_jogo: MACACOS_JOGO.versao_jogo,
      fonte: `${FONTE_MACACOS}; BloonsTD6-mapas/dados-buffs.json, dados-habilidades.json, dados-invocacoes.json, dados-respostas-chimps.json`,
      macacos, herois: heroisOut,
      // regras de grau do Paragon (paragonDegreeData.json, sem interpretação)
      ...(PARAGONS_JOGO ? { paragon_graus: PARAGONS_JOGO.regras_de_grau } : {}),
    },
    resumo,
  };
}

/* ======================= Renda da Fazenda de Bananas (dados-renda-e-zonas.json) ======================= */
export const RENDA_JOGO = lerJogo('BloonsTD6-mapas/dados-renda-e-zonas.json');
/**
 * Renda de cada montagem da Fazenda de Bananas, com os números do jogo: bananas por rodada (EmissionsPerRoundFilter),
 * valor de cada uma (Cash minimum) e o bônus (bonusMultiplier: Bananas Valiosas +25%), banco (capacidade e juros),
 * dinheiro fixo por rodada (PerRoundCashBonusTower), Central de Bananas (todas as fazendas ×1,25) e Mercado Central
 * (+10% por mercado, até 10). Saída: { versao_jogo, montagens: { "x-y-z": {...} } }.
 */
export function montarFazenda() {
  const m = RENDA_JOGO?.macacos.find((x) => x.id === 'BananaFarm');
  if (!m) return null;
  const montagens = {};
  const de = (cp) => (montagens[cp] ??= { bananas: 0, valor: 0, bonus: 0, fixo: 0, banco: null, central: 1, mercado: 1, auto: false });
  for (const b of m.buffs) for (const cp of b.montagens) {
    const x = de(cp), v = b.valores;
    if (b.tipo === 'EmissionsPerRoundFilter') x.bananas = v.count;
    else if (b.tipo === 'Cash') { x.valor = v.minimum; x.bonus = v.bonusMultiplier; }
    else if (b.tipo === 'Bank') { x.banco = { capacidade: v.capacity, juros: v.interest }; if (v.autoCollect) x.auto = true; }
    else if (b.tipo === 'PerRoundCashBonusTower') x.fixo = v.cashPerRound;
    else if (b.tipo === 'BananaCentralBuff') x.central = v.multiplier;
    else if (b.tipo === 'CentralMarketBuff') x.mercado = v.multiplier;
    else if (b.tipo === 'CollectCashZone') x.auto = true;
  }
  const ordem = Object.keys(montagens).sort();
  return { versao_jogo: RENDA_JOGO.versao_jogo, fonte: 'BloonsTD6-mapas/dados-renda-e-zonas.json (BananaFarm)', montagens: Object.fromEntries(ordem.map((k) => [k, montagens[k]])) };
}
