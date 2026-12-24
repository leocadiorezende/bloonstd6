// Passo a passo de uma estratégia, fase por fase: dinheiro, o que comprar primeiro, onde colocar e por quê.
import { useMemo, useState } from 'react';
import { macacoPorId } from '../dados';
import { COMO_ESCOLHE, dividirEmFases, nomeMarco, type Fase } from '../logica/fases';
import type { Desafio, Estrategia } from '../logica/simulador';
import { fmtDinheiro } from '../logica/torres';
import { IconeTorre, TituloJanela, useAberta, useTelaPequena } from './ui';

export default function PassoAPasso({ e, d, rodada, irPara }: { e: Estrategia; d: Desafio; rodada: number; irPara: (r: number) => void }) {
  const fases = useMemo(() => dividirEmFases(e, d), [e, d]);
  const [verComo, setVerComo] = useState(false);
  const [aberta, mudar] = useAberta('passo-a-passo', true);
  const atual = fases.findIndex((f) => rodada >= f.de && rodada <= f.ate);
  const abrir = (i: number) => { const f = fases[i]; if (f) irPara(f.passos.length ? f.passos[f.passos.length - 1].acao.rodada : f.de); };
  if (!fases.length) return null;
  if (!aberta) return <div data-janela="passo-a-passo" className="mb-4"><h4 className="texto-jogo text-2xl"><TituloJanela aberta={aberta} mudar={mudar}>📖 Passo a passo</TituloJanela></h4></div>;

  return (
    <div data-janela="passo-a-passo" className="mb-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h4 className="texto-jogo text-2xl"><TituloJanela aberta={aberta} mudar={mudar}>📖 Passo a passo</TituloJanela></h4>
        <button type="button" onClick={() => setVerComo((v) => !v)} className="text-sm font-extrabold text-sky-800 underline">{verComo ? '▾' : '▸'} Como o site escolhe quem colocar e quem upar</button>
      </div>
      {verComo && (
        <ul className="anima-subir mb-3 list-disc space-y-1 rounded-xl border-2 border-black/30 bg-white/60 py-2 pr-2 pl-6 text-sm font-semibold">
          {COMO_ESCOLHE.map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}

      {/* fases como abas (rola pro lado no celular) */}
      <div className="rolagem-x -mx-1 mb-2 flex gap-1.5 px-1 pb-2" role="tablist" aria-label="Fases">
        {fases.map((f, i) => {
          const cor = f.vermelhas.length ? 'bg-red-300' : f.amarelas.length ? 'bg-yellow-300' : 'bg-lime-300';
          return (
            <button key={f.n} type="button" role="tab" aria-selected={i === atual} onClick={() => abrir(i)}
              className={`shrink-0 rounded-xl border-[3px] px-2 py-1 text-left leading-tight transition-transform duration-200 ease-[cubic-bezier(.3,1.8,.5,1)] active:scale-95 ${cor} ${i === atual ? '-translate-y-0.5 border-black ring-4 ring-yellow-300' : 'border-black/40'}`}>
              <div className="font-jogo text-sm">Fase {f.n}</div>
              <div className="text-[11px] font-extrabold">Rodadas {f.de}–{f.ate}</div>
            </button>
          );
        })}
      </div>

      {atual >= 0 && <CartaoFase key={fases[atual].n} f={fases[atual]} irPara={irPara} />}
      <div className="mt-2 flex justify-between gap-2">
        <button type="button" disabled={atual <= 0} onClick={() => abrir(atual - 1)} className="botao-jogo botao-cinza !px-3 !py-1 text-sm disabled:opacity-40">◀ Fase anterior</button>
        <button type="button" disabled={atual >= fases.length - 1} onClick={() => abrir(atual + 1)} className="botao-jogo botao-verde !px-3 !py-1 text-sm disabled:opacity-40">Próxima fase ▶</button>
      </div>
    </div>
  );
}

function CartaoFase({ f, irPara }: { f: Fase; irPara: (r: number) => void }) {
  return (
    <div className="painel-madeira anima-pop p-3">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="texto-jogo text-xl">Fase {f.n} · {f.titulo}</span>
        <span className="texto-jogo-fino text-sm">rodadas {f.de} a {f.ate}</span>
      </div>
      <div className="mt-1 grid gap-1 text-sm font-extrabold text-white [text-shadow:0_1px_0_#000] sm:grid-cols-3">
        <span>💰 Começa com {fmtDinheiro(f.dinheiroInicio)}</span>
        <span>➕ Ganha uns {fmtDinheiro(Math.round(f.ganha))} na fase</span>
        <span>🛒 Gasta {fmtDinheiro(f.gasta)}</span>
      </div>
      {f.novas.length > 0 && (
        <p className="mt-2 rounded-lg bg-black/25 px-2 py-1 text-sm font-extrabold text-white">⚠ Novidade: {f.novas.map((x) => `${NOME_AMEACA[x.ameaca] ?? nomeMarco(x.ameaca) ?? x.ameaca} na rodada ${x.rodada}`).join(' · ')}</p>
      )}

      <ol className="mt-2 space-y-2">
        {f.passos.map((p, i) => {
          const tipo = p.acao.tipo === 'heroi' ? 'heroes' : 'towers';
          return (
            <li key={i} className="anima-subir rounded-xl border-2 border-black/50 bg-[var(--color-creme)] p-2" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
              <button type="button" onClick={() => irPara(p.acao.rodada)} className="flex w-full items-start gap-2 text-left">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-black bg-yellow-300 font-jogo text-sm">{i + 1}</span>
                {p.acao.tipo === 'remover'
                  ? <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-black bg-amber-700 text-base" aria-hidden>🪓</span>
                  : <IconeTorre id={p.acao.id} tipo={tipo} categoria={macacoPorId(p.acao.id)?.categoria} tamanho={32} />}
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-black uppercase text-black/50">Rodada {p.acao.rodada} · você tem {fmtDinheiro(p.acao.dinheiroAntes)}</span>
                  <span className="block font-extrabold leading-snug">{p.texto}</span>
                </span>
              </button>
              <Detalhes p={p} />
              {p.acao.semFolga && <p className="mt-0.5 pl-9 text-xs font-black text-amber-800">⚠ Sobra pouco dinheiro depois dessa compra ({fmtDinheiro(p.acao.dinheiroDepois)}).</p>}
            </li>
          );
        })}
      </ol>
      {f.dica && <p className="mt-2 rounded-lg bg-white/85 px-2 py-1 text-sm font-extrabold">💡 {f.dica}</p>}
      {(f.vermelhas.length > 0 || f.amarelas.length > 0) && (
        <div className="mt-2 rounded-lg bg-white/85 px-2 py-1 text-sm font-bold">
          {f.vermelhas.length > 0 && <>
            <p className="text-red-700">⛔ Plano fraco (balão passa): {f.vermelhas.map((r) => `rodada ${r.rodada} (${r.motivos[0] ?? ''})`).join(' · ')}</p>
            <p className="text-xs text-black/60">Isso é sobre o plano que o site montou, não quer dizer que o desafio é impossível. A conta ainda não usa habilidades, os buffs da Vila e de outros macacos, o herói subindo de nível nem o Paragon, que é como os bons jogadores passam dessas rodadas.</p>
          </>}
          {f.amarelas.length > 0 && <p className="text-amber-800">⚠ Pouca folga: rodadas {f.amarelas.map((r) => r.rodada).join(', ')}</p>}
        </div>
      )}
      {!f.vermelhas.length && !f.amarelas.length && <p className="mt-2 text-sm font-extrabold text-white [text-shadow:0_1px_0_#000]">✓ Todas as rodadas desta fase com folga.</p>}
    </div>
  );
}

/** O que faz / por quê / onde: no celular fica atrás do botão "ℹ Detalhes" (é muito texto). */
function Detalhes({ p }: { p: Fase['passos'][number] }) {
  const pequena = useTelaPequena();
  const [ver, setVer] = useState(false);
  if (pequena && !ver) return <button type="button" onClick={() => setVer(true)} className="mt-1 ml-9 rounded-full border-2 border-sky-800 bg-sky-100 px-2 py-0.5 text-xs font-black text-sky-900 [text-shadow:none]">ℹ Detalhes (o que faz, por quê, onde)</button>;
  return <>
    {p.faz && <p className="mt-1 pl-9 text-sm font-semibold leading-snug"><b>O que faz:</b> {p.faz}</p>}
    <p className="mt-1 pl-9 text-sm font-semibold leading-snug"><b>Por quê:</b> {p.porque}</p>
    {p.onde && <p className="mt-0.5 pl-9 text-sm font-semibold leading-snug"><b>Onde:</b> {p.onde}</p>}
    {pequena && <button type="button" onClick={() => setVer(false)} className="mt-1 ml-9 rounded-full border-2 border-sky-800 bg-sky-100 px-2 py-0.5 text-xs font-black text-sky-900 [text-shadow:none]">esconder detalhes</button>}
  </>;
}

const NOME_AMEACA: Record<string, string> = {
  camo: 'Camo', lead: 'Chumbo', purple: 'Roxo', regrow: 'Regenerador', fortified: 'Fortificado', ceramic: 'Cerâmica',
  moab: 'MOAB', bfb: 'BFB', zomg: 'ZOMG', ddt: 'DDT', bad: 'BAD', super_ceramic: 'Supercerâmica',
};
