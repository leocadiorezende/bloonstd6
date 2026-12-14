import { useState } from 'react';
import type { Heroi } from '../tipos';
import { BotaoIdioma, Cap, IconeTorre, Modal, PrecosPorDificuldade, Selo, mostra, useDificuldade, useTelaPequena } from '../componentes/ui';
import { CAPS } from '../logica/torres';
import { PainelLentidao } from '../componentes/Lentidao';
import { itensLentidao } from '../logica/lentidao';

export default function DetalheHeroi({ heroi: h, aoFechar }: { heroi: Heroi; aoFechar: () => void }) {
  const { dif } = useDificuldade();
  const [ingles, setIngles] = useState(false);
  const [nivel, setNivel] = useState(1);
  const capsAte = new Set<string>(Object.keys(h.capacidades).filter((k) => h.capacidades[k as keyof typeof h.capacidades]));
  h.niveis.filter((n) => n.nivel <= nivel).forEach((n) => n.ganha.forEach((g) => capsAte.add(g)));
  const xpAte = h.niveis.filter((n) => n.nivel <= nivel).reduce((s, n) => s + (n.xp || 0), 0);
  const nv = h.niveis[nivel - 1];
  const pequena = useTelaPequena();
  const habilidades = (
    <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-bold sm:gap-2 sm:text-sm">
      {h.habilidades.map((a) => (
        <span key={a.nome} className="rounded-full border-2 border-black bg-orange-300 px-2 py-0.5">⚡ Nível {a.nivel ?? '?'}: {a.nome}</span>
      ))}
    </div>
  );

  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="flex flex-col items-center gap-3 pr-8 text-center sm:flex-row sm:items-start sm:pr-0 sm:text-left">
        <div className="card-retrato card-heroi anima-pop shrink-0 p-2"><span className="anima-flutuar block"><IconeTorre id={h.id} tipo="heroes" tamanho={pequena ? 96 : 130} /></span></div>
        <div className="min-w-0 flex-1">
          <h2 className="placa texto-jogo quebra text-2xl leading-none sm:text-4xl">{h.nome.pt}</h2>
          <p className="mt-2 font-bold text-black/70">{h.estilo} <Selo item={h} /></p>
          {!pequena && habilidades}
        </div>
        {!pequena && <BotaoIdioma ingles={ingles} trocar={() => setIngles((v) => !v)} />}
      </div>
      {pequena && <>{habilidades}<BotaoIdioma ingles={ingles} trocar={() => setIngles((v) => !v)} className="mt-3 w-full" /></>}

      <div className="mt-4 grid gap-3 md:grid-cols-[auto_1fr]">
        <div className="painel-madeira p-3">
          <p className="texto-jogo-fino mb-1 text-lg">Preço</p>
          <PrecosPorDificuldade precos={h.preco} dif={dif} />
        </div>
        <div className="painel-madeira p-3 text-sm font-semibold">
          <p className="texto-jogo-fino mb-1 text-lg">Nível 1</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <span>💥 Dano: {mostra(h.stats.dano)}</span><span>🎯 Perfuração: {mostra(h.stats.perfuracao)}</span>
            <span>⏱️ Ataca a cada: {mostra(h.stats.recarga_s, ' s')}</span><span>📏 Alcance: {mostra(h.stats.alcance)}</span>
          </div>
          {h.renda_por_rodada && <p className="mt-1">💰 Renda por rodada: {Object.entries(h.renda_por_rodada).map(([n, v]) => `nível ${n}: $${v}`).join(' · ')}</p>}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <h3 className="texto-jogo text-2xl">Níveis</h3>
        <input type="range" min={1} max={20} value={nivel} onChange={(e) => setNivel(Number(e.target.value))} aria-label="Nível do herói" className="h-3 w-full accent-green-500 sm:w-64" />
        <span key={nivel} className="texto-jogo anima-numero text-3xl">Nível {nivel}</span>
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

      <PainelLentidao itens={itensLentidao('heroi', h.id, `n${nivel}`)} titulo={`no nível ${nivel}`} />

      <div className="rolagem mt-4 grid gap-2 md:max-h-[28rem] md:grid-cols-2 md:overflow-y-auto md:pr-2">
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
