// Tela DESAFIO DO DIA: formulário, estratégias geradas e simulador rodada a rodada.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MK, MK_ULTIMO, MK_VERSAO, heroiPorId, macacoPorId, mapaPorId } from '../dados';
import { BotoesJanelas, Botao, Dobra, IconeTorre, TituloJanela, idJanela, useAberta, useTelaPequena, Titulo, useDificuldade } from '../componentes/ui';
import MapaVisual, { type Marcador } from '../componentes/MapaVisual';
import PassoAPasso from '../componentes/PassoAPasso';
import LerPrint from '../componentes/LerPrint';
import EventosJogo from '../componentes/EventosJogo';
import { gerarNoFundo } from '../logica/gerarNoFundo';
import comunidadeJson from '../../data/estrategias-comunidade.json';
import chimpsMapasJson from '../../data/chimps-mapas.json';
import { Caixa, EscolherTipo, MacacosDisponiveis, Modificadores, PartidaEmAndamento, PontuacaoDesafio, QuadrosPartida, Regras, tipoDo } from '../componentes/RegrasDesafio';
import { carregarAreas } from '../logica/carregarAreas';
import { carregarChefoes, useChefoes } from '../logica/carregarChefoes';
import { GradeChefoes } from '../componentes/Chefoes';
import { paraPct } from '../logica/areas';
import { anotarVazamento, apagarVazamento, fatorCalibracao, textoParaCopiar, useVazamentos } from '../logica/calibrar';
import { fmtDinheiro, type Crosspath } from '../logica/torres';
import {
  AVISOS_SIMULADOR, alcanceEBuffs, tamanhoNoChao, testarEstrategiaComunidade, type EstrategiaComunidade, desafioDeTeste, desafioPadrao, desafioParaModo, fimDoEventoChefe, fmtPontuacao, modoEfetivo, modoPorId, pontosMKAtivos, valorPontuacao, NOME_PONTUACAO,
  type Desafio as TDesafio, type Estrategia, type OpcaoMK, type Resultado, type RodadaSim, type Status,
} from '../logica/simulador';

const CHAVE = 'btd6:desafio';
function carregar(): TDesafio {
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) {
      const d = JSON.parse(s) as TDesafio;
      const p = desafioPadrao();
      // macacos novos (que não existiam quando salvou) entram liberados
      return { ...p, ...d, macacos: { ...p.macacos, ...d.macacos }, modificadores: { ...p.modificadores, ...d.modificadores } };
    }
  } catch { /* desafio salvo estragado: começa do zero */ }
  return desafioPadrao();
}

const COR_STATUS: Record<Status, string> = { verde: '#3fbf3f', amarelo: '#f4c430', vermelho: '#e2463a' };
const NOME_STATUS: Record<Status, string> = { verde: 'Com folga', amarelo: 'Pouca folga', vermelho: 'Plano fraco: balão passa' };
const nomeTorre = (tipo: string, id: string) => (tipo === 'heroi' ? heroiPorId(id)?.nome.pt : macacoPorId(id)?.nome.pt) || id;
const NOMES_AMEACA: Record<string, string> = {
  camo: 'Camo', fortified: 'Fortificado', regrow: 'Regenerador', lead: 'Chumbo', black: 'Preto', white: 'Branco', purple: 'Roxo', zebra: 'Zebra', rainbow: 'Arco-íris',
  ceramic: 'Cerâmica', super_ceramic: 'Supercerâmica', moab: 'MOAB', bfb: 'BFB', zomg: 'ZOMG', ddt: 'DDT', bad: 'BAD', frozen: 'Congelado',
};
const nomeAmeaca = (a: string) => NOMES_AMEACA[a] ?? a.replace(/^chefe_(\d+)$/, 'Chefão tier $1');
const NOME_ARVORE: Record<string, string> = { Primary: 'Primário', Military: 'Militar', Magic: 'Mágico', Support: 'Suporte', Heroes: 'Heróis', Powers: 'Poderes' };

function Secao({ titulo, children, extra, abertaNoCelular = false }: { titulo: string; children: ReactNode; extra?: ReactNode; abertaNoCelular?: boolean }) {
  const id = idJanela(titulo);
  const [aberta, mudar] = useAberta(id, abertaNoCelular);
  return (
    <section data-janela={id} className="painel-madeira anima-pop mt-3 p-3 sm:p-4">
      <div className={`flex flex-wrap items-center gap-2 ${aberta ? 'mb-3' : ''}`}>
        <h3 className="texto-jogo text-xl sm:text-2xl"><TituloJanela aberta={aberta} mudar={mudar}>{titulo}</TituloJanela></h3>
        {aberta && <div className="ml-auto flex flex-wrap gap-2">{extra}</div>}
      </div>
      {aberta && children}
    </section>
  );
}
function Campo({ rotulo, children, dica, className = '' }: { rotulo: string; children: ReactNode; dica?: string; className?: string }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 text-sm font-extrabold ${className}`} title={dica}>
      {rotulo}
      {children}
    </label>
  );
}
const estiloEntrada = 'min-w-0 rounded-lg border-2 border-black bg-white px-2 py-1 font-bold transition-shadow focus:ring-4 focus:ring-yellow-300 focus:outline-none';

export default function Desafio() {
  const [d, setD] = useState<TDesafio>(carregar);
  // o resultado guarda o formulário usado: se você mexer depois, o plano mostrado não muda sozinho
  const [resultado, setResultado] = useState<{ r: Resultado; d: TDesafio; guia?: boolean } | null>(null);
  const [calculando, setCalculando] = useState(false);
  const { setDif } = useDificuldade();
  const fimDoFormulario = useRef<HTMLDivElement>(null);
  // depois de gerar, leva a tela até as estratégias (no celular elas ficam bem lá embaixo)
  useEffect(() => {
    if (resultado) fimDoFormulario.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }, [resultado?.r]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { localStorage.setItem(CHAVE, JSON.stringify(d)); }, [d]);

  const mudaMod = (p: Partial<TDesafio['modificadores']>) => setD((x) => ({ ...x, modificadores: { ...x.modificadores, ...p } }));
  const modo = modoEfetivo(d);

  const gerar = (pronto?: TDesafio) => {
    setCalculando(true);
    const usado = structuredClone(pronto ?? d);
    setDif(usado.dificuldade); // o resto do site passa a mostrar os preços dessa dificuldade
    // áreas do jogo do mapa (se tiver) e os chefões: os arquivos são baixados só agora
    Promise.all([carregarAreas(usado.mapa), usado.modo === 'chefe' ? carregarChefoes() : Promise.resolve(null)]).then(([areas, chefes]) => {
      gerarNoFundo(usado, areas, chefes).then((r) => { if (r) setResultado({ r, d: usado }); setCalculando(false); });
    });
  };

  return (
    <div>
      <div className="mb-3 text-center"><Titulo>Regras do Desafio</Titulo></div>
      <p className="texto-jogo-fino mb-4 text-center text-base sm:text-lg">Escolha o tipo e toque nos quadros pra copiar as regras da tela do jogo. Fica salvo neste navegador.</p>

      <div className="painel p-2.5 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1"><EscolherTipo d={d} setD={setD} /></div>
          <Botao cor="botao-cinza" className="shrink-0 self-center text-xs" onClick={() => { setD(desafioDeTeste()); setResultado(null); }} titulo="Só Dart + Boomerang + Ninja, tier máximo 3, dinheiro em dobro">🧪 Desafio de teste</Botao>
        </div>
        {modo.nota && <p className="mt-2 text-xs font-bold text-amber-800">ℹ {modo.nota}</p>}
        {modo.indisponivel && <p className="mt-2 text-sm font-extrabold text-red-700">⛔ {modo.indisponivel}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold text-white [text-shadow:0_1px_0_#000]">
          <span>Toque no título de cada janela pra abrir ou fechar.</span>
          <BotoesJanelas className="ml-auto" />
        </div>

        <div className="mt-3"><EventosJogo d={d} setD={setD} aoMontar={(novo) => gerar(novo)} /></div>
        <div className="mt-3"><LerPrint d={d} setD={setD} /></div>
        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <MacacosDisponiveis d={d} setD={setD} />
          <Caixa titulo="🎯 Partida" abertaNoCelular><QuadrosPartida d={d} setD={setD} /></Caixa>
        </div>

        {d.modo === 'chefe' && <SecaoChefe d={d} setD={setD} />}
        {(tipoDo(d) === 'territorio' || tipoDo(d) === 'dia' || (d.pontuacao ?? 'nenhuma') !== 'nenhuma') && <div className="mt-3"><PontuacaoDesafio d={d} setD={setD} /></div>}

        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <Modificadores d={d} mudaMod={mudaMod} />
          <Regras d={d} mudaMod={mudaMod} setD={setD} chimps={!!modo.chimps} />
        </div>

        <div className="mt-3"><PartidaEmAndamento d={d} setD={setD} /></div>
        <div className="mt-3"><MinhasPartidas d={d} setD={setD} /></div>
        {d.modificadores.monkey_knowledge !== 'nenhum' && <SecaoMK d={d} mudaMod={mudaMod} chimps={!!modo.chimps} />}
      </div>

      <div className="my-5 flex justify-center">
        <button type="button" onClick={() => gerar()} disabled={calculando} className={`botao-jogo botao-verde w-full max-w-md px-8 py-3 text-2xl sm:w-auto`}>
          {calculando ? <><span className="anima-girar">🎯</span> Calculando...</> : '🎯 Gerar estratégias'}
        </button>
      </div>

      <EstrategiasComunidade d={d} setD={setD} aoTestar={(d2, r) => { setResultado({ r, d: d2, guia: true }); }} />

      <div ref={fimDoFormulario} className="scroll-mt-4" />
      {resultado && !resultado.guia && JSON.stringify(resultado.d) !== JSON.stringify(d) && (
        <p className="painel mb-3 p-3 text-center font-extrabold text-amber-800">⚠ Você mudou o formulário depois de gerar. O plano abaixo é do formulário antigo: aperte <b>Gerar estratégias</b> de novo.</p>
      )}
      {resultado && <Resultados r={resultado.r} d={resultado.d} />}
    </div>
  );
}

/** Avisos da conta: no celular começam fechados (são muitos). */
function AvisosResultado({ avisos }: { avisos: string[] }) {
  const [aberta, mudar] = useAberta('avisos-da-conta');
  if (!avisos.length) return null;
  return (
    <div data-janela="avisos-da-conta" className="mb-1">
      <TituloJanela aberta={aberta} mudar={mudar} className="font-black text-amber-800">⚠ Avisos da conta ({avisos.length})</TituloJanela>
      {aberta && avisos.map((a) => <p key={a} className="font-bold text-amber-800">⚠ {a}</p>)}
    </div>
  );
}

/* ---------- Estratégias que já venceram no jogo (guias da comunidade) ---------- */
const COMUNIDADE_JSON = comunidadeJson as unknown as { estrategias: EstrategiaComunidade[]; moldes: Omit<EstrategiaComunidade, 'mapa'>[] };
const COMUNIDADE = COMUNIDADE_JSON.estrategias;
const MOLDES = COMUNIDADE_JSON.moldes ?? [];
interface NotaMapa { id: string; nome: string; vermelhas: number; amarelas: number; menor: number; primeira_vermelha: number | null; torres: string[] }
const CHIMPS_MAPAS = (chimpsMapasJson as unknown as { gerado_em: string; mapas: Record<string, { guias: NotaMapa[]; moldes: NotaMapa[]; site: NotaMapa | null; melhor: string | null }> });

/** Ícones das torres que o guia usa, com a montagem final de cada uma. */
function TorresDoGuia({ est }: { est: Pick<EstrategiaComunidade, 'passos'> }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {[...new Map(est.passos.map((p) => [`${p.id}-${p.n ?? 1}`, p])).values()].map((p) => {
        const ultimo = [...est.passos].reverse().find((x) => x.id === p.id && (x.n ?? 1) === (p.n ?? 1));
        return <span key={`${p.id}-${p.n ?? 1}`} className="flex items-center gap-0.5 rounded-full bg-black/25 py-0.5 pl-0.5 pr-1.5 text-[11px] font-black"><IconeTorre id={p.id} tipo={p.tipo === 'heroi' ? 'heroes' : 'towers'} tamanho={20} />{ultimo?.ate ? ultimo.ate.join('-') : 'herói'}</span>;
      })}
    </div>
  );
}
const textoNota = (n: NotaMapa | undefined | null) => (!n ? '' : n.vermelhas ? `a conta do site dá ${n.vermelhas} rodada(s) vermelha(s) (a 1ª na ${n.primeira_vermelha})` : `a conta do site dá 0 vermelhas, ${n.amarelas} amarela(s)`);

function EstrategiasComunidade({ d, setD, aoTestar }: { d: TDesafio; setD: (f: (x: TDesafio) => TDesafio) => void; aoTestar: (d: TDesafio, r: Resultado) => void }) {
  const [testando, setTestando] = useState<string | null>(null);
  const [verTodos, setVerTodos] = useState(false);
  const [abertaCom, mudarCom] = useAberta('comunidade');
  const testar = (est: EstrategiaComunidade, chave = est.id) => {
    setTestando(chave);
    carregarAreas(est.mapa).then((areas) => setTimeout(() => { const { d: d2, r } = testarEstrategiaComunidade(est, areas); aoTestar(d2, r); setTestando(null); }, 30));
  };
  const nomeMapa = mapaPorId(d.mapa)?.nome.pt ?? d.mapa;
  const chimps = !!modoEfetivo(d).chimps;
  // guias deste mapa primeiro (e do modo escolhido antes dos outros modos)
  const guias = [...COMUNIDADE].sort((x, y) => Number(y.mapa === d.mapa) * 2 + Number(y.modo === d.modo) - (Number(x.mapa === d.mapa) * 2 + Number(x.modo === d.modo)));
  const doMapa = guias.filter((g) => g.mapa === d.mapa);
  const notas = CHIMPS_MAPAS.mapas[d.mapa];
  const Cartao = ({ est, destaque, nota, chave }: { est: EstrategiaComunidade; destaque?: boolean; nota?: NotaMapa | null; chave?: string }) => (
    <div className={`painel-madeira p-2.5 ${destaque ? 'ring-4 ring-lime-300' : ''}`}>
      <div className="texto-jogo-fino text-base">{destaque ? '✅ ' : ''}{est.nome}</div>
      <p className="text-xs font-semibold">Por {est.autor} · {est.resultado_no_jogo} · {est.passos.length} passos</p>
      {nota && <p className="text-xs font-bold text-black/70">No {mapaPorId(est.mapa)?.nome.pt}: {textoNota(nota)}</p>}
      <TorresDoGuia est={est} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Botao cor="botao-verde" className="!py-1 text-sm" onClick={() => testar(est, chave)}>{testando === (chave ?? est.id) ? <><span className="anima-girar">🎯</span> Testando...</> : '🧪 Ver passo a passo'}</Botao>
        <a href={est.fonte} target="_blank" rel="noreferrer" className="text-xs font-black underline">Ver o guia</a>
      </div>
    </div>
  );
  return (
    <section data-janela="comunidade" className="painel anima-pop my-4 p-3 sm:p-4">
      <h3 className="texto-jogo text-xl sm:text-2xl"><TituloJanela aberta={abertaCom} mudar={mudarCom}>📚 Estratégias da comunidade</TituloJanela></h3>
      {abertaCom && <>
      <p className="mt-1 text-sm font-semibold">Guias que jogadores usaram e venceram no jogo, passo a passo. "Ver passo a passo" segue o guia e mostra o que a conta do site acha. Quando o guia venceu e a conta mostra rodada vermelha, quem erra é a conta do site, não o guia.</p>

      {doMapa.length > 0 ? (
        <>
          <p className="texto-jogo-fino mt-3 text-base">⭐ Para o {nomeMapa}</p>
          <div className="mt-1 grid gap-2 md:grid-cols-2">{doMapa.map((est) => <Cartao key={est.id} est={est} destaque={est.modo === d.modo || chimps} />)}</div>
        </>
      ) : (
        <p className="mt-3 rounded-lg bg-white/70 p-2 text-sm font-bold">Ainda não achei um guia escrito, rodada a rodada, para o {nomeMapa}. Abaixo estão as receitas da comunidade testadas neste mapa.</p>
      )}

      {MOLDES.length > 0 && (
        <>
          <p className="texto-jogo-fino mt-3 text-base">🧩 Receitas da comunidade no {nomeMapa} (CHIMPS)</p>
          <p className="text-xs font-semibold">Receitas que não são de um mapa só. O site coloca as torres nos melhores lugares deste mapa e compra na ordem do guia.</p>
          <div className="mt-1 grid gap-2 md:grid-cols-2">
            {MOLDES.map((m) => <Cartao key={m.id} chave={`${m.id}@${d.mapa}`} est={{ ...m, mapa: d.mapa }} nota={notas?.moldes.find((x) => x.id === m.id)} />)}
          </div>
        </>
      )}

      <div className="mt-3">
        <Botao cor="botao-azul" className="!py-1 text-sm" ativo={verTodos} onClick={() => setVerTodos((v) => !v)}>🗺 CHIMPS em todos os mapas ({Object.keys(CHIMPS_MAPAS.mapas).length})</Botao>
      </div>
      {verTodos && (
        <div className="mt-2 rounded-xl bg-white/70 p-2">
          <p className="mb-2 text-xs font-semibold">Em cada mapa, o que testar no CHIMPS: o guia do mapa (se tiver), senão a opção com menos rodadas vermelhas na conta do site. Conta feita em {CHIMPS_MAPAS.gerado_em}. A conta ainda erra (às vezes otimista, às vezes pessimista): use o botão "😬 Vazou nesta rodada" quando vazar no jogo.</p>
          <div className="rolagem grid max-h-[28rem] gap-1 overflow-y-auto pr-1 text-sm md:grid-cols-2">
            {(mapasOrdenados()).map(({ id, nome, info }) => {
              const tudo = [...info.guias, ...info.moldes, ...(info.site ? [info.site] : [])];
              const m = tudo.find((x) => x.id === info.melhor);
              const ehGuia = info.guias.some((g) => g.id === info.melhor);
              const ehMolde = info.moldes.some((g) => g.id === info.melhor);
              return (
                <div key={id} className={`flex items-center gap-2 rounded-lg border-2 px-2 py-1 ${id === d.mapa ? 'border-black bg-yellow-100' : 'border-black/20 bg-white'}`}>
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold">{nome}</div>
                    <div className="text-xs font-semibold">{ehGuia ? '✅ Guia que venceu: ' : ehMolde ? '🧩 Receita: ' : '🧮 Do site: '}{m?.nome}{m ? ` · ${m.vermelhas ? `🔴 ${m.vermelhas}` : '🟢 0'} vermelhas` : ''}</div>
                  </div>
                  <Botao cor="botao-cinza" className="!px-2 !py-0.5 text-xs" onClick={() => {
                    const g = COMUNIDADE.find((x) => x.id === info.melhor && x.mapa === id);
                    const ml = MOLDES.find((x) => x.id === info.melhor);
                    setD((x) => ({ ...desafioParaModo({ ...x, mapa: id }, 'chimps') }));
                    if (g) testar(g); else if (ml) testar({ ...ml, mapa: id }, `${ml.id}@${id}`);
                  }}>{ehGuia || ehMolde ? 'Ver' : 'Escolher'}</Botao>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {guias.length > doMapa.length && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-extrabold">Guias de outros mapas ({guias.length - doMapa.length})</summary>
          <div className="mt-2 grid gap-2 md:grid-cols-2">{guias.filter((g) => g.mapa !== d.mapa).map((est) => <Cartao key={est.id} est={est} />)}</div>
        </details>
      )}
      </>}
    </section>
  );
}
function mapasOrdenados() {
  return Object.entries(CHIMPS_MAPAS.mapas).map(([id, info]) => ({ id, nome: mapaPorId(id)?.nome.pt ?? id, info }));
}

/* ---------- Evento de Chefão ---------- */
function SecaoChefe({ d, setD }: { d: TDesafio; setD: (f: (x: TDesafio) => TDesafio) => void }) {
  const dados = useChefoes();
  const ch = d.chefe ?? { id: 'bloonarius', elite: false, tiers: 5, jogadores: 1 };
  const muda = (p: Partial<typeof ch>) => setD((x) => {
    const novo = { ...ch, ...p };
    return { ...x, chefe: novo, rodada_final: p.tiers ? fimDoEventoChefe(novo.tiers) : x.rodada_final };
  });
  const c = dados?.chefoes.find((x) => x.id === ch.id);
  const lista = c ? (ch.elite ? c.elite : c.normal) : [];
  return (
    <Secao titulo="👑 Chefão" abertaNoCelular extra={<>
      <Botao cor="botao-azul" ativo={!ch.elite} className="!px-2 !py-1 text-xs" onClick={() => muda({ elite: false })}>Normal</Botao>
      <Botao cor="botao-vermelho" ativo={ch.elite} className="!px-2 !py-1 text-xs" onClick={() => muda({ elite: true })}>Elite</Botao>
    </>}>
      <GradeChefoes escolhido={ch.id} elite={ch.elite} aoEscolher={(x) => muda({ id: x.id, vida_pct: 100, vel_pct: 100 })} />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Campo rotulo="Até qual tier">
          <select value={ch.tiers} onChange={(e) => muda({ tiers: Number(e.target.value) })} className={estiloEntrada}>
            {[1, 2, 3, 4, 5].map((t) => <option key={t} value={t}>Tier {t} (até a rodada {fimDoEventoChefe(t)})</option>)}
          </select>
        </Campo>
        <Campo rotulo="Jogadores" dica="No cooperativo o chefe tem +20% de vida por jogador a mais">
          <select value={ch.jogadores} onChange={(e) => muda({ jogadores: Number(e.target.value) })} className={estiloEntrada}>
            {[1, 2, 3, 4].map((j) => <option key={j} value={j}>{j === 1 ? 'Sozinho' : `${j} jogadores (+${(j - 1) * 20}% de vida)`}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Vida do chefão neste evento (%)" dica="Vem do jogo pelo 🎮 Agora no jogo (ex.: 110%). 100 = normal">
          <input type="number" min={5} max={10000} value={ch.vida_pct ?? 100} onChange={(e) => muda({ vida_pct: Number(e.target.value) || 100 })} className={estiloEntrada} aria-label="Vida do chefão (%)" />
        </Campo>
        <Campo rotulo="Velocidade do chefão (%)" dica="Ex.: 80% = anda mais devagar, dá mais tempo pra matar">
          <input type="number" min={5} max={10000} value={ch.vel_pct ?? 100} onChange={(e) => muda({ vel_pct: Number(e.target.value) || 100 })} className={estiloEntrada} aria-label="Velocidade do chefão (%)" />
        </Campo>
      </div>
      {c && (
        <div key={`${ch.id}-${ch.elite}`} className="anima-pop mt-3 rounded-xl border-2 border-black/40 bg-white/70 p-2 text-sm font-bold">
          <p><b>{c.nome.pt}{ch.elite ? ' Elite' : ''}</b> · {c.titulo.pt}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {lista.slice(0, ch.tiers).map((t) => (
              <span key={t.tier} className="rounded-full border-2 border-black/50 bg-purple-100 px-2 py-0.5 text-xs">Tier {t.tier} · rodada {40 + 20 * (t.tier - 1)} · ❤️ {Math.round(t.vida * ((ch.vida_pct ?? 100) / 100) * (1 + (ch.jogadores - 1) * 0.2)).toLocaleString('pt-BR')}</span>
            ))}
          </div>
          {lista[0]?.nao_estouram.length ? <p className="mt-1 text-red-700">Não leva dano de {lista[0].nao_estouram.join(', ')}.</p> : null}
        </div>
      )}
      <p className="mt-2 text-xs font-bold text-black/60">Dinheiro inicial, vidas, dificuldade e mapa mudam a cada evento (vêm do servidor do jogo): copie da tela do evento nos campos de cima.</p>
    </Secao>
  );
}

/* ---------- Conhecimento Símio ---------- */
function SecaoMK({ d, mudaMod, chimps }: { d: TDesafio; mudaMod: (p: Partial<TDesafio['modificadores']>) => void; chimps: boolean }) {
  const op = d.modificadores.monkey_knowledge;
  const ativos = pontosMKAtivos(d);
  const noCalculo = MK.filter((p) => p.simulador && ativos.includes(p.id)).length;
  const novos = MK.filter((p) => MK_ULTIMO.pontos_novos.includes(p.id));
  const dataUpd = new Date(MK_ULTIMO.data + 'T12:00:00').toLocaleDateString('pt-BR');
  const marcados = new Set(d.modificadores.monkey_knowledge_pontos);
  const alternar = (id: string) => mudaMod({ monkey_knowledge_pontos: marcados.has(id) ? [...marcados].filter((x) => x !== id) : [...marcados, id] });
  const opcoes: { id: OpcaoMK; nome: string }[] = [
    { id: 'todos', nome: 'Todos' }, { id: 'sem_ultimo_update', nome: 'Todos menos o último update' }, { id: 'nenhum', nome: 'Nenhum' }, { id: 'personalizado', nome: 'Personalizado' },
  ];
  return (
    <Secao titulo="🧠 Conhecimento Símio">
      {chimps && <p className="mb-2 text-sm font-extrabold text-amber-800">No CHIMPS o Conhecimento Símio fica desligado.</p>}
      <div className="flex flex-wrap gap-2">
        {opcoes.map((o) => <Botao key={o.id} cor={op === o.id ? 'botao-azul' : 'botao-cinza'} ativo={op === o.id} className="!px-3 !py-1 text-sm" onClick={() => mudaMod({ monkey_knowledge: o.id, ...(o.id === 'personalizado' && !d.modificadores.monkey_knowledge_pontos.length ? { monkey_knowledge_pontos: MK.map((p) => p.id) } : {}) })}>{o.nome}</Botao>)}
      </div>
      <p className="mt-2 text-sm font-bold">{ativos.length} de {MK.length} pontos ligados · <b>{noCalculo}</b> mudam a conta (dinheiro inicial, descontos, perfuração, velocidade, detecção).</p>
      {op === 'sem_ultimo_update' && (
        <div className="mt-2 rounded-xl border-2 border-black/40 bg-white/60 p-2 text-xs font-bold">
          Ficam de fora os {novos.length} pontos do update {MK_ULTIMO.versao} ({dataUpd}): {novos.map((p) => p.nome.pt).join(', ')}.
        </div>
      )}
      {op === 'personalizado' && (
        <div className="rolagem mt-2 max-h-80 overflow-y-auto rounded-xl border-2 border-black/40 bg-white/60 p-2">
          <div className="mb-1 flex gap-2">
            <Botao cor="botao-verde" className="!px-2 !py-0.5 text-xs" onClick={() => mudaMod({ monkey_knowledge_pontos: MK.map((p) => p.id) })}>Marcar todos</Botao>
            <Botao cor="botao-cinza" className="!px-2 !py-0.5 text-xs" onClick={() => mudaMod({ monkey_knowledge_pontos: [] })}>Desmarcar todos</Botao>
          </div>
          {Object.keys(NOME_ARVORE).map((arv) => (
            <div key={arv} className="mb-2">
              <div className="text-sm font-black">{NOME_ARVORE[arv]}</div>
              {MK.filter((p) => p.arvore === arv).map((p) => (
                <label key={p.id} className="flex cursor-pointer items-start gap-1.5 py-0.5 text-xs" title={`${p.nome.en}: ${p.descricao_jogo ?? p.efeito_wiki}`}>
                  <input type="checkbox" checked={marcados.has(p.id)} onChange={() => alternar(p.id)} className="mt-0.5 accent-green-600" />
                  <span><b>{p.nome.pt}</b> <span className="text-black/50">({p.nome.en})</span>{p.adicionado_em && <span className="ml-1 rounded bg-yellow-300 px-1 text-[10px] font-black">novo {p.adicionado_em}</span>}{p.simulador ? <span className="ml-1 rounded bg-green-300 px-1 text-[10px] font-black">entra na conta</span> : null} · {p.efeito}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
      )}
      <p className="mt-2 text-[11px] font-bold text-black/50">Nomes e textos oficiais do jogo ({MK_VERSAO}). Dados: arquivos do jogo, data/knowledge.json.</p>
    </Secao>
  );
}

/* ======================= Resultados ======================= */
export function Resultados({ r, d }: { r: Resultado; d: TDesafio }) {
  const [sel, setSel] = useState(0);
  const [verAvisos, setVerAvisos] = useState(false);
  useEffect(() => setSel(0), [r]);
  if (r.erro) return <div className="painel anima-pop p-5 text-center text-lg font-extrabold text-red-700">⛔ {r.erro}</div>;
  const e = r.estrategias[sel];
  return (
    <div className="anima-pop">
      <div className="painel-madeira mb-4 flex flex-wrap items-center gap-4 p-4">
        <div>
          <div className="texto-jogo anima-pop text-2xl sm:text-3xl">⭐ {r.xpConta.toLocaleString('pt-BR')} XP de conta</div>
          <div className="texto-jogo-fino text-sm">É o mesmo pra qualquer estratégia que vença (rodadas {d.rodada_inicial}–{d.rodada_final} × bônus do mapa).</div>
        </div>
        <div className="texto-jogo-fino text-sm sm:ml-auto sm:text-right">{r.testadas} estratégias testadas · mostrando as {r.estrategias.length} melhores<br />Ordem: mais folga primeiro, depois a mais simples</div>
      </div>

      {(
        <div className="painel mb-4 p-3 text-sm">
          <AvisosResultado avisos={r.avisos} />
          <button type="button" onClick={() => setVerAvisos(!verAvisos)} className="font-extrabold text-sky-800 underline">{verAvisos ? '▾' : '▸'} Como a conta é feita (é estimativa, não garantia)</button>
          {verAvisos && <ul className="mt-1 list-disc pl-5 font-semibold">{AVISOS_SIMULADOR.map((a) => <li key={a}>{a}</li>)}</ul>}
        </div>
      )}

      {r.soComOQueTem && <Veredito r={r} />}

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        {r.estrategias.map((x, i) => (
          <button key={x.id} type="button" onClick={() => setSel(i)} className={`painel anima-pop p-3 text-left transition-transform duration-200 ease-[cubic-bezier(.3,1.8,.5,1)] hover:-translate-y-1 hover:scale-[1.02] active:scale-95 active:duration-75 ${i === sel ? '-translate-y-1 ring-4 ring-yellow-300' : ''}`} style={{ animationDelay: `${i * 70}ms` }}>
            <div className="texto-jogo text-xl">{i + 1}º · {x.nome}</div>
            <p className="text-xs font-semibold text-black/70">{x.descricao}</p>
            <div className="mt-2 flex flex-wrap gap-1 text-xs font-black">
              <Pilula cor={COR_STATUS.verde}>{x.rodadas.length - x.vermelhas - x.amarelas} ✓</Pilula>
              <Pilula cor={COR_STATUS.amarelo}>{x.amarelas} pouca folga</Pilula>
              <Pilula cor={COR_STATUS.vermelho}>{x.vermelhas} plano fraco</Pilula>
            </div>
            <div className="mt-1 text-xs font-bold">{x.tiposDiferentes} tipos de macaco · {x.torres.length} no mapa · {x.acoes.length} ações · gasta {fmtDinheiro(x.gastoTotal)} · {x.niveis} níveis</div>
            <Placar e={x} d={d} />
          </button>
        ))}
      </div>

      {e && <DetalheEstrategia key={e.id + sel} e={e} d={d} />}
    </div>
  );
}

/** Partida em andamento: ainda dá pra vencer? Compara "sem comprar nada" com o melhor plano daqui pra frente. */
function Veredito({ r }: { r: Resultado }) {
  const so = r.soComOQueTem!;
  const melhor = r.estrategias[0];
  const primeiraRuim = (e: Estrategia) => e.rodadas.find((x) => x.status === 'vermelho')?.rodada;
  const ok = melhor && melhor.vermelhas === 0;
  const soOk = so.vermelhas === 0;
  return (
    <div className={`painel anima-pop mb-4 p-3 sm:p-4 ${ok ? 'ring-4 ring-green-400' : 'ring-4 ring-red-400'}`}>
      <div className="texto-jogo text-2xl sm:text-3xl">{ok ? '✅ Dá pra vencer daqui!' : '⚠ Pelo cálculo, fica difícil daqui'}</div>
      <ul className="mt-2 space-y-1 text-sm font-bold">
        <li>{soOk ? '🟢 Mesmo sem comprar mais nada, a defesa que você tem aguenta até o fim.' : `🔴 Sem comprar mais nada, o plano fica fraco a partir da rodada ${primeiraRuim(so)}.`}</li>
        {melhor && <li>{ok ? `🟢 Comprando o que o plano "${melhor.nome}" manda, não fica nenhuma rodada vermelha.` : `🔴 Mesmo comprando, o melhor plano ("${melhor.nome}") ainda fica fraco em ${melhor.vermelhas} rodada(s), a primeira é a ${primeiraRuim(melhor)}.`}</li>}
      </ul>
      {!ok && <p className="mt-2 text-xs font-semibold text-black/60">Isso não quer dizer que é impossível: a conta ainda não usa habilidades, Paragon nem a mira certinha. Se a primeira rodada fraca está longe, siga o plano e confira de novo mais pra frente. Se está perto e não sobra dinheiro, recomeçar costuma ser melhor.</p>}
    </div>
  );
}

/** Pontuação da estratégia (Território Contestado e desafios com pontuação) e se ela bate a do outro time. */
function Placar({ e, d }: { e: Estrategia; d: TDesafio }) {
  const v = valorPontuacao(d.pontuacao, e);
  if (v === null) return null;
  const bate = d.recorde == null ? null : v < d.recorde;
  return (
    <div className={`mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border-2 px-2 py-1 text-xs font-black ${bate === false ? 'border-red-800 bg-red-200' : 'border-green-800 bg-green-200'}`}>
      <span>🏆 {NOME_PONTUACAO[d.pontuacao!]}: <span className="font-jogo text-sm">{fmtPontuacao(d.pontuacao, v)}</span></span>
      {bate === true && <span className="anima-estouro">✅ bate {fmtPontuacao(d.pontuacao, d.recorde!)}</span>}
      {bate === false && <span>❌ não bate {fmtPontuacao(d.pontuacao, d.recorde!)}</span>}
      {e.vermelhas > 0 && <span className="text-red-800">(tem rodada vermelha)</span>}
    </div>
  );
}

function Pilula({ cor, children }: { cor: string; children: ReactNode }) {
  return <span className="rounded-full border-2 border-black px-2 py-0.5" style={{ background: cor }}>{children}</span>;
}

function DetalheEstrategia({ e, d }: { e: Estrategia; d: TDesafio }) {
  const [rodada, setRodada] = useState(d.rodada_inicial);
  const [telaCheia, setTelaCheia] = useState(false);
  const [verNesta, mudarNesta] = useAberta('nesta-rodada', true);
  const pequena = useTelaPequena();
  const mapa = mapaPorId(d.mapa)!;
  const linha = e.rodadas.find((x) => x.rodada === rodada);
  const acoesAte = e.acoes.filter((a) => a.rodada <= rodada);
  // como cada macaco está NESTA rodada (upgrades comprados até aqui), pra aparência, alcance e buffs da Vila
  const naRodada = e.torres.filter((t) => t.desde <= rodada && (t.ate ?? Infinity) >= rodada).map((t) => (t.paragon ? t : { ...t, cp: ([...acoesAte].reverse().find((a) => a.torre === t.idx && a.cpDepois)?.cpDepois ?? [0, 0, 0]) as Crosspath }));
  const acoesAgora = e.acoes.filter((a) => a.rodada === rodada);
  const fmtCp = (cp: number[] | null | undefined) => (cp ? cp.join('-') : '0-0-0');
  const marcadores: Marcador[] = naRodada
    .filter((t) => t.celula)
    .map((t) => {
      const { alcance, buffs } = alcanceEBuffs(t, naRodada, linha?.nivelHeroi ?? 1);
      const nome = nomeTorre(t.tipo, t.id);
      // ordem de compra nesta rodada (mesmos números da lista "Nesta rodada") e o que muda nele
      const minhas = acoesAgora.filter((a) => a.torre === t.idx && a.tipo !== 'remover');
      const ordem = acoesAgora.map((a, k) => (a.torre === t.idx && a.tipo !== 'remover' ? k + 1 : 0)).filter(Boolean);
      const novo = t.desde === rodada;
      const ultAntes = [...e.acoes].reverse().find((a) => a.rodada < rodada && a.torre === t.idx && a.cpDepois);
      const ultAgora = [...minhas].reverse().find((a) => a.cpDepois);
      const muda = !minhas.length ? undefined
        : t.tipo === 'heroi' ? 'herói'
        : minhas.some((a) => a.tipo === 'paragon') ? `Paragon g${t.paragon ?? ''}`
        : novo ? (ultAgora ? `${fmtCp(ultAgora.cpDepois)}` : 'colocar')
        : `${fmtCp(ultAntes?.cpDepois)} → ${fmtCp(ultAgora?.cpDepois)}`;
      const prox = e.acoes.find((a) => a.rodada > rodada && a.torre === t.idx && (a.tipo === 'upgrade' || a.tipo === 'paragon'));
      const proxima = prox ? `r${prox.rodada}: ${prox.tipo === 'paragon' ? 'Paragon' : fmtCp(prox.cpDepois)}` : undefined;
      // fila completa das melhorias dele (pra ver tocando no macaco)
      const fila = t.tipo === 'heroi' ? undefined : e.acoes
        .filter((a) => a.torre === t.idx && (a.tipo === 'upgrade' || a.tipo === 'paragon'))
        .map((a) => ({
          texto: `${a.nomeUpgrade ?? 'Paragon'} → ${a.tipo === 'paragon' ? 'Paragon' : fmtCp(a.cpDepois)} · rodada ${a.rodada} · ${fmtDinheiro(a.preco)}`,
          estado: (a.rodada < rodada ? 'feito' : a.rodada === rodada ? 'agora' : 'depois') as 'feito' | 'agora' | 'depois',
        }));
      return {
        ordem: ordem.length ? ordem : undefined, muda, proxima, novo, fila,
        celula: t.celula!, pct: t.pos ? paraPct(t.pos[0], t.pos[1]) : undefined, macacoId: t.id, tipo: t.tipo === 'heroi' ? 'heroes' : 'towers',
        rotulo: t.tipo === 'heroi' ? `herói nv ${linha?.nivelHeroi ?? 1}` : t.paragon ? `#${t.idx} Paragon g${t.paragon}` : `#${t.idx} ${t.cp.join('-')}`, destaque: e.acoes.some((a) => a.rodada === rodada && a.torre === t.idx),
        cp: t.tipo === 'heroi' || t.paragon ? undefined : t.cp, alcance, nome: `#${t.idx} ${nome}`, chao: tamanhoNoChao(t),
        info: [...(buffs.length ? buffs.map((b) => '✨ ' + b) : ['Sem buff de Vila.']), ...(t.mira ? [`🎯 Mira: ${t.mira}`] : [])],
      };
    });
  const semCelula = e.torres.filter((t) => t.desde <= rodada && (t.ate ?? Infinity) >= rodada && !t.celula);
  const acoesDaRodada = e.acoes.filter((a) => a.rodada === rodada);
  const porRodada = useMemo(() => {
    const m = new Map<number, typeof e.acoes>();
    for (const a of e.acoes) m.set(a.rodada, [...(m.get(a.rodada) || []), a]);
    return [...m.entries()];
  }, [e]);

  return (
    <div className="painel anima-subir p-3 sm:p-4">
      <h3 className="texto-jogo mb-2 text-2xl">{e.nome}</h3>
      <PassoAPasso e={e} d={d} rodada={rodada} irPara={setRodada} />

      {/* rodadas coloridas */}
      <div className="mb-3 flex flex-wrap gap-0.5" aria-label="Rodadas">
        {e.rodadas.map((x) => (
          <button key={x.rodada} type="button" onClick={() => setRodada(x.rodada)} title={`Rodada ${x.rodada}: ${NOME_STATUS[x.status]}${x.motivos.length ? ' — ' + x.motivos.join('; ') : ''}`}
            className={`h-6 min-w-6 rounded border-2 px-0.5 text-[10px] font-black transition-transform hover:scale-110 ${x.rodada === rodada ? 'scale-110 border-black ring-2 ring-yellow-300' : 'border-black/40'}`}
            style={{ background: COR_STATUS[x.status], boxShadow: x.perigosa ? 'inset 0 -3px 0 #ff7a00' : undefined }}>{x.rodada}</button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <span key={rodada} className="texto-jogo anima-numero text-2xl whitespace-nowrap">Rodada {rodada}</span>
            <input type="range" min={d.rodada_inicial} max={d.rodada_final} value={rodada} onChange={(ev) => setRodada(Number(ev.target.value))} className="h-3 w-full accent-green-500" aria-label="Rodada" />
          </div>
          <button type="button" onClick={() => {
            // tela cheia de verdade (esconde as barras do navegador): só com um toque de verdade, senão fica só a camada por cima
            if (navigator.userActivation?.isActive !== false) document.documentElement.requestFullscreen?.().catch(() => {});
            setTelaCheia(true);
          }} className="botao-jogo botao-verde mb-1.5 !px-3 !py-1 text-sm" title="Abre o mapa ocupando a tela toda">⛶ Tela cheia</button>
          <MapaVisual mapa={mapa} marcadores={marcadores} controles />
          {telaCheia && (
            <TelaCheiaMapa
              titulo={e.nome} rodada={rodada} min={d.rodada_inicial} max={d.rodada_final} setRodada={setRodada} fechar={() => setTelaCheia(false)}
              status={linha?.status} acoes={acoesDaRodada}
              mapa={<MapaVisual mapa={mapa} marcadores={marcadores} controles />}
            />
          )}
          {semCelula.length > 0 && <p className="mt-1 text-xs font-bold">Sem casa na grade: {semCelula.map((t) => `#${t.idx} ${nomeTorre(t.tipo, t.id)} (${t.posicao})`).join(' · ')}</p>}
          <Dobra id="grafico-dinheiro" titulo="💰 Dinheiro rodada a rodada" className="mt-3"><GraficoDinheiro rodadas={e.rodadas} atual={rodada} aoEscolher={setRodada} /></Dobra>
        </div>
        <div>
          {linha && <CartaoRodada key={linha.rodada} l={linha} aoVazar={() => anotarVazamento({
            mapa: d.mapa, modo: d.modo, dificuldade: d.dificuldade, rodada: linha.rodada, forca: linha.forca, estrategia: e.nome,
            torres: naRodada.map((t) => (t.tipo === 'heroi' ? `${nomeTorre(t.tipo, t.id)} nv ${linha.nivelHeroi ?? 1}` : `#${t.idx} ${nomeTorre(t.tipo, t.id)} ${t.paragon ? `Paragon g${t.paragon}` : t.cp.join('-')}`)).join('; '),
            ameacas: linha.ameacas, motivos: linha.motivos,
          })} />}
          <div data-janela="nesta-rodada" className="painel-madeira mt-3 p-3">
            <div className="texto-jogo mb-1 text-lg"><TituloJanela aberta={verNesta} mudar={mudarNesta}>Nesta rodada ({acoesDaRodada.length ? `${acoesDaRodada.length} compra${acoesDaRodada.length > 1 ? 's' : ''}` : 'nada'})</TituloJanela></div>
            {verNesta && (acoesDaRodada.length ? acoesDaRodada.map((a, i) => <LinhaAcao key={`${rodada}-${i}`} a={a} n={i + 1} />) : <p className="texto-jogo-fino text-sm">Nada pra comprar: guarde o dinheiro.</p>)}
          </div>
        </div>
      </div>

      <Dobra id="linha-do-tempo" titulo="📜 Linha do tempo" className="mt-5">
      <div className="rolagem max-h-[520px] overflow-y-auto rounded-xl border-2 border-black/30 bg-white/50 p-2">
        {porRodada.map(([r, acs]) => {
          const l = e.rodadas.find((x) => x.rodada === r)!;
          return (
            <div key={r} className="mb-2 border-b border-black/10 pb-2">
              <button type="button" onClick={() => setRodada(r)} className="flex items-center gap-2 font-black hover:underline">
                <span className="inline-block h-3 w-3 rounded-full border border-black" style={{ background: COR_STATUS[l.status] }} />
                Rodada {r} · {fmtDinheiro(l.dinheiroInicio)} disponível
              </button>
              {acs.map((a, i) => <LinhaAcao key={i} a={a} claro />)}
            </div>
          );
        })}
      </div>
      </Dobra>

      <Dobra id="cobertura" titulo="🛡 Cobertura rodada a rodada" className="mt-5">
      {pequena ? (
        <div className="rolagem max-h-[520px] space-y-1.5 overflow-y-auto pr-1">
          {e.rodadas.map((x) => (
            <button key={x.rodada} type="button" onClick={() => setRodada(x.rodada)} className="block w-full rounded-xl border-2 border-black/40 p-2 text-left text-xs text-[#1d2433]" style={{ background: x.status === 'verde' ? '#f3fbef' : x.status === 'amarelo' ? '#fff8d6' : '#ffe3df', boxShadow: `inset 6px 0 0 ${COR_STATUS[x.status]}` }}>
              <span className="flex flex-wrap items-center gap-1.5 pl-1.5">
                <b className="text-sm">Rodada {x.rodada}{x.perigosa ? ' ⚠' : ''}</b>
                <span className="rounded-full border border-black/50 px-1.5 py-px text-[10px] font-black text-black" style={{ background: COR_STATUS[x.status] }}>{NOME_STATUS[x.status]}</span>
                <span className="ml-auto font-black">💪 {fmtX(x.forca)}</span>
              </span>
              <span className="mt-0.5 block pl-1.5 font-bold">💰 {fmtDinheiro(x.dinheiroInicio)} · gasta {x.gasto ? fmtDinheiro(x.gasto) : '—'} · ganha +{fmtDinheiro(x.renda)}</span>
              {x.ameacas.length > 0 && <span className="block pl-1.5 font-semibold">🎈 {x.ameacas.map(nomeAmeaca).join(', ')}</span>}
              {x.motivos.length > 0 && <span className="mt-0.5 block pl-1.5 font-semibold">{x.motivos.join('; ')}</span>}
            </button>
          ))}
        </div>
      ) : (
      <div className="rolagem max-h-[420px] overflow-auto rounded-xl border-2 border-black/40 bg-white">
        <table className="w-full min-w-[620px] text-left text-xs text-[#1d2433]">
          <thead className="sticky top-0 z-[1] bg-[#1f3f73] text-white">
            <tr><th className="p-1">Rodada</th><th className="p-1">Dinheiro</th><th className="p-1">Gasto</th><th className="p-1">Ganha</th><th className="p-1">Força</th><th className="p-1">Ameaças</th><th className="p-1">Situação</th></tr>
          </thead>
          <tbody>
            {e.rodadas.map((x) => (
              <tr key={x.rodada} onClick={() => setRodada(x.rodada)} className="cursor-pointer border-b border-black/10 font-bold hover:brightness-95" style={{ background: x.status === 'verde' ? '#f3fbef' : x.status === 'amarelo' ? '#fff8d6' : '#ffe3df', color: '#1d2433', boxShadow: `inset 6px 0 0 ${COR_STATUS[x.status]}` }}>
                <td className="p-1 pl-3 font-black">{x.rodada}{x.perigosa ? ' ⚠' : ''}</td>
                <td className="p-1">{fmtDinheiro(x.dinheiroInicio)}</td>
                <td className="p-1">{x.gasto ? fmtDinheiro(x.gasto) : '—'}</td>
                <td className="p-1">+{fmtDinheiro(x.renda)}</td>
                <td className="p-1">{fmtX(x.forca)}</td>
                <td className="p-1">{x.ameacas.map(nomeAmeaca).join(', ') || '—'}</td>
                <td className="p-1"><span className="mr-1 inline-block rounded-full border border-black/50 px-1.5 py-px text-[10px] font-black text-black" style={{ background: COR_STATUS[x.status] }}>{NOME_STATUS[x.status]}</span><span className="font-semibold">{x.motivos.join('; ')}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      </Dobra>
    </div>
  );
}

const fmtX = (x: number) => (Number.isFinite(x) ? x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '×' : 'sem balões');

function CartaoRodada({ l, aoVazar }: { l: RodadaSim; aoVazar?: () => void }) {
  const [anotado, setAnotado] = useState(false);
  return (
    <div className="anima-pop rounded-2xl border-4 border-black/60 p-3" style={{ background: COR_STATUS[l.status] + '55' }}>
      <div className="texto-jogo text-xl">{NOME_STATUS[l.status]}</div>
      {(l.perigosa || l.nivelHeroi) && <div className="mt-1 flex flex-wrap gap-1.5 text-xs font-black">
        {l.perigosa && <span className="rounded-full border-2 border-black bg-orange-300 px-2 py-0.5" title="Ameaça nova ou muito mais vida que as rodadas anteriores. Sem poder perder vida, o plano pede 2× a vida dela.">⚠ Rodada perigosa</span>}
        {l.nivelHeroi && <span key={l.nivelHeroi} className="anima-estouro rounded-full border-2 border-black bg-yellow-300 px-2 py-0.5" title="O herói ganha XP no fim de cada rodada e sobe de nível sozinho">⭐ Herói nível {l.nivelHeroi}</span>}
      </div>}
      <div className="mt-1 grid grid-cols-2 gap-1 text-sm font-extrabold">
        <span>💰 Início: {fmtDinheiro(l.dinheiroInicio)}</span>
        <span>🛒 Gasto: {fmtDinheiro(l.gasto)}</span>
        <span>🏦 Sobra: {fmtDinheiro(l.dinheiroFim)}</span>
        <span>➕ Ganha: {fmtDinheiro(l.renda)}</span>
        <span title="Força estimada ÷ vida da rodada">💪 Força: {fmtX(l.forca)}</span>
        <span title="Quanto de dano todos os balões desta rodada aguentam juntos (com os filhos). NÃO é a sua vida.">🎈 Vida dos balões: {Math.round(l.vidaNormal).toLocaleString('pt-BR')}{l.vidaMoab ? ` + ${Math.round(l.vidaMoab).toLocaleString('pt-BR')} MOAB` : ''}</span>
      </div>
      {l.ameacas.length > 0 && <p className="mt-1 text-xs font-bold">Ameaças: {l.ameacas.join(', ')}</p>}
      {l.motivos.map((m) => <p key={m} className="mt-1 text-sm font-extrabold">• {m}</p>)}
      {aoVazar && (anotado
        ? <p className="anima-pop mt-2 text-sm font-black">✅ Anotado: vazou na rodada {l.rodada} (a conta dava {fmtX(l.forca)}). Veja em "Suas partidas", lá em cima.</p>
        : <button type="button" className="botao-jogo botao-cinza mt-2 !px-2 !py-1 text-xs" title="Jogou esse plano e balão passou nesta rodada? Anote: o site usa isso pra acertar a conta" onClick={() => { aoVazar(); setAnotado(true); }}>😬 Vazou nesta rodada no jogo</button>)}
    </div>
  );
}

function LinhaAcao({ a, claro = false, n }: { a: Estrategia['acoes'][number]; claro?: boolean; n?: number }) {
  // no celular o "por quê" fica escondido atrás do botão ℹ (é muito texto)
  const pequena = useTelaPequena();
  const [ver, setVer] = useState(false);
  const nome = nomeTorre(a.tipo === 'heroi' ? 'heroi' : 'macaco', a.id);
  const texto = a.tipo === 'remover' ? `Remover o obstáculo ${a.posicao}`
    : a.tipo === 'paragon' ? `Comprar o Paragon ${a.nomeUpgrade} (grau ${a.tier}): vira o ${nome} #${a.torre}`
    : a.tipo === 'colocar' ? `Colocar ${nome} #${a.torre} em ${a.posicao}`
    : a.tipo === 'heroi' ? `Colocar o herói ${nome} em ${a.posicao}`
      : `Comprar ${a.nomeUpgrade} no ${nome} #${a.torre} → ${a.cpDepois!.join('-')}`;
  return (
    <div className={`flex items-start gap-2 py-0.5 ${claro ? 'text-sm' : 'texto-jogo-fino text-sm'}`}>
      {n != null && <span className="mt-0.5 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border-2 border-black bg-yellow-300 font-jogo text-xs text-black [text-shadow:none]" title="Mesmo número da bolinha no mapa">{n}</span>}
      {a.tipo === 'remover'
        ? <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-black bg-amber-700 text-sm" aria-hidden>🪓</span>
        : <IconeTorre id={a.id} tipo={a.tipo === 'heroi' ? 'heroes' : 'towers'} categoria={macacoPorId(a.id)?.categoria} tamanho={24} />}
      <div className="min-w-0 flex-1">
        <span className="font-extrabold">{texto}</span> <span className="font-black">· {fmtDinheiro(a.preco)}</span>
        {a.semFolga && <span className="ml-1 rounded bg-yellow-300 px-1 text-[10px] font-black text-black [text-shadow:none]">pouca reserva</span>}
        {pequena && !ver
          ? <button type="button" onClick={() => setVer(true)} className={`block text-[11px] font-black underline ${claro ? 'text-sky-800' : 'text-yellow-200'}`}>ℹ Por quê · sobra {fmtDinheiro(a.dinheiroDepois)}</button>
          : <div className={`text-[11px] ${claro ? 'text-black/60' : ''}`}>{a.motivo} · sobra {fmtDinheiro(a.dinheiroDepois)}{pequena && <button type="button" onClick={() => setVer(false)} className="ml-1 font-black underline">esconder</button>}</div>}
      </div>
    </div>
  );
}

/* ---------- Gráfico de dinheiro (SVG simples, sem biblioteca) ---------- */
function GraficoDinheiro({ rodadas, atual, aoEscolher }: { rodadas: RodadaSim[]; atual: number; aoEscolher: (r: number) => void }) {
  if (!rodadas.length) return null;
  const L = 600, A = 160, m = 4;
  const max = Math.max(...rodadas.map((x) => x.dinheiroInicio), 1);
  const x = (i: number) => m + (i / Math.max(1, rodadas.length - 1)) * (L - 2 * m);
  const y = (v: number) => A - m - (v / max) * (A - 2 * m - 14);
  const linhaInicio = rodadas.map((r, i) => `${x(i)},${y(r.dinheiroInicio)}`).join(' ');
  const linhaSobra = rodadas.map((r, i) => `${x(i)},${y(r.dinheiroFim)}`).join(' ');
  const iAtual = rodadas.findIndex((r) => r.rodada === atual);
  const larg = (L - 2 * m) / rodadas.length;
  return (
    <div className="mt-3 rounded-xl border-2 border-black/40 bg-white/70 p-2">
      <div className="flex flex-wrap items-center gap-3 text-xs font-extrabold">
        <span>💰 Dinheiro por rodada</span>
        <span className="flex items-center gap-1"><span className="inline-block h-1 w-4 bg-green-600" /> no começo da rodada</span>
        <span className="flex items-center gap-1"><span className="inline-block h-1 w-4 bg-sky-600" /> depois de gastar</span>
        <span className="ml-auto">máx. {fmtDinheiro(max)}</span>
      </div>
      <svg viewBox={`0 0 ${L} ${A}`} className="h-40 w-full cursor-pointer" role="img" aria-label="Gráfico de dinheiro por rodada"
        onClick={(ev) => {
          const box = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
          const i = Math.round(((ev.clientX - box.left) / box.width) * (rodadas.length - 1));
          const r = rodadas[Math.max(0, Math.min(rodadas.length - 1, i))];
          if (r) aoEscolher(r.rodada);
        }}>
        {rodadas.map((r, i) => r.status !== 'verde' && <rect key={r.rodada} x={x(i) - larg / 2} y={A - 10} width={Math.max(2, larg)} height={8} fill={COR_STATUS[r.status]} />)}
        <polyline points={linhaInicio} fill="none" stroke="#16a34a" strokeWidth={2.5} />
        <polyline points={linhaSobra} fill="none" stroke="#0284c7" strokeWidth={1.5} strokeDasharray="4 3" />
        {iAtual >= 0 && <line x1={x(iAtual)} x2={x(iAtual)} y1={0} y2={A} stroke="#000" strokeWidth={1.5} />}
      </svg>
      <p className="text-[11px] font-bold text-black/60">Faixa colorida embaixo: rodadas com pouca folga (amarelo) ou com o plano fraco, balão passa (vermelho). Clique no gráfico pra ir pra rodada.</p>
    </div>
  );
}

/** Suas partidas: as rodadas em que vazou no jogo e o ajuste da conta que sai delas. */
function MinhasPartidas({ d, setD }: { d: TDesafio; setD: (f: (x: TDesafio) => TDesafio) => void }) {
  const lista = useVazamentos();
  const fator = fatorCalibracao(lista);
  const ligado = (d.calibracao ?? 1) > 1;
  // a lista mudou: o ajuste ligado acompanha o fator novo
  useEffect(() => {
    if (ligado && d.calibracao !== fator) setD((x) => ({ ...x, calibracao: fator > 1 ? fator : null }));
  }, [fator]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Caixa titulo="😬 Suas partidas (acertar a conta)">
      <p className="text-sm font-bold">Jogou um plano do site e balão passou? Abra a estratégia, vá até a rodada e toque em <b>😬 Vazou nesta rodada no jogo</b>. A conta aprende com isso.</p>
      {lista.length === 0 ? <p className="mt-1 text-sm font-semibold">Nenhuma anotada ainda.</p> : (
        <ul className="mt-2 space-y-1 text-sm font-bold">
          {lista.map((v, i) => (
            <li key={v.quando + i} className="flex flex-wrap items-center gap-2 rounded-lg bg-black/20 px-2 py-1">
              <span>Rodada {v.rodada} · {mapaPorId(v.mapa)?.nome.pt ?? v.mapa} · {modoPorId(v.modo).nome_pt ?? v.modo} · a conta dava {fmtX(v.forca)} · {v.estrategia}</span>
              <button type="button" className="botao-passo menos ml-auto !w-auto !rounded-md px-1.5 !text-[10px]" onClick={() => apagarVazamento(i)} aria-label="Apagar">apagar</button>
            </li>
          ))}
        </ul>
      )}
      {lista.length > 0 && <BotaoCopiarPartidas lista={lista} />}
      {fator > 1 ? (
        <label className="mt-2 flex items-center gap-2 text-sm font-black">
          <input type="checkbox" className="h-5 w-5" checked={ligado} onChange={(ev) => setD((x) => ({ ...x, calibracao: ev.target.checked ? fator : null }))} />
          Usar minhas partidas: dividir a força por {fator.toLocaleString('pt-BR')}× (a conta dava isso, no meio das vezes, nas rodadas que vazaram)
        </label>
      ) : lista.length > 0 && <p className="mt-1 text-sm font-semibold">Nas rodadas anotadas a conta já dizia que não dava (força abaixo de 1×): nada pra ajustar.</p>}
    </Caixa>
  );
}

/** Copia as partidas anotadas pra colar no chat. Se o navegador não deixar copiar, mostra o texto pra copiar à mão. */
function BotaoCopiarPartidas({ lista }: { lista: ReturnType<typeof useVazamentos> }) {
  const [estado, setEstado] = useState<null | 'ok' | 'mao'>(null);
  const texto = textoParaCopiar(lista, (id) => mapaPorId(id)?.nome.pt ?? id);
  useEffect(() => { if (estado !== 'ok') return; const t = setTimeout(() => setEstado(null), 3000); return () => clearTimeout(t); }, [estado]);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setEstado('ok'); } catch { setEstado('mao'); }
  };
  return (
    <div className="mt-2">
      <button type="button" className="botao-jogo botao-verde !px-3 !py-1 text-sm" onClick={copiar} title="Copia as partidas anotadas pra você colar no chat do assistente">📋 Copiar minhas partidas</button>
      {estado === 'ok' && <span className="anima-pop ml-2 text-sm font-black">✅ Copiado! Cole no chat.</span>}
      {estado === 'mao' && (
        <div className="mt-2">
          <p className="text-sm font-bold">O navegador não deixou copiar sozinho. Segure o dedo no texto, escolha "Selecionar tudo" e copie:</p>
          <textarea readOnly value={texto} rows={6} className="mt-1 w-full rounded-lg border-2 border-black/40 bg-white p-1 font-mono text-xs text-black" onFocus={(ev) => ev.currentTarget.select()} />
        </div>
      )}
    </div>
  );
}

/** Mapa da estratégia na tela toda: rodada em cima (◀ ▶), mapa no meio do tamanho que couber, compras da rodada embaixo. */
function TelaCheiaMapa({ titulo, rodada, min, max, setRodada, fechar, status, acoes, mapa }: {
  titulo: string; rodada: number; min: number; max: number; setRodada: (r: number) => void; fechar: () => void;
  status?: RodadaSim['status']; acoes: Estrategia['acoes']; mapa: ReactNode;
}) {
  const [verCompras, setVerCompras] = useState(true);
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // saiu da tela cheia pelo navegador (Esc, botão voltar): fecha também
    let entrou = false;
    const saiu = () => { if (document.fullscreenElement) entrou = true; else if (entrou) fechar(); };
    document.addEventListener('fullscreenchange', saiu);
    return () => {
      document.removeEventListener('fullscreenchange', saiu);
      document.body.style.overflow = antes;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') fechar();
      if (ev.key === 'ArrowLeft' && rodada > min) setRodada(rodada - 1);
      if (ev.key === 'ArrowRight' && rodada < max) setRodada(rodada + 1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [rodada]); // eslint-disable-line react-hooks/exhaustive-deps

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#0d2244]" role="dialog" aria-modal="true" aria-label="Mapa em tela cheia">
      <div className="flex flex-wrap items-center gap-2 px-2 py-1.5">
        <button type="button" className="botao-jogo botao-cinza !px-3 !py-0.5 font-sans text-base disabled:opacity-40" aria-label="Rodada anterior" disabled={rodada <= min} onClick={() => setRodada(rodada - 1)}><span className="font-sans">◀</span></button>
        <span key={rodada} className="texto-jogo anima-numero flex items-center gap-1.5 text-xl whitespace-nowrap">
          {status && <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-black" style={{ background: COR_STATUS[status] }} />}
          Rodada {rodada}
        </span>
        <button type="button" className="botao-jogo botao-verde !px-3 !py-0.5 font-sans text-base disabled:opacity-40" aria-label="Próxima rodada" disabled={rodada >= max} onClick={() => setRodada(rodada + 1)}><span className="font-sans">▶</span></button>
        <input type="range" min={min} max={max} value={rodada} onChange={(ev) => setRodada(Number(ev.target.value))} className="h-3 min-w-24 flex-1 accent-green-500" aria-label="Rodada" />
        <span className="texto-jogo-fino hidden max-w-[30%] truncate text-sm md:inline">{titulo}</span>
        <button type="button" onClick={fechar} className="botao-jogo botao-vermelho !px-3 !py-1 text-sm" aria-label="Fechar tela cheia">X Fechar</button>
      </div>
      <div className="rolagem min-h-0 flex-1 overflow-auto px-2 [&>div>div>p]:!text-white/80">
        {/* o mapa ocupa a largura toda, mas sem passar da altura da tela (a imagem é 1024 × 716) */}
        <div className="mx-auto" style={{ width: 'min(100%, calc((100dvh - 7.5rem) * 1.43))' }}>{mapa}</div>
      </div>
      <div className="px-2 py-1.5">
        <button type="button" onClick={() => setVerCompras((v) => !v)} className="texto-jogo-fino text-sm underline">{verCompras ? '▾' : '▸'} Nesta rodada ({acoes.length ? `${acoes.length} compra${acoes.length > 1 ? 's' : ''}` : 'nada pra comprar'})</button>
        {verCompras && acoes.length > 0 && (
          <div className="rolagem mt-1 max-h-[22dvh] overflow-y-auto rounded-lg bg-black/25 px-2 py-1">
            {acoes.map((a, i) => <LinhaAcao key={i} a={a} n={i + 1} />)}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
