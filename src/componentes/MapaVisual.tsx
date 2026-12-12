import { useContext } from 'react';
import type { Mapa } from '../tipos';
import { IconeTorre, ImagensCtx, arquivo } from './ui';
import { macacoPorId } from '../dados';

export interface Marcador {
  celula: string; // ex.: "C7"
  macacoId: string;
  rotulo?: string; // ex.: "2-0-3"
  destaque?: boolean;
  tipo?: string; // 'towers' (padrão) ou 'heroes'
}

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const nomeCelula = (col: number, lin: number) => `${LETRAS[col]}${lin + 1}`;
export function lerCelula(c: string): { col: number; lin: number } | null {
  const m = c.trim().toUpperCase().match(/^([A-Z])(\d{1,2})$/);
  return m ? { col: LETRAS.indexOf(m[1]), lin: Number(m[2]) - 1 } : null;
}

/** Mapa com imagem (se existir) ou esquema do caminho, grade de coordenadas e macacos marcados. */
export default function MapaVisual({ mapa, marcadores = [], aoClicar, celulaSelecionada, mostrarGrade = true, miniatura = false }: {
  mapa: Mapa;
  marcadores?: Marcador[];
  aoClicar?: (celula: string) => void;
  celulaSelecionada?: string | null;
  mostrarGrade?: boolean;
  miniatura?: boolean;
}) {
  const imgs = useContext(ImagensCtx);
  const temImagem = imgs.maps?.includes(mapa.id);
  const { colunas, linhas } = mapa.grade;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border-4 border-[var(--color-madeira-escura)] shadow-[0_6px_0_rgba(60,30,5,0.5)]" style={temImagem ? undefined : { aspectRatio: '1024 / 716' }}>
      {temImagem ? (
        <img src={arquivo(`img/maps/${mapa.id}.png`)} alt={mapa.nome.pt} className="block h-auto w-full" />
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

      {/* grade */}
      {mostrarGrade && (
        <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${colunas}, 1fr)`, gridTemplateRows: `repeat(${linhas}, 1fr)` }}>
          {Array.from({ length: colunas * linhas }, (_, k) => {
            const col = k % colunas, lin = Math.floor(k / colunas);
            const nome = nomeCelula(col, lin);
            const sel = celulaSelecionada === nome;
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
        const c = lerCelula(mk.celula);
        if (!c) return null;
        const m = macacoPorId(mk.macacoId);
        return (
          <div
            key={`${mk.celula}-${mk.macacoId}-${i}`}
            className={`pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center anima-pop ${mk.destaque ? 'z-10' : ''}`}
            style={{ left: `${((c.col + 0.5) / colunas) * 100}%`, top: `${((c.lin + 0.5) / linhas) * 100}%` }}
          >
            <div className={mk.destaque ? 'anima-brilho rounded-full' : ''}><IconeTorre id={mk.macacoId} categoria={m?.categoria} tipo={mk.tipo} tamanho={34} /></div>
            {mk.rotulo && <span className="texto-jogo-fino -mt-1 rounded bg-black/50 px-1 text-[10px]">{mk.rotulo}</span>}
          </div>
        );
      })}
    </div>
  );
}
