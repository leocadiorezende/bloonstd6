// Divide uma estratégia em fases (começo, chega o Camo, chega o MOAB...) e explica cada passo:
// quando tem dinheiro, o que comprar primeiro, onde colocar e por quê.
import { heroiPorId, macacoPorId } from '../dados';
import { CAPS, capsDe, fmtDinheiro, type Crosspath } from './torres';
import type { Acao, Desafio, Estrategia, RodadaSim } from './simulador';

/** Ameaças que abrem uma fase nova (na ordem em que costumam chegar). */
const MARCOS: Record<string, string> = {
  camo: 'Camo (camuflado)', lead: 'Chumbo', purple: 'Roxo', regrow: 'balão que se regenera', fortified: 'Fortificado',
  ceramic: 'Cerâmica', moab: 'MOAB', bfb: 'BFB', zomg: 'ZOMG', ddt: 'DDT', bad: 'BAD', super_ceramic: 'Supercerâmica',
};
/** Nome da ameaça que abre fase (null = não abre). "chefe_2" = tier 2 do chefão. */
export const nomeMarco = (a: string): string | null => MARCOS[a] ?? (/^chefe_\d$/.test(a) ? `Chefão tier ${a.slice(6)}` : null);
const MAX_RODADAS_FASE = 20;
const JUNTAR_SE_MENOS_DE = 4; // ameaças que chegam com menos de 4 rodadas de diferença ficam na mesma fase

export interface PassoFase {
  acao: Acao;
  texto: string; // o que fazer
  onde: string | null; // por que nesse lugar (só ao colocar)
  porque: string;
  faz: string | null; // o que o macaco ou o upgrade faz no jogo (e o que passa a pegar)
}
export interface Fase {
  n: number;
  de: number;
  ate: number;
  titulo: string;
  novas: { ameaca: string; rodada: number }[];
  dinheiroInicio: number;
  ganha: number;
  gasta: number;
  passos: PassoFase[];
  vermelhas: RodadaSim[];
  amarelas: RodadaSim[];
  dica: string | null;
}

const nomeDe = (a: Acao) => (a.tipo === 'heroi' ? heroiPorId(a.id)?.nome.pt : macacoPorId(a.id)?.nome.pt) ?? a.id;

function ondeColocar(a: Acao): string | null {
  if (a.tipo === 'upgrade') return null;
  if (a.tipo === 'paragon') return 'Toque em qualquer um dos tier 5 e aperte o botão do Paragon: ele fica no lugar daquele macaco.';
  if (a.tipo === 'remover') return `Toque no obstáculo ${a.posicao} e pague a remoção. O lugar que ele libera é usado pelo próximo macaco.`;
  const t = a.tipo === 'heroi' ? heroiPorId(a.id) : macacoPorId(a.id);
  if (!a.celula) return `${a.posicao}.`;
  if (a.id === 'banana-farm') return 'Longe da pista: a fazenda não ataca, então deixa os lugares bons pros macacos que atacam. Colete as bananas antes de elas sumirem.';
  const alc = t?.stats.alcance;
  if (alc === 'infinito') return `Ele alcança o mapa todo: fica longe da pista, deixando os lugares bons pros outros macacos.`;
  const agua = t?.onde_coloca === 'agua' || /água/.test(a.posicao);
  return `${agua ? 'Na água, no' : 'No'} lugar livre onde o alcance dele${typeof alc === 'number' ? ` (${alc})` : ''} pega o maior pedaço da pista, sem encostar em outro macaco.`;
}

const NOME_CAP: Record<string, string> = { camo: 'Camo', lead: 'Chumbo', purple: 'Roxo', black: 'Preto', white: 'Branco', frozen: 'Congelado', moab: 'MOAB' };
const listaCaps = (xs: string[]) => xs.map((k) => NOME_CAP[k]).join(', ');

/** O que faz: texto do jogo (macaco novo) ou do upgrade comprado, e o que ele passa a pegar ou ainda não pega. */
function oQueFaz(a: Acao): string | null {
  if (a.tipo !== 'colocar' && a.tipo !== 'upgrade') return null;
  const m = macacoPorId(a.id);
  if (!m) return null;
  if (a.tipo === 'colocar') {
    const base = (m as typeof m & { descricao_jogo_pt?: string | null }).descricao_jogo_pt;
    const tem = capsDe(m, [0, 0, 0]).proprias;
    const falta = CAPS.filter((k) => !tem.has(k));
    const txt = [base, falta.length ? `Sem upgrade, não pega: ${listaCaps(falta)}.` : 'Pega todo tipo de balão.'].filter(Boolean).join(' ');
    return txt || null;
  }
  if (a.caminho == null || !a.tier || !a.cpDepois) return null;
  const u = m.caminhos[a.caminho]?.upgrades[a.tier - 1];
  if (!u) return null;
  const antes = [...a.cpDepois] as Crosspath;
  antes[a.caminho] = a.tier - 1;
  const tinha = capsDe(m, antes).proprias;
  const agora = capsDe(m, a.cpDepois).proprias;
  const novas = CAPS.filter((k) => agora.has(k) && !tinha.has(k));
  const efeito = u.efeito || u.descricao_jogo_pt || '';
  const txt = [efeito, novas.length ? `Passa a pegar: ${listaCaps(novas)}.` : ''].filter(Boolean).join(' ');
  return txt ? `${u.nome.pt}: ${txt}` : null;
}

function textoAcao(a: Acao): string {
  const nome = nomeDe(a);
  if (a.tipo === 'remover') return `Remova o obstáculo ${a.posicao} (${fmtDinheiro(a.preco)})`;
  if (a.tipo === 'paragon') return `Compre o Paragon ${a.nomeUpgrade} (grau ${a.tier}, ${fmtDinheiro(a.preco)}): junta todos os ${nome} num só, o #${a.torre}`;
  if (a.tipo === 'colocar') return `Coloque ${nome} #${a.torre} em ${a.posicao}${a.preco ? ` (${fmtDinheiro(a.preco)})` : ' (grátis)'}`;
  if (a.tipo === 'heroi') return `Coloque o herói ${nome} em ${a.posicao} (${fmtDinheiro(a.preco)})`;
  return `Compre ${a.nomeUpgrade} no ${nome} #${a.torre}: fica ${a.cpDepois!.join('-')} (${fmtDinheiro(a.preco)})`;
}

export function dividirEmFases(e: Estrategia, d: Desafio): Fase[] {
  const rs = e.rodadas;
  if (!rs.length) return [];
  // 1) onde começa cada fase: no começo e quando chega uma ameaça nova
  const vistos = new Set(rs[0].ameacas);
  const cortes: { rodada: number; novas: { ameaca: string; rodada: number }[] }[] = [
    { rodada: rs[0].rodada, novas: rs[0].ameacas.filter((a) => nomeMarco(a)).map((a) => ({ ameaca: a, rodada: rs[0].rodada })) },
  ];
  for (const r of rs.slice(1)) {
    const novas = r.ameacas.filter((a) => nomeMarco(a) && !vistos.has(a));
    r.ameacas.forEach((a) => vistos.add(a));
    if (!novas.length) continue;
    const ult = cortes[cortes.length - 1];
    const itens = novas.map((a) => ({ ameaca: a, rodada: r.rodada }));
    if (r.rodada - ult.rodada < JUNTAR_SE_MENOS_DE && cortes.length > 1) ult.novas.push(...itens);
    else cortes.push({ rodada: r.rodada, novas: itens });
  }
  // fase muito comprida: quebra de 20 em 20 rodadas
  const inicios: { rodada: number; novas: { ameaca: string; rodada: number }[]; continua: boolean }[] = [];
  cortes.forEach((c, i) => {
    const fim = i + 1 < cortes.length ? cortes[i + 1].rodada - 1 : d.rodada_final;
    inicios.push({ ...c, continua: false });
    for (let r = c.rodada + MAX_RODADAS_FASE; r <= fim; r += MAX_RODADAS_FASE) inicios.push({ rodada: r, novas: [], continua: true });
  });

  // 2) cada fase: dinheiro, compras explicadas e como ficaram as rodadas
  const fases: Fase[] = inicios.map((c, i) => {
    const de = c.rodada;
    const ate = i + 1 < inicios.length ? inicios[i + 1].rodada - 1 : d.rodada_final;
    const linhas = rs.filter((r) => r.rodada >= de && r.rodada <= ate);
    const acoes = e.acoes.filter((a) => a.rodada >= de && a.rodada <= ate);
    const nomes = c.novas.map((x) => nomeMarco(x.ameaca));
    const titulo = i === 0 ? 'Começo' : c.continua ? 'Mais força' : `Chega${nomes.length > 1 ? 'm' : ''}: ${nomes.join(', ')}`;
    return {
      n: i + 1, de, ate, titulo, novas: i === 0 ? [] : c.novas,
      dinheiroInicio: linhas[0]?.dinheiroInicio ?? 0,
      ganha: linhas.reduce((s, r) => s + r.renda, 0),
      gasta: linhas.reduce((s, r) => s + r.gasto, 0),
      passos: acoes.map((a) => ({ acao: a, texto: textoAcao(a), onde: ondeColocar(a), porque: a.motivo, faz: oQueFaz(a) })),
      vermelhas: linhas.filter((r) => r.status === 'vermelho'),
      amarelas: linhas.filter((r) => r.status === 'amarelo'),
      dica: null,
    };
  });
  // 3) dica de dinheiro: fase sem compra = juntar pro que vem
  fases.forEach((f, i) => {
    const prox = fases.slice(i + 1).find((x) => x.passos.length);
    if (!f.passos.length) {
      f.dica = prox
        ? `Nada pra comprar: deixe o dinheiro juntar. Na fase ${prox.n} (rodada ${prox.passos[0].acao.rodada}) a primeira compra custa ${fmtDinheiro(prox.passos[0].acao.preco)}.`
        : 'Nada pra comprar: a defesa já dá conta até o fim.';
    } else if (f.passos.some((p) => p.acao.semFolga)) {
      f.dica = 'Aqui o dinheiro fica apertado (menos de 15% de reserva): compre na ordem e não gaste com outra coisa.';
    }
  });
  return fases;
}

/** Como o site escolhe o que comprar (texto fixo, mostrado em cima do passo a passo). */
export const COMO_ESCOLHE = [
  'Primeiro, cobertura: antes de cada rodada o site vê se alguém detecta e estoura todos os balões que vêm (Camo, Chumbo, Roxo, MOAB...). Se falta alguma coisa, compra o jeito mais barato de resolver.',
  'Depois, força: se a defesa não aguenta pelo menos 1,5× a vida da rodada, compra o upgrade ou o macaco que dá mais força pelo preço. Upgrade ganha de macaco novo quando rendem parecido (fica mais simples).',
  'Dinheiro: guarda 15% do que tem no começo de cada rodada, a não ser que falte algo já naquela rodada.',
  'Lugar: cada macaco vai no lugar livre (terra ou água, igual no jogo) onde o alcance dele pega mais pista.',
];
