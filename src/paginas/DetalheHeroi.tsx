import { useState } from 'react';
import type { Heroi } from '../tipos';
import { Cap, DIFICULDADES, IconeTorre, Modal, Selo, mostra, useDificuldade } from '../componentes/ui';
import { CAPS, fmtDinheiro } from '../logica/torres';

export default function DetalheHeroi({ heroi: h, aoFechar }: { heroi: Heroi; aoFechar: () => void }) {
  const { dif } = useDificuldade();
  const [ingles, setIngles] = useState(false);
  const [nivel, setNivel] = useState(1);
  const capsAte = new Set<string>(Object.keys(h.capacidades).filter((k) => h.capacidades[k as keyof typeof h.capacidades]));
  h.niveis.filter((n) => n.nivel <= nivel).forEach((n) => n.ganha.forEach((g) => capsAte.add(g)));
  const xpAte = h.niveis.filter((n) => n.nivel <= nivel).reduce((s, n) => s + (n.xp || 0), 0);
  const nv = h.niveis[nivel - 1];

  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="flex flex-wrap items-start gap-4">
        <div className="anima-balancar rounded-2xl bg-gradient-to-b from-yellow-200 to-amber-500 p-2"><IconeTorre id={h.id} tipo="heroes" tamanho={96} /></div>
        <div className="min-w-0 flex-1">
          <h2 className="texto-jogo text-4xl leading-none">{h.nome.pt}</h2>
          <p className="mt-1 font-bold text-black/70">{h.estilo} <Selo item={h} /></p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold">
            {h.habilidades.map((a) => (
              <span key={a.nome} className="rounded-full border-2 border-black bg-orange-300 px-2 py-0.5">⚡ Nível {a.nivel ?? '?'}: {a.nome}</span>
            ))}
          </div>
        </div>
        <button type="button" className="botao-jogo botao-azul text-sm" onClick={() => setIngles((v) => !v)}>{ingles ? '🇧🇷 Ver em português' : '🇺🇸 Ver em inglês'}</button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[auto_1fr]">
        <div className="painel-madeira p-3">
          <p className="texto-jogo-fino mb-1 text-lg">Preço</p>
          <div className="grid grid-cols-4 gap-1">
            {DIFICULDADES.map((d) => (
              <div key={d.id} className={`rounded-lg border-2 border-black/70 px-2 py-1 text-center ${d.id === dif ? 'bg-yellow-300 scale-105' : 'bg-white/80'}`}>
                <div className="text-[10px] font-extrabold uppercase">{d.nome}</div>
                <div className="font-jogo text-lg">{fmtDinheiro(h.preco[d.id])}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border-[3px] border-[var(--color-madeira-escura)] bg-white/60 p-3 text-sm font-semibold">
          <p className="mb-1 font-extrabold">Nível 1:</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <span>💥 Dano: {mostra(h.stats.dano)}</span><span>🎯 Perfuração: {mostra(h.stats.perfuracao)}</span>
            <span>⏱️ Ataca a cada: {mostra(h.stats.recarga_s, ' s')}</span><span>📏 Alcance: {mostra(h.stats.alcance)}</span>
          </div>
          {h.renda_por_rodada && <p className="mt-1">💰 Renda por rodada: {Object.entries(h.renda_por_rodada).map(([n, v]) => `nível ${n}: $${v}`).join(' · ')}</p>}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <h3 className="texto-jogo text-2xl">Níveis</h3>
        <input type="range" min={1} max={20} value={nivel} onChange={(e) => setNivel(Number(e.target.value))} className="h-3 w-64 accent-green-500" />
        <span className="texto-jogo text-3xl">Nível {nivel}</span>
        <span className="font-bold text-black/60">XP de herói acumulado: {xpAte.toLocaleString('pt-BR')}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {CAPS.map((k) => <Cap key={k} id={k} tem={capsAte.has(k)} />)}
        {[...capsAte].filter((k) => !(CAPS as string[]).includes(k)).map((k) => <Cap key={k} id={k} />)}
      </div>

      <div key={nivel} className="anima-pop mt-3 rounded-2xl border-4 border-black bg-gradient-to-r from-yellow-100 to-amber-200 p-3 shadow-[0_5px_0_#000]">
        <p className="text-lg font-bold">{ingles ? nv.descricao_jogo : nv.efeito}</p>
        {nv.efeito_wiki && (
          <details className="mt-2 text-sm" open={ingles}><summary className="cursor-pointer font-extrabold">📖 Detalhes do Bloons Wiki (inglês)</summary><p className="mt-1 whitespace-pre-line">{nv.efeito_wiki}</p></details>
        )}
      </div>

      <div className="rolagem mt-4 grid max-h-[28rem] gap-2 overflow-y-auto pr-2 md:grid-cols-2">
        {h.niveis.map((n) => (
          <button key={n.nivel} type="button" onClick={() => setNivel(n.nivel)} className={`flex gap-2 rounded-xl border-[3px] p-2 text-left transition-transform hover:-translate-y-0.5 active:translate-y-0.5 ${n.nivel <= nivel ? 'border-black bg-lime-200' : 'border-black/40 bg-white/70'} ${n.nivel === nivel ? 'ring-4 ring-yellow-300' : ''}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-black bg-white font-jogo text-lg">{n.nivel}</span>
            <span className="text-sm font-semibold">
              {ingles ? n.descricao_jogo : n.efeito}
              {n.ganha.length > 0 && <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">{n.ganha.map((g) => <Cap key={g} id={g} pequeno />)}</span>}
              {n.xp ? <span className="block text-[11px] text-black/50">XP pra este nível: {n.xp.toLocaleString('pt-BR')}</span> : null}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-black/50">Fontes: {h.fontes.join(' · ')}</p>
    </Modal>
  );
}
