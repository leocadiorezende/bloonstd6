import { useContext, useState } from 'react';
import { PARAGONS } from '../dados';
import type { Macaco, Upgrade } from '../tipos';
import { BotaoIdioma, Cap, COR_CATEGORIA, DIFICULDADES, ImagensCtx, Modal, NOME_CATEGORIA, PrecosPorDificuldade, Selo, arquivo, classeCategoria, mostra, useDificuldade, useTelaPequena } from '../componentes/ui';
import { Aparencia, GaleriaMacaco, IconeUpgrade, chaveAparencia } from '../componentes/ImagensUpgrade';
import { PainelLentidao } from '../componentes/Lentidao';
import { itensLentidao } from '../logica/lentidao';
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

function Etiquetas({ m }: { m: Macaco }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5 text-xs font-bold sm:gap-2 sm:text-sm">
      <span className="rounded-full border-2 border-black/60 px-2 py-0.5 text-white [text-shadow:0_1px_0_#000]" style={{ background: COR_CATEGORIA[m.categoria] }}>{NOME_CATEGORIA[m.categoria]}</span>
      <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">{ONDE[m.onde_coloca]}</span>
      <span className="rounded-full border-2 border-black/30 bg-white/70 px-2 py-0.5">Dano: {m.tipo_dano.join(' + ') || '—'}</span>
    </div>
  );
}

export default function DetalheMacaco({ macaco: m, aoFechar }: { macaco: Macaco; aoFechar: () => void }) {
  const { dif } = useDificuldade();
  const pequena = useTelaPequena();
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

  const imgs = useContext(ImagensCtx);
  const paragon = PARAGONS[m.id];
  const temImgParagon = imgs.paragons?.includes(m.id);
  const [verParagon, setVerParagon] = useState(false);
  const [ultimo, setUltimo] = useState<{ c: number; t: number; n: number } | null>(null);
  // tier "travado": pra comprar teria que tirar upgrade de outro caminho (igual o jogo não deixa)
  const travado = (ci: number, t: number) => cp[ci] < t && ajustar(cp, ci, t).some((v, i) => i !== ci && v !== cp[i]);
  const tocar = (ci: number, t: number) => { setVerParagon(false); setUltimo({ c: ci, t, n: (ultimo?.n ?? 0) + 1 }); clicarTier(ci, t); };
  const nomeMontagem = (() => {
    const maior = [0, 1, 2].reduce((a, b) => (cp[b] > cp[a] ? b : a), 0);
    return cp[maior] > 0 ? nome(m.caminhos[maior].upgrades[cp[maior] - 1].nome) : nome(m.nome);
  })();

  return (
    <Modal aberto aoFechar={aoFechar}>
      {/* Placa com o nome, como no topo das telas do jogo */}
      <div className="flex flex-wrap items-start justify-center gap-3 pr-8 sm:pr-0">
        <div className="min-w-0 flex-1 text-center">
          <h2 className="placa texto-jogo quebra text-2xl leading-none sm:text-4xl">{nome(m.nome)}</h2>
          <p className="mt-2 text-sm font-bold text-black/60">{ingles ? `PT: ${m.nome.pt}` : `Em inglês: ${m.nome.en}`} <Selo item={m} /></p>
        </div>
        {!pequena && <BotaoIdioma ingles={ingles} trocar={() => setIngles((v) => !v)} className="absolute right-6 top-6" />}
      </div>
      {pequena && <BotaoIdioma ingles={ingles} trocar={() => setIngles((v) => !v)} className="mt-2 w-full" />}

      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(190px,230px)_1fr] md:items-stretch">
        {/* Cartão do macaco montado (o da esquerda na tela de upgrades) */}
        <div key={piscar} className={`card-retrato ${classeCategoria(m.categoria)} anima-pop flex flex-col items-center p-3 text-center`}>
          <span className="nome-card quebra text-lg sm:text-xl">{nomeMontagem}</span>
          <Aparencia id={m.id} chave={chaveAparencia(m.id, cp)} tamanho={pequena ? 120 : 170} className="anima-flutuar my-1" />
          <span className="texto-jogo text-3xl">{fmtCrosspath(cp)}</span>
          <span className="texto-jogo-fino mt-1 text-sm">Custo em jogo ({DIFICULDADES.find((d) => d.id === dif)?.nome})</span>
          <span key={fmtCrosspath(cp) + dif} className="texto-dinheiro anima-numero text-2xl">🪙 {fmtDinheiro(precoTotal(m, cp, dif))}</span>
          <button type="button" className="botao-jogo botao-cinza mt-2 !py-1 text-sm" onClick={() => { setCp([0, 0, 0]); setSel(null); setVerParagon(false); }}>Zerar</button>
        </div>

        {/* Árvore de upgrades roxa: 3 linhas de 5 bolinhas + Paragon na ponta */}
        <div className="arvore p-2 sm:p-4">
          <p className="texto-jogo-fino mb-2 text-center text-xs sm:text-sm">Toque nas bolinhas pra montar, igual no jogo (um caminho até 5 e outro até 2)</p>
          <div className={`grid gap-3 ${paragon ? 'lg:grid-cols-[1fr_150px]' : ''}`}>
            <div className="flex flex-col gap-2 sm:gap-3">
              {m.caminhos.map((c, ci) => (
                <div key={c.caminho} className="linha-caminho grid grid-cols-5 gap-1 sm:gap-2" aria-label={NOMES_CAMINHO[ci]}>
                  {c.upgrades.map((u) => {
                    const comprado = cp[ci] >= u.tier;
                    const ativo = sel?.c === ci && sel.t === u.tier && !verParagon;
                    const anima = ultimo?.c === ci && ultimo.t === u.tier;
                    const ganha = u.ganha.filter((g) => g !== 'moab' && g !== 'lead_e_preto');
                    return (
                      <button key={u.tier} type="button" onClick={() => tocar(ci, u.tier)} className={`botao-up relative z-[1] flex min-w-0 flex-col items-center ${ativo ? 'ativo' : ''}`} aria-pressed={comprado} title={`${nome(u.nome)} (${ingles ? u.nome.pt : u.nome.en})`}>
                        <span key={anima ? ultimo!.n : 0} className={`bolinha-up ${u.tier === 5 ? 'ouro' : ''} ${comprado ? 'comprado' : ''} ${travado(ci, u.tier) ? 'travado' : ''} ${anima ? 'anima-comprar' : ''}`}>
                          <IconeUpgrade id={m.id} c={ci} t={u.tier} tamanho={pequena ? 40 : 52} />
                          {comprado && <span className="selo-check">✓</span>}
                          {ganha.length > 0 && <span className="absolute -top-2 -right-1 flex gap-0.5 text-xs">{ganha.map((g) => <span key={g} title={g}>{({ camo: '👁️', lead: '⚙️', purple: '🟣', black: '⚫', white: '⚪', frozen: '❄️', remove_camo: '🫥' } as Record<string, string>)[g] || '✨'}</span>)}</span>}
                          {u.verificar && u.verificar_campos.some((f) => f !== 'nome.pt') && <span className="absolute -left-1 -top-2 text-xs" title={'Conferir: ' + u.verificar_campos.join(', ')}>⚠</span>}
                        </span>
                        <span className="nome-card quebra mt-1 line-clamp-2 min-h-[2em] text-center text-[10px] sm:text-[12px]">{nome(u.nome)}</span>
                        <span className="texto-dinheiro text-[11px] sm:text-[13px]">{fmtDinheiro(u.preco[dif])}</span>
                        <span className="sr-only">{ingles ? u.nome.pt : u.nome.en}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            {paragon && (
              <button type="button" onClick={() => { setVerParagon(true); setSel(null); }} className={`card-paragon flex items-center gap-3 p-2 text-left lg:flex-col lg:justify-center lg:text-center ${verParagon ? 'ring-4 ring-yellow-300' : ''}`}>
                {temImgParagon ? <img src={arquivo(`img/paragons/${m.id}.png`)} alt="" className="h-20 w-20 shrink-0 object-contain drop-shadow-[0_4px_0_rgba(0,0,0,0.4)] lg:h-28 lg:w-28" /> : <span className="text-5xl">💎</span>}
                <span className="min-w-0">
                  <span className="texto-jogo-fino block text-xs text-cyan-100">Paragon</span>
                  <span className="nome-card quebra block text-base">{paragon.nome.pt ?? paragon.nome.en}</span>
                  <span className="texto-dinheiro block text-lg">{fmtDinheiro(paragon.preco[dif])}</span>
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Balão creme com a explicação do upgrade tocado (como no jogo) */}
      {upSel && sel && !verParagon && (
        <div key={`${sel.c}-${sel.t}`} className="balao-dica anima-pop mt-5 p-3 sm:p-4" style={{ ['--rabo' as string]: `${12 + (sel.t - 1) * 18}%` }}>
          <div className="float-right ml-3 flex items-end gap-2">
            <IconeUpgrade id={m.id} c={sel.c} t={sel.t} tamanho={pequena ? 44 : 72} />
            <Aparencia id={m.id} chave={chaveAparencia(m.id, [0, 1, 2].map((i) => (i === sel.c ? sel.t : 0)) as Crosspath)} tamanho={pequena ? 90 : 150} />
          </div>
          <div className="flex flex-wrap items-baseline gap-2">
            <h4 className="texto-jogo text-2xl">{nome(upSel.nome)}</h4>
            <span className="font-bold text-black/60">({ingles ? upSel.nome.pt : upSel.nome.en}) · {NOMES_CAMINHO[sel.c]}, tier {upSel.tier}</span>
            <Selo item={upSel} />
          </div>
          <div className="clear-both mt-2 grid grid-cols-2 gap-1 sm:clear-none sm:grid-cols-5">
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
      {verParagon && paragon && (
        <div className="balao-dica anima-pop mt-5 p-3 sm:p-4" style={{ ['--rabo' as string]: '88%' }}>
          <div className="flex flex-wrap items-center gap-3">
            {temImgParagon && <img src={arquivo(`img/paragons/${m.id}.png`)} alt="" className="anima-flutuar h-24 w-24 object-contain" />}
            <div className="min-w-0 flex-1">
              <h4 className="texto-jogo text-2xl">💎 {paragon.nome.pt ?? paragon.nome.en}</h4>
              {paragon.nome.pt && <p className="text-sm font-bold text-black/60">{paragon.nome.en}</p>}
              {paragon.descricao_jogo && <p className="mt-1 text-sm italic text-black/70">Texto do jogo (inglês): “{paragon.descricao_jogo}”</p>}
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-4">
            {DIFICULDADES.map((d) => (
              <div key={d.id} className={`rounded-lg border-2 border-black/70 px-2 py-1 text-center ${d.id === dif ? 'bg-yellow-300' : 'bg-white'}`}>
                <div className="text-[10px] font-extrabold uppercase">{d.nome}</div>
                <div className="font-jogo text-lg">{fmtDinheiro(paragon.preco[d.id])}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm font-semibold">No jogo: precisa ter um macaco 5-x-x, x-5-x e x-x-5 deste tipo no mapa; eles viram um só. Preço e frase: Bloons Wiki.</p>
        </div>
      )}

      {/* O que a montagem consegue estourar */}
      <div className="painel-madeira mt-4 p-3">
        <p className="texto-jogo-fino mb-2 text-base">O que o {fmtCrosspath(cp)} consegue</p>
        <div className="flex flex-wrap gap-1.5">
          {CAPS.map((k) => <Cap key={k} id={k} tem={caps.proprias.has(k)} />)}
          {caps.proprias.has('lead_e_preto') && <Cap id="lead_e_preto" />}
          {caps.proprias.has('remove_camo') && <Cap id="remove_camo" />}
          {[...caps.apoio].map((k) => <Cap key={k} id={k} />)}
        </div>
      </div>

      {/* Lentidão, atordoar, congelar e empurrar desta montagem (ou do Paragon) */}
      <PainelLentidao itens={itensLentidao('macaco', m.id, verParagon ? 'paragon' : cp.join('-'))} titulo={verParagon ? 'do Paragon' : `do ${fmtCrosspath(cp)}`} />

      {/* Preço base e números */}
      <div className="mt-3 grid gap-3 md:grid-cols-[auto_1fr]">
        <div className="painel-madeira p-3">
          <p className="texto-jogo-fino mb-1 text-lg">Preço base</p>
          <PrecosPorDificuldade precos={m.preco} dif={dif} />
        </div>
        <div className="painel-madeira p-3">
          <p className="texto-jogo-fino mb-2 text-lg">Sem upgrades</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
            <span>💥 Dano: {mostra(m.stats.dano)}</span>
            <span>🎯 Perfuração: {mostra(m.stats.perfuracao)}</span>
            <span>⏱️ Ataca a cada: {mostra(m.stats.recarga_s, ' s')}</span>
            <span>📏 Alcance: {mostra(m.stats.alcance)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CAPS.map((k) => <Cap key={k} id={k} tem={capsBase.proprias.has(k)} pequeno />)}
          </div>
          <div className="mt-3"><Etiquetas m={m} /></div>
        </div>
      </div>

      {/* Galeria com todas as aparências */}
      <div className="mt-6">
        <h3 className="texto-jogo mb-2 text-2xl">📸 Como fica em cada upgrade</h3>
        <GaleriaMacaco m={m} dif={dif} ingles={ingles} aoEscolher={(c, t) => clicarTier(c, t)} />
      </div>

      <p className="mt-4 text-xs text-black/50">Fontes: {m.fontes.join(' · ')}</p>
    </Modal>
  );
}
