// Busca local das PERGUNTAS: entende perguntas comuns e responde só com os dados do site (sem IA).
// Também monta o "contexto" (pedaço dos dados) que vai pra IA quando a busca local não basta.
import type { Balao, Dificuldade, Heroi, Macaco, Mapa, PontoMK, Rodada, Upgrade } from '../tipos';
import { BALOES, HEROIS, MACACOS, MAPAS, MK, PROPRIEDADES, REGRAS_XP, RODADAS, RODADAS_ABR, balaoPorId } from '../dados';
import { CAPS_TODAS, capsDe, crosspathValido, exigenciasCompletas, fmtDinheiro, precoTotal, primeiroTierCom, quemDaConta, type Crosspath } from './torres';
import { INFO_CAP_NOMES } from './nomes';

export interface Tabela { cabecalho: string[]; linhas: string[][] }
export interface Bloco { titulo: string; paragrafos: string[]; tabela?: Tabela; fontes: string[] }
export interface RespostaLocal { blocos: Bloco[]; confianca: number; contextoIA: string; entendi: string[] }

/* ---------- texto ---------- */
export const normalizar = (s: string) =>
  ` ${s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
const tem = (q: string, termo: string) => q.includes(` ${termo} `) || q.includes(` ${termo}s `);
const algum = (q: string, termos: string[]) => termos.some((t) => tem(q, t));

const PALAVRAS_CAP: Record<string, string[]> = {
  camo: ['camo', 'camuflado', 'camuflada', 'camuflagem', 'camuflados', 'invisivel'],
  lead: ['chumbo', 'lead'],
  purple: ['roxo', 'purple'],
  black: ['preto', 'black'],
  white: ['branco', 'white'],
  frozen: ['congelado', 'frozen'],
  moab: ['moab', 'classe moab', 'dirigivel', 'dirigiveis'],
};
const VERBOS_CAP = ['detecta', 'detectar', 've', 'ver', 'enxerga', 'estoura', 'estourar', 'fura', 'furar', 'pega', 'acerta', 'consegue', 'mata', 'matar', 'quebra', 'pop', 'popa', 'dano', 'detection', 'detect'];
const PERGUNTA_QUEM = ['qual', 'quais', 'quem', 'que macaco', 'macaco', 'macacos', 'torre', 'torres', 'tier', 'which'];
const MATAR = ['como mato', 'como matar', 'como estouro', 'como estourar', 'como derroto', 'como passo', 'como lidar', 'como defendo', 'o que estoura', 'quem estoura', 'quem da conta', 'o que mata', 'quem mata', 'como vencer', 'how to beat', 'how do i pop', 'counter'];

/* ---------- apelidos das coisas do jogo ---------- */
interface Ente<T> { item: T; termos: string[] }
const SEM_SENTIDO = new Set(['macaco', 'monkey', 'de', 'do', 'da', 'the', 'super', 'atirador']);
function termosDe(nome: { en: string; pt: string }, extra: string[] = []): string[] {
  const t = new Set<string>([normalizar(nome.pt).trim(), normalizar(nome.en).trim(), ...extra]);
  for (const n of [nome.pt, nome.en]) {
    const palavras = normalizar(n).trim().split(' ').filter((p) => p.length >= 4 && !SEM_SENTIDO.has(p));
    if (palavras.length >= 1 && normalizar(n).trim().split(' ').length > 1) palavras.forEach((p) => t.add(p));
  }
  return [...t].filter(Boolean);
}
const APELIDOS_MACACO: Record<string, string[]> = {
  'dart-monkey': ['dart', 'dardo'], 'boomerang-monkey': ['boomerang', 'bumerangue', 'rang'], 'super-monkey': ['super macaco', 'super monkey', 'sup'],
  'monkey-village': ['vila', 'village', 'vilarejo'], 'banana-farm': ['fazenda', 'farm', 'bananeira', 'fazenda de bananas'], 'ninja-monkey': ['ninja'], 'sniper-monkey': ['sniper'],
  'wizard-monkey': ['wizard', 'mago'], 'heli-pilot': ['heli', 'helicoptero', 'piloto de helicoptero'], 'monkey-ace': ['ace', 'aviao', 'macaco aviador'], 'monkey-sub': ['sub', 'submarino', 'macaco submarino'],
  'monkey-buccaneer': ['buccaneer', 'pirata', 'barco', 'bucaneiro'], 'tack-shooter': ['tack', 'tachinha', 'atirador de tachinhas'], 'glue-gunner': ['glue', 'cola', 'atirador de cola'], 'ice-monkey': ['ice', 'gelo'],
  'bomb-shooter': ['bomb', 'bomba', 'canhao', 'canhao de bombas'], 'dartling-gunner': ['dartling', 'metralhadora', 'metralhadora de dardos'], 'mortar-monkey': ['mortar', 'morteiro'], 'engineer-monkey': ['engineer', 'engenheiro'],
  'spike-factory': ['spike', 'espinhos', 'fabrica de espinhos', 'usina'], 'beast-handler': ['beast', 'domador', 'treinador de feras'], alchemist: ['alquimista', 'alch'], druid: ['druida', 'druid'], mermonkey: ['sereio', 'macaco sereio', 'mermonkey'], skywarden: ['guardiao do ceu', 'skywarden'], bloonscrapper: ['aspira baloes', 'sucateiro', 'bloonscrapper'], desperado: ['desperado', 'pistoleiro'],
};
const MACACOS_T: Ente<Macaco>[] = MACACOS.map((m) => ({ item: m, termos: termosDe(m.nome, APELIDOS_MACACO[m.id]) }));
const HEROIS_T: Ente<Heroi>[] = HEROIS.map((h) => ({ item: h, termos: termosDe(h.nome) }));
const BALOES_T: Ente<Balao>[] = BALOES.map((b) => ({ item: b, termos: [...new Set([normalizar(b.nome.pt).trim(), normalizar(b.nome.en).trim(), ...(b.id === 'super-ceramic' ? ['super ceramica', 'superceramica'] : []), ...(b.id === 'rainbow' ? ['arco iris'] : [])])] }));
const MAPAS_T: Ente<Mapa>[] = MAPAS.map((m) => ({ item: m, termos: [...new Set([normalizar(m.nome.pt).trim(), normalizar(m.nome.en).trim()])].filter((t) => t.length >= 4) }));
const MK_T: Ente<PontoMK>[] = MK.map((p) => ({ item: p, termos: [...new Set([normalizar(p.nome.pt).trim(), normalizar(p.nome.en).trim()])].filter((t) => t.length >= 5) }));
interface UpgradeAchado { macaco: Macaco; caminho: number; u: Upgrade }
const UPGRADES_T: Ente<UpgradeAchado>[] = MACACOS.flatMap((m) => m.caminhos.flatMap((c, i) => c.upgrades.map((u) => ({
  item: { macaco: m, caminho: i, u }, termos: [...new Set([normalizar(u.nome.pt).trim(), normalizar(u.nome.en).trim()])].filter((t) => t.length >= 6),
}))));

function achar<T>(q: string, lista: Ente<T>[]): T[] {
  const achados: { item: T; tam: number }[] = [];
  for (const e of lista) {
    const t = e.termos.filter((x) => tem(q, x)).sort((a, b) => b.length - a.length)[0];
    if (t) achados.push({ item: e.item, tam: t.length });
  }
  return achados.sort((a, b) => b.tam - a.tam).map((a) => a.item);
}

/* ---------- respostas ---------- */
const CAMINHO = ['de cima', 'do meio', 'de baixo'];
const cpTexto = (i: number, tier: number) => { const c: Crosspath = [0, 0, 0]; c[i] = tier; return c.join('-'); };
const nomeComEn = (n: { pt: string; en: string }) => (n.pt === n.en ? n.pt : `${n.pt} (${n.en})`);
const FONTE_TORRES = 'data/towers.json (versão 58.2; Bloons Wiki)';

function respostaCapacidade(caps: string[], dif: Dificuldade): Bloco[] {
  return caps.map((cap) => {
    const nome = INFO_CAP_NOMES[cap] || cap;
    const linhas: { ordem: number; preco: number; linha: string[] }[] = [];
    const nascem: string[] = [];
    for (const m of MACACOS) {
      const p = primeiroTierCom(m, cap);
      if (!p) continue;
      if (p === 'base') { nascem.push(m.nome.pt); linhas.push({ ordem: 0, preco: m.preco[dif], linha: [m.nome.pt, 'Já nasce com isso (0-0-0)', '—', fmtDinheiro(m.preco[dif])] }); continue; }
      const cp: Crosspath = [0, 0, 0]; cp[p.caminho] = p.tier;
      const preco = precoTotal(m, cp, dif);
      linhas.push({ ordem: p.tier, preco, linha: [m.nome.pt, `Tier ${p.tier} do caminho ${CAMINHO[p.caminho]} (${cpTexto(p.caminho, p.tier)})`, p.nome, fmtDinheiro(preco)] });
    }
    linhas.sort((a, b) => a.ordem - b.ordem || a.preco - b.preco);
    const paragrafos = [
      nascem.length ? `Já nascem com ${nome}: ${nascem.join(', ')}.` : `Nenhum macaco nasce com ${nome}: todos precisam de upgrade.`,
      `Os outros ganham ${nome} a partir do tier mostrado na tabela (o mais barato primeiro, preços em ${NOME_DIF[dif]}, somando o macaco e os upgrades até lá).`,
    ];
    const apoio = cap === 'camo' ? 'apoio_camo' : cap === 'lead' ? 'apoio_lead' : null;
    if (apoio) {
      const ajudam = MACACOS.map((m) => ({ m, p: primeiroTierCom(m, apoio) })).filter((x) => x.p && x.p !== 'base') as { m: Macaco; p: { caminho: number; tier: number; nome: string } }[];
      if (ajudam.length) paragrafos.push(`Também dão ${nome} pros macacos em volta: ${ajudam.map((x) => `${x.m.nome.pt} ${cpTexto(x.p.caminho, x.p.tier)} (${x.p.nome})`).join('; ')}.`);
    }
    const herois = HEROIS.filter((h) => h.capacidades[cap as keyof Heroi['capacidades']] || h.niveis.some((n) => n.ganha.includes(cap)))
      .map((h) => (h.capacidades[cap as keyof Heroi['capacidades']] ? h.nome.pt : `${h.nome.pt} (nível ${h.niveis.find((n) => n.ganha.includes(cap))!.nivel})`));
    if (herois.length) paragrafos.push(`Heróis: ${herois.join(', ')}.`);
    return {
      titulo: `Quem ${cap === 'camo' ? 'detecta' : 'estoura'} ${nome}`,
      paragrafos,
      tabela: { cabecalho: ['Macaco', 'A partir de', 'Upgrade', 'Preço até lá'], linhas: linhas.map((l) => l.linha) },
      fontes: [FONTE_TORRES, 'data/heroes.json'],
    };
  });
}
const NOME_DIF: Record<Dificuldade, string> = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil', impoppable: 'Inestourável' };

function propsDaPergunta(q: string) {
  const p: string[] = [];
  if (algum(q, PALAVRAS_CAP.camo)) p.push('camo');
  if (algum(q, ['fortificado', 'fortified', 'fortificada'])) p.push('fortified');
  if (algum(q, ['regenerador', 'regrow', 'regenera'])) p.push('regrow');
  return p;
}
function descreverBalao(b: Balao, props: string[]): string[] {
  const vida = props.includes('fortified') && b.vida_fortified ? b.vida_fortified : b.vida;
  const filhos = b.filhos.map((f) => `${f.qtd} ${balaoPorId(f.id)?.nome.pt ?? f.id}${f.props?.length ? ' ' + f.props.map((x) => PROPRIEDADES.find((p) => p.id === x)?.nome.pt ?? x).join(' ') : ''}`).join(', ');
  const req = [...exigenciasCompletas(b, props)].concat(props.includes('camo') ? ['camo'] : []);
  return [
    `Vida: ${vida}${props.includes('fortified') ? ' (fortificado)' : ''}${b.rbe ? ` · RBE (vida total com os filhos): ${b.rbe.toLocaleString('pt-BR')}` : ''}.`,
    filhos ? `Quando estoura, solta: ${filhos}.` : 'Não solta filhos.',
    b.imunidades.length ? `Imune a: ${b.imunidades.join(', ')}.` : '',
    req.length ? `Pra estourar ele e todos os filhos você precisa de: ${[...new Set(req)].map((r) => INFO_CAP_NOMES[r] || r).join(', ')}.` : 'Qualquer macaco que ataca estoura.',
    b.detalhe,
  ].filter(Boolean);
}
function respostaBalao(b: Balao, props: string[], dif: Dificuldade, comoMatar: boolean): Bloco {
  const sol = quemDaConta(b, dif, props).slice(0, comoMatar ? 10 : 5);
  const nome = [b.nome.pt, ...props.map((x) => PROPRIEDADES.find((p) => p.id === x)?.nome.pt ?? x)].join(' ');
  return {
    titulo: comoMatar ? `Como estourar ${nome}` : `🎈 ${nome}`,
    paragrafos: [
      ...descreverBalao(b, props),
      sol.length ? `Os ${sol.length} jeitos mais baratos de UM macaco sozinho dar conta (detecta e estoura tudo, preços em ${NOME_DIF[dif]}):` : 'Nenhum macaco sozinho dá conta: combine macacos (ex.: um que detecta Camo e outro que estoura o resto).',
      'Isso diz só QUEM consegue. Pra ter força suficiente normalmente precisa de mais de um macaco e upgrades maiores.',
    ],
    tabela: sol.length ? { cabecalho: ['Macaco', 'Montagem', 'Preço'], linhas: sol.map((s) => [s.macaco.nome.pt, s.crosspath.join('-'), fmtDinheiro(s.preco)]) } : undefined,
    fontes: ['data/bloons.json', FONTE_TORRES],
  };
}

function respostaMacaco(m: Macaco, q: string, dif: Dificuldade): Bloco {
  const cpM = q.match(/ ([0-5])-([0-5])-([0-5]) /);
  const capsBase = CAPS_TODAS.filter((k) => m.capacidades[k]).map((k) => INFO_CAP_NOMES[k]);
  const paragrafos = [
    `${m.nome.pt} (${m.nome.en}) · categoria ${m.categoria} · coloca ${m.onde_coloca === 'agua' ? 'na água' : m.onde_coloca === 'ambos' ? 'na terra ou na água' : 'na terra'}.`,
    `Preço base: Fácil ${fmtDinheiro(m.preco.easy)} · Médio ${fmtDinheiro(m.preco.medium)} · Difícil ${fmtDinheiro(m.preco.hard)} · Inestourável ${fmtDinheiro(m.preco.impoppable)}.`,
    `Sem upgrade estoura: ${capsBase.join(', ') || 'só balões comuns'}${m.capacidades.camo ? '' : ' (não vê Camo)'}.`,
  ];
  if (cpM) {
    const cp = [Number(cpM[1]), Number(cpM[2]), Number(cpM[3])] as Crosspath;
    if (!crosspathValido(cp)) paragrafos.push(`${cp.join('-')} não existe no jogo: só dá pra usar 2 caminhos e só um deles passa do tier 2.`);
    else {
      const c = capsDe(m, cp);
      paragrafos.push(`Montagem ${cp.join('-')}: custa ${fmtDinheiro(precoTotal(m, cp, dif))} no ${NOME_DIF[dif]} (macaco + upgrades). Estoura/detecta: ${[...c.proprias].map((k) => INFO_CAP_NOMES[k] || k).join(', ') || 'só balões comuns'}${c.apoio.size ? `. Ajuda os vizinhos com: ${[...c.apoio].map((k) => INFO_CAP_NOMES[k] || k).join(', ')}` : ''}.`);
    }
  }
  return {
    titulo: `🐵 ${m.nome.pt}`,
    paragrafos,
    tabela: {
      cabecalho: ['Tier', 'Caminho de cima', 'Caminho do meio', 'Caminho de baixo'],
      linhas: [0, 1, 2, 3, 4].map((t) => [String(t + 1), ...m.caminhos.map((c) => `${c.upgrades[t].nome.pt} · ${fmtDinheiro(c.upgrades[t].preco[dif])}${c.upgrades[t].ganha.length ? ' · ganha ' + c.upgrades[t].ganha.map((g) => INFO_CAP_NOMES[g] || g).join(', ') : ''}`)]),
    },
    fontes: [FONTE_TORRES],
  };
}

function respostaUpgrade(a: UpgradeAchado, dif: Dificuldade): Bloco {
  const { macaco: m, caminho, u } = a;
  const cp: Crosspath = [0, 0, 0]; cp[caminho] = u.tier;
  return {
    titulo: `⬆ ${nomeComEn(u.nome)}`,
    paragrafos: [
      `Upgrade do ${m.nome.pt}: tier ${u.tier} do caminho ${CAMINHO[caminho]} (${cp.join('-')}).`,
      `Preço só do upgrade: Fácil ${fmtDinheiro(u.preco.easy)} · Médio ${fmtDinheiro(u.preco.medium)} · Difícil ${fmtDinheiro(u.preco.hard)} · Inestourável ${fmtDinheiro(u.preco.impoppable)}. Macaco + caminho até aqui no ${NOME_DIF[dif]}: ${fmtDinheiro(precoTotal(m, cp, dif))}.`,
      `O que faz: ${u.efeito}`,
      u.ganha.length ? `Passa a ter: ${u.ganha.map((g) => INFO_CAP_NOMES[g] || g).join(', ')}.` : '',
      u.habilidade ? `Habilidade: ${u.habilidade}.` : '',
    ].filter(Boolean),
    fontes: [FONTE_TORRES],
  };
}

function respostaHeroi(h: Heroi, dif: Dificuldade): Bloco {
  return {
    titulo: `⭐ ${h.nome.pt}`,
    paragrafos: [
      `${h.estilo}. Preço: ${fmtDinheiro(h.preco[dif])} no ${NOME_DIF[dif]}.`,
      `Estoura/detecta no nível 1: ${CAPS_TODAS.filter((k) => h.capacidades[k]).map((k) => INFO_CAP_NOMES[k]).join(', ') || 'só balões comuns'}.`,
      `Habilidades: ${h.habilidades.map((x) => `${x.nome}${x.nivel ? ` (nível ${x.nivel})` : ''}`).join(', ')}.`,
    ],
    tabela: { cabecalho: ['Nível', 'O que ganha'], linhas: h.niveis.map((n) => [String(n.nivel), n.efeito]) },
    fontes: ['data/heroes.json'],
  };
}

function respostaRodada(r: Rodada, abr = false): Bloco {
  return {
    titulo: `🎈 Rodada ${r.rodada}${abr ? ' do ABR (Rodadas Alternativas)' : ''}`,
    paragrafos: [
      `Balões: ${r.texto}.`,
      `RBE (vida total): ${r.rbe?.toLocaleString('pt-BR') ?? '—'} · Dinheiro da rodada (estouros + bônus): ${fmtDinheiro(r.dinheiro_total)} · XP: ${r.xp.toLocaleString('pt-BR')}.`,
      r.ameacas.length ? `Precisa dar conta de: ${r.ameacas.join(', ')}.` : 'Sem ameaças especiais.',
      r.nota || '',
    ].filter(Boolean),
    fontes: [abr ? 'data/rounds-abr.json (arquivos do jogo, Rodadas Alternativas)' : 'data/rounds.json (arquivos do jogo, rodadas normais)'],
  };
}

function respostaMapa(m: Mapa): Bloco {
  const dif = { Beginner: 'Iniciante', Intermediate: 'Intermediário', Advanced: 'Avançado', Expert: 'Expert' }[m.dificuldade];
  return {
    titulo: `🗺 ${nomeComEn(m.nome)}`,
    paragrafos: [
      `Dificuldade: ${dif} (bônus de XP ${m.bonus_xp.toLocaleString('pt-BR')}×).`,
      `Água: ${m.agua === null ? '—' : m.agua ? 'sim' : 'não'}${m.agua_nota ? ` (${m.agua_nota})` : ''} · Entradas: ${m.entradas ?? '—'} · Saídas: ${m.saidas ?? '—'}${m.comprimento_rbs ? ` · um vermelho leva ${m.comprimento_rbs.toLocaleString('pt-BR')} s pra atravessar no Médio (wiki)` : ''}.`,
      m.mecanica ? `Mecânica: ${m.mecanica}` : '',
    ].filter(Boolean),
    fontes: ['data/maps.json'],
  };
}

function respostaMK(p: PontoMK): Bloco {
  return {
    titulo: `🧠 ${p.nome.pt}${p.nome.pt !== p.nome.en ? ` (${p.nome.en})` : ''}`,
    paragrafos: [
      `Conhecimento Símio da árvore ${({ Primary: 'Primários', Military: 'Militares', Magic: 'Mágicos', Support: 'Suporte', Heroes: 'Heróis', Powers: 'Poderes' } as Record<string, string>)[p.arvore] ?? p.arvore}${p.adicionado_em ? ` (novo no ${p.adicionado_em})` : ''}.`,
      `O que faz: ${p.efeito}`,
      p.requisitos.length ? `Precisa antes: ${p.requisitos.map((r) => MK.find((x) => x.id === r)?.nome.pt ?? r).join(', ')}.` : '',
      p.pontos_na_arvore ? `Precisa de ${p.pontos_na_arvore} pontos gastos nessa árvore.` : '',
      p.custo_mm ? `Custa ${p.custo_mm.toLocaleString('pt-BR')} de Monkey Money.` : '',
    ].filter(Boolean),
    fontes: ['data/knowledge.json (arquivos do jogo)'],
  };
}

function respostaXP(): Bloco {
  const soma = (a: number, b: number) => RODADAS.filter((r) => r.rodada >= a && r.rodada <= b).reduce((s, r) => s + r.xp, 0);
  const modos: [string, number, number][] = [['Fácil (1–40)', 1, 40], ['Médio (1–60)', 1, 60], ['Difícil (3–80)', 3, 80], ['Inestourável (Impoppable) / CHIMPS (6–100)', 6, 100]];
  const b = REGRAS_XP.bonus_mapa;
  return {
    titulo: '⭐ XP de conta',
    paragrafos: [
      'O XP de conta vem das rodadas vencidas, vezes o bônus da dificuldade do mapa (Iniciante 1×, Intermediário 1,1×, Avançado 1,2×, Expert 1,3×). O que dá mais XP: mapa Expert em Inestourável (Impoppable) ou CHIMPS.',
      'A tela Mapas tem o guia completo de XP.',
    ],
    tabela: {
      cabecalho: ['Modo', 'Iniciante', 'Intermediário', 'Avançado', 'Expert'],
      linhas: modos.map(([n, a, z]) => [n, ...(['Beginner', 'Intermediate', 'Advanced', 'Expert'] as const).map((d) => Math.round(soma(a, z) * b[d]).toLocaleString('pt-BR'))]),
    },
    fontes: ['data/rounds.json (regras_xp)'],
  };
}

/* ---------- contexto pra IA ---------- */
const resumoMacaco = (m: Macaco) => ({
  id: m.id, nome: m.nome, categoria: m.categoria, onde_coloca: m.onde_coloca, preco: m.preco, tipo_dano: m.tipo_dano, stats: m.stats, capacidades: m.capacidades,
  caminhos: m.caminhos.map((c) => c.upgrades.map((u) => ({ tier: u.tier, nome: u.nome, preco: u.preco, efeito: u.efeito, ganha: u.ganha, habilidade: u.habilidade }))),
});
function montarContexto(achados: { macacos: Macaco[]; herois: Heroi[]; baloes: Balao[]; mapas: Mapa[]; rodadas: Rodada[]; mk: PontoMK[]; upgrades: UpgradeAchado[] }, blocos: Bloco[]): string {
  const partes: string[] = [];
  const add = (titulo: string, dado: unknown) => partes.push(`## ${titulo}\n${JSON.stringify(dado)}`);
  if (blocos.length) partes.push('## O que a busca do site já achou\n' + blocos.map((b) => `${b.titulo}\n${b.paragrafos.join('\n')}${b.tabela ? '\n' + [b.tabela.cabecalho, ...b.tabela.linhas].map((l) => l.join(' | ')).join('\n') : ''}`).join('\n\n'));
  const macacos = [...new Set([...achados.macacos, ...achados.upgrades.map((u) => u.macaco)])].slice(0, 4);
  macacos.forEach((m) => add(`Macaco ${m.nome.pt}`, resumoMacaco(m)));
  achados.herois.slice(0, 3).forEach((h) => add(`Herói ${h.nome.pt}`, { nome: h.nome, estilo: h.estilo, preco: h.preco, capacidades: h.capacidades, stats: h.stats, niveis: h.niveis.map((n) => ({ nivel: n.nivel, efeito: n.efeito })), habilidades: h.habilidades }));
  achados.mapas.slice(0, 3).forEach((m) => add(`Mapa ${m.nome.pt}`, { nome: m.nome, dificuldade: m.dificuldade, agua: m.agua, agua_nota: m.agua_nota, entradas: m.entradas, saidas: m.saidas, comprimento_rbs: m.comprimento_rbs, mecanica: m.mecanica, detalhes: m.detalhes_wiki }));
  achados.rodadas.slice(0, 5).forEach((r) => add(`Rodada ${r.rodada}`, { texto: r.texto, rbe: r.rbe, dinheiro_total: r.dinheiro_total, xp: r.xp, ameacas: r.ameacas }));
  achados.mk.slice(0, 5).forEach((p) => add(`Conhecimento Símio ${p.nome.en}`, { arvore: p.arvore, efeito: p.efeito, efeito_wiki: p.efeito_wiki, requisitos: p.requisitos, custo_mm: p.custo_mm }));
  // sempre: balões (pequeno) e um índice dos macacos e heróis
  add('Balões', BALOES.map((b) => ({ id: b.id, nome: b.nome, vida: b.vida, vida_fortified: b.vida_fortified, rbe: b.rbe, filhos: b.filhos, imunidades: b.imunidades, exige: b.exige })));
  add('Todos os macacos (resumo)', MACACOS.map((m) => ({ nome: m.nome, categoria: m.categoria, preco_medio: m.preco.medium, capacidades_base: CAPS_TODAS.filter((k) => m.capacidades[k]), upgrades: m.caminhos.map((c) => c.upgrades.map((u) => u.nome.en + (u.ganha.length ? ` [${u.ganha.join(',')}]` : '')).join(' > ')) })));
  add('Heróis (resumo)', HEROIS.map((h) => ({ nome: h.nome, estilo: h.estilo, preco_medio: h.preco.medium })));
  return partes.join('\n\n').slice(0, 90000);
}

/* ---------- entrada ---------- */
export function buscarLocal(pergunta: string, dif: Dificuldade): RespostaLocal {
  const q = normalizar(pergunta);
  const baloes = achar(q, BALOES_T).filter((b) => !(b.id === 'moab' && /classe moab/.test(q)));
  const upgrades = achar(q, UPGRADES_T);
  const macacos = achar(q, MACACOS_T);
  const herois = achar(q, HEROIS_T);
  const mapas = achar(q, MAPAS_T);
  const mk = achar(q, MK_T);
  // "rodada 30 abr" / "abr 30" / "rodadas alternativas": responde com a lista do ABR
  const abr = algum(q, ['abr', 'alternativa', 'alternativas', 'alternate']);
  const rodadas = [...q.matchAll(/ (?:rodada|round|r|abr) ?(\d{1,3}) /g)].map((m) => (abr ? RODADAS_ABR : RODADAS).find((r) => r.rodada === Number(m[1]))).filter((r): r is Rodada => !!r);
  const caps = Object.entries(PALAVRAS_CAP).filter(([, ps]) => algum(q, ps)).map(([c]) => c);
  const comoMatar = MATAR.some((m) => q.includes(` ${m} `) || q.includes(` ${m}`));
  const blocos: Bloco[] = [];
  const entendi: string[] = [];
  let confianca = 0;

  // "como mato um DDT?" -> balão
  const balaoAlvo = baloes.find((b) => b.id !== 'moab' || !caps.includes('moab') || comoMatar) ?? null;
  const balaoDeCap = !!balaoAlvo && caps.includes(balaoAlvo.id);
  if (comoMatar && balaoAlvo && !(balaoDeCap && caps.length && algum(q, ['macaco', 'macacos', 'tier', 'qual', 'quais', 'quem']) && !algum(q, ['mato', 'matar']))) {
    blocos.push(respostaBalao(balaoAlvo, propsDaPergunta(q), dif, true));
    entendi.push(`como estourar ${balaoAlvo.nome.pt}`);
    confianca = 1;
  }
  // "qual macaco detecta camuflado e a partir de qual tier?" -> capacidade
  const perguntaCap = caps.length > 0 && (algum(q, VERBOS_CAP) || algum(q, PERGUNTA_QUEM)) && (!comoMatar || balaoDeCap) && macacos.length === 0 && upgrades.length === 0;
  if (perguntaCap) {
    const lista = caps;
    blocos.push(...respostaCapacidade(lista, dif));
    entendi.push(`quem ${lista.map((c) => INFO_CAP_NOMES[c]).join(' e ')}`);
    confianca = Math.max(confianca, 1);
  }
  for (const u of upgrades.slice(0, 2)) { blocos.push(respostaUpgrade(u, dif)); entendi.push(`upgrade ${u.u.nome.pt}`); confianca = Math.max(confianca, 0.8); }
  for (const m of macacos.filter((m) => !upgrades.some((u) => u.macaco === m)).slice(0, 2)) { blocos.push(respostaMacaco(m, q, dif)); entendi.push(m.nome.pt); confianca = Math.max(confianca, 0.75); }
  for (const h of herois.slice(0, 2)) { blocos.push(respostaHeroi(h, dif)); entendi.push(h.nome.pt); confianca = Math.max(confianca, 0.75); }
  if (!comoMatar && !perguntaCap) for (const b of baloes.slice(0, 2)) { blocos.push(respostaBalao(b, propsDaPergunta(q), dif, false)); entendi.push(b.nome.pt); confianca = Math.max(confianca, 0.75); }
  for (const r of rodadas.slice(0, 3)) { blocos.push(respostaRodada(r, abr)); entendi.push(`rodada ${r.rodada}${abr ? ' do ABR' : ''}`); confianca = Math.max(confianca, 1); }
  for (const m of mapas.slice(0, 2)) { blocos.push(respostaMapa(m)); entendi.push(m.nome.pt); confianca = Math.max(confianca, 0.75); }
  for (const p of mk.slice(0, 2)) { blocos.push(respostaMK(p)); entendi.push(p.nome.pt); confianca = Math.max(confianca, 0.75); }
  if (algum(q, ['xp', 'experiencia', 'nivel da conta', 'upar conta']) && !herois.length) { blocos.push(respostaXP()); entendi.push('XP de conta'); confianca = Math.max(confianca, 0.7); }

  // pergunta de opinião/estratégia ("qual o melhor...", "por que...") com só um nome achado: a IA ajuda mais
  if (algum(q, ['melhor', 'melhores', 'pior', 'por que', 'porque', 'vale a pena', 'compensa', 'dica', 'dicas', 'estrategia', 'devo', 'bom', 'boa', 'forte', 'fraco', 'fraca', 'como funciona', 'explica'])) confianca = Math.min(confianca, 0.45);

  return { blocos: blocos.slice(0, 4), confianca, entendi, contextoIA: montarContexto({ macacos, herois, baloes, mapas, rodadas, mk, upgrades }, blocos) };
}
