import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import listaImagens from 'virtual:imagens';
import type { Categoria, ComVerificar, Dificuldade, Preco } from '../tipos';
import { fmtDinheiro } from '../logica/torres';

/* ---------- Dificuldade escolhida (vale pro site todo) ---------- */
export const DIFICULDADES: { id: Dificuldade; nome: string; cor: string }[] = [
  { id: 'easy', nome: 'Fácil', cor: 'botao-verde' },
  { id: 'medium', nome: 'Médio', cor: 'botao-amarelo' },
  { id: 'hard', nome: 'Difícil', cor: 'botao-vermelho' },
  { id: 'impoppable', nome: 'Inestourável', cor: 'botao-cinza' },
];
export const DificuldadeCtx = createContext<{ dif: Dificuldade; setDif: (d: Dificuldade) => void }>({ dif: 'medium', setDif: () => {} });
export const useDificuldade = () => useContext(DificuldadeCtx);

/* ---------- Quais imagens existem em public/img (pra não pedir arquivo que não existe) ---------- */
export const ImagensCtx = createContext<Record<string, string[]>>({});
export function useImagens() {
  return listaImagens;
}
/** Caminho de um arquivo de public/ (funciona local e no link do GitHub Pages). */
export const arquivo = (caminho: string) => import.meta.env.BASE_URL + caminho.replace(/^\//, '');

/* ---------- Tela de celular? (muda junto se girar o aparelho) ---------- */
const CELULAR = '(max-width: 639px)';
const assinarTela = (avisar: () => void) => {
  const mq = window.matchMedia(CELULAR);
  mq.addEventListener('change', avisar);
  return () => mq.removeEventListener('change', avisar);
};
export const useTelaPequena = () => useSyncExternalStore(assinarTela, () => window.matchMedia(CELULAR).matches, () => false);

/* ---------- Cores e ícones por categoria (só decoração) ---------- */
export const COR_CATEGORIA: Record<Categoria, string> = {
  Primary: 'var(--color-primary)', Military: 'var(--color-military)', Magic: 'var(--color-magic)', Support: 'var(--color-support)',
};
export const NOME_CATEGORIA: Record<Categoria, string> = {
  Primary: 'Primário', Military: 'Militar', Magic: 'Mágico', Support: 'Suporte',
};
const EMOJI: Record<string, string> = {
  'dart-monkey': '🎯', 'boomerang-monkey': '🪃', 'bomb-shooter': '💣', 'tack-shooter': '📌', 'ice-monkey': '🧊',
  'glue-gunner': '🧴', desperado: '🤠', 'sniper-monkey': '🔭', 'monkey-sub': '🛥️', 'monkey-buccaneer': '🏴‍☠️',
  'monkey-ace': '✈️', 'heli-pilot': '🚁', 'mortar-monkey': '🧨', 'dartling-gunner': '🔫', 'wizard-monkey': '🧙',
  'super-monkey': '🦸', 'ninja-monkey': '🥷', alchemist: '⚗️', druid: '🌿', mermonkey: '🧜', skywarden: '🏹',
  'banana-farm': '🍌', 'spike-factory': '🦔', 'monkey-village': '🏘️', 'engineer-monkey': '🔧', 'beast-handler': '🦖',
  bloonscrapper: '🌀',
};

export function IconeTorre({ id, categoria, tamanho = 64, tipo = 'towers' }: { id: string; categoria?: Categoria; tamanho?: number; tipo?: string }) {
  const imgs = useContext(ImagensCtx);
  const temImagem = imgs[tipo]?.includes(id);
  if (temImagem) {
    return <img src={arquivo(`img/${tipo}/${id}.png`)} alt="" width={tamanho} height={tamanho} className="object-contain drop-shadow-[0_3px_0_rgba(0,0,0,0.4)]" />;
  }
  const cor = categoria ? COR_CATEGORIA[categoria] : '#f4b400';
  return (
    <div
      className="flex items-center justify-center rounded-full border-[3px] border-black/70"
      style={{ width: tamanho, height: tamanho, background: `radial-gradient(circle at 35% 30%, #fff8, transparent 45%), ${cor}`, boxShadow: '0 3px 0 rgba(0,0,0,0.45)' }}
    >
      <span style={{ fontSize: tamanho * 0.5, lineHeight: 1 }}>{EMOJI[id] || '⭐'}</span>
    </div>
  );
}

/* ---------- Botão do jogo ---------- */
export function Botao({ children, cor = 'botao-verde', onClick, className = '', ativo = false, titulo }: {
  children: ReactNode; cor?: string; onClick?: () => void; className?: string; ativo?: boolean; titulo?: string;
}) {
  return (
    <button type="button" title={titulo} onClick={onClick} className={`botao-jogo ${cor} ${ativo ? 'apertado ring-4 ring-yellow-300' : ''} ${className}`}>
      {children}
    </button>
  );
}

/* ---------- Selo ⚠ verificar ---------- */
const NOMES_CAMPOS: Record<string, string> = {
  'nome.pt': 'nome em português (tradução não oficial)', preco: 'preço', ganha: 'o que passa a detectar/estourar',
  capacidades: 'o que detecta/estoura', stats: 'números de ataque', filhos: 'filhos', rbe: 'RBE', caminho: 'desenho do caminho',
  'muda.perfuracao': 'perfuração', 'ataque_extra.recarga_s': 'tempo entre ataques extras',
};
export function Selo({ item, nota }: { item: ComVerificar; nota?: string }) {
  if (!item.verificar) return null;
  const soNome = item.verificar_campos.length === 1 && item.verificar_campos[0] === 'nome.pt';
  const texto = 'Conferir: ' + item.verificar_campos.map((c) => NOMES_CAMPOS[c] || c).join(', ') + (nota ? `. ${nota}` : '');
  if (soNome) {
    return <span title={texto} className="inline-block rounded-full bg-amber-100 font-sans [text-shadow:none] px-1.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-400 align-middle">⚠ nome PT</span>;
  }
  return <span title={texto} className="inline-block rounded-full bg-yellow-300 font-sans [text-shadow:none] px-2 py-0.5 text-xs font-extrabold text-black border-2 border-black align-middle shadow-[0_2px_0_#000]">⚠ verificar</span>;
}

/* ---------- Capacidades (camo, lead...) ---------- */
export const INFO_CAP: Record<string, { nome: string; cor: string; emoji: string }> = {
  camo: { nome: 'Camo', cor: '#5b7a3a', emoji: '👁️' },
  lead: { nome: 'Chumbo', cor: '#7d8790', emoji: '⚙️' },
  purple: { nome: 'Roxo', cor: '#9b4fd6', emoji: '🟣' },
  black: { nome: 'Preto', cor: '#222', emoji: '⚫' },
  white: { nome: 'Branco', cor: '#e9eef2', emoji: '⚪' },
  frozen: { nome: 'Congelado', cor: '#7fd6ff', emoji: '❄️' },
  moab: { nome: 'MOAB', cor: '#3b6fd1', emoji: '🛸' },
  lead_e_preto: { nome: 'Chumbo + Preto no mesmo ataque', cor: '#4a4f55', emoji: '💪' },
  remove_camo: { nome: 'Tira Camo', cor: '#8fae4a', emoji: '🫥' },
  apoio_camo: { nome: 'Dá Camo pros vizinhos', cor: '#b7d36a', emoji: '📡' },
  apoio_lead: { nome: 'Dá Chumbo pros vizinhos', cor: '#b0b7bd', emoji: '🧪' },
  apoio_todos: { nome: 'Vizinhos estouram tudo', cor: '#ffd84d', emoji: '🏛️' },
};
export function Cap({ id, tem = true, pequeno = false }: { id: string; tem?: boolean; pequeno?: boolean }) {
  const i = INFO_CAP[id] || { nome: id, cor: '#999', emoji: '•' };
  const claro = id === 'white' || id === 'frozen' || id.startsWith('apoio') || id === 'remove_camo';
  return (
    <span
      title={tem ? `Consegue: ${i.nome}` : `Não consegue: ${i.nome}`}
      className={`inline-flex items-center gap-1 rounded-full border-2 border-black/70 font-bold ${pequeno ? 'px-1.5 py-0 text-[11px]' : 'px-2 py-0.5 text-xs'} ${tem ? '' : 'opacity-35 line-through'}`}
      style={{ background: i.cor, color: claro ? '#111' : '#fff', boxShadow: '0 2px 0 rgba(0,0,0,0.4)' }}
    >
      <span>{i.emoji}</span>
      {i.nome}
    </span>
  );
}

/* ---------- Janela de detalhe com "pop" ---------- */
export function Modal({ aberto, aoFechar, children }: { aberto: boolean; aoFechar: () => void; children: ReactNode }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar]);
  useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = antes; };
  }, [aberto]);
  if (!aberto) return null;
  // vai direto pro <body>, pra não ficar preso dentro das áreas animadas
  return createPortal(
    <div className="fundo-modal fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overflow-x-hidden px-2 pt-5 pb-8 sm:p-8" onClick={aoFechar}>
      <div className="painel anima-pop relative w-full max-w-6xl p-3 sm:p-6" onClick={(e) => e.stopPropagation()}>
        {/* o X acompanha a rolagem: dá pra fechar sem voltar lá pra cima */}
        <div className="sticky top-6 z-30 h-0 sm:top-10">
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="botao-jogo botao-vermelho absolute -right-4 -top-5 h-11 w-11 !p-0 text-xl sm:-right-9 sm:-top-9"
          >
            X
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Botão "Ver em inglês / português" ---------- */
export function BotaoIdioma({ ingles, trocar, className = '' }: { ingles: boolean; trocar: () => void; className?: string }) {
  return (
    <button type="button" className={`botao-jogo botao-azul shrink-0 text-sm ${className}`} onClick={trocar}>
      {ingles ? '🇧🇷 Ver em português' : '🇺🇸 Ver em inglês'}
    </button>
  );
}

/* ---------- Preço nas 4 dificuldades (2 × 2 no celular, 4 lado a lado no resto) ---------- */
export function PrecosPorDificuldade({ precos, dif, fundo = 'bg-white/80' }: { precos: Preco; dif: Dificuldade; fundo?: string }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 min-[480px]:grid-cols-4">
      {DIFICULDADES.map((d) => (
        <div key={d.id} className={`min-w-0 rounded-lg border-2 border-black/70 px-1.5 py-1 text-center transition-transform ${d.id === dif ? 'scale-105 bg-yellow-300' : fundo}`}>
          <div className="truncate text-[10px] font-extrabold uppercase">{d.nome}</div>
          <div key={d.id === dif ? dif : undefined} className={`font-jogo text-lg ${d.id === dif ? 'anima-numero' : ''}`}>{fmtDinheiro(precos[d.id])}</div>
        </div>
      ))}
    </div>
  );
}

export function Titulo({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h2 className={`texto-jogo text-3xl sm:text-4xl ${className}`}>{children}</h2>;
}

/* Valor que pode faltar */
export const mostra = (v: unknown, sufixo = '') =>
  v === null || v === undefined || v === '' ? '—' : v === 'infinito' ? '∞' : `${typeof v === 'number' ? v.toLocaleString('pt-BR') : v}${sufixo}`;
