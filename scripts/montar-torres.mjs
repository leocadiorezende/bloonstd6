// Monta data/towers.json a partir do Bloons Wiki (cache em .wiki-cache/) + traduções em scripts/traducoes-torres.json
// Uso: node scripts/montar-torres.mjs
import fs from 'node:fs';
import { pagina, modulo, infobox, limparWiki, htmlParaTexto } from './wiki.mjs';
import { TORRES, paginaTorre, upgradesDoWikitext } from './baixar-torres.mjs';
import { aplicarTorre, precoPorDificuldade } from './dados-jogo.mjs';

const VERSAO = '58.2';
const HOJE = new Date().toISOString().slice(0, 10);
const trad = JSON.parse(fs.readFileSync('scripts/traducoes-torres.json', 'utf8'));
const antigo = fs.existsSync('data/towers.json') ? JSON.parse(fs.readFileSync('data/towers.json', 'utf8')) : { macacos: [] };

// ---------- preços (Module:PricesBTD6/data) ----------
const mod = await modulo('Module:PricesBTD6/data');
const precosWiki = {};
for (const m of mod.conteudo.matchAll(/prices\["([^"]+)"\] = \{\s*\{([^}]*)\},\s*\{([^}]*)\},\s*\{([^}]*)\},\s*\{([^}]*)\}/g)) {
  const lista = (s) => s.split(',').map((x) => Number(x.trim())).filter((x) => !Number.isNaN(x));
  precosWiki[m[1]] = { caminhos: [lista(m[2]), lista(m[3]), lista(m[4])], base: lista(m[5])[0] };
}
// Preço por dificuldade na regra do jogo (Impoppable = 1,08 × 1,12; empate no arredondamento vai pro par).
// A regra RoundToFive do wiki (× 1,2 no Impoppable) dava até $25 de diferença.
const porDificuldade = precoPorDificuldade;

// ---------- tipos de dano -> o que estoura (tabela "Damage Types" do wiki) ----------
// colunas: black, white, lead, purple, frozen
const TIPOS = {
  Normal: [1, 1, 1, 1, 1], Acid: [1, 1, 1, 1, 1], Crushing: [1, 1, 1, 1, 1], Fire: [1, 1, 1, 0, 1],
  Plasma: [1, 1, 1, 0, 1], Magic: [1, 1, 1, 1, 1], Arctic: [1, 0, 1, 0, 1], Explosion: [0, 1, 1, 1, 1],
  Shatter: [1, 1, 0, 1, 1], Energy: [1, 1, 0, 0, 1], Sharp: [1, 1, 0, 1, 0], Cold: [1, 0, 0, 1, 0],
  Glacier: [1, 0, 0, 1, 1], Frost: [1, 0, 0, 0, 1],
};
const CAPS = ['black', 'white', 'lead', 'purple', 'frozen'];

let IGNORAR = []; // tipos de dano a ignorar no macaco atual (ver IGNORAR_TIPO)
function tiposDoCampo(campo = '') {
  const tipos = [...campo.matchAll(/\{\{\s*Type([A-Za-z]+)/g)].map((m) => m[1]).filter((t) => TIPOS[t] && !IGNORAR.includes(t));
  return [...new Set(tipos)];
}

function danoMax(campo) {
  const t = limparWiki(campo || '');
  const nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  return nums.length ? nums.find((n) => n > 0) ?? 0 : null;
}
function camoDe(campo) {
  const c = limparWiki(campo || '');
  // "Yes (x-x-2)" quer dizer: só com outro upgrade. "Yes", "Yes (can decamo...)", "Yes (foam)" contam.
  return /^Yes/i.test(c) && !/^Yes\s*\(\s*[x\d]+\s*[-/]/i.test(c);
}
function capacidadesDe(ib, tiposForcados) {
  const dt = ib['damage type'] || '';
  const tipos = tiposForcados || tiposDoCampo(dt);
  const cap = { camo: false, lead: false, purple: false, black: false, white: false, frozen: false, moab: false, lead_e_preto: false };
  for (const t of tipos) TIPOS[t].forEach((v, i) => { if (v) cap[CAPS[i]] = true; });
  // um MESMO ataque que fura chumbo e também estoura preto (é o que o DDT exige)
  cap.lead_e_preto = tipos.some((t) => TIPOS[t][0] && TIPOS[t][2]) || (/\{\{\s*PopLead/.test(dt) && tipos.some((t) => TIPOS[t][0]));
  if (/\{\{\s*PopLead/.test(dt)) cap.lead = true;
  if (/\{\{\s*PopFrozen/.test(dt)) cap.frozen = true;
  if (/\{\{\s*PopBlack/.test(dt)) cap.black = true;
  if (/\{\{\s*PopWhite/.test(dt)) cap.white = true;
  if (/\{\{\s*PopPurple/.test(dt)) cap.purple = true;
  cap.camo = camoDe(ib.camo);
  cap.moab = tipos.length > 0; // tem algum ataque que causa dano
  const d = danoMax(ib.damage);
  if (!d) for (const k of Object.keys(cap)) cap[k] = false; // não causa dano (ex.: Village, Farm, cola sem corrosão)
  return { cap, tipos, temInfobox: !!ib['damage type'] };
}

// ---------- números do infobox ----------
const primeiroNumero = (s) => {
  const t = limparWiki(s || '');
  if (!t || /^N\/A/i.test(t)) return null;
  if (/^Infinite/i.test(t)) return 'infinito';
  const m = t.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
};
function statsDe(ib) {
  const as = limparWiki(ib.attackspeed || '');
  let recarga = null;
  const m1 = as.match(/every\s*([\d.]+)\s*s/i) || as.match(/([\d.]+)\s*s\b/);
  if (m1) recarga = Number(m1[1]);
  const dt = ib['damage type'] || '';
  const spray = (limparWiki(ib.damage || '') + ' ' + limparWiki(ib.pierce || '')).match(/spray of (\d+)/i) || dt.match(/Spray\}\}[^<|]*?(\d+)x/);
  return {
    dano: danoMax(ib.damage),
    perfuracao: primeiroNumero(ib.pierce),
    projeteis: spray ? Number(spray[1]) : null,
    recarga_s: recarga,
    alcance: primeiroNumero(ib.range),
  };
}

// ---------- efeitos detalhados (texto renderizado da página do macaco) ----------
function efeitosRenderizados(html) {
  const t = htmlParaTexto(html);
  const ini = t.indexOf('Upgrades[]');
  const blocos = t.slice(ini).split(/COST: \$/).slice(1, 16);
  return blocos.map((b) => {
    const m = b.match(/Effect:\s*([^\n]*)/);
    return m ? m[1].trim() : null;
  });
}

// ---------- dados fixos (do docs/regras-base.md) ----------
const CATEGORIA = {
  Primary: ['Dart Monkey', 'Boomerang Monkey', 'Bomb Shooter', 'Tack Shooter', 'Ice Monkey', 'Glue Gunner', 'Desperado'],
  Military: ['Sniper Monkey', 'Monkey Sub', 'Monkey Buccaneer', 'Monkey Ace', 'Heli Pilot', 'Mortar Monkey', 'Dartling Gunner'],
  Magic: ['Wizard Monkey', 'Super Monkey', 'Ninja Monkey', 'Alchemist', 'Druid', 'Mermonkey', 'Skywarden'],
  Support: ['Banana Farm', 'Spike Factory', 'Monkey Village', 'Engineer Monkey', 'Beast Handler', 'Bloonscrapper'],
};
const PARAGON = {
  'Dart Monkey': 'Apex Plasma Master', 'Boomerang Monkey': 'Glaive Dominus', 'Bomb Shooter': 'Ballistic Obliteration Missile Bunker',
  'Tack Shooter': 'Crucible of Steel and Flame', 'Ice Monkey': 'Herald of Everfrost', 'Sniper Monkey': 'S.P.I.D.E.R. Monkey',
  'Monkey Sub': 'Nautic Siege Core', 'Monkey Buccaneer': 'Navarch of the Seas', 'Monkey Ace': 'Goliath Doomship',
  'Wizard Monkey': 'Magus Perfectus', 'Ninja Monkey': 'Ascended Shadow', 'Druid': 'Root of All Nature',
  'Spike Factory': 'Mega Massive Munitions Factory', 'Engineer Monkey': 'Master Builder',
};
const ONDE = { 'Monkey Sub': 'agua', 'Monkey Buccaneer': 'agua', Mermonkey: 'ambos' };
// Preço base do docs/regras-base.md que NÃO bate com o wiki (Ice, Heli e Mermonkey: o wiki confirma um valor dentro da faixa do documento)
const PRECO_DOC = { Bloonscrapper: 850 };
const NOMES_CAMINHO = ['top', 'middle', 'bottom'];
const id = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Upgrades que dão poder pros macacos em volta (texto do jogo: Radar Scanner, Monkey Intelligence Bureau, Acidic Mixture Dip)
const APOIO = { 'Radar Scanner': ['apoio_camo'], 'Monkey Intelligence Bureau': ['apoio_todos'], 'Acidic Mixture Dip': ['apoio_lead'] };
// Página do upgrade sem o tipo do dano, mas o texto oficial diz que estoura Lead com o ataque que já estoura Black

// Página base da Spike Factory marca "Passive"; os espinhos são Sharp (ver páginas dos upgrades)
// Mermonkey: o tridente arremessado (Normal) dá 0 de dano; quem causa dano é a explosão (Shatter)
const TIPO_BASE = { 'Spike Factory': ['Sharp'], Mermonkey: ['Shatter'] };
const IGNORAR_TIPO = { Mermonkey: ['Normal'] };

// O que a descrição oficial do jogo diz que o upgrade passa a fazer (só acrescenta, nunca tira)
function ganhosDoTexto(desc) {
  const d = desc || '';
  const g = [];
  const verbo = '(?:pop|pops|popping|damage|damages|shred|scrap|tear through|cuts? through|crush(?:es)?|rip up)';
  if (new RegExp(`\\b${verbo}\\b[^.]{0,45}\\bLead\\b`, 'i').test(d)) g.push('lead');
  if (new RegExp(`\\b${verbo}\\b[^.]{0,45}\\bFrozen\\b`, 'i').test(d)) g.push('frozen');
  if (new RegExp(`\\b${verbo}\\b[^.]{0,20}\\bBlack\\b`, 'i').test(d)) g.push('black');
  if (/\b(detect|see|hit|attack|perceive)\b[^.]{0,25}\bCamo/i.test(d)) g.push('camo');
  for (const frase of d.split('.')) {
    if (/(all|any) Bloon types?/i.test(frase) && !/nearby Monkeys/i.test(frase)) g.push('lead', 'frozen', 'black', 'white', 'purple', 'lead_e_preto');
  }
  return [...new Set(g)];
}
const DECAMO = /strip(s|ping)? (off )?camo|removes? camo|lose their camouflage|disables? camo|strips camo|location of all nearby Camo/i;

// ---------- montagem ----------
const macacos = [];
const avisos = [];
for (const nome of TORRES) {
  IGNORAR = IGNORAR_TIPO[nome] || [];
  const cat = Object.keys(CATEGORIA).find((c) => CATEGORIA[c].includes(nome));
  const wt = (await paginaTorre(nome, 'wikitext')).conteudo;
  const html = (await paginaTorre(nome, 'text')).conteudo;
  const ibT = infobox(wt);
  const base = capacidadesDe(ibT, TIPO_BASE[nome]);
  const ups = upgradesDoWikitext(wt).slice(0, 15);
  const efeitosEn = efeitosRenderizados(html);
  const t = trad[nome];
  if (!t || t.up.length !== 15) throw new Error('Tradução incompleta: ' + nome);
  const pw = precosWiki[nome];
  if (!pw) throw new Error('Sem preço no wiki: ' + nome);
  const velho = antigo.macacos.find((m) => m.id === id(nome));

  const verifT = [];
  if (!t.pt_oficial) verifT.push('nome.pt');
  if (PRECO_DOC[nome] !== undefined && Number(PRECO_DOC[nome]) !== pw.base) {
    verifT.push('preco');
    avisos.push(`${nome}: preço base no wiki $${pw.base}, no docs/regras-base $${PRECO_DOC[nome]}`);
  }

  const caminhos = [];
  for (let c = 0; c < 3; c++) {
    let capAnterior = { ...base.cap };
    let statsAnterior = statsDe(ibT);
    const lista = [];
    for (let tier = 1; tier <= 5; tier++) {
      const k = c * 5 + tier - 1;
      const u = ups[k];
      let p = await pagina(u.link || u.name);
      if (p.erro) p = await pagina(`${u.name} (BTD6)`);
      const ib = p.erro ? {} : infobox(p.conteudo);
      const capU = capacidadesDe(ib);
      const st = statsDe(ib);
      const muda = {};
      for (const [chave, v] of Object.entries(st)) {
        if (v !== null && v !== statsAnterior[chave]) muda[chave] = v;
      }
      if (capU.tipos.length && capU.tipos.join() !== tiposDoCampo(ibT['damage type']).join()) muda.tipo_dano = capU.tipos;
      const ganha = [];
      const verifU = [];
      if (capU.temInfobox) {
        for (const kk of ['camo', ...CAPS, 'moab', 'lead_e_preto']) if (capU.cap[kk] && !capAnterior[kk]) ganha.push(kk);
        for (const kk of Object.keys(capAnterior)) capAnterior[kk] = capAnterior[kk] || capU.cap[kk];
      } else {
        verifU.push('ganha');
      }
      const doTexto = ganhosDoTexto(limparWiki(u.description));
      // texto oficial diz que o ataque passa a estourar Lead, e esse ataque já estoura Black
      if (doTexto.includes('lead') && (capU.cap.black || capAnterior.black)) doTexto.push('lead_e_preto');
      for (const kk of doTexto) {
        if (!capAnterior[kk]) { ganha.push(kk); capAnterior[kk] = true; }
      }
      if (DECAMO.test(limparWiki(u.description) || '')) ganha.push('remove_camo');
      ganha.push(...(APOIO[limparWiki(u.name)] || []));
      statsAnterior = { ...statsAnterior, ...Object.fromEntries(Object.entries(st).filter(([, v]) => v !== null)) };
      verifU.unshift('nome.pt');
      const habil = (limparWiki(ib.ability || '') || '').replace(/^N\/A.*$/i, '') || null;
      const preco = porDificuldade(pw.caminhos[c][tier - 1]);
      const velhoUp = velho?.caminhos?.[c]?.upgrades?.[tier - 1];
      lista.push({
        tier,
        nome: { en: limparWiki(u.name), pt: t.up[k][0] },
        preco,
        xp_desbloqueio: /default/i.test(u.unlock || '') ? 0 : Number(String(u.unlock || '').replace(/[^\d]/g, '')) || null,
        descricao_jogo: limparWiki(u.description) || null,
        efeito: velhoUp?.efeito && velhoUp.nome.en === limparWiki(u.name) ? velhoUp.efeito : t.up[k][1],
        efeito_wiki: efeitosEn[k] && !/^Self-explanatory$/i.test(efeitosEn[k]) ? efeitosEn[k] : null,
        muda,
        ganha,
        habilidade: habil,
        verificar: verifU.length > 0,
        verificar_campos: verifU,
      });
    }
    caminhos.push({ caminho: NOMES_CAMINHO[c], upgrades: lista });
  }

  macacos.push({
    id: id(nome),
    nome: { en: nome, pt: t.pt },
    categoria: cat,
    onde_coloca: ONDE[nome] || 'terra',
    preco: porDificuldade(pw.base),
    tipo_dano: TIPO_BASE[nome] || tiposDoCampo(ibT['damage type']),
    stats: statsDe(ibT),
    capacidades: base.cap,
    paragon: PARAGON[nome] || null,
    fontes: ['docs/regras-base.md', `https://bloons.fandom.com/wiki/${encodeURIComponent((nome + ' (BTD6)').replace(/ /g, '_'))}`, 'https://bloons.fandom.com/wiki/Module:PricesBTD6/data'],
    verificar: verifT.length > 0,
    verificar_campos: verifT,
    caminhos,
  });
}

// nome oficial em português, tamanho no chão, onde coloca e preço base: arquivos do jogo (scripts/dados-jogo.mjs)
for (const m of macacos) if (!aplicarTorre(m)) avisos.push(`${m.nome.en}: não está no BloonsTD6-mapas/dados-gerais.json`);

const saida = {
  _sobre: 'Macacos do Bloons TD 6. Pode editar à mão. Nome em português, tamanho no chão ("tamanho", em unidades do mapa), onde coloca e preço base: arquivos do jogo (BloonsTD6-mapas/dados-gerais.json). Preço dos upgrades no Medium: Module:PricesBTD6/data do Bloons Wiki; Easy/Hard/Impoppable = Medium × 0,85 / 1,08 / 1,2096 arredondado pro múltiplo de 5 mais próximo (empate vai pro par), regra do jogo. Stats e o que cada upgrade estoura vêm do quadro de cada upgrade no wiki (valores do upgrade sozinho, sem outros caminhos). "moab": true quer dizer que tem algum ataque que causa dano; não quer dizer que é forte contra MOAB.',
  versao_jogo: VERSAO,
  consultado_em: HOJE,
  precos_wiki_editados_em: mod.editado_em,
  macacos,
};
fs.writeFileSync('data/towers.json', JSON.stringify(saida, null, 2) + '\n');
const nUp = macacos.reduce((a, m) => a + m.caminhos.reduce((b, c) => b + c.upgrades.length, 0), 0);
console.log('Macacos:', macacos.length, '| upgrades:', nUp);
console.log('Avisos:\n - ' + avisos.join('\n - '));
