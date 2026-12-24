// Aviso no topo: "🔥 Desafio Avançado novo hoje!" quando entra um desafio ou evento que você ainda não viu neste navegador.
// Usa a mesma busca do "🎮 Agora no jogo" (Ninja Kiwi). Tocar leva pro Desafio do Dia; "✕" esconde até aparecer outro.
import { useEffect, useState } from 'react';
import { buscarEventos, fmtFalta, type EventosNK } from '../logica/ninjaKiwi';

const VISTOS = 'btd6:eventos-vistos';
interface Novidade { id: string; texto: string }

function novidades(ev: EventosNK): Novidade[] {
  const agora = Date.now();
  const out: Novidade[] = [];
  for (const x of ev.diarios) out.push({ id: x.id, texto: x.tipo === 'Advanced' ? '🔥 Desafio Avançado novo hoje' : '📅 Desafio Diário novo hoje' });
  for (const c of ev.chefes) if (c.inicio <= agora) out.push({ id: c.id, texto: `👹 Chefão ${c.chefe.charAt(0).toUpperCase() + c.chefe.slice(1)} (${fmtFalta(c.fim)})` });
  for (const o of ev.odisseias) if (o.inicio <= agora) out.push({ id: o.id, texto: `⛵ Odisseia ${o.nome} (${fmtFalta(o.fim)})` });
  return out;
}

export default function AvisoNovidades({ abrir }: { abrir: () => void }) {
  const [lista, setLista] = useState<Novidade[]>([]);
  useEffect(() => {
    let vivo = true;
    buscarEventos().then((ev) => {
      if (!vivo) return;
      let vistos: string[] = [];
      try { vistos = JSON.parse(localStorage.getItem(VISTOS) || '[]'); } catch { /* nada visto */ }
      setLista(novidades(ev).filter((n) => !vistos.includes(n.id)));
    }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  if (!lista.length) return null;
  const marcarVisto = () => {
    let vistos: string[] = [];
    try { vistos = JSON.parse(localStorage.getItem(VISTOS) || '[]'); } catch { /* nada */ }
    localStorage.setItem(VISTOS, JSON.stringify([...new Set([...vistos, ...lista.map((n) => n.id)])].slice(-60)));
    setLista([]);
  };
  return (
    <div className="anima-pop mt-2 flex flex-wrap items-center gap-2 rounded-2xl border-[3px] border-black bg-yellow-300 px-3 py-1.5 text-sm font-black text-black shadow-[0_4px_0_rgba(0,0,0,0.35)]" role="status" aria-label="Novidades no jogo">
      <span>🆕 Novo no jogo:</span>
      {lista.map((n) => <span key={n.id} className="rounded-full border-2 border-black/50 bg-white/70 px-2">{n.texto}</span>)}
      <button type="button" className="botao-jogo botao-verde ml-auto !px-2 !py-0.5 text-xs" onClick={() => { marcarVisto(); abrir(); }}>Ver no Desafio do Dia</button>
      <button type="button" className="rounded-full border-2 border-black bg-white px-2 text-xs" onClick={marcarVisto} aria-label="Esconder novidades">✕</button>
    </div>
  );
}
