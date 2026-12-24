// Tela "Regras do Desafio" igual à do jogo: quadros de número, macacos disponíveis com limite (5-5-1),
// modificadores (%), regras que ligam/desligam e a pontuação do Território Contestado.
// Tudo se monta tocando (sem formulário comprido); os números também dá pra digitar.
import { useState, type ReactNode } from 'react';
import type { Categoria, Dificuldade } from '../tipos';
import { HEROIS, MACACOS, MAPAS, MAPAS_COM_AREAS, mapaPorId } from '../dados';
import { CardTorre, COR_CATEGORIA, DIFICULDADES, IconeTorre, Modal, NOME_CATEGORIA, TituloJanela, arquivo, classeCategoria, idJanela, useAberta, useTelaPequena } from './ui';
import { IconeUpgrade } from './ImagensUpgrade';
import { crosspathValido, fmtDinheiro, type Crosspath } from '../logica/torres';
import { MAX_COPIAS_PADRAO, MODOS, NOME_PONTUACAO, desafioParaModo, modoEfetivo, modoPorId, type Desafio, type Pontuacao, type TorreEmJogo } from '../logica/simulador';
import { salvarDonoDinheiroDobrado } from '../logica/preferencias';

type SetD = (f: (x: Desafio) => Desafio) => void;
type Mods = Desafio['modificadores'];
const CATEGORIAS: Categoria[] = ['Primary', 'Military', 'Magic', 'Support'];
const NOME_CAMINHO = ['Cima', 'Meio', 'Baixo'];

/* ---------- Caixa azul escura com título (como "Macacos disponíveis:" e "Modificadores") ---------- */
// toca no título pra abrir/fechar (no celular, as menos usadas começam fechadas; `abertaNoCelular` = começa aberta)
export function Caixa({ titulo, children, extra, className = '', abertaNoCelular = false, id }: { titulo: string; children: ReactNode; extra?: ReactNode; className?: string; abertaNoCelular?: boolean; id?: string }) {
  const chave = id ?? idJanela(titulo);
  const [aberta, mudar] = useAberta(chave, abertaNoCelular);
  return (
    <section data-janela={chave} className={`painel-madeira anima-pop p-2.5 sm:p-3 ${className}`}>
      <div className={`flex flex-wrap items-center gap-2 ${aberta ? 'mb-2' : ''}`}>
        <h3 className="texto-jogo min-w-0 text-lg sm:text-xl"><TituloJanela aberta={aberta} mudar={mudar}>{titulo}</TituloJanela></h3>
        {aberta && extra && <div className="ml-auto flex flex-wrap items-center gap-1.5">{extra}</div>}
      </div>
      {aberta && children}
    </section>
  );
}

/* ---------- Qual é o desafio? ---------- */
export type TipoDesafio = 'dia' | 'territorio' | 'chefe' | 'modo';
export const tipoDo = (d: Desafio): TipoDesafio => (d.territorio ? 'territorio' : d.modo === 'chefe' ? 'chefe' : d.modo === 'desafio' ? 'dia' : 'modo');
const TIPOS: { id: TipoDesafio; nome: string; emoji: string; cor: string; dica: string }[] = [
  { id: 'dia', nome: 'Desafio do Dia', emoji: '📅', cor: 'botao-amarelo', dica: 'Desafio diário ou de um amigo: copie as regras da tela "Regras do Desafio"' },
  { id: 'territorio', nome: 'Território Contestado', emoji: '🏳️', cor: 'botao-vermelho', dica: 'Hexágono do Território Contestado: o plano busca a melhor pontuação pra o outro time não tomar sua área' },
  { id: 'chefe', nome: 'Evento de Chefão', emoji: '👑', cor: 'botao-roxo', dica: 'Bloonarius, Lych, Vórtice...' },
  { id: 'modo', nome: 'Partida normal', emoji: '🎮', cor: 'botao-azul', dica: 'Padrão, CHIMPS, Só Mágicos, Reverso, ABR...' },
];
export function EscolherTipo({ d, setD }: { d: Desafio; setD: SetD }) {
  const atual = tipoDo(d);
  const escolher = (t: TipoDesafio) => setD((x) => {
    if (t === 'chefe') return { ...desafioParaModo(x, 'chefe'), territorio: false };
    if (t === 'modo') return { ...desafioParaModo(x, x.modo === 'desafio' || x.modo === 'chefe' ? 'medium-standard' : x.modo), territorio: false, pontuacao: 'nenhuma' };
    const base = x.modo === 'desafio' ? x : desafioParaModo(x, 'desafio');
    // no Território Contestado o Dinheiro Dobrado não vale (aparece "Dinheiro dobrado desabilitado" nas regras)
    if (t === 'territorio') return { ...base, territorio: true, dinheiro_inicial: base.modificadores.dinheiro_dobro ? Math.round(base.dinheiro_inicial / 2) : base.dinheiro_inicial, modificadores: { ...base.modificadores, dinheiro_dobro: false }, pontuacao: x.pontuacao && x.pontuacao !== 'nenhuma' ? x.pontuacao : 'menos_dinheiro' };
    return { ...base, territorio: false };
  });
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" role="group" aria-label="Qual é o desafio">
      {TIPOS.map((t, i) => (
        <button key={t.id} type="button" title={t.dica} onClick={() => escolher(t.id)} aria-pressed={atual === t.id} className={`tipo-desafio anima-pop ${t.cor} ${atual === t.id ? 'ativo' : ''}`} style={{ animationDelay: `${i * 60}ms` }}>
          <span className="emoji" aria-hidden>{t.emoji}</span>
          <span className="texto-jogo-fino text-center text-sm leading-tight sm:text-base">{t.nome}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Quadro de número com − e + ---------- */
function Passos({ valor, mudar, passo, min = 0, max = Infinity, vazio, rotulo, sufixo }: {
  valor: number | null; mudar: (v: number | null) => void; passo: (v: number, subir: boolean) => number; min?: number; max?: number; vazio?: string; rotulo: string; sufixo?: string;
}) {
  const [pulo, setPulo] = useState(0);
  const muda = (v: number | null) => { mudar(v === null ? null : Math.max(min, Math.min(max, v))); setPulo((n) => n + 1); };
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <button type="button" className="botao-passo menos" aria-label={`Diminuir ${rotulo}`} disabled={valor !== null && valor <= min} onClick={() => muda(valor === null ? null : passo(valor, false))}>−</button>
      <span key={pulo} className={`flex min-w-0 flex-1 items-center ${pulo ? 'anima-numero' : ''}`}>
        <input type="number" inputMode="numeric" aria-label={rotulo} className="numero-jogo" value={valor ?? ''} placeholder={vazio} min={min} max={Number.isFinite(max) ? max : undefined}
          onChange={(e) => mudar(e.target.value === '' ? (vazio ? null : min) : Number(e.target.value))} />
        {sufixo && <span className="texto-jogo-fino ml-0.5 text-sm">{sufixo}</span>}
      </span>
      <button type="button" className="botao-passo" aria-label={`Aumentar ${rotulo}`} disabled={valor !== null && valor >= max} onClick={() => muda(valor === null ? (vazio ? min || 1 : 0) : passo(valor, true))}>+</button>
    </div>
  );
}
function Quadro({ icone, cor, rotulo, children, className = '' }: { icone: string; cor: string; rotulo: string; children: ReactNode; className?: string }) {
  return (
    <div className={`quadro ${className}`}>
      <span className="icone-redondo" style={{ ['--cor' as string]: cor }} aria-hidden>{icone}</span>
      <div className="min-w-0 flex-1">
        <div className="texto-jogo-fino truncate text-center text-[11px] sm:text-xs">{rotulo}</div>
        {children}
      </div>
    </div>
  );
}
const passoFixo = (n: number) => (v: number, subir: boolean) => (subir ? v + n : v - n);
// dinheiro: passos maiores quanto mais dinheiro (650 → 700; 765.000 → 770.000)
const passoDinheiro = (v: number, subir: boolean) => { const n = v >= 100000 ? 5000 : v >= 10000 ? 1000 : v >= 2000 ? 250 : 50; return subir ? v + n : v - n; };
const passoPct = (v: number, subir: boolean) => { const n = v >= 1000 ? 250 : v >= 200 ? 25 : 5; return subir ? v + n : v - n; };

export function QuadrosPartida({ d, setD }: { d: Desafio; setD: SetD }) {
  const muda = (p: Partial<Desafio>) => setD((x) => ({ ...x, ...p }));
  const ordem = { Beginner: 0, Intermediate: 1, Advanced: 2, Expert: 3 } as const;
  const mapas = [...MAPAS].sort((a, b) => ordem[a.dificuldade] - ordem[b.dificuldade] || a.nome.pt.localeCompare(b.nome.pt));
  const mapa = mapaPorId(d.mapa);
  const seletor = 'w-full min-w-0 rounded-md border-2 px-1 py-0.5 text-sm font-bold';
  return (
    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
      <Quadro icone="🗺️" cor="#6bd35a" rotulo="Mapa">
        <select value={d.mapa} onChange={(e) => muda({ mapa: e.target.value })} className={seletor} aria-label="Mapa">
          {mapas.map((m) => <option key={m.id} value={m.id}>{m.nome.pt}{MAPAS_COM_AREAS.has(m.id) ? ' ✓' : ''}</option>)}
        </select>
      </Quadro>
      <Quadro icone="🎚️" cor="#ffc928" rotulo="Dificuldade (preços)">
        <select value={d.dificuldade} onChange={(e) => muda({ dificuldade: e.target.value as Dificuldade })} className={seletor} aria-label="Dificuldade">
          {DIFICULDADES.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </Quadro>
      <Quadro icone="🎮" cor="#8fd3ff" rotulo="Modo" className="min-[420px]:col-span-2">
        <select value={d.modo} onChange={(e) => setD((x) => ({ ...desafioParaModo(x, e.target.value), territorio: e.target.value === 'desafio' ? x.territorio : false }))} className={seletor} aria-label="Modo">
          {MODOS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </Quadro>
      {(d.modo === 'desafio' || d.modo === 'chefe') && (
        <Quadro icone="📜" cor="#c9a0ff" rotulo='Baseado no modo (o título do jogo, ex.: "Difícil - Esvaziamento")' className="min-[420px]:col-span-2">
          <select value={d.regras_modo ?? ''} onChange={(e) => muda({ regras_modo: e.target.value || null })} className={seletor} aria-label="Baseado no modo">
            <option value="">Padrão</option>
            {MODOS.filter((m) => m.id !== 'desafio' && m.id !== 'chefe' && !m.id.endsWith('-standard') && !m.indisponivel).map((m) => <option key={m.id} value={m.id}>{m.nome_pt ?? m.nome}{m.sem_renda ? ' (não ganha dinheiro)' : m.metade ? ' (metade do dinheiro)' : ''}</option>)}
          </select>
        </Quadro>
      )}
      <Quadro icone="🐵" cor="#9fd6ff" rotulo="Máximo de macacos">
        <Passos rotulo="Máximo de macacos" valor={d.max_macacos ?? null} vazio="sem limite" min={1} max={200} passo={passoFixo(1)} mudar={(v) => muda({ max_macacos: v })} />
      </Quadro>
      <Quadro icone="🪙" cor="#ffd23f" rotulo="Dinheiro inicial">
        <Passos rotulo="Dinheiro inicial" valor={d.dinheiro_inicial} min={0} max={99999999} passo={passoDinheiro} mudar={(v) => muda({ dinheiro_inicial: v ?? 0 })} />
      </Quadro>
      <Quadro icone="❤️" cor="#ff7a7a" rotulo="Vidas iniciais">
        <Passos rotulo="Vidas" valor={d.vidas} min={1} max={99999} passo={passoFixo(1)} mudar={(v) => muda({ vidas: v ?? 1 })} />
      </Quadro>
      <Quadro icone="▶️" cor="#6bd35a" rotulo="Rodada inicial">
        <Passos rotulo="Rodada inicial" valor={d.rodada_inicial} min={1} max={140} passo={passoFixo(1)} mudar={(v) => muda({ rodada_inicial: v ?? 1 })} />
      </Quadro>
      <Quadro icone="⏭️" cor="#6bd35a" rotulo="Rodada final">
        <Passos rotulo="Rodada final" valor={d.rodada_final} min={1} max={140} passo={passoFixo(1)} mudar={(v) => muda({ rodada_final: v ?? 1 })} />
      </Quadro>
      {mapa && !mapa.caminho && <p className="text-xs font-bold text-black/60 min-[420px]:col-span-2">⚠ Este mapa ainda não tem o caminho traçado: as posições ficam como "perto da pista". Mapas com ✓ têm as áreas do jogo.</p>}
    </div>
  );
}

/* ---------- Macacos disponíveis (cards com o limite 5-5-1 e a quantidade) ---------- */
const temLimite = (c: { tier_max: Crosspath; limite: number | null }) => c.tier_max.some((t) => t < 5) || c.limite !== null;
export function MacacosDisponiveis({ d, setD }: { d: Desafio; setD: SetD }) {
  const [escolhendo, setEscolhendo] = useState<'towers' | 'heroes' | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const modo = modoEfetivo(d);
  const liberados = MACACOS.filter((m) => d.macacos[m.id]?.liberado && (!modo.categorias || modo.categorias.includes(m.categoria)));
  const todos = (on: boolean) => setD((x) => ({ ...x, macacos: Object.fromEntries(Object.entries(x.macacos).map(([id, c]) => [id, { ...c, liberado: on }])) }));
  const soCategoria = (cat: Categoria) => setD((x) => ({ ...x, macacos: Object.fromEntries(MACACOS.map((m) => [m.id, { ...x.macacos[m.id], liberado: m.categoria === cat }])) }));
  const semLimite = liberados.every((m) => !temLimite(d.macacos[m.id]));
  return (
    <Caixa titulo={`🐵 Macacos disponíveis (${liberados.length} liberados)`} extra={<>
      <button type="button" className="botao-jogo botao-verde !px-2 !py-1 text-xs" onClick={() => setEscolhendo('towers')}>＋ Escolher</button>
      <button type="button" className="botao-jogo botao-azul !px-2 !py-1 text-xs" onClick={() => todos(true)}>Todos</button>
      <button type="button" className="botao-jogo botao-cinza !px-2 !py-1 text-xs" onClick={() => todos(false)}>Nenhum</button>
    </>}>
      <div className="rolagem-x mb-1 flex gap-1.5 pb-1">
        {CATEGORIAS.map((c) => (
          <button key={c} type="button" onClick={() => soCategoria(c)} className="shrink-0 rounded-full border-2 border-black px-2 py-0.5 text-[11px] font-black text-white transition-transform active:scale-90 [text-shadow:0_1px_0_#000]" style={{ background: COR_CATEGORIA[c] }}>Só {NOME_CATEGORIA[c]}</button>
        ))}
      </div>
      {modo.categorias && <p className="mb-1 text-xs font-extrabold text-amber-800">ℹ Este modo só aceita {modo.categorias.map((c) => NOME_CATEGORIA[c as Categoria]).join(', ')}.</p>}
      {liberados.length === 0 && <p className="texto-jogo-fino py-3 text-center">Nenhum macaco. Toque em ＋ Escolher.</p>}
      <div className="rolagem grid max-h-[22rem] grid-cols-4 gap-1.5 overflow-y-auto p-1 pt-2 min-[480px]:grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6">
        {liberados.map((m, i) => {
          const c = d.macacos[m.id];
          return (
            <button key={m.id} type="button" onClick={() => setEditando(m.id)} title={`${m.nome.pt}: toque pra mudar o limite`} aria-label={`${m.nome.pt}, limite ${c.tier_max.join('-')}`}
              className={`card-torre anima-pop relative flex aspect-[5/6] flex-col items-center justify-between !overflow-visible px-0.5 pt-1.5 pb-0.5 ${classeCategoria(m.categoria)}`} style={{ animationDelay: `${Math.min(i, 30) * 15}ms` }}>
              <span className="selo-qtd">{c.limite ?? '∞'}</span>
              <span className="imagem-card"><IconeTorre id={m.id} categoria={m.categoria} tamanho={44} /></span>
              <span className="limite-card text-[15px] leading-none sm:text-base">{c.tier_max.join('-')}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] font-bold text-black/60">
        {semLimite ? `Sem limite de upgrade. A bolinha azul = quantos pode colocar (∞ = o plano usa até ${MAX_COPIAS_PADRAO}).` : 'Número vermelho = upgrade máximo de cada caminho (cima-meio-baixo). Bolinha azul = quantos pode colocar.'} Toque num macaco pra mudar.
      </p>

      {/* heróis */}
      <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-black/15 p-1.5">
        <span className="texto-jogo-fino text-sm">⭐ Heróis:</span>
        <span className="flex -space-x-2">
          {HEROIS.filter((h) => d.herois.includes(h.id)).slice(0, 7).map((h) => <span key={h.id} className="rounded-full border-2 border-black bg-yellow-300"><IconeTorre id={h.id} tipo="heroes" tamanho={26} /></span>)}
        </span>
        <span className="text-xs font-extrabold">{d.herois.length === HEROIS.length ? 'qualquer um' : d.herois.length === 0 ? 'nenhum' : `${d.herois.length} liberados`}</span>
        <label className="flex items-center gap-1 text-xs font-extrabold" title="O herói favorito entra sempre nas estratégias testadas">
          ❤ Favorito:
          <select value={d.herois_favoritos?.[0] ?? ''} onChange={(e) => setD((x) => ({ ...x, herois_favoritos: e.target.value ? [e.target.value] : [] }))} className="rounded-md border-2 px-1 py-0.5 text-xs font-bold" aria-label="Herói favorito">
            <option value="">nenhum</option>
            {HEROIS.map((h) => <option key={h.id} value={h.id}>{h.nome.pt}</option>)}
          </select>
        </label>
        <span className="ml-auto flex gap-1">
          <button type="button" className="botao-jogo botao-amarelo !px-2 !py-0.5 text-xs" onClick={() => setEscolhendo('heroes')}>Escolher</button>
          <button type="button" className="botao-jogo botao-cinza !px-2 !py-0.5 text-xs" onClick={() => setD((x) => ({ ...x, herois: x.herois.length ? [] : HEROIS.map((h) => h.id) }))}>{d.herois.length ? 'Nenhum' : 'Todos'}</button>
        </span>
      </div>

      {/* montagem favorita do dono: uma estratégia sempre tenta usar ela */}
      {(() => {
        const fav = d.montagens_favoritas?.[0];
        const muda = (f: { id: string; cp: Crosspath } | null) => setD((x) => ({ ...x, montagens_favoritas: f ? [f] : [] }));
        return (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl bg-black/15 p-1.5 text-xs font-extrabold">
            <span className="texto-jogo-fino text-sm">❤ Montagem favorita:</span>
            <select value={fav?.id ?? ''} onChange={(e) => muda(e.target.value ? { id: e.target.value, cp: fav?.cp ?? [0, 0, 0] } : null)} className="rounded-md border-2 px-1 py-0.5 font-bold" aria-label="Macaco favorito">
              <option value="">nenhuma</option>
              {MACACOS.map((m) => <option key={m.id} value={m.id}>{m.nome.pt}</option>)}
            </select>
            {fav && [0, 1, 2].map((i) => (
              <select key={i} value={fav.cp[i]} aria-label={`Favorita caminho ${NOME_CAMINHO[i]}`} className="rounded-md border-2 px-0.5 py-0.5 font-bold"
                onChange={(e) => { const cp = [...fav.cp] as Crosspath; cp[i] = Number(e.target.value); if (crosspathValido(cp)) muda({ ...fav, cp }); }}>
                {[0, 1, 2, 3, 4, 5].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            ))}
            {fav && <span className="text-[11px] font-bold text-black/60">Uma das estratégias começa com ela.</span>}
          </div>
        );
      })()}

      {escolhendo && <EscolherMacacos d={d} setD={setD} aba={escolhendo} aoFechar={() => setEscolhendo(null)} />}
      {editando && <EditorMacaco id={editando} d={d} setD={setD} aoFechar={() => setEditando(null)} />}
    </Caixa>
  );
}

/** Janela pra marcar quais macacos/heróis estão no desafio: toque pra ligar e desligar. */
function EscolherMacacos({ d, setD, aba: abaInicial, aoFechar }: { d: Desafio; setD: SetD; aba: 'towers' | 'heroes'; aoFechar: () => void }) {
  const [aba, setAba] = useState(abaInicial);
  const [cat, setCat] = useState<Categoria | 'todas'>('todas');
  const pequena = useTelaPequena();
  const alternar = (id: string) => setD((x) => ({ ...x, macacos: { ...x.macacos, [id]: { ...x.macacos[id], liberado: !x.macacos[id].liberado } } }));
  const alternarHeroi = (id: string) => setD((x) => ({ ...x, herois: x.herois.includes(id) ? x.herois.filter((h) => h !== id) : [...x.herois, id] }));
  const lista = MACACOS.filter((m) => cat === 'todas' || m.categoria === cat);
  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="text-center"><h2 className="placa texto-jogo text-2xl sm:text-3xl">Macacos disponíveis</h2></div>
      <p className="texto-jogo-fino mt-3 text-center text-sm">Toque pra colocar ou tirar do desafio. Os que estão no desafio ficam coloridos com ✓.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => setAba('towers')} className={`botao-jogo botao-azul text-sm ${aba === 'towers' ? 'apertado ring-4 ring-yellow-300' : ''}`}>🐵 Macacos</button>
        <button type="button" onClick={() => setAba('heroes')} className={`botao-jogo botao-amarelo text-sm ${aba === 'heroes' ? 'apertado ring-4 ring-yellow-300' : ''}`}>⭐ Heróis</button>
      </div>
      {aba === 'towers' && (
        <div className="mt-3 flex flex-wrap justify-center gap-3">
          {(['todas', ...CATEGORIAS] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className={`botao-redondo ${cat === c ? 'ativo' : ''}`} style={{ ['--cor' as string]: c === 'todas' ? '#ffd23f' : COR_CATEGORIA[c] }}>
              <span className="bola">{c === 'todas' ? <span className="text-2xl">⭐</span> : <img src={arquivo(`img/towers/${({ Primary: 'dart-monkey', Military: 'sniper-monkey', Magic: 'wizard-monkey', Support: 'monkey-village' } as const)[c]}.png`)} alt="" />}</span>
              <span className="texto-jogo-fino mt-1 text-xs">{c === 'todas' ? 'Todos' : NOME_CATEGORIA[c]}</span>
            </button>
          ))}
        </div>
      )}
      <div key={aba + cat} className="anima-cards-dir mt-3 grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-7">
        {aba === 'towers'
          ? lista.map((m, i) => {
            const on = d.macacos[m.id].liberado;
            return <CardTorre key={m.id} id={m.id} categoria={m.categoria} nome={m.nome.pt} i={i} tamanho={pequena ? 54 : 70} onClick={() => alternar(m.id)} selecionado={false}
              rotulo={`${m.nome.pt}: ${on ? 'no desafio' : 'fora do desafio'}`} className={`min-h-[8.5rem] transition-[filter] ${on ? '' : 'opacity-50 grayscale'}`}
              canto={on ? <span className="selo-check !right-1 !bottom-1">✓</span> : undefined} />;
          })
          : HEROIS.map((h, i) => {
            const on = d.herois.includes(h.id);
            return <CardTorre key={h.id} id={h.id} tipo="heroes" nome={h.nome.pt} i={i} tamanho={pequena ? 54 : 70} onClick={() => alternarHeroi(h.id)}
              rotulo={`${h.nome.pt}: ${on ? 'no desafio' : 'fora do desafio'}`} className={`min-h-[8.5rem] ${on ? '' : 'opacity-50 grayscale'}`}
              canto={on ? <span className="selo-check !right-1 !bottom-1">✓</span> : undefined} />;
          })}
      </div>
      <div className="mt-4 flex justify-center"><button type="button" className="botao-jogo botao-verde px-8 text-xl" onClick={aoFechar}>Pronto</button></div>
    </Modal>
  );
}

/** Janela de um macaco do desafio: upgrade máximo de cada caminho e quantos pode colocar. */
function EditorMacaco({ id, d, setD, aoFechar }: { id: string; d: Desafio; setD: SetD; aoFechar: () => void }) {
  const m = MACACOS.find((x) => x.id === id)!;
  const c = d.macacos[id];
  const muda = (p: Partial<typeof c>) => setD((x) => ({ ...x, macacos: { ...x.macacos, [id]: { ...x.macacos[id], ...p } } }));
  const tier = (i: number, t: number) => { const novo = [...c.tier_max] as Crosspath; novo[i] = Math.max(0, Math.min(5, t)); muda({ tier_max: novo }); };
  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="mx-auto max-w-lg">
        <div className="text-center"><h2 className="placa texto-jogo quebra text-2xl sm:text-3xl">{m.nome.pt}</h2></div>
        <div className="mt-4 flex items-center justify-center gap-4">
          <div className={`card-retrato ${classeCategoria(m.categoria)} relative p-2`}>
            <span className="selo-qtd">{c.limite ?? '∞'}</span>
            <span className="anima-flutuar block"><IconeTorre id={m.id} categoria={m.categoria} tamanho={96} /></span>
            <div key={c.tier_max.join()} className="limite-card anima-numero text-center text-3xl">{c.tier_max.join('-')}</div>
          </div>
        </div>

        <div className="arvore mt-4 p-3">
          <p className="texto-jogo-fino mb-2 text-center text-sm">Até qual upgrade pode ir em cada caminho</p>
          {[0, 1, 2].map((i) => {
            const t = c.tier_max[i];
            const up = t > 0 ? m.caminhos[i].upgrades[t - 1] : null;
            return (
              <div key={i} className="mb-2 flex items-center gap-2 rounded-xl bg-black/20 p-1.5">
                <span className="texto-jogo-fino w-12 shrink-0 text-sm">{NOME_CAMINHO[i]}</span>
                <button type="button" className="botao-passo menos" aria-label={`Diminuir caminho ${NOME_CAMINHO[i]}`} disabled={t <= 0} onClick={() => tier(i, t - 1)}>−</button>
                <span key={t} className={`bolinha-up anima-comprar !h-12 !w-12 ${t === 5 ? 'ouro' : ''}`}>{up ? <IconeUpgrade id={m.id} c={i} t={t} tamanho={36} /> : <span className="texto-jogo text-xl">0</span>}</span>
                <button type="button" className="botao-passo" aria-label={`Aumentar caminho ${NOME_CAMINHO[i]}`} disabled={t >= 5} onClick={() => tier(i, t + 1)}>+</button>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="texto-jogo block text-xl">{t}</span>
                  <span className="nome-card block truncate text-[11px]">{up ? up.nome.pt : 'Sem upgrade'}</span>
                </span>
              </div>
            );
          })}
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="botao-jogo botao-verde !px-2 !py-1 text-xs" onClick={() => muda({ tier_max: [5, 5, 5] })}>5-5-5 (sem limite)</button>
            <button type="button" className="botao-jogo botao-cinza !px-2 !py-1 text-xs" onClick={() => muda({ tier_max: [0, 0, 0] })}>0-0-0 (sem upgrade)</button>
          </div>
        </div>

        <div className="painel-madeira mt-3 p-3">
          <p className="texto-jogo-fino mb-2 text-center text-sm">Quantos pode colocar (a bolinha azul do jogo)</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[1, 2, 3, 4, 5, 10].map((n) => (
              <button key={n} type="button" onClick={() => muda({ limite: n })} className={`selo-qtd !static !h-9 !min-w-9 text-lg transition-transform active:scale-90 ${c.limite === n ? 'ring-4 ring-yellow-300' : 'opacity-80'}`}>{n}</button>
            ))}
            <button type="button" onClick={() => muda({ limite: null })} className={`selo-qtd !static !h-9 !min-w-9 text-lg transition-transform active:scale-90 ${c.limite === null ? 'ring-4 ring-yellow-300' : 'opacity-80'}`} title={`Sem limite (o plano usa até ${MAX_COPIAS_PADRAO})`}>∞</button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" className="botao-jogo botao-vermelho text-sm" onClick={() => { muda({ liberado: false }); aoFechar(); }}>Tirar do desafio</button>
          <button type="button" className="botao-jogo botao-verde px-8 text-lg" onClick={aoFechar}>Pronto</button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- Modificadores (%) ---------- */
const MODIFICADORES: { k: keyof Mods; rotulo: string; icone: string; cor: string }[] = [
  { k: 'velocidade_baloes_pct', rotulo: 'Velocidade dos balões', icone: '🎈', cor: '#ff6b5e' },
  { k: 'velocidade_moab_pct', rotulo: 'Velocidade dos MOAB', icone: '🛸', cor: '#5fb8ff' },
  { k: 'regeneracao_pct', rotulo: 'Velocidade de regeneração', icone: '💗', cor: '#ff9ec7' },
  { k: 'recarga_habilidade_pct', rotulo: 'Recarga de habilidade', icone: '⚡', cor: '#ffd23f' },
  { k: 'vida_baloes_pct', rotulo: 'Vida dos balões', icone: '❤️', cor: '#ff7a7a' },
  { k: 'vida_ceramica_pct', rotulo: 'Vida dos cerâmicos', icone: '🟤', cor: '#d9a05a' },
  { k: 'vida_moab_pct', rotulo: 'Vida dos MOAB', icone: '💙', cor: '#5f9bff' },
];
export function Modificadores({ d, mudaMod }: { d: Desafio; mudaMod: (p: Partial<Mods>) => void }) {
  const remover = d.modificadores.custo_remover_pct;
  return (
    <Caixa titulo="⚙️ Modificadores" extra={<button type="button" className="botao-jogo botao-cinza !px-2 !py-1 text-xs" onClick={() => mudaMod(Object.fromEntries([...MODIFICADORES.map((x) => [x.k, 100]), ['custo_remover_pct', 100]]) as Partial<Mods>)}>Tudo 100%</button>}>
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        {MODIFICADORES.map((x) => {
          const v = (d.modificadores[x.k] as number | undefined) ?? 100;
          return (
            <Quadro key={x.k} icone={x.icone} cor={x.cor} rotulo={x.rotulo} className={v !== 100 ? 'ring-2 ring-yellow-300' : ''}>
              <Passos rotulo={x.rotulo} valor={v} min={10} max={100000} passo={passoPct} sufixo="%" mudar={(n) => mudaMod({ [x.k]: n ?? 100 } as Partial<Mods>)} />
            </Quadro>
          );
        })}
        <Quadro icone="🪓" cor="#c58b4f" rotulo="Custo de remover" className={remover !== 100 ? 'ring-2 ring-yellow-300' : ''}>
          {remover === null || remover === undefined
            ? <button type="button" className="texto-jogo-fino w-full rounded-md bg-red-700/80 px-1 py-0.5 text-sm" onClick={() => mudaMod({ custo_remover_pct: 100 })}>Desabilitado (toque)</button>
            : <div className="flex items-center gap-1"><Passos rotulo="Custo de remover" valor={remover} min={10} max={100000} passo={passoPct} sufixo="%" mudar={(n) => mudaMod({ custo_remover_pct: n ?? 100 })} />
              <button type="button" className="botao-passo menos !w-auto !rounded-md px-1 !text-[10px]" title="Remover obstáculo desabilitado" onClick={() => mudaMod({ custo_remover_pct: null })}>off</button></div>}
        </Quadro>
      </div>
    </Caixa>
  );
}

/* ---------- Regras (ligar/desligar), como os ícones cortados de vermelho do jogo ---------- */
export function Regras({ d, mudaMod, setD, chimps }: { d: Desafio; mudaMod: (p: Partial<Mods>) => void; setD: SetD; chimps: boolean }) {
  const md = d.modificadores;
  const modo = modoEfetivo(d);
  const proibido = !!modo.chimps || d.modo === 'chefe';
  const dobro = (v: boolean) => {
    salvarDonoDinheiroDobrado(v);
    setD((x) => {
      const efetivo = v && !proibido;
      const base = modo.dinheiro;
      let dinheiro = x.dinheiro_inicial;
      if (dinheiro === base) dinheiro = base * (efetivo ? 2 : 1);
      else if (dinheiro === base * 2) dinheiro = base * (efetivo ? 2 : 1);
      return { ...x, dinheiro_inicial: dinheiro, modificadores: { ...x.modificadores, dinheiro_dobro: efetivo } };
    });
  };
  // proibido = o ícone fica cortado de vermelho (regra que desliga algo); ligada = regra que deixa o desafio mais difícil
  const regras: { id: string; icone: string; cor: string; sim: string; nao: string; ativo: boolean; proibidoQuando: boolean; trocar: () => void; dica?: string }[] = [
    { id: 'mk', icone: '📘', cor: '#b57cf0', sim: 'Conhecimento Símio liberado', nao: 'Conhecimento Símio desabilitado', ativo: md.monkey_knowledge !== 'nenhum', proibidoQuando: false, trocar: () => mudaMod({ monkey_knowledge: md.monkey_knowledge === 'nenhum' ? 'todos' : 'nenhum' }) },
    { id: 'poderes', icone: '⚡', cor: '#ffd23f', sim: 'Poderes liberados', nao: 'Poderes desabilitados', ativo: md.poderes, proibidoQuando: false, trocar: () => mudaMod({ poderes: !md.poderes }), dica: 'O plano nunca usa poderes' },
    { id: 'vender', icone: '💸', cor: '#6bd35a', sim: 'Venda liberada', nao: 'Venda desabilitada', ativo: md.vender, proibidoQuando: false, trocar: () => mudaMod({ vender: !md.vender }), dica: 'O plano nunca vende' },
    { id: 'continuar', icone: '➕', cor: '#6bd35a', sim: 'Pode continuar', nao: 'Sem continuações', ativo: !md.sem_continuar, proibidoQuando: false, trocar: () => mudaMod({ sem_continuar: !md.sem_continuar }) },
    { id: 'dobro', icone: '💰', cor: '#ffd23f', sim: 'Dinheiro dobrado', nao: 'Dinheiro dobrado desabilitado', ativo: md.dinheiro_dobro, proibidoQuando: false, trocar: () => { if (!proibido) dobro(!md.dinheiro_dobro); }, dica: proibido ? 'Este modo/evento não deixa usar Dinheiro Dobrado' : 'Ligado = você tem o Dinheiro Dobrado e ele vale neste desafio' },
    { id: 'rapida', icone: '⏩', cor: '#6bd35a', sim: 'Via rápida liberada', nao: 'Via rápida desabilitada', ativo: md.via_rapida !== false, proibidoQuando: false, trocar: () => mudaMod({ via_rapida: md.via_rapida === false }) },
    { id: 'renda', icone: '🍌', cor: '#ffe14d', sim: 'Renda extra (fazendas) liberada', nao: 'Renda extra desabilitada', ativo: md.renda_extra, proibidoQuando: false, trocar: () => mudaMod({ renda_extra: !md.renda_extra }) },
    { id: 'r100', icone: '🎁', cor: '#5fb8ff', sim: 'Recompensa na rodada 100', nao: 'Sem recompensa na rodada 100', ativo: !md.sem_recompensa_100, proibidoQuando: false, trocar: () => mudaMod({ sem_recompensa_100: !md.sem_recompensa_100 }) },
    { id: 'vida', icone: '💔', cor: '#ff7a7a', sim: 'Nenhuma vida perdida', nao: 'Pode perder vidas', ativo: !!md.nenhuma_vida_perdida, proibidoQuando: true, trocar: () => mudaMod({ nenhuma_vida_perdida: !md.nenhuma_vida_perdida }) },
    { id: 'camo', icone: '🥬', cor: '#8fae4a', sim: 'Todos são camuflados', nao: 'Camo normal', ativo: !!md.todos_camo, proibidoQuando: true, trocar: () => mudaMod({ todos_camo: !md.todos_camo }) },
    { id: 'regen', icone: '💗', cor: '#ff9ec7', sim: 'Todos são regeneradores', nao: 'Regeneração normal', ativo: !!md.todos_regen, proibidoQuando: true, trocar: () => mudaMod({ todos_regen: !md.todos_regen }) },
  ];
  return (
    <Caixa titulo="📜 Regras">
      {chimps && <p className="mb-2 text-xs font-extrabold text-amber-800">CHIMPS: sem Conhecimento Símio, poderes, venda, continuar e renda extra.</p>}
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 xl:grid-cols-3">
        {regras.map((r, i) => {
          // regra "do contra" (deixa mais difícil): só destaca quando ligada; as outras ficam cortadas quando desligadas
          const dificil = r.proibidoQuando;
          const cortado = dificil ? false : !r.ativo;
          return (
            <button key={r.id} type="button" title={r.dica} onClick={r.trocar} aria-pressed={r.ativo}
              className={`regra anima-pop ${dificil ? (r.ativo ? 'ligada' : 'desligada') : ''}`} style={{ animationDelay: `${i * 25}ms` }}>
              <span key={String(r.ativo)} className={`icone-redondo ${cortado ? 'proibido' : ''} ${dificil && r.ativo ? 'anima-estouro' : ''}`} style={{ ['--cor' as string]: r.cor }} aria-hidden>{r.icone}</span>
              <span className="texto-jogo-fino min-w-0 text-[12px] leading-tight sm:text-[13px]">{r.ativo ? r.sim : r.nao}</span>
            </button>
          );
        })}
        <div className="quadro">
          <span className="icone-redondo" style={{ ['--cor' as string]: '#6a3fd0' }} aria-hidden>👁️</span>
          <div className="min-w-0 flex-1">
            <div className="texto-jogo-fino truncate text-center text-[11px] sm:text-xs">Limite de excelência</div>
            <Passos rotulo="Limite de excelência" valor={md.limite_excelencia ?? null} vazio="sem limite" min={1} max={100} passo={passoFixo(1)} mudar={(v) => mudaMod({ limite_excelencia: v })} />
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] font-bold text-black/60">Toque pra ligar ou desligar. Ícone cortado de vermelho = desabilitado no desafio.</p>
    </Caixa>
  );
}

/* ---------- Pontuação e Território Contestado ---------- */
const PONTUACOES: { id: Pontuacao; emoji: string; dica: string }[] = [
  { id: 'menos_dinheiro', emoji: '🪙', dica: 'Ganha quem gastar menos dinheiro no total' },
  { id: 'menos_niveis', emoji: '⬆️', dica: 'Ganha quem comprar menos upgrades (cada tier = 1 nível)' },
  { id: 'menos_tempo', emoji: '⏱️', dica: 'Ganha quem terminar mais rápido' },
  { id: 'nenhuma', emoji: '🏁', dica: 'Só precisa vencer' },
];
export function PontuacaoDesafio({ d, setD }: { d: Desafio; setD: SetD }) {
  const muda = (p: Partial<Desafio>) => setD((x) => ({ ...x, ...p }));
  const p = d.pontuacao ?? 'nenhuma';
  return (
    <Caixa titulo={d.territorio ? '🏳️ Território Contestado' : '🏆 Pontuação'} className={d.territorio ? 'ring-4 ring-red-400/70' : ''}>
      {d.territorio && (
        <p className="mb-2 text-sm font-semibold">Pra conquistar o hexágono (ou não perder o seu), você precisa vencer com uma pontuação <b>melhor</b> que a do outro time. O plano procura a estratégia que vence gastando o mínimo do que a pontuação conta.</p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PONTUACOES.map((x) => (
          <button key={x.id} type="button" title={x.dica} onClick={() => muda({ pontuacao: x.id })} aria-pressed={p === x.id} className={`regra justify-center ${p === x.id ? 'ligada' : 'desligada'}`}>
            <span className="text-xl" aria-hidden>{x.emoji}</span>
            <span className="texto-jogo-fino text-[12px] leading-tight">{NOME_PONTUACAO[x.id]}</span>
          </button>
        ))}
      </div>
      {(p === 'menos_dinheiro' || p === 'menos_niveis') && (
        <div className="mt-2">
          <Quadro icone={p === 'menos_dinheiro' ? '🪙' : '⬆️'} cor="#ffd23f" rotulo={`Pontuação a bater (${p === 'menos_dinheiro' ? 'dinheiro' : 'níveis'}) · vazio = nenhuma pontuação definida`}>
            <Passos rotulo="Pontuação a bater" valor={d.recorde ?? null} vazio="nenhuma" min={0} max={99999999} passo={p === 'menos_dinheiro' ? passoDinheiro : passoFixo(1)} mudar={(v) => muda({ recorde: v })} />
          </Quadro>
          {d.recorde != null && <p className="mt-1 text-xs font-bold">O plano mostra se cada estratégia bate {p === 'menos_dinheiro' ? fmtDinheiro(d.recorde) : `${d.recorde} níveis`} (precisa ficar abaixo).</p>}
        </div>
      )}
      {d.territorio && (
        <label className="mt-2 block text-sm font-extrabold">
          Relíquias (opcional, só anotação)
          <input value={d.reliquias ?? ''} onChange={(e) => muda({ reliquias: e.target.value })} placeholder="Ex.: Camo Trap, Abilitized..." className="mt-1 w-full rounded-lg border-2 px-2 py-1 font-bold" />
        </label>
      )}
    </Caixa>
  );
}

/* ---------- Partida em andamento: "já estou na rodada X com estes macacos" ---------- */
export function PartidaEmAndamento({ d, setD }: { d: Desafio; setD: SetD }) {
  const [escolhendo, setEscolhendo] = useState(false);
  const a = d.em_andamento ?? { ativo: false, rodada: d.rodada_inicial, dinheiro: d.dinheiro_inicial, vidas: d.vidas, torres: [] };
  const muda = (p: Partial<typeof a>) => setD((x) => ({ ...x, em_andamento: { ...a, ...(x.em_andamento ?? {}), ...p } }));
  const mudaTorre = (i: number, p: Partial<TorreEmJogo>) => muda({ torres: a.torres.map((t, k) => (k === i ? { ...t, ...p } : t)) });
  const tier = (i: number, c: number, mais: boolean) => {
    const t = a.torres[i];
    const novo = [...t.cp] as Crosspath;
    novo[c] = Math.max(0, Math.min(5, novo[c] + (mais ? 1 : -1)));
    if (crosspathValido(novo)) mudaTorre(i, { cp: novo });
  };
  return (
    <Caixa titulo="🎮 Já estou jogando" className={a.ativo ? 'ring-4 ring-green-400/70' : ''} extra={
      <button type="button" onClick={() => muda({ ativo: !a.ativo, rodada: a.ativo ? a.rodada : Math.max(a.rodada, d.rodada_inicial) })} aria-pressed={a.ativo} className={`botao-jogo ${a.ativo ? 'botao-verde' : 'botao-cinza'} !px-3 !py-1 text-xs`}>{a.ativo ? 'Ligado' : 'Desligado'}</button>
    }>
      {!a.ativo && <p className="text-sm font-semibold">Ligue se você já está no meio da partida: diga a rodada, o dinheiro, as vidas e os macacos que já pôs. O site responde se ainda dá pra vencer e o que comprar daqui pra frente. Também serve pra testar uma estratégia que você viu: coloque os macacos e veja onde ela fica fraca.</p>}
      {a.ativo && <>
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
          <Quadro icone="▶️" cor="#6bd35a" rotulo="Vou jogar a rodada">
            <Passos rotulo="Rodada atual" valor={a.rodada} min={1} max={140} passo={passoFixo(1)} mudar={(v) => muda({ rodada: v ?? 1 })} />
          </Quadro>
          <Quadro icone="🪙" cor="#ffd23f" rotulo="Dinheiro agora">
            <Passos rotulo="Dinheiro agora" valor={a.dinheiro} min={0} max={99999999} passo={passoDinheiro} mudar={(v) => muda({ dinheiro: v ?? 0 })} />
          </Quadro>
          <Quadro icone="❤️" cor="#ff7a7a" rotulo="Vidas agora">
            <Passos rotulo="Vidas agora" valor={a.vidas} min={1} max={99999} passo={passoFixo(1)} mudar={(v) => muda({ vidas: v ?? 1 })} />
          </Quadro>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="texto-jogo-fino text-sm">Macacos que já estão no mapa ({a.torres.length})</span>
          <button type="button" className="botao-jogo botao-verde ml-auto !px-2 !py-1 text-xs" onClick={() => setEscolhendo(true)}>＋ Adicionar</button>
          {a.torres.length > 0 && <button type="button" className="botao-jogo botao-cinza !px-2 !py-1 text-xs" onClick={() => muda({ torres: [] })}>Limpar</button>}
        </div>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {a.torres.map((t, i) => {
            const m = t.tipo === 'macaco' ? MACACOS.find((x) => x.id === t.id) : null;
            const h = t.tipo === 'heroi' ? HEROIS.find((x) => x.id === t.id) : null;
            return (
              <div key={i} className="anima-pop flex items-center gap-2 rounded-xl bg-black/20 p-1.5">
                <span className={`card-torre !rounded-lg p-0.5 ${h ? 'card-heroi' : classeCategoria(m?.categoria)}`}><IconeTorre id={t.id} tipo={h ? 'heroes' : 'towers'} categoria={m?.categoria} tamanho={36} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5"><span className="nome-card truncate text-xs">{(m ?? h)?.nome.pt}</span>{m && <span key={t.cp.join()} className="limite-card anima-numero text-sm">{t.cp.join('-')}</span>}</span>
                  {m ? (
                    <span className="mt-0.5 flex items-center gap-1">
                      {[0, 1, 2].map((c) => (
                        <span key={c} className="flex items-center gap-0.5">
                          <button type="button" className="botao-passo menos !h-5 !w-5 !text-xs" aria-label={`Diminuir caminho ${NOME_CAMINHO[c]}`} onClick={() => tier(i, c, false)}>−</button>
                          <span className="texto-jogo-fino w-9 text-center text-[10px] leading-none">{NOME_CAMINHO[c]}</span>
                          <button type="button" className="botao-passo !h-5 !w-5 !text-xs" aria-label={`Aumentar caminho ${NOME_CAMINHO[c]}`} onClick={() => tier(i, c, true)}>+</button>
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="mt-0.5 flex items-center gap-1 text-xs font-black">Nível
                      <button type="button" className="botao-passo menos !h-5 !w-5 !text-xs" aria-label="Diminuir nível" onClick={() => mudaTorre(i, { nivel: Math.max(1, (t.nivel ?? 1) - 1) })}>−</button>
                      <span key={t.nivel} className="texto-jogo-fino anima-numero w-5 text-center">{t.nivel ?? 1}</span>
                      <button type="button" className="botao-passo !h-5 !w-5 !text-xs" aria-label="Aumentar nível" onClick={() => mudaTorre(i, { nivel: Math.min(20, (t.nivel ?? 1) + 1) })}>+</button>
                    </span>
                  )}
                </span>
                <button type="button" className="botao-jogo botao-vermelho !h-7 !w-7 !p-0 text-xs" aria-label="Tirar" onClick={() => muda({ torres: a.torres.filter((_, k) => k !== i) })}>✕</button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] font-bold text-black/60">O lugar de cada macaco o site escolhe sozinho (o melhor lugar livre). Se a Vila estiver longe de algum macaco no seu jogo, o buff dela não vale pra ele.</p>
      </>}
      {escolhendo && (
        <Modal aberto aoFechar={() => setEscolhendo(false)}>
          <div className="text-center"><h2 className="placa texto-jogo text-2xl sm:text-3xl">O que já está no mapa?</h2></div>
          <p className="texto-jogo-fino mt-3 text-center text-sm">Toque pra adicionar (toque de novo pra pôr outro igual). Depois ajuste os upgrades na lista.</p>
          <div className="mt-3 grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 sm:grid-cols-6 md:grid-cols-8">
            {MACACOS.map((m, i) => {
              const n = a.torres.filter((t) => t.id === m.id).length;
              return <CardTorre key={m.id} id={m.id} categoria={m.categoria} nome={m.nome.pt} i={i} tamanho={48} className="min-h-[7rem]" rotulo={`Adicionar ${m.nome.pt}`}
                onClick={() => muda({ torres: [...a.torres, { tipo: 'macaco', id: m.id, cp: [0, 0, 0] }] })} canto={n ? <span className="selo-qtd">{n}</span> : undefined} />;
            })}
            {HEROIS.map((h, i) => {
              const tem = a.torres.some((t) => t.tipo === 'heroi');
              return <CardTorre key={h.id} id={h.id} tipo="heroes" nome={h.nome.pt} i={i + 27} tamanho={48} className={`min-h-[7rem] ${tem && !a.torres.some((t) => t.id === h.id) ? 'opacity-40' : ''}`} rotulo={`Adicionar ${h.nome.pt}`}
                onClick={() => { if (!tem) muda({ torres: [...a.torres, { tipo: 'heroi', id: h.id, cp: [0, 0, 0], nivel: 1 }] }); }} canto={a.torres.some((t) => t.id === h.id) ? <span className="selo-check !right-1 !bottom-1">✓</span> : undefined} />;
            })}
          </div>
          <div className="mt-4 flex justify-center"><button type="button" className="botao-jogo botao-verde px-8 text-xl" onClick={() => setEscolhendo(false)}>Pronto</button></div>
        </Modal>
      )}
    </Caixa>
  );
}
