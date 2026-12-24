// Ler os prints da tela "Regras do Desafio" com a IA (visão) e montar o desafio sozinho.
// Usa a chave que o dono colou em "Configurar IA" (fica só no navegador dele). O dono confere antes de gerar.
import { HEROIS, MACACOS, MAPAS } from '../dados';
import { MODELO_PADRAO, MODELOS_IA, URL_API, lerResposta } from '../../server/ia.js';
// mesmas chaves do "Configurar IA" (src/logica/ia.ts); lidas aqui direto pra este arquivo não depender da tela
const chaveSalva = () => localStorage.getItem('btd6:ia-chave') || '';
const modeloSalvo = () => localStorage.getItem('btd6:ia-modelo') || MODELO_PADRAO;
import { MODOS, desafioPadrao, desafioParaModo, type Desafio, type Pontuacao } from './simulador';
import { donoTemDinheiroDobrado } from './preferencias';
import type { Crosspath } from './torres';

export interface ImagemPrint { nome: string; base64: string; tipo: 'image/jpeg' | 'image/png' }

/** Diminui o print (lado maior 1568 px, JPEG) pra mandar rápido e gastar menos. */
export function prepararImagem(arquivo: File): Promise<ImagemPrint> {
  return new Promise((ok, erro) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
      const k = Math.min(1, 1568 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok({ nome: arquivo.name, tipo: 'image/jpeg', base64: c.toDataURL('image/jpeg', 0.85).split(',')[1] });
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Não consegui abrir a imagem ' + arquivo.name)); };
    img.src = url;
  });
}

/** O que a IA devolve (JSON). null = não aparece no print / valor padrão. */
export interface LeituraPrint {
  tipo?: 'dia' | 'territorio' | 'chefe' | 'modo';
  /** Modo do título (ex.: "Difícil - Esvaziamento" = deflation); null = Padrão. */
  modo_base?: string | null;
  mapa?: string | null;
  dificuldade?: 'easy' | 'medium' | 'hard' | 'impoppable' | null;
  max_macacos?: number | null;
  dinheiro_inicial?: number | null;
  vidas?: number | null;
  rodada_inicial?: number | null;
  rodada_final?: number | null;
  macacos?: 'todos' | { id: string; tier_max?: number[]; limite?: number | null }[];
  herois?: 'todos' | 'nenhum' | string[];
  modificadores?: Partial<Record<'velocidade_baloes_pct' | 'velocidade_moab_pct' | 'regeneracao_pct' | 'recarga_habilidade_pct' | 'vida_baloes_pct' | 'vida_ceramica_pct' | 'vida_moab_pct', number | null>> & { custo_remover_pct?: number | null | 'desabilitado' };
  regras?: Partial<Record<'conhecimento_simio' | 'poderes' | 'vender' | 'continuar' | 'dinheiro_dobrado' | 'via_rapida' | 'recompensa_100' | 'nenhuma_vida_perdida' | 'todos_camo' | 'todos_regen', boolean>> & { limite_excelencia?: number | null };
  pontuacao?: Pontuacao;
  recorde?: number | null;
  reliquias?: string;
  duvidas?: string[];
}

const SISTEMA = `Você lê prints do jogo Bloons TD 6 (em português do Brasil) e devolve as regras do desafio em JSON. Responda SÓ com o JSON, sem texto antes ou depois.
Telas que podem vir: "Regras do Desafio" (Desafio do Dia, Território Contestado, Evento de Chefão, desafio de amigo), a tela do evento, o mapa de hexágonos do Território Contestado.
Como ler a tela "Regras do Desafio":
- "Macacos disponíveis": cada card é um macaco. O número vermelho embaixo (ex.: 5-5-1) é o upgrade máximo de cada caminho (cima-meio-baixo). A bolinha azul com número no canto é quantos daquele macaco pode colocar (sem bolinha = sem limite). Card sem número embaixo = sem limite de upgrade (5-5-5). Card amarelo com vários heróis = qualquer herói. Card amarelo de um herói só = só aquele herói. A lista pode vir cortada em vários prints: junte tudo, sem repetir.
- Cores dos cards: azul = Primário, verde = Militar, roxo = Mágico, laranja = Suporte, amarelo = herói.
- Quadros: "Máximo de macacos", "Dinheiro inicial" (765.000 = 765000), "Vidas iniciais" (PADRÃO = null), "Rodada inicial", "Rodada final".
- "Modificadores": porcentagens (76% = 76; 1.500% = 1500; 2.000% = 2000). "Custo de remover: DESABILITADA" = "desabilitado".
- "Regras": ícone cortado de vermelho = desabilitado (false). "Conhecimento Símio desabilitado" = conhecimento_simio false. "Poderes desabilitados", "Venda desabilitada", "Sem continuações" (continuar false), "Dinheiro dobrado desabilitado" (dinheiro_dobrado false), "Via rápida desabilitada" (via_rapida false), "Sem recompensa na rodada 100" (recompensa_100 false). "Nenhuma vida perdida", "Todos são camuflados", "Todos são regeneradores" = true. "Limite de excelência 4" = limite_excelencia 4.
- Pontuação (Território Contestado e outros): "Menos dinheiro" = menos_dinheiro, "Menos níveis" = menos_niveis, "Menos tempo" = menos_tempo. "Nenhuma pontuação definida" = recorde null; se tiver número, é o recorde a bater.
- Mapa de hexágonos ou "Território" no print = tipo "territorio".
- Título do desafio com o modo depois da dificuldade (ex.: "Desfile da Festa - Difícil - Esvaziamento") = "modo_base": Padrão = null, Esvaziamento = "deflation", Só Primários = "primary-only", Só Militares = "military-only", Reverso = "reverse", Apenas Macacos Mágicos = "magic-only", MOABs de Vida em Dobro = "double-hp-moabs", Metade do Dinheiro = "half-cash", Rodadas Bloons Alternativas = "abr", Inestourável = "impoppable", CHIMPS = "chimps". A dificuldade do título também vale (Fácil = easy, Médio = medium, Difícil = hard).
Use SÓ os ids das listas abaixo. Se não tiver certeza de algo, deixe null e explique em "duvidas" (em português simples).`;

const FORMATO = `{"tipo":"dia|territorio|chefe|modo","modo_base":null,"mapa":"id ou null","dificuldade":"easy|medium|hard|impoppable|null","max_macacos":null,"dinheiro_inicial":null,"vidas":null,"rodada_inicial":null,"rodada_final":null,
"macacos":"todos" ou [{"id":"dart-monkey","tier_max":[5,5,1],"limite":1}],"herois":"todos"|"nenhum"|["id"],
"modificadores":{"velocidade_baloes_pct":null,"velocidade_moab_pct":null,"regeneracao_pct":null,"recarga_habilidade_pct":null,"vida_baloes_pct":null,"vida_ceramica_pct":null,"vida_moab_pct":null,"custo_remover_pct":null},
"regras":{"conhecimento_simio":null,"poderes":null,"vender":null,"continuar":null,"dinheiro_dobrado":null,"via_rapida":null,"recompensa_100":null,"nenhuma_vida_perdida":null,"todos_camo":null,"todos_regen":null,"limite_excelencia":null},
"pontuacao":"nenhuma|menos_dinheiro|menos_niveis|menos_tempo","recorde":null,"reliquias":"","duvidas":[]}`;

function listas() {
  const cat = { Primary: 'azul', Military: 'verde', Magic: 'roxo', Support: 'laranja' } as const;
  return [
    'MACACOS (id = nome no jogo, cor do card):', ...MACACOS.map((m) => `${m.id} = ${m.nome.pt} (${cat[m.categoria]})`),
    'HERÓIS:', ...HEROIS.map((h) => `${h.id} = ${h.nome.pt}`),
    'MAPAS:', MAPAS.map((m) => `${m.id} = ${m.nome.pt}`).join('; '),
  ].join('\n');
}

/** Manda os prints pra IA e devolve a leitura (ou o erro em português). */
/** Tempo máximo esperando a IA (5 prints levam uns 30 a 60 s). Passou disso, desiste e avisa. */
export const LIMITE_LEITURA_S = 120;

/** Manda os prints pra IA e devolve a leitura (ou o erro em português). `parar` = botão Cancelar. */
export async function lerPrints(imagens: ImagemPrint[], dica = '', parar?: AbortSignal): Promise<{ leitura?: LeituraPrint; erro?: string; cancelado?: boolean }> {
  const chave = chaveSalva();
  if (!chave) return { erro: 'Pra ler prints, cole sua chave da IA em "Configurar IA" (aba Perguntas). Ela fica só neste navegador.' };
  const modelo = modeloSalvo();
  const corpo = {
    model: MODELOS_IA.some((m) => m.id === modelo) ? modelo : MODELO_PADRAO,
    max_tokens: 3000,
    system: SISTEMA,
    messages: [{
      role: 'user',
      content: [
        ...imagens.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.tipo, data: i.base64 } })),
        { type: 'text', text: `${listas()}\n\n${dica ? `O DONO AVISOU: ${dica.slice(0, 500)}\n\n` : ''}Devolva neste formato (JSON):\n${FORMATO}` },
      ],
    }],
  };
  // desiste sozinho depois do limite, ou quando o dono aperta Cancelar
  const ctrl = new AbortController();
  let estourou = false;
  const relogio = setTimeout(() => { estourou = true; ctrl.abort(); }, LIMITE_LEITURA_S * 1000);
  const cancelar = () => ctrl.abort();
  parar?.addEventListener('abort', cancelar);
  const fim = () => { clearTimeout(relogio); parar?.removeEventListener('abort', cancelar); };
  const motivo = () => (estourou
    ? { erro: `A IA demorou mais de ${LIMITE_LEITURA_S / 60} minutos e eu desisti. Tente de novo com menos prints por vez (2 ou 3), ou escolha o modelo Haiku (mais rápido) em "Configurar IA".` }
    : { cancelado: true });
  let r: Response;
  let resp: Awaited<ReturnType<typeof lerResposta>>;
  try {
    r = await fetch(URL_API, { method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json', 'x-api-key': chave, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(corpo) });
    resp = await lerResposta(r);
  } catch {
    fim();
    if (ctrl.signal.aborted) return motivo();
    return { erro: 'Não consegui falar com a IA. Confira a internet. Se você saiu desta tela ou bloqueou o celular enquanto ela lia, o celular pode ter cortado a leitura: tente de novo sem sair da tela.' };
  }
  fim();
  if (ctrl.signal.aborted) return motivo();
  if (resp.erro) return { erro: resp.erro };
  const json = (resp.texto ?? '').match(/\{[\s\S]*\}/)?.[0];
  if (!json) return { erro: 'A IA não devolveu as regras no formato certo. Tente de novo (ou mande prints mais nítidos).' };
  try { return { leitura: JSON.parse(json) as LeituraPrint }; } catch { return { erro: 'A resposta da IA veio quebrada. Tente de novo.' }; }
}

const NOME_MOD: Record<string, string> = {
  velocidade_baloes_pct: 'Velocidade dos balões', velocidade_moab_pct: 'Velocidade dos MOABs', regeneracao_pct: 'Velocidade de regeneração',
  recarga_habilidade_pct: 'Recarga de habilidade', vida_baloes_pct: 'Vida dos balões', vida_ceramica_pct: 'Vida das Cerâmicas', vida_moab_pct: 'Vida dos MOABs',
};
const n = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : null);

/** Base de um desafio novo: não carrega limite, pontuação, partida em andamento ou regras do desafio anterior.
 * Preserva só as preferências do dono (herói/montagem favoritos, calibração e escolha de Conhecimento Símio). */
function baseDeEvento(d0: Desafio): Desafio {
  const p = desafioPadrao();
  return {
    ...p,
    herois_favoritos: d0.herois_favoritos ? [...d0.herois_favoritos] : p.herois_favoritos,
    montagens_favoritas: d0.montagens_favoritas?.map((f) => ({ ...f, cp: [...f.cp] as typeof f.cp })) ?? p.montagens_favoritas,
    calibracao: d0.calibracao,
    modificadores: {
      ...p.modificadores,
      monkey_knowledge: d0.modificadores.monkey_knowledge,
      monkey_knowledge_pontos: [...(d0.modificadores.monkey_knowledge_pontos ?? [])],
    },
  };
}

/** Aplica a leitura no desafio (só o que veio no print) e diz o que mudou, pra o dono conferir. */
export function aplicarLeitura(d0: Desafio, l: LeituraPrint): { d: Desafio; mudou: string[] } {
  const mudou: string[] = [];
  let d: Desafio = baseDeEvento(d0);
  const tipo = l.tipo ?? 'dia';
  if (tipo === 'modo') {
    const dif = l.dificuldade ?? d.dificuldade;
    const padrao = { easy: 'easy-standard', medium: 'medium-standard', hard: 'hard-standard', impoppable: 'impoppable' }[dif];
    const idModo = l.modo_base && MODOS.some((m) => m.id === l.modo_base) ? l.modo_base : padrao;
    d = desafioParaModo(d, idModo);
    mudou.push(`Modo: ${MODOS.find((m) => m.id === idModo)?.nome_pt ?? idModo}`);
  } else if (tipo === 'chefe') d = desafioParaModo(d, 'chefe');
  else d = { ...desafioParaModo(d, 'desafio'), territorio: tipo === 'territorio' };
  mudou.push({ dia: 'Tipo: Desafio do Dia', territorio: 'Tipo: Território Contestado', chefe: 'Tipo: Evento de Chefão', modo: 'Tipo: partida normal' }[tipo]);
  if (l.modo_base !== undefined && (tipo === 'dia' || tipo === 'chefe' || tipo === 'territorio')) {
    const b = l.modo_base ? MODOS.find((m) => m.id === l.modo_base && m.id !== 'desafio' && m.id !== 'chefe') : null;
    d.regras_modo = b?.id ?? null;
    mudou.push(`Baseado no modo: ${b ? b.nome_pt ?? b.nome : 'Padrão'}`);
  }
  if (l.mapa && MAPAS.some((m) => m.id === l.mapa)) { d.mapa = l.mapa; mudou.push(`Mapa: ${MAPAS.find((m) => m.id === l.mapa)!.nome.pt}`); }
  if (l.dificuldade && ['easy', 'medium', 'hard', 'impoppable'].includes(l.dificuldade)) d.dificuldade = l.dificuldade;
  if (d.regras_modo === 'impoppable') d.dificuldade = 'impoppable'; // Inestourável tem preços próprios (o jogo diz "Difícil")
  mudou.push(`Dificuldade: ${{ easy: 'Fácil', medium: 'Médio', hard: 'Difícil', impoppable: 'Inestourável' }[d.dificuldade]}`);
  const mm = l.max_macacos === null || l.max_macacos === undefined ? null : n(l.max_macacos, 1, 500);
  if (l.max_macacos !== undefined) { d.max_macacos = mm; if (mm !== null) mudou.push(`Máximo de macacos: ${mm}`); }
  const din = n(l.dinheiro_inicial, 0, 1e8); if (din !== null) { d.dinheiro_inicial = din; mudou.push(`Dinheiro inicial: $${din.toLocaleString('pt-BR')}`); }
  const vid = n(l.vidas, 1, 1e5); if (vid !== null) { d.vidas = vid; mudou.push(`Vidas: ${vid}`); }
  const ri = n(l.rodada_inicial, 1, 140), rf = n(l.rodada_final, 1, 140);
  if (ri !== null) d.rodada_inicial = ri;
  if (rf !== null) d.rodada_final = rf;
  if (ri !== null || rf !== null) mudou.push(`Rodadas: ${d.rodada_inicial} a ${d.rodada_final}`);
  if (l.macacos === 'todos') {
    for (const id of Object.keys(d.macacos)) d.macacos[id] = { liberado: true, tier_max: [5, 5, 5], limite: null };
    mudou.push('Macacos: todos, sem limite');
  } else if (Array.isArray(l.macacos)) {
    for (const id of Object.keys(d.macacos)) d.macacos[id] = { ...d.macacos[id], liberado: false };
    const ok: string[] = [];
    for (const x of l.macacos) {
      if (!d.macacos[x.id]) continue;
      const t = (Array.isArray(x.tier_max) && x.tier_max.length === 3 ? x.tier_max.map((v) => n(v, 0, 5) ?? 5) : [5, 5, 5]) as Crosspath;
      d.macacos[x.id] = { liberado: true, tier_max: t, limite: n(x.limite, 0, 100) };
      ok.push(`${MACACOS.find((m) => m.id === x.id)!.nome.pt} ${t.join('-')}${x.limite ? ` (${x.limite}×)` : ''}`);
    }
    mudou.push(`Macacos (${ok.length}): ${ok.join(', ')}`);
  }
  if (l.herois === 'todos') d.herois = HEROIS.map((h) => h.id);
  else if (l.herois === 'nenhum') d.herois = [];
  else if (Array.isArray(l.herois)) d.herois = l.herois.filter((id) => HEROIS.some((h) => h.id === id));
  if (l.herois) mudou.push(`Heróis: ${l.herois === 'todos' ? 'qualquer um' : d.herois.length ? d.herois.map((id) => HEROIS.find((h) => h.id === id)!.nome.pt).join(', ') : 'nenhum'}`);
  const md = d.modificadores;
  for (const [k, v] of Object.entries(l.modificadores ?? {})) {
    if (k === 'custo_remover_pct') {
      if (v === 'desabilitado') { md.custo_remover_pct = null; mudou.push('Custo de remover: desabilitado'); }
      else if (v === null) md.custo_remover_pct = 100;
      else { const x = n(v, 1, 1e5); if (x !== null) md.custo_remover_pct = x; }
      continue;
    }
    if (!(k in md)) continue;
    if (v === null) { (md as Record<string, unknown>)[k] = 100; continue; }
    const x = n(v, 1, 1e5);
    if (x !== null) { (md as Record<string, unknown>)[k] = x; if (x !== 100) mudou.push(`${NOME_MOD[k] ?? k.replace(/_pct$/, '').replace(/_/g, ' ')}: ${x.toLocaleString('pt-BR')}%`); }
  }
  const rg = l.regras ?? {};
  const regra = (v: boolean | undefined, f: (b: boolean) => void, texto: (b: boolean) => string) => { if (typeof v === 'boolean') { f(v); mudou.push(texto(v)); } };
  regra(rg.conhecimento_simio, (b) => { md.monkey_knowledge = b ? (md.monkey_knowledge === 'nenhum' ? 'todos' : md.monkey_knowledge) : 'nenhum'; }, (b) => (b ? 'Conhecimento Símio liberado' : 'Conhecimento Símio desabilitado'));
  regra(rg.poderes, (b) => { md.poderes = b; }, (b) => (b ? 'Poderes liberados' : 'Poderes desabilitados'));
  regra(rg.vender, (b) => { md.vender = b; }, (b) => (b ? 'Venda liberada' : 'Venda desabilitada'));
  regra(rg.continuar, (b) => { md.sem_continuar = !b; }, (b) => (b ? 'Pode continuar' : 'Sem continuações'));
  regra(rg.dinheiro_dobrado, (b) => { md.dinheiro_dobro = donoTemDinheiroDobrado(md.dinheiro_dobro) && b; }, () => (md.dinheiro_dobro ? 'Dinheiro dobrado' : 'Dinheiro dobrado desabilitado'));
  regra(rg.via_rapida, (b) => { md.via_rapida = b; }, (b) => (b ? 'Via rápida' : 'Via rápida desabilitada'));
  regra(rg.recompensa_100, (b) => { md.sem_recompensa_100 = !b; }, (b) => (b ? 'Recompensa na 100' : 'Sem recompensa na rodada 100'));
  regra(rg.nenhuma_vida_perdida, (b) => { md.nenhuma_vida_perdida = b; }, (b) => (b ? 'Nenhuma vida perdida' : 'Pode perder vidas'));
  // só aparece na lista quando liga (desligado é o normal)
  if (typeof rg.todos_camo === 'boolean') { md.todos_camo = rg.todos_camo; if (rg.todos_camo) mudou.push('Todos são camuflados'); }
  if (typeof rg.todos_regen === 'boolean') { md.todos_regen = rg.todos_regen; if (rg.todos_regen) mudou.push('Todos são regeneradores'); }
  const le = rg.limite_excelencia === null || rg.limite_excelencia === undefined ? null : n(rg.limite_excelencia, 1, 100);
  if (rg.limite_excelencia !== undefined) { md.limite_excelencia = le; if (le !== null) mudou.push(`Limite de excelência: ${le}`); }
  if (l.pontuacao !== undefined && ['nenhuma', 'menos_dinheiro', 'menos_niveis', 'menos_tempo'].includes(l.pontuacao)) { d.pontuacao = l.pontuacao; mudou.push(`Pontuação: ${l.pontuacao.replace('_', ' ')}`); }
  if (l.recorde !== undefined) d.recorde = n(l.recorde, 0, 1e9);
  if (l.reliquias !== undefined) d.reliquias = String(l.reliquias).slice(0, 300);
  return { d, mudou };
}
