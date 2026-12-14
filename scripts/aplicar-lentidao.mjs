// Aplica BloonsTD6-mapas/dados-lentidao.json e dados-sheriff.json (arquivos do jogo) e gera:
//  - data/lentidao.json: o que cada macaco/herói deixa lento, atordoa, congela ou empurra, em quais montagens/níveis,
//    com um texto simples em português e um bônus pequeno de força (n = balões comuns, m = MOABs) que o Desafio usa.
//  - data/sheriff.json: a Sheriff (heroína do modo Fronteira): modelo dela, 9 equipamentos e os efeitos dela.
// Uso: node scripts/aplicar-lentidao.mjs   (rodar duas vezes dá o mesmo arquivo)
//
// Bônus de força (escolha do site, não do jogo; o jogo não diz quanto isso "vale"):
//   zona que deixa a X% da velocidade: (1 − X) × 0,25 · lentidão (cola etc.): (1 − x) × 0,15 · atordoar: 0,08 ·
//   congelar: 0,07 · soprar: 0,06 · empurrar: 0,04 · Aleijar MOAB: 0,03 por s de MOAB parado.
//   Duração curta (< 2 s) pesa menos; habilidade vale pela parte do tempo em que fica ligada (duração ÷ recarga).
//   Cada efeito no máximo 0,15. No Desafio, efeitos com o mesmo id do jogo (mutationId) não somam (vale o maior) e o
//   total do time fica em no máximo +15%. BAD e chefões: 0 (BadImmunityModel).
import fs from 'node:fs';

const ARQ_L = 'BloonsTD6-mapas/dados-lentidao.json';
const ARQ_S = 'BloonsTD6-mapas/dados-sheriff.json';
const ARQ_H = 'BloonsTD6-mapas/dados-habilidades.json';
if (!fs.existsSync(ARQ_L)) { console.error(`Falta ${ARQ_L}`); process.exit(1); }
const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const L = ler(ARQ_L);
const HAB = fs.existsSync(ARQ_H) ? ler(ARQ_H) : { macacos: [] };
const torres = ler('data/towers.json').macacos;
const herois = ler('data/heroes.json').herois;

const MAX_EFEITO = 0.15;
const r3 = (x) => Math.round(x * 1000) / 1000;
const lim = (x) => r3(Math.max(0, Math.min(MAX_EFEITO, x)));
const peso = (s) => (s == null || s >= 9999 ? 1 : Math.min(1, s / 2)); // efeito de menos de 2 s pesa menos
const num = (x) => String(r3(x)).replace('.', ',');
const por = (s) => (s >= 9999 ? 'sem tempo pra acabar' : `por ${num(s)} s`);
const pct = (x) => `${Math.round(x * 100)}%`;

const TAG = { Moab: 'MOAB', Moabs: 'MOABs', Bfb: 'BFB', Zomg: 'ZOMG', Ddt: 'DDT', Bad: 'BAD', Boss: 'chefões', Miniboss: 'mini-chefes', Ceramic: 'Cerâmica', Camo: 'Camo', White: 'Branco', Zebra: 'Zebra', Black: 'Preto', Lead: 'Chumbo', Ice: 'Congelado' };
const tag = (t) => TAG[t] ?? t;
const ehMoab = (t) => t === 'Moab' || t === 'Moabs';
const limpa = (s) => s.replace(/MOABs \(dirigíveis\)/g, 'MOABs').replace(/\bIce\b/g, 'Congelado');

// ---------- nomes do site ----------
const porNomeEn = new Map([...torres, ...herois].map((x) => [x.nome.en.toLowerCase(), x]));
const habPt = new Map(); // nome da habilidade em inglês -> { pt, recarga }
for (const m of HAB.macacos) for (const h of m.habilidades || []) if (h.nome?.en) habPt.set(h.nome.en.trim(), { pt: h.nome.pt, recarga: h.recarga_s });

const chaveMontagem = (s) => (s === 'Paragon' ? 'paragon' : s.startsWith('nivel ') ? `n${s.slice(6)}` : s);

// ---------- um efeito: texto + bônus ----------
function efeitosDoProjetil(it) {
  const naoMoab = (it.nao_acerta || []).some((x) => /MOAB/.test(x));
  const soMoab = (it.so_acerta || []).some((x) => /MOAB/.test(x));
  const mods = (it.efeitos || []).filter((e) => e.modelo === 'SlowModifierForTag').map((e) => e.valores);
  const fmods = (it.efeitos || []).filter((e) => e.modelo === 'FreezeModifierForTags').map((e) => e.valores);
  const out = []; // { id, n, m, txt }
  for (const e of it.efeitos || []) {
    const v = e.valores, id = v.mutationId || `${e.modelo}:${it.projetil}`;
    const meus = mods.filter((x) => x.slowId === v.mutationId);
    const notas = [];
    for (const x of meus) {
      if (!x.tag) continue;
      if (x.preventMutation) notas.push(`não pega em ${tag(x.tag)}`);
      else if (x.lifespanOverride > 0) notas.push(`em ${tag(x.tag)} dura ${num(x.lifespanOverride)} s`);
    }
    const modMoab = meus.find((x) => ehMoab(x.tag));
    const nota = notas.length ? ` (${notas.join('; ')})` : '';
    if (e.modelo === 'Slow') {
      const x = v.multiplier ?? 1, s = v.lifespan;
      const durMoab = modMoab?.preventMutation ? 0 : modMoab?.lifespanOverride > 0 ? modMoab.lifespanOverride : s;
      if (x === 0) {
        out.push({ id, k: 'atordoa', n: 0.08 * peso(s), m: modMoab?.preventMutation ? 0 : 0.08 * peso(durMoab), txt: `Atordoa (o balão para) ${por(s)}${nota}` });
      } else if (x < 1) {
        const cola = v.glueLevel > 0;
        const n = (1 - x) * 0.15 * peso(s);
        const m = modMoab?.preventMutation ? 0 : modMoab && modMoab.slowMultiplier !== 1 ? n / 2 : n;
        out.push({ id, k: cola ? 'cola' : 'lento', n, m, txt: `${cola ? 'Cola: o balão' : 'Deixa lento: o balão'} anda a ${pct(x)} da velocidade ${por(s)}${nota}` });
      }
    } else if (e.modelo === 'SlowForBloon') {
      const so = (v.bloonTags || [v.bloonTag]).filter(Boolean);
      const sóMoab = so.some(ehMoab) && !v.excluding;
      out.push({ id, k: 'atordoa', n: sóMoab ? 0 : 0.04, m: sóMoab ? 0.05 : 0, txt: `Para ${v.excluding ? 'os balões, menos' : 'só'} ${so.map(tag).join(', ')} por um tempo` });
    } else if (e.modelo === 'SlowOnPop') {
      out.push({ id, k: 'atordoa', n: 0.03, m: 0, txt: `Quando estoura, prende os filhos por um instante${nota}` });
    } else if (e.modelo === 'SlowMinusAbilityDuration') {
      out.push({ id, k: 'lento', n: 0.05, m: 0.05, txt: 'Sabotagem: os balões andam mais devagar enquanto a habilidade está ligada' });
    } else if (e.modelo === 'Freeze') {
      const s = v.lifespan;
      const fm = fmods.find((x) => x.freezeId === v.mutationId && (x.tags || []).some(ehMoab));
      const multM = fm ? (fm.preventMutation ? 0 : fm.freezeTimeMultiplier ?? 1) : 1;
      const fnotas = fmods.filter((x) => x.freezeId === v.mutationId).map((x) => `em ${(x.tags || []).map(tag).join(', ')}: ${x.preventMutation || x.freezeTimeMultiplier === 0 ? 'não congela' : `${pct(x.freezeTimeMultiplier)} do tempo`}`);
      out.push({ id, k: 'congela', n: 0.07 * peso(s), m: v.canFreezeMoabs ? 0.07 * peso(s * multM) * (multM > 0 ? 1 : 0) : 0,
        txt: `Congela ${por(s)}${v.canFreezeMoabs ? ' (congela MOAB também)' : ' (não congela MOAB)'}${fnotas.length ? ` (${fnotas.join('; ')})` : ''}` });
    } else if (e.modelo === 'Knockback') {
      const m = v.moabMultiplier > 0;
      out.push({ id, k: 'empurra', n: 0.04, m: m ? 0.02 : 0, txt: `Empurra pra trás${m ? '' : ' (não mexe em MOAB)'}` });
    } else if (e.modelo === 'Wind') {
      const c = v.chance ?? 1, escala = (v.distanceScaleForTagsTagsList || []).some(ehMoab) ? v.distanceScaleForTags : 1;
      const m = v.affectMoab ? 0.06 * c * Math.min(1, escala * 4) : 0;
      const nm = !v.affectMoab ? ' (não mexe em MOAB)' : escala < 1 ? ` (MOAB: só ${pct(escala)} da distância)` : '';
      out.push({ id, k: 'sopra', n: 0.06 * c, m, txt: `Sopra pra trás ${v.distanceMax >= 9999 ? `de ${num(v.distanceMin)} até o começo da pista` : `${num(v.distanceMin)} a ${num(v.distanceMax)} de distância`}${c < 1 ? ` (chance ${pct(c)})` : ''}${nm}` });
    } else if (e.modelo === 'Windlash') {
      out.push({ id, k: 'sopra', n: 0.05, m: 0, txt: `Redemoinho por ${num(v.windlashDuration)} s, sopra os balões pra trás (não mexe em MOAB)` });
    } else if (e.modelo === 'SlowMaimMoab') {
      out.push({ id: 'SlowMaimMoab', k: 'aleija', n: 0, m: 0.03 * v.moabDuration, txt: `Aleijar MOAB: para o MOAB ${num(v.moabDuration)} s, BFB ${num(v.bfbDuration)} s, ZOMG ${num(v.zomgDuration)} s, DDT ${num(v.ddtDuration)} s${v.badDuration > 0 ? `, BAD ${num(v.badDuration)} s` : ' (BAD não)'}` });
    }
  }
  for (const o of out) { if (soMoab) o.n = 0; if (naoMoab) o.m = 0; }
  const filtro = [];
  if (soMoab) filtro.push('só acerta MOAB');
  const nao = (it.nao_acerta || []).map(limpa);
  if (nao.length) filtro.push(`não acerta: ${nao.join(', ')}`);
  return { out, filtro };
}

function efeitoDaZona(it) {
  const v = it.vale_em || '';
  if (/^SÓ em (BAD|Chefões)/.test(v)) return { id: it.nao_soma?.mutationId, k: 'zona', n: 0, m: 0, so_bad_chefe: true };
  const soM = /^SÓ em MOABs/.test(v);
  const semM = /MENOS MOABs|não pega[^;]*MOABs/.test(v);
  const s = it.velocidade_vira_x ?? 1;
  const b = (1 - s) * 0.25;
  return { id: it.nao_soma?.mutationId || `zona:${it.modelo}`, k: 'zona', n: soM ? 0 : b, m: semM ? 0 : b };
}
function textoZona(it) {
  const onde = it.raio === 'o alcance do macaco' ? 'no alcance dele' : it.raio >= 9999 ? 'no mapa todo' : `num raio de ${num(it.raio)}`;
  const quem = limpa(it.vale_em || 'todos os balões').replace(/^SÓ em /, 'só ').replace(/^em todos MENOS /, 'todos menos ');
  return `Zona: balões andam a ${pct(it.velocidade_vira_x)} da velocidade ${onde}${it.dura_s ? ` por ${num(it.dura_s)} s` : ''} (vale em: ${quem})`;
}

function itemDoSite(it) {
  const hab = it.onde.startsWith('habilidade') ? it.onde.slice('habilidade: '.length).trim() : null;
  const habInfo = hab ? habPt.get(hab) : null;
  let efs = [], linhas = [];
  if (it.tipo === 'zona') {
    const e = efeitoDaZona(it);
    efs = [e]; linhas = [textoZona(it)];
  } else {
    const { out, filtro } = efeitosDoProjetil(it);
    if (!out.length) return null;
    efs = out;
    linhas = out.map((o) => o.txt);
    if (filtro.length) linhas.push(`(${filtro.join('; ')})`);
  }
  // habilidade: vale pela parte do tempo em que fica ligada
  let uptime = 1;
  if (hab) {
    const dura = it.dura_s ?? Math.max(...(it.efeitos || []).map((e) => e.valores?.lifespan ?? e.valores?.windlashDuration ?? 0), 0);
    uptime = habInfo?.recarga > 0 && dura > 0 ? Math.min(0.5, Math.max(0.05, dura / habInfo.recarga)) : 0.2;
  }
  const ef = efs.map((e) => ({ id: e.id, k: e.k, n: lim(e.n * uptime), m: lim(e.m * uptime) }));
  return {
    onde: hab ? `habilidade: ${habInfo?.pt || hab}` : 'passivo',
    linhas,
    ef,
    montagens: it.montagens.map(chaveMontagem),
  };
}

// ---------- monta ----------
const macacos = {}, heroisOut = {}, semPar = [];
let nItens = 0;
let sheriffItens = [];
for (const m of L.macacos) {
  const itens = m.itens.map(itemDoSite).filter(Boolean);
  if (m.id === 'Sheriff') { sheriffItens = itens; continue; }
  const site = porNomeEn.get(m.nome.en.toLowerCase());
  if (!site) { semPar.push(m.id); continue; }
  // junta itens com o mesmo texto e o mesmo lugar (montagens diferentes)
  const junto = new Map();
  for (const it of itens) {
    const k = it.onde + '|' + it.linhas.join('|') + '|' + JSON.stringify(it.ef);
    const ja = junto.get(k);
    if (ja) ja.montagens = [...new Set([...ja.montagens, ...it.montagens])];
    else junto.set(k, it);
  }
  const lista = [...junto.values()];
  nItens += lista.length;
  (m.categoria === 'heroi' ? heroisOut : macacos)[site.id] = lista;
}

// Totem do Transe do Macaquático (dados-comportamentos.json, item 3): prende balões girando em volta dele (quase parado)
const ARQ_C = 'BloonsTD6-mapas/dados-comportamentos.json';
if (fs.existsSync(ARQ_C)) {
  const C = ler(ARQ_C);
  const t = C.itens.find((x) => x.n === 3);
  const site = porNomeEn.get('mermonkey');
  if (t && site) {
    for (const v of t.variacoes) {
      const z = v.itens.find((x) => x.resumo?.zona_do_totem)?.resumo.zona_do_totem;
      if (!z) continue;
      const it = {
        onde: 'passivo',
        linhas: [`Totem do Transe: prende até ${z.perfuracao} balões girando em volta dele por ${num(z.dura_s)} s e tira o Camo (não prende Roxo; MOAB gasta mais da perfuração)`],
        ef: [{ id: 'TranceBloon', k: 'atordoa', n: 0.08, m: 0.04 }],
        montagens: v.montagens.map(chaveMontagem),
      };
      (macacos[site.id] ??= []).push(it);
      nItens++;
    }
  }
}

// melhores pra deixar MOAB lento (dica nas rodadas de MOAB): o maior bônus "m" de cada macaco, montagem mais barata
const melhoresMoab = [];
for (const [id, itens] of Object.entries(macacos)) {
  let melhor = null;
  for (const it of itens) {
    if (it.onde !== 'passivo') continue;
    const i = it.ef.reduce((a, e, k) => (e.m > it.ef[a].m ? k : a), 0);
    const m = it.ef[i].m;
    if (m < 0.04) continue;
    const cps = it.montagens.filter((x) => /^\d-\d-\d$/.test(x)).sort((a, b) => a.split('-').reduce((s, v) => s + +v, 0) - b.split('-').reduce((s, v) => s + +v, 0));
    if (!cps.length) continue;
    if (!melhor || m > melhor.m) melhor = { id, montagem: cps[0], m, texto: it.linhas[i] ?? it.linhas[0] };
  }
  if (melhor) melhoresMoab.push(melhor);
}
melhoresMoab.sort((a, b) => b.m - a.m);

const arquivo = {
  _sobre: 'Gerado por scripts/aplicar-lentidao.mjs a partir de BloonsTD6-mapas/dados-lentidao.json (não editar à mão). ef: n = bônus de força contra balões comuns, m = contra MOABs (escolha do site). montagens: "0-0-2", "paragon" ou "n5" (nível do herói).',
  versao_jogo: L.versao_jogo,
  regras: [
    'Efeitos iguais (mesmo tipo no jogo) não somam no mesmo balão: o novo substitui o anterior.',
    'Alguns efeitos não reiniciam o tempo se o balão for acertado de novo enquanto ainda estão nele.',
    'BAD e chefões ignoram lentidão, atordoar e empurrão comuns, menos quando o efeito diz que pega neles.',
    'O jogo não tem tempo de imunidade depois de atordoar.',
  ],
  macacos,
  herois: heroisOut,
  melhores_moab: melhoresMoab.slice(0, 8),
};
fs.writeFileSync('data/lentidao.json', JSON.stringify(arquivo) + '\n');

// ---------- Sheriff ----------
if (fs.existsSync(ARQ_S)) {
  const S = ler(ARQ_S);
  const e = S.estado;
  const nomeAtaque = (n) => n.split('_')[0].replace(/([a-z])([A-Z])/g, '$1 $2');
  const sheriff = {
    _sobre: 'Gerado por scripts/aplicar-lentidao.mjs a partir de BloonsTD6-mapas/dados-sheriff.json (não editar à mão).',
    versao_jogo: S.versao_jogo,
    id: 'sheriff',
    nome: S.nome,
    resumo: 'Heroína do modo Fronteira (Frontier). Não tem níveis 2 a 20, nem XP, nem upgrades: ela melhora com equipamentos. Não aparece nas estratégias do Desafio.',
    alcance: e.alcance,
    tamanho: e.tamanho_no_chao,
    pode_estourar: e.pode_estourar,
    ataques: e.ataques.map((a) => {
      const w = a.armas[0], p = w.projetil;
      return { nome: nomeAtaque(a.nome), recarga_s: w.recarga_s, projeteis: w.projeteis_por_tiro, dano: p.dano, perfuracao: p.perfuracao, tipo_dano: p.tipo_dano, nao_estoura: p.nao_estoura || [], extra: (p.bonus || []).map((b) => `+${b.soma} de dano em ${b.contra.join(', ').replace(' (dirigíveis)', '')}`) };
    }),
    habilidade: 'Zona de moral: liga e desliga (recarga de 3 s).',
    equipamentos: S.equipamentos.map((q) => ({ id: q.id, grupo: /Damage/.test(q.id) ? 'Dano' : /Range/.test(q.id) ? 'Alcance' : 'Moral', nivel: Number(q.id.slice(-1)), nome: q.nome, efeito: q.efeito })),
    como_ganha: S.outros_textos?.SheriffUnlockGeneric ?? null,
    lentidao: sheriffItens,
    fonte: `${ARQ_S} (arquivos do jogo, versão ${S.versao_jogo})`,
  };
  fs.writeFileSync('data/sheriff.json', JSON.stringify(sheriff, null, 1) + '\n');
  console.log(`Sheriff: ${sheriff.ataques.length} ataques, ${sheriff.equipamentos.length} equipamentos, ${sheriffItens.length} efeitos de lentidão`);
}

console.log(`Lentidão: ${Object.keys(macacos).length} macacos, ${Object.keys(heroisOut).length} heróis, ${nItens} itens${semPar.length ? ` · sem par no site: ${semPar.join(', ')}` : ''}`);
console.log(`Arquivo: data/lentidao.json (${(fs.statSync('data/lentidao.json').size / 1024).toFixed(0)} KB)`);
