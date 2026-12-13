// Grade de macacos e heróis com imagem e preço, igual ao painel de torres do jogo.
// Celular: faixa de 2 linhas que rola pro lado (o mapa continua aparecendo em cima).
// Computador: grade de 3 colunas no painel do lado do mapa.
import { useState } from 'react';
import { HEROIS, MACACOS } from '../dados';
import type { Categoria } from '../tipos';
import { COR_CATEGORIA, IconeTorre, NOME_CATEGORIA, useDificuldade } from './ui';
import { fmtDinheiro } from '../logica/torres';

export interface Escolha { id: string; tipo: 'towers' | 'heroes' }

const CATEGORIAS: Categoria[] = ['Primary', 'Military', 'Magic', 'Support'];

export function nomeEscolha(e: Escolha) {
  return (e.tipo === 'heroes' ? HEROIS.find((h) => h.id === e.id) : MACACOS.find((m) => m.id === e.id))?.nome.pt ?? e.id;
}

export default function GradeTorres({ escolha, aoEscolher }: { escolha: Escolha; aoEscolher: (e: Escolha) => void }) {
  const { dif } = useDificuldade();
  const [aba, setAba] = useState<'towers' | 'heroes'>(escolha.tipo);
  const [cat, setCat] = useState<Categoria | 'todas'>('todas');
  const macacos = MACACOS.filter((m) => cat === 'todas' || m.categoria === cat);
  const sel = aba === 'heroes' ? HEROIS.find((h) => h.id === escolha.id) : MACACOS.find((m) => m.id === escolha.id);
  const escolhido = (e: Escolha) => e.id === escolha.id && e.tipo === escolha.tipo;

  const card = (e: Escolha, nome: string, preco: number, categoria: Categoria | undefined, i: number) => (
    <button
      key={e.id}
      type="button"
      onClick={() => aoEscolher(e)}
      aria-pressed={escolhido(e)}
      aria-label={`${nome} (${fmtDinheiro(preco)})`}
      title={nome}
      className={`card-torre anima-pop flex aspect-[4/5] flex-col items-center justify-between px-0.5 pt-1.5 pb-1 ${e.tipo === 'heroes' ? 'card-heroi' : ''} ${escolhido(e) ? 'selecionado' : ''}`}
      style={{ animationDelay: `${Math.min(i, 30) * 12}ms` }}
    >
      {categoria && <span className="absolute left-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-black/60" style={{ background: COR_CATEGORIA[categoria] }} />}
      <IconeTorre id={e.id} tipo={e.tipo} categoria={categoria} tamanho={48} />
      <span key={dif} className="texto-jogo-fino anima-numero text-[13px] leading-none">{fmtDinheiro(preco)}</span>
    </button>
  );

  return (
    <div>
      {/* o escolhido aparece em cima, com nome e preço (no jogo o nome aparece quando você toca) */}
      <div key={`${escolha.tipo}-${escolha.id}`} className="anima-pop mb-2 flex items-center gap-2 rounded-xl border-[3px] border-black/70 bg-[var(--color-creme)] px-2 py-1 shadow-[0_3px_0_rgba(0,0,0,0.4)]">
        <IconeTorre id={escolha.id} tipo={escolha.tipo} categoria={MACACOS.find((m) => m.id === escolha.id)?.categoria} tamanho={34} />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[10px] font-black uppercase text-black/50">Vai colocar</div>
          <div className="truncate font-extrabold">{nomeEscolha(escolha)}</div>
        </div>
        {sel && escolha.tipo === aba && <span className="texto-jogo-fino shrink-0 text-base">{fmtDinheiro(sel.preco[dif])}</span>}
      </div>

      <div className="mb-2 flex gap-1.5">
        <button type="button" onClick={() => setAba('towers')} className={`botao-jogo botao-azul flex-1 !px-2 !py-1 text-xs ${aba === 'towers' ? 'apertado ring-4 ring-yellow-300' : ''}`}>🐵 Macacos</button>
        <button type="button" onClick={() => setAba('heroes')} className={`botao-jogo botao-amarelo flex-1 !px-2 !py-1 text-xs ${aba === 'heroes' ? 'apertado ring-4 ring-yellow-300' : ''}`}>⭐ Heróis</button>
      </div>
      {aba === 'towers' && (
        <div className="rolagem-x mb-2 flex gap-1 pb-1">
          <button type="button" onClick={() => setCat('todas')} className={`shrink-0 rounded-full border-2 border-black px-2 py-0.5 text-[11px] font-black transition-transform active:scale-90 ${cat === 'todas' ? 'bg-yellow-300' : 'bg-white/80'}`}>Todos</button>
          {CATEGORIAS.map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={`shrink-0 rounded-full border-2 border-black px-2 py-0.5 text-[11px] font-black text-white transition-transform active:scale-90 ${cat === c ? 'ring-2 ring-yellow-300' : 'opacity-80'}`} style={{ background: COR_CATEGORIA[c], textShadow: '0 1px 0 #000' }}>{NOME_CATEGORIA[c]}</button>
          ))}
        </div>
      )}

      <div key={aba + cat} className="rolagem rolagem-x grid auto-cols-[68px] grid-flow-col grid-rows-[auto_auto] gap-2 p-1 pb-2 lg:max-h-[22rem] lg:auto-cols-auto lg:grid-flow-row lg:grid-cols-3 lg:grid-rows-none lg:overflow-x-hidden lg:overflow-y-auto">
        {aba === 'towers'
          ? macacos.map((m, i) => card({ id: m.id, tipo: 'towers' }, m.nome.pt, m.preco[dif], m.categoria, i))
          : HEROIS.map((h, i) => card({ id: h.id, tipo: 'heroes' }, h.nome.pt, h.preco[dif], undefined, i))}
      </div>
      <p className="mt-1 text-[11px] font-bold text-white/80 lg:hidden">Arraste pro lado pra ver todos.</p>
    </div>
  );
}
