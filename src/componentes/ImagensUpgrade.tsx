// Imagens de cada upgrade (ícone) e de como o macaco fica em cada tier (aparência), do Bloons Wiki.
// Lista em data/imagens-upgrades.json (gerada por scripts/baixar-imagens-upgrades.mjs).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import imagensJson from '../../data/imagens-upgrades.json';
import type { Dificuldade, Macaco } from '../tipos';
import { fmtDinheiro, precoTotal, type Crosspath } from '../logica/torres';
import { Cap, arquivo } from './ui';

type Registro = { icones: string[]; tiers: string[]; crosspaths: string[] };
const IMGS = (imagensJson as unknown as { macacos: Record<string, Registro> }).macacos;
export const NOMES_CAMINHO = ['Caminho de cima', 'Caminho do meio', 'Caminho de baixo'];

export const temIcone = (id: string, c: number, t: number) => !!IMGS[id]?.icones.includes(`${c}-${t}`);
export const srcIcone = (id: string, c: number, t: number) => arquivo(`img/upgrades/${id}/${c}-${t}.png`);
export const srcAparencia = (id: string, chave: string) => arquivo(`img/aparencia/${id}/${chave}.png`);
export const cenasCrosspath = (id: string) => IMGS[id]?.crosspaths ?? [];

/** O visual do macaco segue o caminho com tier mais alto (é assim no jogo). */
export function chaveAparencia(id: string, cp: Crosspath): string | null {
  const max = Math.max(...cp);
  if (max === 0) return IMGS[id]?.tiers.includes('0-0-0') ? '0-0-0' : null;
  const c = cp.indexOf(max);
  const k: Crosspath = [0, 0, 0]; k[c] = max;
  const chave = k.join('-');
  return IMGS[id]?.tiers.includes(chave) ? chave : null;
}

export function IconeUpgrade({ id, c, t, tamanho = 40, className = '' }: { id: string; c: number; t: number; tamanho?: number; className?: string }) {
  if (!temIcone(id, c, t)) return <span className={`flex items-center justify-center rounded-full border-2 border-black bg-white font-jogo ${className}`} style={{ width: tamanho, height: tamanho }}>{t}</span>;
  return <img src={srcIcone(id, c, t)} alt="" width={tamanho} height={tamanho} loading="lazy" className={`object-contain drop-shadow-[0_2px_0_rgba(0,0,0,0.45)] ${className}`} style={{ width: tamanho, height: tamanho }} />;
}

export function Aparencia({ id, chave, tamanho = 160, className = '' }: { id: string; chave: string | null; tamanho?: number; className?: string }) {
  if (!chave) return null;
  return <img src={srcAparencia(id, chave)} alt={`Aparência ${chave}`} loading="lazy" className={`object-contain drop-shadow-[0_4px_0_rgba(0,0,0,0.35)] ${className}`} style={{ width: tamanho, height: tamanho }} />;
}

/** Visualizador grande (clique na imagem pra ampliar). */
function Ampliar({ src, legenda, aoFechar }: { src: string; legenda: string; aoFechar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); aoFechar(); } };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [aoFechar]);
  // vai pro <body>: dentro de uma área animada o "fixed" ficava preso e a imagem aparecia fora da tela
  return createPortal(
    <div className="fundo-modal fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4" onClick={aoFechar}>
      <figure className="painel anima-pop max-h-full w-full max-w-3xl overflow-y-auto p-3" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt={legenda} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-xl object-contain" />
        <figcaption className="quebra mt-2 text-center font-extrabold">{legenda}</figcaption>
        <div className="mt-2 text-center"><button type="button" className="botao-jogo botao-vermelho text-sm" onClick={aoFechar}>Fechar</button></div>
      </figure>
    </div>,
    document.body,
  );
}

/** Galeria completa de um macaco: base + os 15 upgrades (ícone, aparência, nome PT/EN, preço) + cenas de crosspath. */
export function GaleriaMacaco({ m, dif, ingles = false, compacta = false, aoEscolher }: {
  m: Macaco; dif: Dificuldade; ingles?: boolean; compacta?: boolean; aoEscolher?: (c: number, t: number) => void;
}) {
  const [zoom, setZoom] = useState<{ src: string; legenda: string } | null>(null);
  const reg = IMGS[m.id];
  const nome = (n: { en: string; pt: string }) => (ingles ? n.en : n.pt);
  const outro = (n: { en: string; pt: string }) => (ingles ? n.pt : n.en);
  const tam = compacta ? 96 : 130;
  const cenas = cenasCrosspath(m.id);

  return (
    <div>
      <div className={`grid gap-3 ${compacta ? 'grid-cols-[repeat(auto-fill,minmax(120px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(150px,1fr))]'}`}>
        {/* base */}
        <figure className="rounded-xl border-[3px] border-black/60 bg-gradient-to-b from-sky-100 to-sky-300 p-2 text-center">
          {reg?.tiers.includes('0-0-0') && (
            <button type="button" onClick={() => setZoom({ src: srcAparencia(m.id, '0-0-0'), legenda: `${nome(m.nome)} 0-0-0 (sem upgrade)` })} className="mx-auto block transition-transform hover:scale-105 active:scale-95">
              <Aparencia id={m.id} chave="0-0-0" tamanho={tam} />
            </button>
          )}
          <figcaption className="mt-1">
            <div className="font-jogo text-lg">0-0-0</div>
            <div className="text-sm font-black leading-tight">{nome(m.nome)}</div>
            <div className="text-[11px] font-semibold text-black/60">{outro(m.nome)}</div>
            <div className="text-xs font-black">{fmtDinheiro(m.preco[dif])}</div>
          </figcaption>
        </figure>
        {m.caminhos.flatMap((c, ci) => c.upgrades.map((u) => {
          const cp: Crosspath = [0, 0, 0]; cp[ci] = u.tier;
          const chave = cp.join('-');
          const temAp = reg?.tiers.includes(chave);
          return (
            <figure key={chave} className="relative rounded-xl border-[3px] border-black/60 bg-gradient-to-b from-lime-100 to-green-300 p-2 text-center">
              <span className="absolute left-1 top-1 rounded-full border-2 border-black bg-white px-1.5 text-[10px] font-black">{['Cima', 'Meio', 'Baixo'][ci]} {u.tier}</span>
              <span className="absolute right-1 top-1"><IconeUpgrade id={m.id} c={ci} t={u.tier} tamanho={compacta ? 30 : 38} /></span>
              {temAp ? (
                <button type="button" onClick={() => setZoom({ src: srcAparencia(m.id, chave), legenda: `${nome(u.nome)} (${outro(u.nome)}) · ${chave}` })} className="mx-auto mt-3 block transition-transform hover:scale-105 active:scale-95" title="Clique pra ampliar">
                  <Aparencia id={m.id} chave={chave} tamanho={tam} />
                </button>
              ) : <div className="mx-auto mt-3 flex items-center justify-center text-3xl" style={{ height: tam }}>❔</div>}
              <figcaption className="mt-1">
                <div className="font-jogo text-lg">{chave}</div>
                <button type="button" onClick={() => aoEscolher?.(ci, u.tier)} className={`text-sm font-black leading-tight ${aoEscolher ? 'underline decoration-dotted hover:text-sky-800' : ''}`}>{nome(u.nome)}</button>
                <div className="text-[11px] font-semibold text-black/60">{outro(u.nome)}</div>
                <div className="text-xs font-black">{fmtDinheiro(u.preco[dif])} <span className="font-semibold text-black/60">(até aqui {fmtDinheiro(precoTotal(m, cp, dif))})</span></div>
                {!compacta && <p className="mt-1 text-left text-[11px] font-semibold leading-snug">{ingles ? u.descricao_jogo || u.efeito : u.efeito}</p>}
                {u.ganha.length > 0 && <div className="mt-1 flex flex-wrap justify-center gap-0.5">{u.ganha.map((g) => <Cap key={g} id={g} pequeno />)}</div>}
                {u.habilidade && <div className="mt-1 text-[10px] font-black">⚡ {u.habilidade}</div>}
              </figcaption>
            </figure>
          );
        }))}
      </div>

      {cenas.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 font-black">🎬 Cenas de crosspath ({cenas.length}): como o macaco fica misturando caminhos</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
            {cenas.map((k) => {
              const cp = k.split('-').map(Number);
              const ci = cp.findIndex((x) => x > 0);
              const u = ci >= 0 ? m.caminhos[ci].upgrades[cp[ci] - 1] : null;
              const legenda = `${u ? nome(u.nome) : nome(m.nome)} (${k}) misturado com os tiers 1 e 2 dos outros caminhos`;
              return (
                <figure key={k} className="rounded-xl border-[3px] border-black/60 bg-white/70 p-2">
                  <button type="button" onClick={() => setZoom({ src: srcAparencia(m.id, k + '-crosspaths'), legenda })} className="block w-full transition-transform hover:scale-[1.02] active:scale-95">
                    <img src={srcAparencia(m.id, k + '-crosspaths')} alt={legenda} loading="lazy" className="h-40 w-full rounded-lg object-cover" />
                  </button>
                  <figcaption className="mt-1 text-xs font-bold">{legenda}</figcaption>
                </figure>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] font-semibold text-black/50">As cenas são prints do jogo do Bloons Wiki: cada uma mostra o mesmo tier com várias combinações do outro caminho, lado a lado.</p>
        </div>
      )}
      <p className="mt-2 text-[11px] font-semibold text-black/50">Imagens: Bloons Wiki (bloons.fandom.com). Clique numa imagem pra ampliar.</p>
      {zoom && <Ampliar {...zoom} aoFechar={() => setZoom(null)} />}
    </div>
  );
}
