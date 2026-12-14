// Painel "🐌 Lentidão e atordoar" das fichas (data/lentidao.json, arquivos do jogo).
import { LENTIDAO, type ItemLentidao } from '../dados';

const ICONE: Record<string, string> = { zona: '🐌', lento: '🐌', cola: '🧴', atordoa: '💫', congela: '❄️', empurra: '👊', sopra: '🌬️', aleija: '🎯' };

export function PainelLentidao({ itens, titulo }: { itens: ItemLentidao[]; titulo: string }) {
  if (!itens.length) return null;
  return (
    <div className="painel-madeira mt-3 p-3">
      <p className="texto-jogo-fino mb-2 text-base">🐌 Lentidão e atordoar {titulo}</p>
      <ul className="space-y-1.5 text-sm font-semibold">
        {itens.map((it, i) => (
          <li key={i} className="rounded-lg bg-white/70 px-2 py-1">
            <span className="mr-1">{ICONE[it.ef[0]?.k] ?? '🐌'}</span>
            {it.onde !== 'passivo' && <span className="mr-1 rounded-full border border-black/40 bg-orange-200 px-1.5 text-[11px] font-extrabold">⚡ {it.onde.replace(/^habilidade: /, 'Habilidade: ')}</span>}
            {it.linhas.join(' ')}
          </li>
        ))}
      </ul>
      <details className="mt-2 text-xs text-black/70">
        <summary className="cursor-pointer font-extrabold">Regras do jogo</summary>
        <ul className="mt-1 list-disc pl-4">{LENTIDAO.regras.map((r) => <li key={r}>{r}</li>)}</ul>
      </details>
    </div>
  );
}
