import { useEffect, useMemo, useRef, useState } from 'react';
import { celulaDe, criarPosicionador, encostam, paraPct } from '../logica/areas';
import { deJogo, infoTorre, motivo, type InfoTorre, type Torre, type Vizinho } from '../logica/colocar';
import { MACACOS, MAPAS, MAPAS_COM_AREAS, NUMERO_NO_JOGO, RODADAS } from '../dados';
import type { DificuldadeMapa, Mapa } from '../tipos';
import { Botao, DIFICULDADES, IconeTorre, Modal, NOME_CATEGORIA, Selo, Titulo, useDificuldade, useTelaPequena } from '../componentes/ui';
import { carregarAreas, useAreas } from '../logica/carregarAreas';
import { MODOS as MODOS_SIM, desafioPadrao, desafioParaModo, modoPorId, type Desafio as TDesafio, type Resultado } from '../logica/simulador';
import { gerarNoFundo } from '../logica/gerarNoFundo';
import { Resultados } from './Desafio';
import { fmtDinheiro } from '../logica/torres';
import MapaVisual, { lerCelula, type Marcador, type Pegada } from '../componentes/MapaVisual';
import GradeTorres, { nomeEscolha, type Escolha } from '../componentes/GradeTorres';

const DIFS: { id: DificuldadeMapa; nome: string; cor: string }[] = [
  { id: 'Beginner', nome: 'Iniciante', cor: 'botao-verde' },
  { id: 'Intermediate', nome: 'Intermediário', cor: 'botao-amarelo' },
  { id: 'Advanced', nome: 'Avançado', cor: 'botao-vermelho' },
  { id: 'Expert', nome: 'Expert', cor: 'botao-cinza' },
];
const NOME_DIF = Object.fromEntries(DIFS.map((d) => [d.id, d.nome])) as Record<DificuldadeMapa, string>;
const BONUS: Record<DificuldadeMapa, number> = { Beginner: 1, Intermediate: 1.1, Advanced: 1.2, Expert: 1.3 };

// Modos e rodadas (docs/regras-base.md, seção 7)
const MODOS = [
  { nome: 'Inestourável ou CHIMPS', de: 6, ate: 100 },
  { nome: 'Difícil (Standard, Magic Only, Double HP, Half Cash, ABR)', de: 3, ate: 80 },
  { nome: 'Médio (Standard, Military Only, Reverse, Apopalypse)', de: 1, ate: 60 },
  { nome: 'Fácil (Standard, Primary Only)', de: 1, ate: 40 },
];
const xpModo = (de: number, ate: number) => RODADAS.filter((r) => r.rodada >= de && r.rodada <= ate).reduce((s, r) => s + r.xp, 0);

function GuiaXP() {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="painel mb-5 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="texto-jogo text-2xl">⭐ Guia de XP</h3>
        <span className="font-semibold text-black/70">Quanto XP da conta cada partida dá (vencendo o mapa, sem Freeplay).</span>
        <Botao cor="botao-amarelo" className="ml-auto text-sm" onClick={() => setAberto((v) => !v)}>{aberto ? 'Esconder' : 'Ver tabela'}</Botao>
      </div>
      {aberto && (
        <div className="anima-subir mt-3 overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 text-center text-sm font-bold">
            <thead>
              <tr><th className="text-left">Modo (rodadas)</th>{DIFS.slice().reverse().map((d) => <th key={d.id}>{d.nome} ({BONUS[d.id].toFixed(1).replace('.', ',')}×)</th>)}</tr>
            </thead>
            <tbody>
              {MODOS.map((m, i) => (
                <tr key={m.nome}>
                  <td className="rounded bg-white/70 px-2 text-left">{m.nome} <span className="text-black/50">({m.de}–{m.ate})</span></td>
                  {DIFS.slice().reverse().map((d, j) => (
                    <td key={d.id} className={`rounded px-2 py-1 ${i === 0 && j === 0 ? 'bg-yellow-300 anima-quicar' : 'bg-white/60'}`}>{Math.round(xpModo(m.de, m.ate) * BONUS[d.id]).toLocaleString('pt-BR')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm font-semibold">
            <li><b>Mais XP de conta:</b> Inestourável (Impoppable) ou CHIMPS em mapa Expert (cerca de 300 mil XP por partida). Depois Advanced e Intermediate.</li>
            <li><b>Evite o Freeplay</b> pra farmar: depois de vencer, o XP cai pra 30% e, depois da rodada 100, pra 10%.</li>
            <li><b>Pra quem está começando (XP de macaco):</b> o XP de cada rodada é dividido entre os macacos pelo dinheiro gasto em cada um. Monte uma base barata que vença sozinha e gaste o resto no macaco que você quer upar — quase todo o XP vai pra ele. O herói não divide o XP.</li>
            <li>O Monkey Knowledge <i>Monkey Education</i> dá +8% de XP pras torres.</li>
          </ul>
          <p className="mt-2 text-xs text-black/50">Fonte: regra de XP por rodada do Bloons Wiki (Experience Points) e docs/regras-base.md. A conta usa a soma das rodadas do modo × bônus do mapa.</p>
        </div>
      )}
    </div>
  );
}

const pt = (t: string | null | undefined) => (t ? t.replace(/^Yes\b/, 'Sim').replace(/^No\b/, 'Não').replace(/^None\b/, 'Nenhum') : '—');
const chave = (id: string) => `btd6:marcacoes:${id}`;

/** Uma marcação: onde fica no jogo (x, z) e por que está num lugar ruim (null = lugar bom). */
interface Checada { mk: Marcador; x: number; z: number; info: InfoTorre; erro: string | null }
const torreDe = (mk: Marcador): Torre => ({ id: mk.macacoId, tipo: mk.tipo === 'heroes' ? 'heroes' : 'towers' });
let contador = 0;
const novoId = () => `${Date.now().toString(36)}-${(contador++).toString(36)}`;

function DetalheMapa({ mapa, aoFechar }: { mapa: Mapa; aoFechar: () => void }) {
  const [marcas, setMarcas] = useState<Marcador[]>(() => {
    try {
      const lidas = JSON.parse(localStorage.getItem(chave(mapa.id)) || '[]') as Marcador[];
      return lidas.map((m, i) => ({ ...m, id: m.id ?? `antiga-${i}` }));
    } catch { return []; }
  });
  const [escolha, setEscolha] = useState<Escolha>({ id: MACACOS[0].id, tipo: 'towers' });
  const [celula, setCelula] = useState<string | null>(null);
  const [ampliado, setAmpliado] = useState(false);
  const [aba, setAba] = useState<'marcar' | 'estrategia'>('marcar');
  const [mira, setMira] = useState<[number, number] | null>(null); // mouse em cima do mapa (prévia)
  // como no jogo: soltou no vermelho, o macaco continua selecionado ali; arrastar o dedo (em qualquer lugar) move ele devagar
  const [pendente, setPendente] = useState<[number, number] | null>(null); // em coordenadas do jogo
  const arrasto = useRef<{ inicio: [number, number]; origem: [number, number] } | null>(null);
  useEffect(() => { setPendente(null); arrasto.current = null; }, [escolha.id, escolha.tipo]); // escolheu outro macaco: solta o selecionado
  const [aviso, setAviso] = useState<{ texto: string; pct: [number, number]; n: number } | null>(null);
  const pequena = useTelaPequena();
  // com as áreas do jogo, só deixa colocar onde o jogo deixa (mesmas regras do Desafio)
  const areas = useAreas(mapa.id, MAPAS_COM_AREAS.has(mapa.id));
  const pos = useMemo(() => (areas && areas.id === mapa.id ? criarPosicionador(areas) : null), [areas, mapa.id]);
  useEffect(() => { localStorage.setItem(chave(mapa.id), JSON.stringify(marcas.map(({ fantasma: _f, erro: _e, ...m }) => m))); }, [marcas, mapa.id]);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(null), 2600); return () => clearTimeout(t); }, [aviso]);

  const { colunas, linhas } = mapa.grade;
  const ondeFica = (mk: Marcador): [number, number] => {
    if (mk.pct) return deJogo(mk.pct);
    const c = lerCelula(mk.celula); // marcação antiga (por casa da grade): o meio da casa
    return deJogo(c ? [((c.col + 0.5) / colunas) * 100, ((c.lin + 0.5) / linhas) * 100] : [50, 50]);
  };
  // confere cada marcação (inclusive as antigas, feitas antes das regras)
  const checadas: Checada[] = useMemo(() => marcas.map((mk, i) => {
    const [x, z] = ondeFica(mk);
    const info = infoTorre(torreDe(mk));
    const outros: Vizinho[] = marcas.filter((_, j) => j < i).map((o) => { const [ox, oz] = ondeFica(o); const io = infoTorre(torreDe(o)); return { x: ox, z: oz, tamanho: io.tamanho, nome: io.nome }; });
    return { mk, x, z, info, erro: pos ? motivo(pos, info, x, z, outros) : null };
  }), [marcas, pos]); // eslint-disable-line react-hooks/exhaustive-deps
  const vizinhos: Vizinho[] = checadas.map((c) => ({ x: c.x, z: c.z, tamanho: c.info.tamanho, nome: c.info.nome }));
  const infoEscolha = infoTorre(escolha);

  // mapa sem as áreas do jogo: marca a casa da grade, como antes
  const clicar = (c: string) => {
    setCelula(c);
    setMarcas((m) => (m.some((x) => x.celula === c) ? m.filter((x) => x.celula !== c) : [...m, { id: novoId(), celula: c, macacoId: escolha.id, ...(escolha.tipo === 'heroes' ? { tipo: 'heroes' } : {}) }]));
  };
  const colocarEm = (x: number, z: number) => {
    setAviso(null);
    setPendente(null);
    setMarcas((m) => [...m, { id: novoId(), celula: celulaDe(x, z, mapa.grade), pct: paraPct(x, z), macacoId: escolha.id, ...(escolha.tipo === 'heroes' ? { tipo: 'heroes' } : {}) }]);
  };
  const comecarToque = (pct: [number, number]) => {
    arrasto.current = pendente ? { inicio: pct, origem: pendente } : null;
  };
  const moverPonto = (pct: [number, number] | null) => {
    if (arrasto.current && pct) {
      // move metade do que o dedo andou: dá pra ajustar devagar, com precisão
      const { inicio, origem } = arrasto.current;
      const LENTO = 0.5;
      setPendente([Math.max(-155, Math.min(155, origem[0] + ((pct[0] - inicio[0]) / 100) * 310 * LENTO)), Math.max(-115, Math.min(115, origem[1] - ((pct[1] - inicio[1]) / 100) * 230 * LENTO))]);
      return;
    }
    if (!pendente) setMira(pct ? [Math.min(100, Math.max(0, pct[0])), Math.min(100, Math.max(0, pct[1]))] : null);
  };
  const clicarPonto = (pct: [number, number], toque = false) => {
    if (!pos) return;
    if (pendente && toque) {
      // soltou depois de arrastar o macaco selecionado: verde = coloca; vermelho = continua selecionado
      arrasto.current = null;
      const erro = motivo(pos, infoEscolha, pendente[0], pendente[1], vizinhos);
      if (erro) { setAviso({ texto: erro, pct: paraPct(pendente[0], pendente[1]), n: Date.now() }); return; }
      colocarEm(pendente[0], pendente[1]);
      return;
    }
    if (pct[0] < 0 || pct[0] > 100 || pct[1] < 0 || pct[1] > 100) { setMira(null); return; } // soltou fora do mapa = desistir
    const [x, z] = deJogo(pct);
    // tocar num macaco que já está no mapa tira ele
    const tocado = checadas.find((c) => encostam({ x: c.x, z: c.z, tamanho: c.info.tamanho }, { x, z, tamanho: { formato: 'circulo', raio: 1 } }));
    if (tocado) { setMarcas((m) => m.filter((o) => o.id !== tocado.mk.id)); setAviso(null); return; }
    // igual no jogo: fica exatamente onde soltou (o círculo vermelho já mostrou que não pode)
    const erro = motivo(pos, infoEscolha, x, z, vizinhos);
    if (erro) {
      setAviso({ texto: erro, pct, n: Date.now() });
      if (toque) { setPendente([x, z]); setMira(null); } // no celular ele fica selecionado ali, esperando você ajustar
      return;
    }
    colocarEm(x, z);
  };

  // prévia (mouse): onde o macaco vai ficar e se pode
  const previa = (() => {
    if (pos && pendente) return { x: pendente[0], z: pendente[1], ok: !motivo(pos, infoEscolha, pendente[0], pendente[1], vizinhos) };
    if (!pos || !mira) return null;
    const [x, z] = deJogo(mira);
    if (checadas.some((c) => encostam({ x: c.x, z: c.z, tamanho: c.info.tamanho }, { x, z, tamanho: { formato: 'circulo', raio: 1 } }))) return null; // em cima de um macaco: o clique tira
    return { x, z, ok: !motivo(pos, infoEscolha, x, z, vizinhos) };
  })();
  const pegadas: Pegada[] = [
    ...checadas.map((c) => ({ x: c.x, z: c.z, tamanho: c.info.tamanho, ok: !c.erro })),
    ...(previa ? [{ x: previa.x, z: previa.z, tamanho: infoEscolha.tamanho, ok: previa.ok, fantasma: true, alcance: infoEscolha.alcance }] : []),
  ];
  const marcadores: Marcador[] = [
    ...checadas.map((c) => ({ ...c.mk, erro: !!c.erro })),
    ...(previa ? [{ celula: '', pct: paraPct(previa.x, previa.z), macacoId: escolha.id, tipo: escolha.tipo, fantasma: true }] : []),
    ...(aviso && !pendente ? [{ id: `aviso-${aviso.n}`, celula: '', pct: aviso.pct, macacoId: escolha.id, tipo: escolha.tipo, erro: true, fantasma: true }] : []),
  ];
  const ruins = checadas.filter((c) => c.erro).length;
  const zoom = pequena && ampliado;

  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pr-8 sm:pr-0">
        <h2 className="texto-jogo quebra text-3xl sm:text-4xl">{mapa.nome.pt}</h2>
        {mapa.nome.en !== mapa.nome.pt && <span className="text-lg font-extrabold text-black/60">({mapa.nome.en})</span>}
        <span className="rounded-full border-2 border-black bg-yellow-300 px-3 py-0.5 font-extrabold">{NOME_DIF[mapa.dificuldade]} · XP {mapa.bonus_xp.toFixed(1).replace('.', ',')}×</span>
        <Selo item={mapa} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold">
        <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">🌊 Água: {mapa.agua === null ? pt(mapa.detalhes_wiki.agua) : mapa.agua ? 'sim' : 'não'}</span>
        <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">🚪 Entradas: {mapa.detalhes_wiki.entradas || '—'}</span>
        <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">🏁 Saídas: {mapa.detalhes_wiki.saidas || '—'}</span>
        <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">🪨 Removíveis: {pt(mapa.detalhes_wiki.removiveis)}</span>
        {mapa.comprimento_rbs && <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">📏 Um vermelho leva {mapa.comprimento_rbs.toLocaleString('pt-BR')} s pra atravessar (no Médio, wiki)</span>}
        {mapa.update && <span className="rounded-full border-2 border-black bg-pink-300 px-2 py-0.5">🆕 Update {mapa.update}</span>}
      </div>
      {mapa.agua_nota && <p className="mt-2 font-semibold">🌊 {mapa.agua_nota}</p>}
      {mapa.mecanica && <p className="mt-2 font-semibold">⚙️ {mapa.mecanica}</p>}

      <div className="mt-4 flex gap-2" role="tablist">
        <Botao cor="botao-azul" ativo={aba === 'marcar'} className="flex-1 text-sm sm:flex-none sm:text-base" onClick={() => setAba('marcar')}>✏️ Marcar posições</Botao>
        <Botao cor="botao-verde" ativo={aba === 'estrategia'} className="flex-1 text-sm sm:flex-none sm:text-base" onClick={() => setAba('estrategia')}>🎯 Montar estratégia</Botao>
      </div>
      {aba === 'estrategia' && <EstrategiaNoMapa mapa={mapa} />}
      {aba === 'marcar' && <div className="anima-subir mt-3 grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {pequena && (
            <div className="mb-2 flex items-center gap-2">
              <span className="flex-1 text-xs font-bold text-black/60">{zoom ? (pos ? 'Use a faixa embaixo do mapa pra ver o resto.' : 'Arraste o mapa pro lado pra ver o resto.') : 'Mapa pequeno? Amplie.'}</span>
              <Botao cor="botao-azul" className="!px-3 !py-1 text-xs" onClick={() => setAmpliado((v) => !v)}>{zoom ? '🔍 Mapa inteiro' : '🔍 Ampliar'}</Botao>
            </div>
          )}
          <div className={zoom ? 'rolagem overflow-x-auto rounded-2xl' : ''}>
            <div style={zoom ? { width: '220%' } : undefined}>
              {pos
                ? <MapaVisual mapa={mapa} marcadores={marcadores} pegadas={pegadas} aoClicarPonto={clicarPonto} aoMoverPonto={moverPonto} aoComecarToque={comecarToque} areasInicial />
                : <MapaVisual mapa={mapa} marcadores={marcas} aoClicar={clicar} celulaSelecionada={celula} areasInicial />}
              {/* mapa ampliado: no mapa o dedo arrasta o macaco, então a tela rola por esta faixa */}
              {zoom && pos && <div className="texto-jogo-fino mt-1 flex h-8 items-center justify-around rounded-lg bg-black/30 text-xs" style={{ touchAction: 'pan-x' }}>{Array.from({ length: 4 }, (_, i) => <span key={i}>⇠ arraste aqui pra ver o resto ⇢</span>)}</div>}
            </div>
          </div>
          {pendente && (
            <div className="anima-pop mt-2 flex flex-wrap items-center gap-2 rounded-xl border-2 border-black bg-yellow-200 px-3 py-1.5 text-sm font-extrabold text-black">
              <span className="min-w-0 flex-1">✋ O macaco continua selecionado. Arraste o dedo em qualquer lugar do mapa pra mover ele devagar; solte quando o círculo ficar branco pra colocar.</span>
              <button type="button" className="botao-jogo botao-vermelho !px-2 !py-0.5 text-xs" onClick={() => { setPendente(null); setAviso(null); arrasto.current = null; }}>Cancelar</button>
            </div>
          )}
          {aviso && <p key={aviso.n} role="alert" className="anima-tremer mt-2 rounded-xl border-2 border-red-800 bg-red-100 px-3 py-1.5 text-sm font-extrabold text-red-800">🚫 {aviso.texto}</p>}
          {!aviso && ruins > 0 && <p className="mt-2 rounded-xl border-2 border-amber-700 bg-amber-100 px-3 py-1.5 text-sm font-extrabold text-amber-900">⚠ {ruins === 1 ? '1 macaco está' : `${ruins} macacos estão`} num lugar que o jogo não deixa (em vermelho). Foram marcados antes dessa regra: toque neles pra tirar.</p>}
          {MAPAS_COM_AREAS.has(mapa.id) && !pos && <p className="mt-2 text-xs font-bold text-black/60">Carregando as áreas do mapa…</p>}
        </div>
        <div className="painel-madeira min-w-0 p-3">
          <p className="texto-jogo-fino text-lg">Marcar posições</p>
          <p className="mb-2 text-xs font-bold text-white/90">{pos
            ? `Escolha o macaco. ${pequena ? 'Encoste o dedo no mapa e arraste' : 'Passe o mouse no mapa'}: o círculo grande é o alcance e o pequeno é o espaço que ele ocupa. Verde/claro = pode, vermelho = não pode (pista, lugar proibido, encostado em outro macaco; macaco de água só na água). ${pequena ? 'Solte pra colocar (solte fora do mapa pra desistir).' : 'Clique pra colocar.'} Toque num macaco do mapa pra tirar. Fica salvo neste navegador.`
            : 'Toque num macaco e depois num quadrado do mapa. Toque de novo no quadrado pra tirar. Fica salvo neste navegador.'}</p>
          <GradeTorres escolha={escolha} aoEscolher={setEscolha} />
          <div className="mt-2 flex items-center gap-2">
            <p className="texto-jogo-fino flex-1 text-base">No mapa ({marcas.length})</p>
            {marcas.length > 0 && <Botao cor="botao-vermelho" className="!px-2 !py-0.5 text-xs" onClick={() => setMarcas([])}>Limpar tudo</Botao>}
          </div>
          <div className="rolagem mt-1 max-h-48 space-y-1 overflow-y-auto lg:max-h-60">
            {marcas.length === 0 && <p className="text-sm font-bold text-white/80">Nenhuma marcação.</p>}
            {checadas.map(({ mk, erro }) => (
              <div key={mk.id} className={`anima-subir flex items-center gap-2 rounded-lg px-2 py-1 ${erro ? 'bg-red-100' : 'bg-white/80'}`} title={erro ?? undefined}>
                <IconeTorre id={mk.macacoId} tipo={mk.tipo} tamanho={26} categoria={MACACOS.find((m) => m.id === mk.macacoId)?.categoria} />
                <span className="font-jogo">{mk.celula}</span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-xs font-bold">{nomeEscolha(torreDe(mk))}</span>
                  {erro && <span className="block text-[10px] font-extrabold text-red-700">⚠ {erro}</span>}
                </span>
                <button type="button" aria-label={`Tirar ${nomeEscolha(torreDe(mk))} de ${mk.celula}`} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-red-600 transition-transform hover:bg-red-100 active:scale-90" onClick={() => setMarcas((m) => m.filter((x) => x.id !== mk.id))}>X</button>
              </div>
            ))}
          </div>
        </div>
      </div>}
      {MAPAS_COM_AREAS.has(mapa.id) && <DadosDoJogo id={mapa.id} />}
      {mapa.caminho_fonte && <p className="mt-2 text-xs text-black/50">Caminho: {mapa.caminho_fonte}</p>}
      <p className="mt-1 text-xs text-black/50">Fontes: {mapa.fontes.join(' · ')}</p>
    </Modal>
  );
}

/* ---------- Montar estratégia neste mapa, escolhendo o modo ---------- */
const MODOS_MAPA = MODOS_SIM.filter((m) => m.id !== 'desafio' && m.id !== 'chefe'); // chefão: no Desafio do Dia (tem mais opções)
function EstrategiaNoMapa({ mapa }: { mapa: Mapa }) {
  const { setDif } = useDificuldade();
  const [modoId, setModoId] = useState('medium-standard');
  const [mk, setMk] = useState<'todos' | 'nenhum'>('todos');
  const [calc, setCalc] = useState(false);
  const [res, setRes] = useState<{ r: Resultado; d: TDesafio } | null>(null);
  const modo = modoPorId(modoId);
  const montar = () => {
    if (modo.indisponivel) return;
    setCalc(true);
    const base = desafioPadrao();
    const d = desafioParaModo({ ...base, mapa: mapa.id, modificadores: { ...base.modificadores, monkey_knowledge: mk } }, modoId);
    setDif(d.dificuldade);
    carregarAreas(mapa.id).then((areas) => gerarNoFundo(d, areas, null)).then((r) => { if (r) setRes({ r, d }); setCalc(false); });
  };
  const porDif = (['easy', 'medium', 'hard', 'impoppable'] as const).map((dif) => ({ dif, modos: MODOS_MAPA.filter((m) => m.dif === dif) })).filter((g) => g.modos.length);
  const NOME_DIF_JOGO = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil', impoppable: 'Inestourável' } as const;
  return (
    <div className="anima-subir mt-3">
      <div className="painel p-3">
        <p className="texto-jogo mb-2 text-xl">Escolha o modo</p>
        <div className="space-y-2">
          {porDif.map((g) => (
            <div key={g.dif} className="flex flex-wrap items-center gap-1.5">
              <span className="w-24 shrink-0 text-xs font-black uppercase text-black/60">{NOME_DIF_JOGO[g.dif]}</span>
              {g.modos.map((m) => (
                <button key={m.id} type="button" onClick={() => { setModoId(m.id); setRes(null); }} aria-pressed={modoId === m.id}
                  className={`rounded-full border-2 border-black px-2.5 py-0.5 text-xs font-extrabold transition-transform duration-200 ease-[cubic-bezier(.3,1.8,.5,1)] active:scale-90 ${modoId === m.id ? 'scale-105 bg-yellow-300 shadow-[0_3px_0_#000]' : m.indisponivel ? 'bg-white/50 text-black/50' : 'bg-white/85'}`}>
                  {m.nome_pt ?? m.nome}{m.indisponivel ? ' 🚫' : ''}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div key={modoId} className="anima-pop mt-3 rounded-xl border-2 border-black/40 bg-white/70 p-2 text-sm font-bold">
          <p><b>{modo.nome}</b>: rodadas {modo.ini} a {modo.fim} · {fmtDinheiro(modo.dinheiro)} no começo · {modo.vidas} vida{modo.vidas === 1 ? '' : 's'}{modo.categorias ? ` · só macacos ${modo.categorias.map((c) => NOME_CATEGORIA[c]).join(', ')}` : ''}</p>
          {modo.nota && <p className="mt-1 text-amber-800">ℹ {modo.nota}</p>}
          {modo.indisponivel && <p className="mt-1 text-red-700">⛔ {modo.indisponivel}</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!modo.chimps && (
            <label className="flex items-center gap-2 text-sm font-extrabold">
              <input type="checkbox" checked={mk === 'todos'} onChange={(e) => setMk(e.target.checked ? 'todos' : 'nenhum')} className="h-4 w-4 accent-green-600" />
              Tenho todo o Conhecimento Símio
            </label>
          )}
          <span className="text-xs font-bold text-black/60">Usa todos os macacos e heróis que o modo deixa. Pra limitar (tier, quantidade, heróis) ou pra Evento de Chefão, use o Desafio do Dia.</span>
        </div>
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={montar} disabled={calc || !!modo.indisponivel} className="botao-jogo botao-verde w-full max-w-sm px-6 py-2 text-xl disabled:opacity-60">
            {calc ? <><span className="anima-girar">🎯</span> Montando o plano...</> : '▶ Montar o plano'}
          </button>
        </div>
      </div>
      {res && <div className="mt-3"><Resultados r={res.r} d={res.d} /></div>}
    </div>
  );
}

const DIF_REMOVIVEL = { easy: 'facil', medium: 'medio', hard: 'dificil', impoppable: 'impoppable' } as const;
/** O que muda na partida e objetos removíveis, tirados dos arquivos do jogo. */
function DadosDoJogo({ id }: { id: string }) {
  const a = useAreas(id);
  const { dif } = useDificuldade();
  if (!a) return null;
  const removiveis = a.removiveis.filter((r) => !r.easter_egg);
  if (!a.o_que_muda?.length && !removiveis.length && a.caminho_confiavel !== false) return null;
  return (
    <div className="painel mt-3 p-3 text-sm">
      <p className="texto-jogo mb-1 text-lg">🎮 Do jogo</p>
      {a.caminho_confiavel === false && <p className="mb-1 font-bold text-amber-800">⚠ O caminho dos balões veio incompleto dos arquivos do jogo: o Desafio mede a pista pela área amarela.</p>}
      {a.o_que_muda?.length ? <ul className="list-disc space-y-0.5 pl-5 font-semibold">{a.o_que_muda.map((t) => <li key={t}>{t}</li>)}</ul> : null}
      {removiveis.length > 0 && (
        <>
          <p className="mt-2 font-black">{a.removiveis_constroem ? '🏗 Prédios pra construir' : '🪓 Objetos removíveis'} (preço no {DIFICULDADES.find((d) => d.id === dif)?.nome})</p>
          <ul className="space-y-0.5 font-semibold">
            {removiveis.map((r, i) => (
              <li key={`${r.nome}-${i}`}>
                {r.posicao?.lado ? `Objeto ${r.posicao.lado}` : r.nome}: <b>{fmtDinheiro(r.preco_por_dificuldade?.[DIF_REMOVIVEL[dif]] ?? r.preco_base)}</b>
                {r.vira_depois_de_remover && !a.removiveis_constroem ? ` → vira ${r.vira_depois_de_remover}${r.obs_dados ? ' (⚠ pode não bater com o jogo)' : ''}` : ''}
                {r.rodadas_para_terminar ? ` · leva ${r.rodadas_para_terminar} rodadas` : ''}
                {r.dinheiro_que_devolve ? ` · devolve ${fmtDinheiro(r.dinheiro_que_devolve)}` : ''}
                {r.aumento_de_preco ? ' · fica mais caro a cada remoção' : ''}
                {!r.aparece_no_inicio && r.quando_aparece ? ` · aparece ${r.quando_aparece}` : ''}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-1 text-xs text-black/50">Fonte: arquivos do jogo ({a.versao_jogo ?? 'versão ?'}).</p>
    </div>
  );
}

export default function Mapas() {
  const [filtro, setFiltro] = useState<DificuldadeMapa | 'todos'>('todos');
  const [aberto, setAberto] = useState<Mapa | null>(null);
  // ordem do jogo nos mapas que já vieram dos arquivos do jogo; os outros depois, na ordem de antes
  const ordemJogo = (id: string) => NUMERO_NO_JOGO[id] ?? 1000 + MAPAS.findIndex((m) => m.id === id);
  const grupos = useMemo(() => DIFS.filter((d) => filtro === 'todos' || filtro === d.id).map((d) => ({ ...d, mapas: MAPAS.filter((m) => m.dificuldade === d.id).sort((a, b) => ordemJogo(a.id) - ordemJogo(b.id)) })), [filtro]);

  return (
    <section className="anima-subir">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Titulo>Mapas ({MAPAS.length})</Titulo>
        <div className="rolagem-x -mx-2 flex gap-2 px-2 pt-1 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          <Botao cor="botao-azul" className="shrink-0 text-sm sm:text-base" ativo={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos</Botao>
          {DIFS.map((d) => <Botao key={d.id} cor={d.cor} className="shrink-0 text-sm sm:text-base" ativo={filtro === d.id} onClick={() => setFiltro(d.id)}>{d.nome}</Botao>)}
        </div>
      </div>
      <GuiaXP />
      {grupos.map((g) => (
        <div key={g.id} className="painel-madeira mb-5 p-3 sm:p-4">
          <h3 className="texto-jogo-fino mb-3 text-2xl">{g.nome} <span className="text-base">({g.mapas.length} mapas · XP {BONUS[g.id].toFixed(1).replace('.', ',')}×)</span></h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
            {g.mapas.map((m, i) => (
              <button key={m.id} type="button" onClick={() => setAberto(m)} className="anima-pop group min-w-0 rounded-xl border-[3px] border-black/70 bg-[var(--color-creme)] p-1.5 text-left shadow-[0_4px_0_rgba(0,0,0,0.45)] transition-transform duration-200 ease-[cubic-bezier(.3,1.8,.5,1)] hover:-translate-y-1 hover:rotate-1 active:translate-y-1 active:scale-95 active:duration-75" style={{ animationDelay: `${Math.min(i, 24) * 15}ms` }}>
                <div className="pointer-events-none overflow-hidden rounded-2xl"><div className="transition-transform duration-300 group-hover:scale-105"><MapaVisual mapa={m} mostrarGrade={false} miniatura /></div></div>
                <div className="mt-1 flex min-w-0 items-center gap-1">
                  <span className="truncate text-sm font-extrabold sm:text-base">{m.nome.pt}</span>
                  {m.update && <span className="shrink-0 rounded bg-pink-300 px-1 text-[10px] font-black">NOVO {m.update}</span>}
                </div>
                <div className="text-[11px] font-bold leading-tight text-black/60">{m.agua ? '🌊 tem água' : 'sem água'} · {m.entradas ?? '?'} entrada(s){MAPAS_COM_AREAS.has(m.id) ? ' · 🟩 áreas do jogo' : m.caminho ? ' · ✏️ caminho' : ''}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
      {aberto && <DetalheMapa key={aberto.id} mapa={aberto} aoFechar={() => setAberto(null)} />}
    </section>
  );
}
