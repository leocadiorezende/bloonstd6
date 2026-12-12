import { useState } from 'react';
import type { Macaco, Upgrade } from '../tipos';
import { Cap, COR_CATEGORIA, DIFICULDADES, IconeTorre, Modal, NOME_CATEGORIA, Selo, mostra, useDificuldade } from '../componentes/ui';
import { Aparencia, GaleriaMacaco, IconeUpgrade, chaveAparencia } from '../componentes/ImagensUpgrade';
import { CAPS, capsDe, crosspathValido, fmtCrosspath, fmtDinheiro, precoTotal, type Crosspath } from '../logica/torres';

const NOMES_CAMINHO = ['Caminho de cima', 'Caminho do meio', 'Caminho de baixo'];
const ONDE = { terra: '🌱 Terra', agua: '🌊 Água', ambos: '🌱🌊 Terra e água' };
const ROTULO_MUDA: Record<string, string> = {
  dano: 'Dano', perfuracao: 'Perfuração', projeteis: 'Projéteis', recarga_s: 'Tempo entre ataques', alcance: 'Alcance', tipo_dano: 'Tipo de dano',
};

/** Ajusta o crosspath pra continuar valendo depois de mudar um caminho. */
function ajustar(cp: Crosspath, caminho: number, tier: number): Crosspath {
  const novo = [...cp] as Crosspath;
  novo[caminho] = tier;
  if (crosspathValido(novo)) return novo;
  // mais de 2 caminhos usados: zera o outro caminho menor
  const outros = [0, 1, 2].filter((i) => i !== caminho);
  if (novo.filter((t) => t > 0).length > 2) {
    const menor = outros.sort((a, b) => novo[a] - novo[b])[0];
    novo[menor] = 0;
  }
  // dois caminhos acima de 2: o outro desce pra 2
  for (const i of [0, 1, 2]) if (i !== caminho && novo[i] > 2 && tier > 2) novo[i] = 2;
  return novo;
}

export default function DetalheMacaco({ macaco: m, aoFechar }: { macaco: Macaco; aoFechar: () => void }) {
  const { dif } = useDificuldade();
  const [ingles, setIngles] = useState(false);
  const [cp, setCp] = useState<Crosspath>([0, 0, 0]);
  const [sel, setSel] = useState<{ c: number; t: number } | null>(null);
  const [piscar, setPiscar] = useState(0);
  const caps = capsDe(m, cp);
  const capsBase = capsDe(m, [0, 0, 0]);
  const nome = (n: { en: string; pt: string }) => (ingles ? n.en : n.pt);
  const upSel: Upgrade | null = sel ? m.caminhos[sel.c].upgrades[sel.t - 1] : null;

  const clicarTier = (c: number, t: number) => {
    setSel({ c, t });
    setCp((atual) => ajustar(atual, c, atual[c] === t ? t - 1 : t));
    setPiscar((n) => n + 1);
  };

  return (
    <Modal aberto aoFechar={aoFechar}>
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start gap-4">
        <div className="anima-balancar rounded-2xl p-2" style={{ background: COR_CATEGORIA[m.categoria] }}>
          <IconeTorre id={m.id} categoria={m.categoria} tamanho={96} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="texto-jogo text-4xl leading-none">{nome(m.nome)}</h2>
          <p className="mt-1 font-bold text-black/60">{ingles ? `PT: ${m.nome.pt}` : `Em inglês: ${m.nome.en}`} <Selo item={m} /></p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold">
            <span className="rounded-full border-2 border-black/60 px-2 py-0.5 text-white" style={{ background: COR_CATEGORIA[m.categoria] }}>{NOME_CATEGORIA[m.categoria]} ({m.categoria})</span>
            <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">{ONDE[m.onde_coloca]}</span>
            <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">Dano: {m.tipo_dano.join(' + ') || '—'}</span>
            {m.paragon && <span className="rounded-full border-2 border-black/60 bg-gradient-to-r from-yellow-200 to-pink-300 px-2 py-0.5">💎 Paragon: {m.paragon}</span>}
          </div>
        </div>
        <button type="button" className="botao-jogo botao-azul text-sm" onClick={() => setIngles((v) => !v)}>
          {ingles ? '🇧🇷 Ver em português' : '🇺🇸 Ver em inglês'}
        </button>
      </div>

      {/* Preço base e números */}
      <div className="mt-4 grid gap-3 md:grid-cols-[auto_1fr]">
        <div className="painel-madeira p-3">
          <p className="texto-jogo-fino mb-1 text-lg">Preço base</p>
          <div className="grid grid-cols-4 gap-1">
            {DIFICULDADES.map((d) => (
              <div key={d.id} className={`rounded-lg border-2 border-black/70 px-2 py-1 text-center ${d.id === dif ? 'bg-yellow-300 scale-105' : 'bg-white/80'}`}>
                <div className="text-[10px] font-extrabold uppercase">{d.nome}</div>
                <div className="font-jogo text-lg">{fmtDinheiro(m.preco[d.id])}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border-[3px] border-[var(--color-madeira-escura)] bg-white/60 p-3">
          <p className="mb-2 font-extrabold">Sem upgrades:</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
            <span>💥 Dano: {mostra(m.stats.dano)}</span>
            <span>🎯 Perfuração: {mostra(m.stats.perfuracao)}</span>
            <span>⏱️ Ataca a cada: {mostra(m.stats.recarga_s, ' s')}</span>
            <span>📏 Alcance: {mostra(m.stats.alcance)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CAPS.map((k) => <Cap key={k} id={k} tem={capsBase.proprias.has(k)} pequeno />)}
          </div>
        </div>
      </div>

      {/* Montagem dos caminhos */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <h3 className="texto-jogo text-2xl">Upgrades</h3>
        <span className="text-sm font-bold text-black/60">Clique nos tiers pra montar o macaco, igual no jogo (máximo: um caminho até 5 e outro até 2).</span>
      </div>
      <div className="mt-2 grid gap-3 lg:grid-cols-3">
        {m.caminhos.map((c, ci) => (
          <div key={c.caminho} className="painel-madeira p-2">
            <p className="texto-jogo-fino mb-2 text-center text-lg">{NOMES_CAMINHO[ci]}</p>
            <div className="flex flex-col gap-2">
              {c.upgrades.map((u) => {
                const comprado = cp[ci] >= u.tier;
                const ativo = sel?.c === ci && sel.t === u.tier;
                return (
                  <button
                    key={u.tier}
                    type="button"
                    onClick={() => clicarTier(ci, u.tier)}
                    className={`group relative flex items-center gap-2 rounded-xl border-[3px] px-2 py-1.5 text-left transition-transform duration-100 active:translate-y-1 active:scale-[0.98] hover:-translate-y-0.5 ${
                      comprado ? 'border-black bg-gradient-to-b from-lime-300 to-green-500 shadow-[0_4px_0_#14530f]' : 'border-black/70 bg-gradient-to-b from-sky-200 to-sky-400 shadow-[0_4px_0_#0c2c4a]'
                    } ${ativo ? 'ring-4 ring-yellow-300' : ''}`}
                  >
                    <span className="relative shrink-0">
                      <IconeUpgrade id={m.id} c={ci} t={u.tier} tamanho={44} />
                      <span className="absolute -bottom-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-black bg-white font-jogo text-[11px]">{u.tier}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold leading-tight">{nome(u.nome)}</span>
                      <span className="block truncate text-[11px] font-semibold text-black/60">{ingles ? u.nome.pt : u.nome.en}</span>
                    </span>
                    <span className="texto-jogo-fino shrink-0 text-sm">{fmtDinheiro(u.preco[dif])}</span>
                    {u.ganha.filter((g) => g !== 'moab' && g !== 'lead_e_preto').length > 0 && (
                      <span className="absolute -top-2 right-2 flex gap-0.5">{u.ganha.filter((g) => g !== 'moab' && g !== 'lead_e_preto').map((g) => <span key={g} title={g} className="text-sm">{({ camo: '👁️', lead: '⚙️', purple: '🟣', black: '⚫', white: '⚪', frozen: '❄️', remove_camo: '🫥' } as Record<string, string>)[g] || '✨'}</span>)}</span>
                    )}
                    {u.verificar && u.verificar_campos.some((f) => f !== 'nome.pt') && <span className="absolute -left-1 -top-2 text-xs" title={'Conferir: ' + u.verificar_campos.join(', ')}>⚠</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Resultado da montagem */}
      <div key={piscar} className="mt-4 rounded-2xl border-4 border-black bg-gradient-to-r from-yellow-200 to-amber-300 p-3 shadow-[0_5px_0_#000] anima-pop">
        <div className="flex flex-wrap items-center gap-3">
          <Aparencia id={m.id} chave={chaveAparencia(m.id, cp)} tamanho={110} className="anima-pop" />
          <span className="texto-jogo text-3xl">{fmtCrosspath(cp)}</span>
          <span className="font-extrabold">Custo total ({DIFICULDADES.find((d) => d.id === dif)?.nome}): <span className="font-jogo text-xl">{fmtDinheiro(precoTotal(m, cp, dif))}</span></span>
          <button type="button" className="botao-jogo botao-cinza ml-auto text-sm" onClick={() => { setCp([0, 0, 0]); setSel(null); }}>Zerar</button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CAPS.map((k) => <Cap key={k} id={k} tem={caps.proprias.has(k)} />)}
          {caps.proprias.has('lead_e_preto') && <Cap id="lead_e_preto" />}
          {caps.proprias.has('remove_camo') && <Cap id="remove_camo" />}
          {[...caps.apoio].map((k) => <Cap key={k} id={k} />)}
        </div>
      </div>

      {/* Detalhe do upgrade clicado */}
      {upSel && sel && (
        <div key={`${sel.c}-${sel.t}`} className="anima-subir mt-4 rounded-2xl border-[3px] border-[var(--color-madeira-escura)] bg-white/80 p-4">
          <div className="float-right ml-3 flex items-end gap-2">
            <IconeUpgrade id={m.id} c={sel.c} t={sel.t} tamanho={72} />
            <Aparencia id={m.id} chave={chaveAparencia(m.id, [0, 1, 2].map((i) => (i === sel.c ? sel.t : 0)) as Crosspath)} tamanho={150} />
          </div>
          <div className="flex flex-wrap items-baseline gap-2">
            <h4 className="texto-jogo text-2xl">{nome(upSel.nome)}</h4>
            <span className="font-bold text-black/60">({ingles ? upSel.nome.pt : upSel.nome.en}) · {NOMES_CAMINHO[sel.c]}, tier {upSel.tier}</span>
            <Selo item={upSel} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-5">
            {DIFICULDADES.map((d) => (
              <div key={d.id} className={`rounded-lg border-2 border-black/70 px-2 py-1 text-center ${d.id === dif ? 'bg-yellow-300' : 'bg-white'}`}>
                <div className="text-[10px] font-extrabold uppercase">{d.nome}</div>
                <div className="font-jogo text-lg">{fmtDinheiro(upSel.preco[d.id])}</div>
              </div>
            ))}
            <div className="rounded-lg border-2 border-black/70 bg-purple-100 px-2 py-1 text-center">
              <div className="text-[10px] font-extrabold uppercase">XP pra liberar</div>
              <div className="font-jogo text-lg">{upSel.xp_desbloqueio === 0 ? 'Grátis' : mostra(upSel.xp_desbloqueio)}</div>
            </div>
          </div>
          <p className="mt-3 text-base font-semibold">{ingles ? upSel.descricao_jogo : upSel.efeito}</p>
          {!ingles && upSel.descricao_jogo && <p className="mt-1 text-sm italic text-black/60">Texto do jogo: “{upSel.descricao_jogo}”</p>}
          {upSel.habilidade && <p className="mt-2 inline-block rounded-full border-2 border-black bg-orange-300 px-3 py-0.5 font-extrabold">⚡ Habilidade: {upSel.habilidade}</p>}
          {Object.keys(upSel.muda).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 text-sm font-bold">
              {Object.entries(upSel.muda).map(([k, v]) => (
                <span key={k} className="rounded-lg border-2 border-black/40 bg-sky-100 px-2 py-0.5">
                  {ROTULO_MUDA[k] || k}: {Array.isArray(v) ? v.join(' + ') : mostra(v, k === 'recarga_s' ? ' s' : '')}
                </span>
              ))}
            </div>
          )}
          {upSel.ganha.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5"><span className="font-extrabold">Passa a:</span>{upSel.ganha.map((g) => <Cap key={g} id={g} />)}</div>
          )}
          {upSel.efeito_wiki && (
            <details className="mt-3 rounded-lg bg-black/5 p-2 text-sm" open={ingles}>
              <summary className="cursor-pointer font-extrabold">📖 Detalhes completos do Bloons Wiki (em inglês)</summary>
              <p className="mt-1">{upSel.efeito_wiki}</p>
            </details>
          )}
          <p className="mt-2 clear-both text-[11px] text-black/50">Os números são do upgrade sozinho (sem os outros caminhos), segundo o Bloons Wiki.</p>
        </div>
      )}

      {/* Galeria com todas as aparências */}
      <div className="mt-6">
        <h3 className="texto-jogo mb-2 text-2xl">📸 Como fica em cada upgrade</h3>
        <GaleriaMacaco m={m} dif={dif} ingles={ingles} aoEscolher={(c, t) => clicarTier(c, t)} />
      </div>

      <p className="mt-4 text-xs text-black/50">Fontes: {m.fontes.join(' · ')}</p>
    </Modal>
  );
}
