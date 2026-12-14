// Chefões (Boss Bloons): cartões, retrato e a ficha de cada tier (normal e Elite), com os dados dos arquivos do jogo.
import { useContext, useState } from 'react';
import type { Chefe, TierChefe } from '../tipos';
import { useChefoes } from '../logica/carregarChefoes';
import { Cap, ImagensCtx, Modal, arquivo } from './ui';

export function RetratoChefe({ c, elite = false, tamanho = 72 }: { c: Chefe; elite?: boolean; tamanho?: number }) {
  const imgs = useContext(ImagensCtx);
  const id = `${c.id}${elite ? '-elite' : ''}`;
  if (imgs.bosses?.includes(id)) return <img src={arquivo(`img/bosses/${id}.png`)} alt={c.nome.pt} style={{ width: tamanho, height: tamanho }} className="object-contain drop-shadow-[0_4px_0_rgba(0,0,0,0.4)]" />;
  return <span className="flex items-center justify-center rounded-full border-[3px] border-black bg-purple-400" style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.5 }}>👑</span>;
}

const vida = (n: number) => n.toLocaleString('pt-BR');

/** Grade com os 7 chefões. */
export function GradeChefoes({ escolhido, aoEscolher, elite = false }: { escolhido?: string; aoEscolher: (c: Chefe) => void; elite?: boolean }) {
  const dados = useChefoes();
  if (!dados) return <p className="text-sm font-bold">Carregando os chefões…</p>;
  return (
    <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-4 sm:gap-3 md:grid-cols-7">
      {dados.chefoes.map((c, i) => (
        <button key={c.id} type="button" onClick={() => aoEscolher(c)} aria-pressed={escolhido === c.id}
          className={`card-torre anima-pop flex flex-col items-center p-2 ${escolhido === c.id ? 'selecionado' : ''}`}
          style={{ animationDelay: `${i * 40}ms`, background: elite ? 'linear-gradient(180deg,#ff9b9b,#d93a3a 50%,#7a1010)' : 'linear-gradient(180deg,#d6a6ff,#9b4fd6 50%,#4b1d7a)', borderColor: '#2a0b45' }}>
          <RetratoChefe c={c} elite={elite} tamanho={64} />
          <span className="texto-jogo-fino mt-1 text-center text-sm leading-tight">{c.nome.pt}{elite ? ' Elite' : ''}</span>
          <span className="texto-jogo-fino text-[11px]">❤️ {vida((elite ? c.elite : c.normal)[0].vida)}+</span>
        </button>
      ))}
    </div>
  );
}

function FichaTier({ t }: { t: TierChefe }) {
  return (
    <div className="anima-subir space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['❤️ Vida (sozinho)', vida(t.vida)],
          ['💨 Velocidade', `${t.velocidade_x_vermelho.toLocaleString('pt-BR')}× o vermelho`],
          ['💀 Caveiras', String(t.caveiras.length)],
          ['🛡️ Armadura/escudo', t.armadura ? vida(t.armadura) : '—'],
        ].map(([r, v]) => (
          <div key={r} className="painel-madeira min-w-0 p-2 text-center"><div className="text-xs font-extrabold text-white/90">{r}</div><div className="texto-jogo-fino quebra text-lg leading-tight">{v}</div></div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
        <span>Pra estourar precisa:</span>{t.exige.map((x) => <Cap key={x} id={x} pequeno />)}
        {t.nao_estouram.length > 0 && <span className="text-red-700">· Não leva dano de: {t.nao_estouram.join(', ')}</span>}
        {t.invulneravel_de_inicio && <span className="text-amber-800">· Começa invulnerável</span>}
      </div>
      {t.caveiras.length > 0 && (
        <div className="rounded-xl border-2 border-black/30 bg-white/70 p-2">
          <p className="font-black">💀 Caveiras</p>
          <ul className="mt-1 space-y-1 text-sm font-semibold">
            {t.caveiras.map((c, i) => <li key={i}><b>{c.pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da vida:</b> {[...new Set(c.textos)].join('; ')}</li>)}
          </ul>
        </div>
      )}
      {t.habilidades.length > 0 && (
        <div className="rounded-xl border-2 border-black/30 bg-white/70 p-2">
          <p className="font-black">⚡ Habilidades</p>
          <ul className="mt-1 space-y-1 text-sm font-semibold">
            {t.habilidades.map((h, i) => <li key={i}><b>{h.quando}:</b> {h.textos.join(' + ')}</li>)}
          </ul>
        </div>
      )}
      {t.passivos.length > 0 && <p className="text-sm font-semibold"><b>O tempo todo:</b> {t.passivos.join('; ')}</p>}
      {t.incertos.length > 0 && (
        <details className="rounded-lg bg-black/5 p-2 text-xs font-semibold">
          <summary className="cursor-pointer font-extrabold">⚠ O que o Desafio não consegue contar ({t.incertos.length})</summary>
          <ul className="mt-1 list-disc pl-5">{[...new Set(t.incertos)].map((x) => <li key={x}>{x}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

export function DetalheChefe({ c, aoFechar, eliteInicial = false }: { c: Chefe; aoFechar: () => void; eliteInicial?: boolean }) {
  const [elite, setElite] = useState(eliteInicial);
  const [tier, setTier] = useState(1);
  const lista = elite ? c.elite : c.normal;
  const t = lista[tier - 1];
  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="flex flex-wrap items-center gap-3 pr-8 sm:pr-0">
        <div className="anima-quicar shrink-0"><RetratoChefe c={c} elite={elite} tamanho={96} /></div>
        <div className="min-w-[12rem] flex-1">
          <h2 className="texto-jogo quebra text-3xl leading-none sm:text-4xl">{c.nome.pt}{elite ? ' Elite' : ''}</h2>
          <p className="mt-1 font-extrabold text-black/70">{c.titulo.pt}</p>
        </div>
      </div>
      <p className="mt-2 whitespace-pre-line text-sm font-semibold">{c.descricao.pt}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setElite(false)} className={`botao-jogo botao-azul !px-3 !py-1 text-sm ${!elite ? 'apertado ring-4 ring-yellow-300' : ''}`}>Normal</button>
        <button type="button" onClick={() => setElite(true)} className={`botao-jogo botao-vermelho !px-3 !py-1 text-sm ${elite ? 'apertado ring-4 ring-yellow-300' : ''}`}>Elite</button>
        <span className="ml-2 text-sm font-black">Tier:</span>
        {lista.map((x) => (
          <button key={x.tier} type="button" onClick={() => setTier(x.tier)} className={`h-9 w-9 rounded-full border-2 border-black font-jogo transition-transform active:scale-90 ${tier === x.tier ? 'scale-110 bg-yellow-300' : 'bg-white/80'}`}>{x.tier}</button>
        ))}
      </div>
      <p className="mt-2 text-xs font-bold text-black/60">Tier {tier} entra na rodada {40 + 20 * (tier - 1)} (pelo wiki) e tem 20 rodadas pra morrer. Vida no cooperativo: +20% por jogador a mais.</p>
      <div key={`${elite}-${tier}`} className="mt-3"><FichaTier t={t} /></div>
      <p className="mt-3 text-xs text-black/50">Fonte: arquivos do jogo (Bosses/ e Bloons/). Rodada de cada tier: Bloons Wiki.</p>
    </Modal>
  );
}

/** Seção "Chefões" (tela Balões): os 7 cartões e a ficha ao clicar. */
export default function SecaoChefoes() {
  const [aberto, setAberto] = useState<Chefe | null>(null);
  const [elite, setElite] = useState(false);
  return (
    <div className="painel mt-5 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="texto-jogo text-2xl">👑 Chefões</h3>
        <button type="button" onClick={() => setElite(false)} className={`botao-jogo botao-azul !px-3 !py-1 text-xs ${!elite ? 'apertado ring-4 ring-yellow-300' : ''}`}>Normal</button>
        <button type="button" onClick={() => setElite(true)} className={`botao-jogo botao-vermelho !px-3 !py-1 text-xs ${elite ? 'apertado ring-4 ring-yellow-300' : ''}`}>Elite</button>
        <span className="text-sm font-bold text-black/60">Toque num chefão pra ver vida, caveiras e habilidades de cada tier. Pra montar estratégia: Desafio do Dia → modo "Evento de Chefão".</span>
      </div>
      <GradeChefoes aoEscolher={setAberto} elite={elite} />
      {aberto && <DetalheChefe key={aberto.id} c={aberto} eliteInicial={elite} aoFechar={() => setAberto(null)} />}
    </div>
  );
}
