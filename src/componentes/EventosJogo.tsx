// "📅 Agora no jogo": desafio diário, avançado, chefão, odisseia, corrida e Território Contestado direto da Ninja Kiwi.
// Um toque em "📥 Montar" preenche o desafio com as regras exatas do jogo (sem print, sem IA).
import { useEffect, useState, type ReactNode } from 'react';
import { mapaPorId } from '../dados';
import type { Desafio } from '../logica/simulador';
import {
  NOME_PONTUACAO_NK, buscarEventos, desafioDoJogo, fmtAte, fmtFalta, idMapaNK, nomeMapaNK, nomeModoNK, pontuacaoNK,
  type EventosNK, type JogoNK, type OdisseiaNK, type TorreNK,
} from '../logica/ninjaKiwi';
import { Caixa } from './RegrasDesafio';

type SetD = (f: (x: Desafio) => Desafio) => void;
const NOME_TIPO: Record<string, string> = { Standard: '📅 Desafio Diário', Advanced: '🔥 Desafio Avançado', coop: '👥 Desafio Coop' };
const NOME_DIF: Record<string, string> = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' };
const nomeChefe = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

export default function EventosJogo({ d, setD }: { d: Desafio; setD: SetD }) {
  const [ev, setEv] = useState<EventosNK | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [montado, setMontado] = useState<{ titulo: string; mudou: string[]; antes: Desafio } | null>(null);
  const [aberto, setAberto] = useState(true);
  const atualizar = (forcar: boolean) => {
    setCarregando(true); setErro(null);
    buscarEventos(forcar)
      .then((e) => { setEv(e); if (!e.diarios.length && !e.chefes.length && !e.odisseias.length) setErro('A Ninja Kiwi não respondeu agora (o site deles às vezes fica fora por alguns minutos). Toque em 🔄 Atualizar daqui a pouco.'); })
      .catch(() => setErro('Não consegui falar com a Ninja Kiwi agora. Confira a internet e toque em 🔄 Atualizar.'))
      .finally(() => setCarregando(false));
  };
  useEffect(() => { atualizar(false); }, []);

  const montar = (titulo: string, j: JogoNK, op: Parameters<typeof desafioDoJogo>[2], pontuacao?: Desafio['pontuacao']) => {
    const antes = d;
    const { d: novo, mudou } = desafioDoJogo(d, j, op);
    if (pontuacao && pontuacao !== 'nenhuma') { novo.pontuacao = pontuacao; mudou.push(`Pontuação: ${pontuacao.replace('_', ' ')}`); }
    setD(() => novo);
    setMontado({ titulo, mudou, antes });
  };

  return (
    <Caixa titulo="🎮 Agora no jogo" extra={<>
      <button type="button" className="botao-jogo botao-cinza !px-2 !py-1 text-xs" onClick={() => setAberto((v) => !v)}>{aberto ? '▾ Esconder' : '▸ Mostrar'}</button>
      <button type="button" disabled={carregando} className="botao-jogo botao-azul !px-2 !py-1 text-xs" onClick={() => atualizar(true)}>{carregando ? <span className="anima-girar inline-block">🔄</span> : '🔄'} Atualizar</button>
    </>}>
      {aberto && <>
        <p className="text-sm font-semibold">Os desafios e eventos que estão valendo no jogo, com as regras exatas (direto da Ninja Kiwi). Toque em <b>📥 Montar</b> e o site preenche tudo; depois aperte Gerar.</p>
        {carregando && !ev && <p className="mt-2 text-sm font-black"><span className="anima-girar inline-block">🔄</span> Buscando no jogo...</p>}
        {erro && <p role="alert" className="mt-2 rounded-xl border-2 border-red-800 bg-red-100 px-3 py-1.5 text-sm font-extrabold text-red-800">🚫 {erro}</p>}
        {montado && (
          <div className="balao-dica anima-pop mt-2 p-3 text-sm">
            <p className="font-black">✅ {montado.titulo}: preenchi assim (regras do jogo).</p>
            <ul className="mt-1 list-disc pl-5 font-semibold">{montado.mudou.map((m) => <li key={m}>{m}</li>)}</ul>
            <div className="mt-2 flex gap-2">
              <button type="button" className="botao-jogo botao-cinza !py-1 text-xs" onClick={() => { setD(() => montado.antes); setMontado(null); }}>↩ Desfazer</button>
              <button type="button" className="botao-jogo botao-cinza !py-1 text-xs" onClick={() => setMontado(null)}>OK</button>
            </div>
          </div>
        )}
        {ev && (
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {ev.diarios.map((x) => (
              <Cartao key={x.id} titulo={NOME_TIPO[x.tipo]} sub={x.jogo ? `${nomeMapaNK(x.jogo)} · ${nomeModoNK(x.jogo)}` : x.nome} ate={x.ate} imagem={x.jogo?.mapURL}>
                {x.jogo ? <>
                  <ResumoJogo j={x.jogo} />
                  <BotaoMontar onClick={() => montar(`${NOME_TIPO[x.tipo]} de hoje`, x.jogo!, { origem: `${NOME_TIPO[x.tipo].slice(3)} ${x.nome.split(':')[0].replace(/^\D+/, '')} · Ninja Kiwi` })} />
                </> : <p className="text-xs font-bold text-black/60">As regras deste não vieram (a Ninja Kiwi não mostra o Coop).</p>}
              </Cartao>
            ))}
            {ev.chefes.map((c) => (
              <Cartao key={c.id} titulo={`👹 Chefão: ${nomeChefe(c.chefe)}`} sub={c.normal ? `${nomeMapaNK(c.normal)} · ${nomeModoNK(c.normal)}` : c.nome} ate={c.fim} inicio={c.inicio} imagem={c.normal?.mapURL}>
                <p className="text-xs font-bold">Pontuação: normal = {NOME_PONTUACAO_NK[c.pontuacao.toLowerCase()] ?? c.pontuacao} · Elite = {NOME_PONTUACAO_NK[c.pontuacaoElite.toLowerCase()] ?? c.pontuacaoElite}</p>
                {c.normal && <ResumoJogo j={c.normal} />}
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {c.normal && <BotaoMontar texto="📥 Montar Normal" onClick={() => montar(`Chefão ${nomeChefe(c.chefe)} (normal)`, c.normal!, { tipo: 'chefe', origem: `Evento de Chefão ${c.nome} (normal) · Ninja Kiwi`, chefe: { id: c.chefe, elite: false }, semDinheiroDobrado: true }, pontuacaoNK(c.pontuacao))} />}
                  {c.elite && <BotaoMontar texto="📥 Montar Elite" onClick={() => montar(`Chefão ${nomeChefe(c.chefe)} (Elite)`, c.elite!, { tipo: 'chefe', origem: `Evento de Chefão ${c.nome} (Elite) · Ninja Kiwi`, chefe: { id: c.chefe, elite: true }, semDinheiroDobrado: true }, pontuacaoNK(c.pontuacaoElite))} />}
                </div>
              </Cartao>
            ))}
            {ev.odisseias.map((o) => <CartaoOdisseia key={o.id} o={o} montar={montar} />)}
            {ev.corridas.map((c) => (
              <Cartao key={c.id} titulo={`🏁 Corrida: ${c.nome}`} sub={c.jogo ? `${nomeMapaNK(c.jogo)} · ${nomeModoNK(c.jogo)}` : ''} ate={c.fim} inicio={c.inicio} imagem={c.jogo?.mapURL}>
                {c.jogo && <><ResumoJogo j={c.jogo} /><BotaoMontar onClick={() => montar(`Corrida ${c.nome}`, c.jogo!, { origem: `Corrida ${c.nome} · Ninja Kiwi`, semDinheiroDobrado: true }, 'menos_tempo')} /></>}
              </Cartao>
            ))}
            {ev.territorios.map((t) => (
              <Cartao key={t.id} titulo="🗺️ Território Contestado" sub="" ate={t.fim} inicio={t.inicio}>
                <p className="text-xs font-bold">A Ninja Kiwi não mostra as regras de cada hexágono: use o "📸 Montar pelo print" (escolha Território Contestado).</p>
              </Cartao>
            ))}
          </div>
        )}
        {ev && <p className="mt-2 text-[11px] font-bold text-black/60">Dados: Ninja Kiwi (Open Data API) · buscado às {new Date(ev.buscado).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}{ev.daCopia ? ` · a Ninja Kiwi não respondeu agora: ${ev.daCopia.partes.join(', ')} ${ev.daCopia.partes.length > 1 ? 'vieram' : 'veio'} da cópia guardada de ${new Date(ev.daCopia.de).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}{ev.falhas.length ? ` · não veio: ${ev.falhas.join(', ')} (toque em 🔄 Atualizar daqui a pouco)` : ''}. Os horários estão no horário do seu celular.</p>}
        {d.origem && <p className="mt-1 text-[11px] font-black">Formulário atual: {d.origem}</p>}
      </>}
    </Caixa>
  );
}

function Cartao({ titulo, sub, ate, inicio, imagem, children }: { titulo: string; sub: string; ate: number; inicio?: number; imagem?: string; children: ReactNode }) {
  const comecou = !inicio || inicio <= Date.now();
  return (
    <div className="anima-subir rounded-xl border-2 border-black/50 bg-[var(--color-creme)] p-2 text-[#1d2433]">
      <div className="flex items-start gap-2">
        {imagem && <img src={imagem} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-12 w-16 shrink-0 rounded-md border-2 border-black object-cover" />}
        <div className="min-w-0 flex-1">
          <div className="font-jogo text-base leading-tight">{titulo}</div>
          {sub && <div className="text-xs font-extrabold">{sub}</div>}
          <div className={`mt-0.5 inline-block rounded-full border border-black/40 px-1.5 text-[11px] font-black ${comecou ? 'bg-lime-200' : 'bg-sky-200'}`}>
            {comecou ? `⏰ até ${fmtAte(ate)} (${fmtFalta(ate)})` : `🔜 começa ${fmtAte(inicio!)} (${fmtFalta(inicio!)})`}
          </div>
        </div>
      </div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function ResumoJogo({ j }: { j: JogoNK }) {
  const proibidos = [j.disableMK && 'sem Conhecimento', j.disablePowers && 'sem poderes', j.disableSelling && 'sem vender', j.disableDoubleCash && 'sem Dinheiro Dobrado', j.noContinues && 'sem continuar'].filter(Boolean);
  const b = j._bloonModifiers;
  const mods = b ? [b.speedMultiplier !== 1 && `balões ${Math.round(b.speedMultiplier * 100)}% de velocidade`, b.regrowRateMultiplier !== 1 && `regeneração ${Math.round(b.regrowRateMultiplier * 100)}%`, b.healthMultipliers.moabs !== 1 && `MOAB ${Math.round(b.healthMultipliers.moabs * 100)}% de vida`, b.allCamo && 'todos Camo', b.allRegen && 'todos Regen'].filter(Boolean) : [];
  return (
    <p className="text-xs font-bold leading-snug">
      Rodadas {j.startRound}–{j.endRound} · ${j.startingCash.toLocaleString('pt-BR')} · {j.lives} vida{j.lives > 1 ? 's' : ''}
      {proibidos.length > 0 && <> · {proibidos.join(', ')}</>}{mods.length > 0 && <> · {mods.join(', ')}</>}
      {!mapaPorId(idMapaNK(j.map) ?? '') && <span className="text-red-700"> · mapa {j.map} ainda não está no site</span>}
    </p>
  );
}

const BotaoMontar = ({ onClick, texto = '📥 Montar' }: { onClick: () => void; texto?: string }) => (
  <button type="button" onClick={onClick} className="botao-jogo botao-verde mt-1 !px-3 !py-1 text-sm">{texto}</button>
);

function CartaoOdisseia({ o, montar }: { o: OdisseiaNK; montar: (titulo: string, j: JogoNK, op: { origem: string; torres?: TorreNK[] }) => void }) {
  const difs = (['easy', 'medium', 'hard'] as const).filter((k) => o.dificuldades[k]);
  const [dif, setDif] = useState<(typeof difs)[number] | undefined>(difs.includes('hard') ? 'hard' : difs[0]);
  const x = dif ? o.dificuldades[dif] : undefined;
  return (
    <Cartao titulo={`⛵ Odisseia: ${o.nome}`} sub={o.descricao} ate={o.fim} inicio={o.inicio} imagem={x?.ilhas[0]?.mapURL}>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Dificuldade da odisseia">
        {difs.map((k) => (
          <button key={k} type="button" onClick={() => setDif(k)} aria-pressed={dif === k} className={`rounded-full border-2 border-black px-2 text-xs font-black ${dif === k ? 'bg-yellow-300' : 'bg-white'}`}>{NOME_DIF[k]}{o.dificuldades[k]?.extrema ? ' (Extrema)' : ''}</button>
        ))}
      </div>
      {x && <>
        <p className="mt-1 text-xs font-bold">Barco: até {x.assentos} tipos de macaco e {x.noBarco} macacos no total · {x.vidas} vidas pra odisseia toda. Cada macaco que você usa numa ilha sai do barco.</p>
        <ol className="mt-1 space-y-1">
          {x.ilhas.map((j, i) => (
            <li key={i} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-white/70 px-1.5 py-1 text-xs font-bold">
              <span className="font-black">Ilha {i + 1}:</span> {nomeMapaNK(j)} · {nomeModoNK(j)} · r{j.startRound}–{j.endRound} · ${j.startingCash.toLocaleString('pt-BR')}
              <button type="button" className="botao-jogo botao-verde ml-auto !px-2 !py-0.5 text-xs" onClick={() => montar(`Odisseia ${o.nome}, ilha ${i + 1}`, j, { origem: `Odisseia ${o.nome} (${NOME_DIF[dif!]}), ilha ${i + 1} · Ninja Kiwi`, torres: x.torres })}>📥 Montar</button>
            </li>
          ))}
        </ol>
        <p className="mt-1 text-[11px] font-bold text-black/60">Na ilha, o site usa todos os macacos que o barco aceita. No jogo você escolhe a tripulação antes de sair: confira se o plano usa só os seus.</p>
      </>}
    </Cartao>
  );
}
