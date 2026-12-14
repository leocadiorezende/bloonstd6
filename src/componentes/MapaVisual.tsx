import { useContext, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import type { AreasMapa, Mapa, Tamanho } from '../tipos';
import { IconeTorre, ImagensCtx, arquivo, useTelaPequena } from './ui';
import { MAPAS_COM_AREAS, macacoPorId } from '../dados';
import { MEIA_FAIXA_PISTA, areasEmOrdem, caminhosAtivos } from '../logica/areas';
import { useAreas } from '../logica/carregarAreas';
import { Aparencia, chaveAparencia } from './ImagensUpgrade';
import type { Crosspath } from '../logica/torres';

export interface Marcador {
  celula: string; // ex.: "C7"
  pct?: [number, number]; // ponto exato em % da imagem (quando o mapa tem as áreas do jogo)
  macacoId: string;
  rotulo?: string; // ex.: "2-0-3"
  destaque?: boolean;
  tipo?: string; // 'towers' (padrão) ou 'heroes'
  id?: string; // marcações feitas à mão (pra tirar uma sem mexer nas outras da mesma casa)
  fantasma?: boolean; // prévia de onde o macaco vai ficar (segue o mouse)
  erro?: boolean; // em lugar que o jogo não deixa
  cp?: Crosspath; // upgrades que ele tem: o mapa mostra a aparência upada (ex.: Druida 3-0-2)
  alcance?: number | null; // alcance em unidades do mapa (null = mapa todo); tocando no macaco aparece o círculo
  nome?: string;
  info?: string[]; // linhas pra mostrar quando tocar (buffs, mira...)
  chao?: Tamanho; // espaço que ele ocupa no chão (o jogo não deixa outro macaco encostar nisso)
  ordem?: number[]; // em que ordem mexer nele nesta rodada (1, 2, 3... igual à lista "Nesta rodada")
  muda?: string; // o que muda nesta rodada (ex.: "2-0-3 → 3-0-3")
  proxima?: string; // próxima melhoria planejada (ex.: "r42: 3-0-3")
  novo?: boolean; // colocado nesta rodada: aparece meio transparente até você colocar no jogo
  fila?: { texto: string; estado: 'feito' | 'agora' | 'depois' }[]; // todas as melhorias dele, na ordem
}

/** Espaço que um macaco ocupa no chão (coordenadas do jogo), desenhado em cima do mapa. */
export interface Pegada { x: number; z: number; tamanho: Tamanho; ok: boolean; fantasma?: boolean; alcance?: number | null }

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const nomeCelula = (col: number, lin: number) => `${LETRAS[col]}${lin + 1}`;
export function lerCelula(c: string): { col: number; lin: number } | null {
  const m = c.trim().toUpperCase().match(/^([A-Z])(\d{1,2})$/);
  return m ? { col: LETRAS.indexOf(m[1]), lin: Number(m[2]) - 1 } : null;
}

export const COR_TERRENO: Record<string, string> = { terra: '#22c55e', agua: '#2563eb', proibido: '#ef4444', pista: '#facc15' };
export const NOME_TERRENO: Record<string, string> = { terra: 'Terra (pode macaco)', agua: 'Água (só macaco de água)', proibido: 'Proibido', pista: 'Pista dos balões' };
const pts = (p: [number, number][]) => p.map(([x, z]) => `${x},${-z}`).join(' ');
/** Onde o clique caiu, em % da imagem do mapa (sem limitar: fora do mapa dá menos de 0 ou mais de 100). */
function pctBruto(e: { clientX: number; clientY: number; currentTarget: Element }): [number, number] {
  const r = e.currentTarget.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
}
const dentro = (p: [number, number]) => p[0] >= 0 && p[0] <= 100 && p[1] >= 0 && p[1] <= 100;
const limitar = (p: [number, number]): [number, number] => [Math.min(100, Math.max(0, p[0])), Math.min(100, Math.max(0, p[1]))];
const pctDoEvento = (e: { clientX: number; clientY: number; currentTarget: Element }) => limitar(pctBruto(e));

/** Áreas do jogo por cima da imagem (coordenadas do jogo: x -155..155, z -115..115; o eixo z sobe). */
function CamadaAreas({ a }: { a: AreasMapa }) {
  // desenha da área mais baixa pra mais alta: a de cima cobre a de baixo (mesma regra do jogo)
  const ordem = areasEmOrdem(a);
  const comRegra = ordem.filter((ar) => ar.so_categorias || ar.so_tamanhos || ar.nao_tamanhos || ar.nao_macacos);
  const nomeDe = (id: string) => macacoPorId(id)?.nome.pt ?? id;
  return (
    <svg viewBox="-155 -115 310 230" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-label="Onde pode colocar macaco">
      <g opacity={0.42}>
        <rect x={-155} y={-115} width={310} height={230} fill={COR_TERRENO[a.terreno_padrao]} />
        {ordem.map((ar, i) => (
          <g key={`${ar.nome}-${i}`} fill={COR_TERRENO[ar.tipo]}>
            {ar.poligonos.map((p, j) => <polygon key={j} points={pts(p)} />)}
            {ar.circulos.map(([x, z, r], j) => <circle key={`c${j}`} cx={x} cy={-z} r={r} />)}
          </g>
        ))}
        {/* Erosão: a faixa do caminho vale como pista (mesma largura usada no Desafio) */}
        {a.pista_pelo_caminho && caminhosAtivos(a).map((c) => (
          <polyline key={`faixa-${c.nome}`} points={pts(c.pontos)} fill="none" stroke={COR_TERRENO.pista} strokeWidth={MEIA_FAIXA_PISTA * 2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </g>
      {/* áreas que só aceitam alguns macacos: contorno roxo */}
      {comRegra.map((ar, i) => ar.poligonos.map((p, j) => (
        <polygon key={`r${i}-${j}`} points={pts(p)} fill="none" stroke="#a21caf" strokeWidth={2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke">
          <title>{[ar.so_categorias && `Só ${ar.so_categorias.join(', ')}`, ar.so_tamanhos && `Só tamanho ${ar.so_tamanhos.join(', ')}`, ar.nao_tamanhos && `Não aceita tamanho ${ar.nao_tamanhos.join(', ')}`, ar.nao_macacos && `Não aceita ${ar.nao_macacos.map(nomeDe).join(', ')}`, ...(ar.bonus || [])].filter(Boolean).join(' · ')}</title>
        </polygon>
      )))}
      {a.caminho_confiavel !== false && caminhosAtivos(a).map((c) => (
        <polyline key={c.nome} points={pts(c.pontos)} fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** Mapa com imagem (se existir) ou esquema do caminho, grade de coordenadas e macacos marcados. */
export default function MapaVisual({ mapa, marcadores = [], aoClicar, aoClicarPonto, aoMoverPonto, aoComecarToque, pegadas = [], celulaSelecionada, mostrarGrade: gradePadrao = true, miniatura = false, areasInicial = false, controles = false }: {
  mapa: Mapa;
  marcadores?: Marcador[];
  aoClicar?: (celula: string) => void;
  aoClicarPonto?: (pct: [number, number], toque?: boolean) => void; // clique no ponto exato (em % da imagem); toque = soltou o dedo
  aoComecarToque?: (pct: [number, number]) => void; // encostou o dedo (pra arrastar um macaco que ficou selecionado)
  aoMoverPonto?: (pct: [number, number] | null) => void; // mouse passando por cima (null = saiu do mapa)
  pegadas?: Pegada[];
  celulaSelecionada?: string | null;
  mostrarGrade?: boolean;
  miniatura?: boolean;
  areasInicial?: boolean; // já abre mostrando onde pode colocar macaco
  controles?: boolean; // botões de tirar a grade e de zoom, e tocar no macaco pra ver o alcance
}) {
  const temAreas = !miniatura && MAPAS_COM_AREAS.has(mapa.id);
  const [gradeLigada, setGradeLigada] = useState(true);
  const [verChao, setVerChao] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [sel, setSel] = useState<number | null>(null);
  const [verProximas, setVerProximas] = useState(true);
  const mostrarGrade = gradePadrao && (!controles || gradeLigada);
  const tocavel = controles && !aoClicarPonto && !aoClicar;
  const marcadorSel = sel !== null ? marcadores[sel] : null;
  const [verAreas, setVerAreas] = useState(areasInicial);
  const areas = useAreas(mapa.id, temAreas && verAreas);
  const imgs = useContext(ImagensCtx);
  const temImagem = imgs.maps?.includes(mapa.id);
  const { colunas, linhas } = mapa.grade;
  const pequena = useTelaPequena();
  // toque (celular): encosta o dedo, arrasta vendo o círculo e solta pra colocar, como no jogo. Mouse: clique.
  const ponteiro = useRef<string>('mouse');
  const arrastando = useRef<number | null>(null);
  const toque = aoClicarPonto ? {
    style: { touchAction: 'none' as const },
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      ponteiro.current = e.pointerType;
      if (e.pointerType === 'mouse') return;
      arrastando.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      aoComecarToque?.(pctBruto(e));
      aoMoverPonto?.(pctDoEvento(e));
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse') return aoMoverPonto?.(pctDoEvento(e));
      if (arrastando.current !== e.pointerId) return;
      const p = pctBruto(e);
      aoMoverPonto?.(dentro(p) || aoComecarToque ? p : null); // dedo fora do mapa: some a prévia (soltar ali = desistir)
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' || arrastando.current !== e.pointerId) return;
      arrastando.current = null;
      const p = pctBruto(e);
      aoMoverPonto?.(null);
      if (dentro(p) || aoComecarToque) aoClicarPonto(p, true);
    },
    onPointerCancel: () => { arrastando.current = null; aoMoverPonto?.(null); },
    onPointerLeave: (e: PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse') aoMoverPonto?.(null); },
    // o toque também gera um "click" depois: só o mouse coloca pelo click
    onClick: (e: MouseEvent<HTMLDivElement>) => { if (ponteiro.current === 'mouse') aoClicarPonto(pctDoEvento(e)); },
  } : {};
  const legenda = (
    <>
      {Object.entries(NOME_TERRENO).map(([k, n]) => (
        <div key={k} className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-black/40" style={{ background: COR_TERRENO[k] }} />{n}</div>
      ))}
      <div className="flex items-center gap-1"><span className="inline-block w-3 shrink-0 border-t-2 border-dashed border-gray-500" />Caminho dos balões</div>
      <div className="flex items-center gap-1"><span className="inline-block w-3 shrink-0 border-t-2 border-dashed border-fuchsia-700" />Só alguns macacos</div>
    </>
  );

  const lugarDe = (mk: Marcador): [number, number] | null => {
    const c = lerCelula(mk.celula);
    return mk.pct ?? (c ? [((c.col + 0.5) / colunas) * 100, ((c.lin + 0.5) / linhas) * 100] : null);
  };
  const lugarSel = marcadorSel ? lugarDe(marcadorSel) : null;

  return (
    <div className="w-full">
    {controles && (
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => setGradeLigada((v) => !v)} aria-pressed={!gradeLigada} className="botao-jogo botao-cinza !px-2 !py-0.5 text-xs">{gradeLigada ? '▦ Tirar a grade' : '▦ Pôr a grade'}</button>
        {marcadores.some((m) => m.chao) && <button type="button" onClick={() => setVerChao((v) => !v)} aria-pressed={verChao} className="botao-jogo botao-cinza !px-2 !py-0.5 text-xs" title="O círculo/quadrado é o espaço que o macaco ocupa no chão. A imagem é maior que ele, por isso parece que encostam.">{verChao ? '⭕ Esconder espaço no chão' : '⭕ Ver espaço no chão'}</button>}
        {marcadores.some((m) => m.proxima) && <button type="button" onClick={() => setVerProximas((v) => !v)} aria-pressed={verProximas} className="botao-jogo botao-cinza !px-2 !py-0.5 text-xs" title="Etiqueta cinza: a próxima melhoria de cada macaco e em que rodada">{verProximas ? '⏭ Esconder próximas' : '⏭ Ver próximas'}</button>}
        <span className="ml-auto flex items-center gap-1" role="group" aria-label="Zoom do mapa">
          <button type="button" className="botao-passo menos" aria-label="Diminuir zoom" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>−</button>
          <span key={zoom} className="texto-jogo-fino anima-numero w-12 text-center text-sm">🔍 {Math.round(zoom * 100)}%</span>
          <button type="button" className="botao-passo" aria-label="Aumentar zoom" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.5))}>+</button>
        </span>
      </div>
    )}
    <div className={controles ? 'rolagem overflow-auto rounded-2xl' : ''} style={controles ? { maxHeight: zoom > 1 ? '75vh' : undefined } : undefined}>
    <div className="relative overflow-hidden rounded-2xl border-4 border-[var(--color-madeira-escura)] shadow-[0_6px_0_rgba(60,30,5,0.5)] transition-[width] duration-300" style={{ width: `${zoom * 100}%`, ...(temImagem ? {} : { aspectRatio: '1024 / 716' }) }}>
      {temImagem ? (
        <img src={arquivo(`img/maps/${mapa.id}.png`)} alt={mapa.nome.pt} loading={miniatura ? 'lazy' : 'eager'} decoding="async" className="block h-auto w-full" />
      ) : (
        <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 30% 30%, #8fe05a, #5fb534 70%, #4b9a2a)' }} />
      )}

      {/* esquema do caminho (só desenha se não tiver imagem) */}
      {!temImagem && mapa.caminho && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {mapa.caminho.map((trilha, i) => {
            const pts = trilha.map(([x, y]) => `${x},${y}`).join(' ');
            return (
              <g key={i}>
                <polyline points={pts} fill="none" stroke="#6b5a45" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: miniatura ? 9 : 30 }} />
                <polyline points={pts} fill="none" stroke="#cfc4b0" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: miniatura ? 6 : 22 }} />
                <polyline points={pts} fill="none" stroke="#b3a68f" strokeDasharray="2 3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 2 }} />
              </g>
            );
          })}
        </svg>
      )}
      {!temImagem && !miniatura && mapa.caminho && mapa.caminho.map((t, i) => (
        <div key={i}>
          <span className="texto-jogo-fino absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-green-500 px-2 text-xs" style={{ left: `${Math.max(4, t[0][0])}%`, top: `${t[0][1]}%` }}>Entrada</span>
          <span className="texto-jogo-fino absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500 px-2 text-xs" style={{ left: `${t[t.length - 1][0]}%`, top: `${Math.min(96, t[t.length - 1][1])}%` }}>Saída</span>
        </div>
      ))}
      {!temImagem && !mapa.caminho && miniatura && (
        <div className="absolute inset-0 flex items-center justify-center text-4xl opacity-70">🗺️</div>
      )}
      {!temImagem && !mapa.caminho && !miniatura && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <p className="texto-jogo-fino max-w-md text-lg">Sem desenho do caminho ainda. Coloque um print do mapa em <code className="rounded bg-black/40 px-1">public/img/maps/{mapa.id}.png</code> ou mande o print pro assistente traçar.</p>
        </div>
      )}

      {temAreas && verAreas && areas && <CamadaAreas a={areas} />}

      {/* espaço que cada macaco ocupa no chão: verde = pode, vermelho = o jogo não deixa */}
      {pegadas.length > 0 && (
        <svg viewBox="-155 -115 310 230" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[1] h-full w-full" aria-hidden>
          {/* círculo do alcance (só na prévia, como no jogo): claro onde pode, vermelho onde não pode */}
          {pegadas.filter((p) => p.fantasma && p.alcance).map((p, i) => (
            <circle key={`alc${i}`} cx={p.x} cy={-p.z} r={p.alcance!} fill={p.ok ? '#ffffff' : '#ef4444'} fillOpacity={p.ok ? 0.22 : 0.3} stroke={p.ok ? '#ffffff' : '#b91c1c'} strokeOpacity={0.9} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ))}
          {pegadas.map((p, i) => {
            const cor = p.ok ? '#22c55e' : '#ef4444';
            const comum = { fill: cor, fillOpacity: p.fantasma ? 0.35 : 0.28, stroke: p.ok ? '#14532d' : '#7f1d1d', strokeWidth: 1.5, strokeDasharray: p.fantasma ? '3 2' : undefined, vectorEffect: 'non-scaling-stroke' as const };
            return p.tamanho.formato === 'circulo'
              ? <circle key={i} cx={p.x} cy={-p.z} r={p.tamanho.raio} {...comum} />
              : <rect key={i} x={p.x - p.tamanho.largura_x / 2} y={-p.z - p.tamanho.largura_z / 2} width={p.tamanho.largura_x} height={p.tamanho.largura_z} rx={2} {...comum} />;
          })}
        </svg>
      )}

      {/* espaço que cada macaco ocupa no chão (o que vale pra encostar ou não) */}
      {controles && verChao && marcadores.some((m) => m.chao) && (
        <svg viewBox="-155 -115 310 230" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[1] h-full w-full" aria-label="Espaço no chão">
          {marcadores.map((mk, i) => {
            const l = lugarDe(mk);
            if (!l || !mk.chao) return null;
            const cx = (l[0] / 100) * 310 - 155, cy = (l[1] / 100) * 230 - 115;
            const est = { fill: '#22c55e', fillOpacity: 0.3, stroke: '#14532d', strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' as const };
            return mk.chao.formato === 'circulo'
              ? <circle key={i} cx={cx} cy={cy} r={mk.chao.raio} {...est} />
              : <rect key={i} x={cx - mk.chao.largura_x / 2} y={cy - mk.chao.largura_z / 2} width={mk.chao.largura_x} height={mk.chao.largura_z} rx={2} {...est} />;
          })}
        </svg>
      )}

      {/* alcance do macaco tocado (como no jogo: círculo claro em volta dele) */}
      {lugarSel && marcadorSel?.alcance != null && (
        <svg viewBox="-155 -115 310 230" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[2] h-full w-full" aria-label={`Alcance do ${marcadorSel.nome ?? ''}`}>
          <circle cx={(lugarSel[0] / 100) * 310 - 155} cy={(lugarSel[1] / 100) * 230 - 115} r={marcadorSel.alcance} fill="#ffffff" fillOpacity={0.25} stroke="#ffffff" strokeWidth={2.5} vectorEffect="non-scaling-stroke" className="anima-pop" style={{ transformOrigin: `${(lugarSel[0] / 100) * 310 - 155}px ${(lugarSel[1] / 100) * 230 - 115}px` }} />
        </svg>
      )}

      {/* grade */}
      {mostrarGrade && (
        <div
          className={`absolute inset-0 grid select-none ${aoClicarPonto ? 'cursor-crosshair' : ''}`}
          {...toque}
          style={{ gridTemplateColumns: `repeat(${colunas}, 1fr)`, gridTemplateRows: `repeat(${linhas}, 1fr)`, ...toque.style }}
        >
          {Array.from({ length: colunas * linhas }, (_, k) => {
            const col = k % colunas, lin = Math.floor(k / colunas);
            const nome = nomeCelula(col, lin);
            const sel = celulaSelecionada === nome;
            if (aoClicarPonto) {
              // clique vai pro ponto exato (o div de fora): a casa só aparece como referência
              return (
                <div key={nome} title={nome} className="pointer-events-none relative border-[0.5px] border-white/25">
                  {(lin === 0 || col === 0) && (
                    <span className="absolute left-0.5 top-0 text-[9px] font-black text-white/80 [text-shadow:0_0_2px_#000]">{lin === 0 && col === 0 ? 'A1' : lin === 0 ? LETRAS[col] : lin + 1}</span>
                  )}
                </div>
              );
            }
            return (
              <button
                key={nome}
                type="button"
                title={nome}
                onClick={() => aoClicar?.(nome)}
                className={`relative border-[0.5px] border-white/25 transition-colors ${aoClicar ? 'hover:bg-yellow-200/40 active:bg-yellow-300/60' : 'cursor-default'} ${sel ? 'bg-yellow-300/60 ring-2 ring-yellow-300' : ''}`}
              >
                {(lin === 0 || col === 0) && (
                  <span className="pointer-events-none absolute left-0.5 top-0 text-[9px] font-black text-white/80 [text-shadow:0_0_2px_#000]">{lin === 0 && col === 0 ? 'A1' : lin === 0 ? LETRAS[col] : lin + 1}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* macacos marcados */}
      {marcadores.map((mk, i) => {
        const lugar = lugarDe(mk);
        if (!lugar) return null;
        const m = macacoPorId(mk.macacoId);
        // aparência upada (Druida 3-0-2 = imagem do 3-0-2); sem imagem dessa combinação, o ícone do macaco
        const chave = mk.cp && (mk.tipo ?? 'towers') === 'towers' ? chaveAparencia(mk.macacoId, mk.cp) : null;
        const tam = (pequena ? 24 : 34) * (controles ? Math.min(zoom, 2) : 1);
        const imagem = chave ? <Aparencia id={mk.macacoId} chave={chave} tamanho={tam * 1.25} /> : <IconeTorre id={mk.macacoId} categoria={m?.categoria} tipo={mk.tipo} tamanho={tam} />;
        const classe = `absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${mk.fantasma ? 'z-10 opacity-60' : 'anima-pop'} ${mk.destaque || mk.ordem?.length || sel === i ? 'z-10' : ''}`;
        const letra = pequena ? 'text-[8px]' : 'text-[10px]';
        const conteudo = <>
          <div className={`relative ${mk.destaque ? 'anima-brilho rounded-full' : ''} ${sel === i ? 'rounded-full ring-4 ring-yellow-300' : ''} ${mk.erro ? 'anima-tremer rounded-full ring-2 ring-red-500' : ''}`}>
            <div className={mk.novo ? 'opacity-55' : ''}>{imagem}</div>
            {mk.ordem && mk.ordem.length > 0 && (
              <span className={`absolute -left-2 -top-2 flex items-center justify-center rounded-full border-2 border-black bg-yellow-300 px-1 font-jogo leading-none text-black shadow ${pequena ? 'h-4 min-w-4 text-[9px]' : 'h-5 min-w-5 text-xs'}`} title="Ordem de compra nesta rodada">{mk.ordem.join('·')}</span>
            )}
          </div>
          {mk.rotulo && <span className={`texto-jogo-fino -mt-1 whitespace-nowrap rounded bg-black/50 px-1 ${letra}`}>{mk.rotulo}</span>}
          {mk.muda && <span className={`mt-px whitespace-nowrap rounded border border-black bg-yellow-300 px-1 font-black text-black ${letra}`}>{mk.novo ? '🆕 ' : '⬆ '}{mk.muda}</span>}
          {!mk.muda && mk.proxima && verProximas && <span className={`mt-px whitespace-nowrap rounded bg-white/80 px-1 font-bold text-black/70 ${pequena ? 'text-[7px]' : 'text-[9px]'}`}>⏭ {mk.proxima}</span>}
        </>;
        return tocavel ? (
          <button key={mk.id ?? `${mk.celula}-${mk.macacoId}-${i}`} type="button" onClick={() => setSel(sel === i ? null : i)} aria-label={`Ver alcance: ${mk.nome ?? m?.nome.pt ?? mk.macacoId}`} className={`${classe} cursor-pointer transition-transform hover:scale-110 active:scale-90`} style={{ left: `${lugar[0]}%`, top: `${lugar[1]}%` }}>{conteudo}</button>
        ) : (
          <div key={mk.id ?? `${mk.celula}-${mk.macacoId}-${i}`} className={`pointer-events-none ${classe}`} style={{ left: `${lugar[0]}%`, top: `${lugar[1]}%` }}>{conteudo}</div>
        );
      })}

      {temAreas && (
        <div className="absolute right-1.5 top-1.5 z-20 flex flex-col items-end gap-1 sm:right-2 sm:top-2">
          <button type="button" onClick={() => setVerAreas((v) => !v)} className={`rounded-full border-2 border-black bg-white/90 font-black shadow transition-transform hover:scale-105 active:scale-90 ${pequena ? 'px-1.5 py-0 text-[10px]' : 'px-2 py-0.5 text-xs'}`}>
            {verAreas ? '🙈 Esconder áreas' : pequena ? '🟩 Áreas' : '🟩 Onde pode colocar macaco'}
          </button>
          {/* no celular a legenda vai pra baixo do mapa, pra não tapar a pista */}
          {verAreas && !pequena && (
            <div className="anima-pop rounded-lg border-2 border-black/50 bg-white/90 p-1.5 text-[10px] font-extrabold leading-tight">
              {legenda}
              <div className="mt-0.5 text-black/50">Dados dos arquivos do jogo</div>
            </div>
          )}
        </div>
      )}
    </div>
    </div>
    {marcadorSel && (
      <div key={sel} className="balao-dica anima-pop mt-3 p-2.5 text-sm" style={{ ['--rabo' as string]: `${Math.min(90, Math.max(5, lugarSel?.[0] ?? 50))}%` }}>
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-base">{marcadorSel.nome ?? macacoPorId(marcadorSel.macacoId)?.nome.pt}</b>
          {marcadorSel.cp && <span className="font-jogo text-lg">{marcadorSel.cp.join('-')}</span>}
          <span className="rounded-full border-2 border-black/40 bg-white px-2 text-xs font-black">📏 Alcance: {marcadorSel.alcance === null || marcadorSel.alcance === undefined ? 'mapa todo' : Math.round(marcadorSel.alcance)}</span>
          <button type="button" className="ml-auto text-xs font-black underline" onClick={() => setSel(null)}>fechar</button>
        </div>
        {marcadorSel.info?.map((l) => <p key={l} className="mt-1 font-semibold">{l}</p>)}
        {marcadorSel.fila && marcadorSel.fila.length > 0 && (
          <div className="mt-2">
            <b>📋 Melhorias dele, na ordem:</b>
            <ol className="mt-1 space-y-0.5">
              {marcadorSel.fila.map((f, k) => (
                <li key={k} className={`rounded px-1.5 py-0.5 font-semibold ${f.estado === 'agora' ? 'bg-yellow-300 font-black text-black' : f.estado === 'feito' ? 'text-black/45' : ''}`}>
                  {k + 1}º {f.estado === 'feito' ? '✓ ' : f.estado === 'agora' ? '👉 ' : ''}{f.texto}{f.estado === 'feito' ? ' (já tem)' : f.estado === 'agora' ? ' (nesta rodada)' : ''}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    )}
    {tocavel && !marcadorSel && marcadores.length > 0 && <p className="mt-1 text-[11px] font-bold text-black/60">{marcadores.some((m) => m.ordem?.length) ? 'Bolinha amarela = ordem de compra nesta rodada. ' : ''}Toque num macaco pra ver o alcance, o que ele ganha da Vila{marcadores.some((m) => m.fila?.length) ? ' e a fila de melhorias dele' : ''}.</p>}
    {temAreas && verAreas && pequena && (
      <div className="anima-subir mt-2 flex flex-wrap gap-x-3 gap-y-0.5 rounded-lg border-2 border-black/40 bg-white/85 px-2 py-1 text-[10px] font-extrabold leading-tight">
        {legenda}
      </div>
    )}
    </div>
  );
}
