// Tela DESAFIO DO DIA: formulário, estratégias geradas e simulador rodada a rodada.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Dificuldade } from '../tipos';
import { HEROIS, MACACOS, MAPAS, MAPAS_COM_AREAS, MK, MK_ULTIMO, MK_VERSAO, heroiPorId, macacoPorId, mapaPorId } from '../dados';
import { Botao, DIFICULDADES, IconeTorre, Titulo, useDificuldade } from '../componentes/ui';
import MapaVisual, { type Marcador } from '../componentes/MapaVisual';
import PassoAPasso from '../componentes/PassoAPasso';
import { carregarAreas } from '../logica/carregarAreas';
import { carregarChefoes, useChefoes } from '../logica/carregarChefoes';
import { GradeChefoes } from '../componentes/Chefoes';
import { paraPct } from '../logica/areas';
import { fmtDinheiro, type Crosspath } from '../logica/torres';
import {
  AVISOS_SIMULADOR, MODOS, desafioDeTeste, desafioPadrao, desafioParaModo, fimDoEventoChefe, gerarEstrategias, modoPorId, pontosMKAtivos,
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
const NOME_STATUS: Record<Status, string> = { verde: 'Com folga', amarelo: 'Pouca folga', vermelho: 'Sem cobertura' };
const nomeTorre = (tipo: string, id: string) => (tipo === 'heroi' ? heroiPorId(id)?.nome.pt : macacoPorId(id)?.nome.pt) || id;
const NOME_ARVORE: Record<string, string> = { Primary: 'Primário', Military: 'Militar', Magic: 'Mágico', Support: 'Suporte', Heroes: 'Heróis', Powers: 'Poderes' };

function Secao({ titulo, children, extra }: { titulo: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="painel anima-pop mb-4 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="texto-jogo text-2xl">{titulo}</h3>
        <div className="ml-auto flex flex-wrap gap-2">{extra}</div>
      </div>
      {children}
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
  const [resultado, setResultado] = useState<{ r: Resultado; d: TDesafio } | null>(null);
  const [calculando, setCalculando] = useState(false);
  const { setDif } = useDificuldade();
  const fimDoFormulario = useRef<HTMLDivElement>(null);
  // depois de gerar, leva a tela até as estratégias (no celular elas ficam bem lá embaixo)
  useEffect(() => {
    if (resultado) fimDoFormulario.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }, [resultado?.r]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { localStorage.setItem(CHAVE, JSON.stringify(d)); }, [d]);

  const muda = (p: Partial<TDesafio>) => setD((x) => ({ ...x, ...p }));
  const mudaMod = (p: Partial<TDesafio['modificadores']>) => setD((x) => ({ ...x, modificadores: { ...x.modificadores, ...p } }));
  const modo = modoPorId(d.modo);

  const escolherModo = (id: string) => setD((x) => desafioParaModo(x, id));

  const gerar = () => {
    setCalculando(true);
    setDif(d.dificuldade); // o resto do site passa a mostrar os preços dessa dificuldade
    const usado = structuredClone(d);
    // áreas do jogo do mapa (se tiver) e os chefões: os arquivos são baixados só agora
    Promise.all([carregarAreas(usado.mapa), usado.modo === 'chefe' ? carregarChefoes() : Promise.resolve(null)]).then(([areas, chefes]) => {
      setTimeout(() => { setResultado({ r: gerarEstrategias(usado, areas, chefes), d: usado }); setCalculando(false); }, 30);
    });
  };

  const mapasOrdenados = useMemo(() => {
    const ordem = { Beginner: 0, Intermediate: 1, Advanced: 2, Expert: 3 } as const;
    return [...MAPAS].sort((a, b) => ordem[a.dificuldade] - ordem[b.dificuldade] || a.nome.pt.localeCompare(b.nome.pt));
  }, []);
  const mapa = mapaPorId(d.mapa);

  return (
    <div>
      <Titulo className="mb-3">📅 Desafio do Dia</Titulo>
      <p className="texto-jogo-fino mb-4 text-lg">Preencha como está no jogo e aperte <b>Gerar estratégias</b>. Fica salvo neste navegador.</p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <Secao titulo="🗺 Partida" extra={<Botao cor="botao-amarelo" className="text-sm" onClick={() => { setD(desafioDeTeste()); setResultado(null); }} titulo="Só Dart + Boomerang + Ninja, tier máximo 3, dinheiro em dobro">🧪 Desafio de teste</Botao>}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Campo rotulo="Mapa" className="col-span-2 sm:col-span-1">
                <select value={d.mapa} onChange={(e) => muda({ mapa: e.target.value })} className={estiloEntrada}>
                  {mapasOrdenados.map((m) => <option key={m.id} value={m.id}>{m.nome.pt}{MAPAS_COM_AREAS.has(m.id) ? ' ✓' : ''}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Modo" className="col-span-2 sm:col-span-1">
                <select value={d.modo} onChange={(e) => escolherModo(e.target.value)} className={estiloEntrada}>
                  {MODOS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Preços de" dica="Dificuldade usada nos preços">
                <select value={d.dificuldade} onChange={(e) => muda({ dificuldade: e.target.value as Dificuldade })} className={estiloEntrada}>
                  {DIFICULDADES.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Rodada inicial">
                <input type="number" min={1} max={140} value={d.rodada_inicial} onChange={(e) => muda({ rodada_inicial: Number(e.target.value) })} className={estiloEntrada} />
              </Campo>
              <Campo rotulo="Rodada final">
                <input type="number" min={1} max={140} value={d.rodada_final} onChange={(e) => muda({ rodada_final: Number(e.target.value) })} className={estiloEntrada} />
              </Campo>
              <Campo rotulo="Dinheiro inicial">
                <input type="number" min={0} step={50} value={d.dinheiro_inicial} onChange={(e) => muda({ dinheiro_inicial: Number(e.target.value) })} className={estiloEntrada} />
              </Campo>
              <Campo rotulo="Vidas">
                <input type="number" min={1} value={d.vidas} onChange={(e) => muda({ vidas: Number(e.target.value) })} className={estiloEntrada} />
              </Campo>
            </div>
            {mapa && (
              <p className="mt-2 text-xs font-bold text-black/60">
                {mapa.caminho ? '✓ Este mapa tem o caminho traçado: o site sugere a casa da grade de cada macaco.' : '⚠ Este mapa ainda não tem o caminho traçado: as posições ficam como "perto da pista". (Mapas com ✓ têm caminho.)'}
              </p>
            )}
            {modo.nota && <p className="mt-1 text-xs font-bold text-amber-800">ℹ {modo.nota}</p>}
            {modo.indisponivel && <p className="mt-1 text-sm font-extrabold text-red-700">⛔ {modo.indisponivel}</p>}
          </Secao>

          {d.modo === 'chefe' && <SecaoChefe d={d} setD={setD} />}

          <Secao titulo="⚙ Modificadores">
            <div className="grid gap-2 sm:grid-cols-2">
              <Marcar v={d.modificadores.dinheiro_dobro} on={(v) => { mudaMod({ dinheiro_dobro: v }); if (modo.sem_renda) return; if (v && d.dinheiro_inicial === modo.dinheiro) muda({ dinheiro_inicial: modo.dinheiro * 2 }); if (!v && d.dinheiro_inicial === modo.dinheiro * 2) muda({ dinheiro_inicial: modo.dinheiro }); }} texto="💰 Dinheiro em dobro" dica="Dobra estouros e bônus de fim de rodada (e o dinheiro inicial do modo)" />
              <Marcar v={d.modificadores.poderes} on={(v) => mudaMod({ poderes: v })} texto="⚡ Poderes liberados" dica="O simulador nunca usa poderes" />
              <Marcar v={d.modificadores.vender} on={(v) => mudaMod({ vender: v })} texto="💸 Pode vender" dica="O simulador nunca vende" />
              <Marcar v={d.modificadores.renda_extra} on={(v) => mudaMod({ renda_extra: v })} texto="🍌 Renda extra (fazendas etc.)" dica="As estratégias não usam Banana Farm" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Pct rotulo="Velocidade dos balões" v={d.modificadores.velocidade_baloes_pct} on={(v) => mudaMod({ velocidade_baloes_pct: v })} />
              <Pct rotulo="Vida dos balões" v={d.modificadores.vida_baloes_pct} on={(v) => mudaMod({ vida_baloes_pct: v })} />
              <Pct rotulo="Vida da Cerâmica" v={d.modificadores.vida_ceramica_pct} on={(v) => mudaMod({ vida_ceramica_pct: v })} />
              <Pct rotulo="Vida dos MOABs" v={d.modificadores.vida_moab_pct} on={(v) => mudaMod({ vida_moab_pct: v })} />
            </div>
            <p className="mt-2 text-xs font-bold text-black/60">Poderes, vender e renda extra ficam guardados no desafio, mas as estratégias nunca dependem deles.</p>
          </Secao>

          <SecaoMK d={d} mudaMod={mudaMod} chimps={!!modo.chimps} />
        </div>

        <div>
          <SecaoMacacos d={d} setD={setD} categorias={modo.categorias} />
          <Secao titulo="⭐ Heróis liberados" extra={<>
            <Botao cor="botao-verde" className="!px-2 !py-1 text-xs" onClick={() => muda({ herois: HEROIS.map((h) => h.id) })}>Todos</Botao>
            <Botao cor="botao-cinza" className="!px-2 !py-1 text-xs" onClick={() => muda({ herois: [] })}>Nenhum</Botao>
          </>}>
            <div className="flex flex-wrap gap-2">
              {HEROIS.map((h) => {
                const on = d.herois.includes(h.id);
                return (
                  <button key={h.id} type="button" onClick={() => muda({ herois: on ? d.herois.filter((x) => x !== h.id) : [...d.herois, h.id] })}
                    className={`flex items-center gap-1 rounded-full border-2 border-black px-2 py-0.5 text-xs font-extrabold transition-transform hover:scale-105 active:scale-95 ${on ? 'bg-yellow-300' : 'bg-white/60 opacity-60'}`}>
                    <IconeTorre id={h.id} tipo="heroes" tamanho={22} /> {h.nome.pt}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs font-bold text-black/60">O motor testa os 3 heróis liberados que mais rendem pelo preço (no nível inicial).</p>
          </Secao>
        </div>
      </div>

      <div className="my-5 flex justify-center">
        <button type="button" onClick={gerar} disabled={calculando} className={`botao-jogo botao-verde w-full max-w-md px-8 py-3 text-2xl sm:w-auto`}>
          {calculando ? <><span className="anima-girar">🎯</span> Calculando...</> : '🎯 Gerar estratégias'}
        </button>
      </div>

      <div ref={fimDoFormulario} className="scroll-mt-4" />
      {resultado && JSON.stringify(resultado.d) !== JSON.stringify(d) && (
        <p className="painel mb-3 p-3 text-center font-extrabold text-amber-800">⚠ Você mudou o formulário depois de gerar. O plano abaixo é do formulário antigo: aperte <b>Gerar estratégias</b> de novo.</p>
      )}
      {resultado && <Resultados r={resultado.r} d={resultado.d} />}
    </div>
  );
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
    <Secao titulo="👑 Chefão" extra={<>
      <Botao cor="botao-azul" ativo={!ch.elite} className="!px-2 !py-1 text-xs" onClick={() => muda({ elite: false })}>Normal</Botao>
      <Botao cor="botao-vermelho" ativo={ch.elite} className="!px-2 !py-1 text-xs" onClick={() => muda({ elite: true })}>Elite</Botao>
    </>}>
      <GradeChefoes escolhido={ch.id} elite={ch.elite} aoEscolher={(x) => muda({ id: x.id })} />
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
      </div>
      {c && (
        <div key={`${ch.id}-${ch.elite}`} className="anima-pop mt-3 rounded-xl border-2 border-black/40 bg-white/70 p-2 text-sm font-bold">
          <p><b>{c.nome.pt}{ch.elite ? ' Elite' : ''}</b> · {c.titulo.pt}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {lista.slice(0, ch.tiers).map((t) => (
              <span key={t.tier} className="rounded-full border-2 border-black/50 bg-purple-100 px-2 py-0.5 text-xs">Tier {t.tier} · rodada {40 + 20 * (t.tier - 1)} · ❤️ {Math.round(t.vida * (1 + (ch.jogadores - 1) * 0.2)).toLocaleString('pt-BR')}</span>
            ))}
          </div>
          {lista[0]?.nao_estouram.length ? <p className="mt-1 text-red-700">Não leva dano de {lista[0].nao_estouram.join(', ')}.</p> : null}
        </div>
      )}
      <p className="mt-2 text-xs font-bold text-black/60">Dinheiro inicial, vidas, dificuldade e mapa mudam a cada evento (vêm do servidor do jogo): copie da tela do evento nos campos de cima.</p>
    </Secao>
  );
}

function Marcar({ v, on, texto, dica }: { v: boolean; on: (v: boolean) => void; texto: string; dica?: string }) {
  return (
    <label title={dica} className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 border-black/60 px-2 py-1 font-extrabold transition-colors ${v ? 'bg-green-200' : 'bg-white/50'}`}>
      <input type="checkbox" checked={v} onChange={(e) => on(e.target.checked)} className="h-4 w-4 accent-green-600" />
      {texto}
    </label>
  );
}
function Pct({ rotulo, v, on }: { rotulo: string; v: number; on: (v: number) => void }) {
  return (
    <Campo rotulo={rotulo}>
      <div className="flex items-center gap-1">
        <input type="number" min={10} max={1000} step={5} value={v} onChange={(e) => on(Number(e.target.value) || 100)} className={estiloEntrada + ' w-20'} />
        <span className="font-black">%</span>
      </div>
    </Campo>
  );
}

/* ---------- Macacos liberados, tier máximo e limite ---------- */
function SecaoMacacos({ d, setD, categorias }: { d: TDesafio; setD: (f: (x: TDesafio) => TDesafio) => void; categorias?: string[] }) {
  const [tierTodos, setTierTodos] = useState(5);
  const mudaM = (id: string, p: Partial<TDesafio['macacos'][string]>) => setD((x) => ({ ...x, macacos: { ...x.macacos, [id]: { ...x.macacos[id], ...p } } }));
  const todos = (f: (id: string) => Partial<TDesafio['macacos'][string]>) => setD((x) => ({ ...x, macacos: Object.fromEntries(Object.entries(x.macacos).map(([id, c]) => [id, { ...c, ...f(id) }])) }));
  const liberados = MACACOS.filter((m) => d.macacos[m.id]?.liberado).length;
  return (
    <Secao titulo={`🐵 Macacos (${liberados} liberados)`} extra={<>
      <Botao cor="botao-verde" className="!px-2 !py-1 text-xs" onClick={() => todos(() => ({ liberado: true }))}>Todos</Botao>
      <Botao cor="botao-cinza" className="!px-2 !py-1 text-xs" onClick={() => todos(() => ({ liberado: false }))}>Nenhum</Botao>
      <span className="flex items-center gap-1 text-xs font-extrabold">Tier máx. de todos:
        <select value={tierTodos} onChange={(e) => { const t = Number(e.target.value); setTierTodos(t); todos(() => ({ tier_max: [t, t, t] })); }} className={estiloEntrada + ' !py-0'}>
          {[0, 1, 2, 3, 4, 5].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </span>
    </>}>
      {categorias && <p className="mb-2 text-xs font-extrabold text-amber-800">ℹ Este modo só aceita macacos {categorias.join(', ')}: os outros são ignorados.</p>}
      <div className="rolagem grid gap-1.5 sm:max-h-[520px] sm:grid-cols-2 sm:overflow-x-hidden sm:overflow-y-auto sm:pr-1 lg:grid-cols-1 xl:grid-cols-2">
        {MACACOS.map((m) => {
          const c = d.macacos[m.id];
          const fora = categorias && !categorias.includes(m.categoria);
          return (
            <div key={m.id} className={`flex items-center gap-2 rounded-xl border-2 border-black/50 px-2 py-1 transition-opacity ${c.liberado && !fora ? 'bg-sky-100' : 'bg-white/40 opacity-55'}`}>
              <input type="checkbox" checked={c.liberado} onChange={(e) => mudaM(m.id, { liberado: e.target.checked })} className="h-4 w-4 accent-green-600" aria-label={`Liberar ${m.nome.pt}`} />
              <IconeTorre id={m.id} categoria={m.categoria} tamanho={30} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-black">{m.nome.pt}</div>
                <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold">
                  <span title="Tier máximo em cada caminho (cima-meio-baixo)">Tier:</span>
                  {[0, 1, 2].map((i) => (
                    <select key={i} value={c.tier_max[i]} aria-label={`Tier máximo do caminho ${i + 1}`} onChange={(e) => { const t = [...c.tier_max] as Crosspath; t[i] = Number(e.target.value); mudaM(m.id, { tier_max: t }); }} className="rounded border border-black bg-white px-0.5">
                      {[0, 1, 2, 3, 4, 5].map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  ))}
                  <span className="ml-1" title="Quantos desse macaco pode colocar (vazio = sem limite)">Máx.:</span>
                  <input type="number" min={0} value={c.limite ?? ''} placeholder="∞" onChange={(e) => mudaM(m.id, { limite: e.target.value === '' ? null : Number(e.target.value) })} className="w-9 rounded border border-black bg-white px-0.5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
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
          {r.avisos.map((a) => <p key={a} className="font-bold text-amber-800">⚠ {a}</p>)}
          <button type="button" onClick={() => setVerAvisos(!verAvisos)} className="font-extrabold text-sky-800 underline">{verAvisos ? '▾' : '▸'} Como a conta é feita (é estimativa, não garantia)</button>
          {verAvisos && <ul className="mt-1 list-disc pl-5 font-semibold">{AVISOS_SIMULADOR.map((a) => <li key={a}>{a}</li>)}</ul>}
        </div>
      )}

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        {r.estrategias.map((x, i) => (
          <button key={x.id} type="button" onClick={() => setSel(i)} className={`painel anima-pop p-3 text-left transition-transform duration-200 ease-[cubic-bezier(.3,1.8,.5,1)] hover:-translate-y-1 hover:scale-[1.02] active:scale-95 active:duration-75 ${i === sel ? '-translate-y-1 ring-4 ring-yellow-300' : ''}`} style={{ animationDelay: `${i * 70}ms` }}>
            <div className="texto-jogo text-xl">{i + 1}º · {x.nome}</div>
            <p className="text-xs font-semibold text-black/70">{x.descricao}</p>
            <div className="mt-2 flex flex-wrap gap-1 text-xs font-black">
              <Pilula cor={COR_STATUS.verde}>{x.rodadas.length - x.vermelhas - x.amarelas} ✓</Pilula>
              <Pilula cor={COR_STATUS.amarelo}>{x.amarelas} pouca folga</Pilula>
              <Pilula cor={COR_STATUS.vermelho}>{x.vermelhas} sem cobertura</Pilula>
            </div>
            <div className="mt-1 text-xs font-bold">{x.tiposDiferentes} tipos de macaco · {x.torres.length} no mapa · {x.acoes.length} ações · gasta {fmtDinheiro(x.gastoTotal)}</div>
          </button>
        ))}
      </div>

      {e && <DetalheEstrategia key={e.id + sel} e={e} d={d} />}
    </div>
  );
}

function Pilula({ cor, children }: { cor: string; children: ReactNode }) {
  return <span className="rounded-full border-2 border-black px-2 py-0.5" style={{ background: cor }}>{children}</span>;
}

function DetalheEstrategia({ e, d }: { e: Estrategia; d: TDesafio }) {
  const [rodada, setRodada] = useState(d.rodada_inicial);
  const mapa = mapaPorId(d.mapa)!;
  const linha = e.rodadas.find((x) => x.rodada === rodada);
  const acoesAte = e.acoes.filter((a) => a.rodada <= rodada);
  const marcadores: Marcador[] = e.torres
    .filter((t) => t.desde <= rodada && t.celula)
    .map((t) => {
      const ult = [...acoesAte].reverse().find((a) => a.torre === t.idx && a.cpDepois);
      return { celula: t.celula!, pct: t.pos ? paraPct(t.pos[0], t.pos[1]) : undefined, macacoId: t.id, tipo: t.tipo === 'heroi' ? 'heroes' : 'towers', rotulo: t.tipo === 'heroi' ? 'herói' : `#${t.idx} ${(ult?.cpDepois ?? [0, 0, 0]).join('-')}`, destaque: e.acoes.some((a) => a.rodada === rodada && a.torre === t.idx) };
    });
  const semCelula = e.torres.filter((t) => t.desde <= rodada && !t.celula);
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
            style={{ background: COR_STATUS[x.status] }}>{x.rodada}</button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <span key={rodada} className="texto-jogo anima-numero text-2xl whitespace-nowrap">Rodada {rodada}</span>
            <input type="range" min={d.rodada_inicial} max={d.rodada_final} value={rodada} onChange={(ev) => setRodada(Number(ev.target.value))} className="h-3 w-full accent-green-500" aria-label="Rodada" />
          </div>
          <MapaVisual mapa={mapa} marcadores={marcadores} />
          {semCelula.length > 0 && <p className="mt-1 text-xs font-bold">Sem casa na grade: {semCelula.map((t) => `#${t.idx} ${nomeTorre(t.tipo, t.id)} (${t.posicao})`).join(' · ')}</p>}
          <GraficoDinheiro rodadas={e.rodadas} atual={rodada} aoEscolher={setRodada} />
        </div>
        <div>
          {linha && <CartaoRodada key={linha.rodada} l={linha} />}
          <div className="painel-madeira mt-3 p-3">
            <div className="texto-jogo mb-1 text-lg">Nesta rodada</div>
            {acoesDaRodada.length ? acoesDaRodada.map((a, i) => <LinhaAcao key={i} a={a} />) : <p className="texto-jogo-fino text-sm">Nada pra comprar: guarde o dinheiro.</p>}
          </div>
        </div>
      </div>

      <h4 className="texto-jogo mt-5 mb-2 text-2xl">📜 Linha do tempo</h4>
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

      <h4 className="texto-jogo mt-5 mb-2 text-2xl">🛡 Cobertura rodada a rodada</h4>
      <div className="rolagem max-h-[420px] overflow-auto rounded-xl border-2 border-black/30">
        <table className="w-full min-w-[620px] text-left text-xs">
          <thead className="sticky top-0 bg-[var(--color-madeira)] text-white">
            <tr><th className="p-1">Rodada</th><th className="p-1">Dinheiro</th><th className="p-1">Gasto</th><th className="p-1">Ganha</th><th className="p-1">Força</th><th className="p-1">Ameaças</th><th className="p-1">Situação</th></tr>
          </thead>
          <tbody>
            {e.rodadas.map((x) => (
              <tr key={x.rodada} onClick={() => setRodada(x.rodada)} className="cursor-pointer border-b border-black/10 font-bold hover:brightness-95" style={{ background: x.status === 'verde' ? '#eaf8e4' : x.status === 'amarelo' ? '#fff5c7' : '#ffd9d4' }}>
                <td className="p-1">{x.rodada}</td>
                <td className="p-1">{fmtDinheiro(x.dinheiroInicio)}</td>
                <td className="p-1">{x.gasto ? fmtDinheiro(x.gasto) : '—'}</td>
                <td className="p-1">+{fmtDinheiro(x.renda)}</td>
                <td className="p-1">{fmtX(x.forca)}</td>
                <td className="p-1">{x.ameacas.join(', ') || '—'}</td>
                <td className="p-1">{NOME_STATUS[x.status]}{x.motivos.length ? ': ' + x.motivos.join('; ') : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const fmtX = (x: number) => (Number.isFinite(x) ? x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '×' : 'sem balões');

function CartaoRodada({ l }: { l: RodadaSim }) {
  return (
    <div className="anima-pop rounded-2xl border-4 border-black/60 p-3" style={{ background: COR_STATUS[l.status] + '55' }}>
      <div className="texto-jogo text-xl">{NOME_STATUS[l.status]}</div>
      <div className="mt-1 grid grid-cols-2 gap-1 text-sm font-extrabold">
        <span>💰 Início: {fmtDinheiro(l.dinheiroInicio)}</span>
        <span>🛒 Gasto: {fmtDinheiro(l.gasto)}</span>
        <span>🏦 Sobra: {fmtDinheiro(l.dinheiroFim)}</span>
        <span>➕ Ganha: {fmtDinheiro(l.renda)}</span>
        <span title="Força estimada ÷ vida da rodada">💪 Força: {fmtX(l.forca)}</span>
        <span title="Vida total dos balões normais / dos MOABs">🎈 Vida: {Math.round(l.vidaNormal).toLocaleString('pt-BR')}{l.vidaMoab ? ` + ${Math.round(l.vidaMoab).toLocaleString('pt-BR')} MOAB` : ''}</span>
      </div>
      {l.ameacas.length > 0 && <p className="mt-1 text-xs font-bold">Ameaças: {l.ameacas.join(', ')}</p>}
      {l.motivos.map((m) => <p key={m} className="mt-1 text-sm font-extrabold">• {m}</p>)}
    </div>
  );
}

function LinhaAcao({ a, claro = false }: { a: Estrategia['acoes'][number]; claro?: boolean }) {
  const nome = nomeTorre(a.tipo === 'heroi' ? 'heroi' : 'macaco', a.id);
  const texto = a.tipo === 'colocar' ? `Colocar ${nome} #${a.torre} em ${a.posicao}`
    : a.tipo === 'heroi' ? `Colocar o herói ${nome} em ${a.posicao}`
      : `Comprar ${a.nomeUpgrade} no ${nome} #${a.torre} → ${a.cpDepois!.join('-')}`;
  return (
    <div className={`flex items-start gap-2 py-0.5 ${claro ? 'text-sm' : 'texto-jogo-fino text-sm'}`}>
      <IconeTorre id={a.id} tipo={a.tipo === 'heroi' ? 'heroes' : 'towers'} categoria={macacoPorId(a.id)?.categoria} tamanho={24} />
      <div className="min-w-0 flex-1">
        <span className="font-extrabold">{texto}</span> <span className="font-black">· {fmtDinheiro(a.preco)}</span>
        {a.semFolga && <span className="ml-1 rounded bg-yellow-300 px-1 text-[10px] font-black text-black [text-shadow:none]">pouca reserva</span>}
        <div className={`text-[11px] ${claro ? 'text-black/60' : ''}`}>{a.motivo} · sobra {fmtDinheiro(a.dinheiroDepois)}</div>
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
      <p className="text-[11px] font-bold text-black/60">Faixa colorida embaixo: rodadas com pouca folga (amarelo) ou sem cobertura (vermelho). Clique no gráfico pra ir pra rodada.</p>
    </div>
  );
}
