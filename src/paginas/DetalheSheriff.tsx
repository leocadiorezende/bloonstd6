// Sheriff: heroína do modo Fronteira (data/sheriff.json, arquivos do jogo). Não tem níveis 2 a 20: melhora com equipamentos.
import { useState } from 'react';
import { SHERIFF } from '../dados';
import { BotaoIdioma, Cap, IconeTorre, Modal, useTelaPequena } from '../componentes/ui';
import { PainelLentidao } from '../componentes/Lentidao';

const CAP_SITE: Record<string, string> = { camo: 'camo', chumbo: 'lead', roxo: 'purple', preto: 'black', branco: 'white', congelado: 'frozen', moab: 'moab' };
const GRUPO_ICONE: Record<string, string> = { Dano: '💥', Alcance: '📏', Moral: '🎖️' };
const TIPO_DANO: Record<string, string> = { Normal: 'normal', Shatter: 'estilhaço', Sharp: 'afiado', Explosion: 'explosão', Fire: 'fogo', Plasma: 'plasma', Energy: 'energia', Cold: 'frio', Glacier: 'gelo' };

export default function DetalheSheriff({ aoFechar }: { aoFechar: () => void }) {
  const s = SHERIFF;
  const pequena = useTelaPequena();
  const [ingles, setIngles] = useState(false);
  const grupos = ['Dano', 'Alcance', 'Moral'];
  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="flex flex-col items-center gap-3 pr-8 text-center sm:flex-row sm:items-start sm:pr-0 sm:text-left">
        <div className="card-retrato card-heroi anima-pop shrink-0 p-2"><IconeTorre id="sheriff" tipo="heroes" tamanho={pequena ? 96 : 130} /></div>
        <div className="min-w-0 flex-1">
          <h2 className="placa texto-jogo quebra text-2xl leading-none sm:text-4xl">Sheriff (Xerife)</h2>
          <p className="mt-2 font-bold text-black/70">{s.resumo}</p>
          <p className="mt-1 text-sm font-semibold">📏 Alcance: {s.alcance} · ⚡ {s.habilidade}</p>
        </div>
        <BotaoIdioma ingles={ingles} trocar={() => setIngles((v) => !v)} className={pequena ? 'w-full' : ''} />
      </div>

      <div className="painel-madeira mt-4 p-3">
        <p className="texto-jogo-fino mb-2 text-base">O que ela consegue estourar</p>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(s.pode_estourar).map(([k, v]) => <Cap key={k} id={CAP_SITE[k] ?? k} tem={v} />)}
        </div>
      </div>

      <h3 className="texto-jogo mt-5 text-2xl">🎒 Equipamentos</h3>
      <p className="text-sm font-semibold text-black/70">É assim que ela melhora (no lugar dos níveis). {s.como_ganha ? (ingles ? s.como_ganha.en : s.como_ganha.pt) : ''}</p>
      <div className="mt-2 grid gap-2 md:grid-cols-3">
        {grupos.map((g) => (
          <div key={g} className="rounded-2xl border-4 border-black bg-gradient-to-b from-yellow-100 to-amber-200 p-2 shadow-[0_4px_0_#000]">
            <p className="texto-jogo text-xl">{GRUPO_ICONE[g]} {g}</p>
            <ul className="mt-1 space-y-1 text-sm font-semibold">
              {s.equipamentos.filter((q) => q.grupo === g).map((q) => (
                <li key={q.id} className="rounded-lg bg-white/80 px-2 py-1"><span className="font-extrabold">{g} {q.nivel}:</span> {ingles ? q.efeito.en : q.efeito.pt}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 className="texto-jogo mt-5 text-2xl">🔫 Ataques no modelo dela ({s.ataques.length})</h3>
      <p className="text-sm font-semibold text-black/70">Todos estes ataques estão no arquivo dela. Os nomes ficam em inglês, como no arquivo.</p>
      <div className="rolagem mt-2 grid gap-2 md:max-h-[22rem] md:grid-cols-2 md:overflow-y-auto md:pr-2">
        {s.ataques.map((a) => (
          <div key={a.nome} className="rounded-xl border-[3px] border-black bg-white/80 p-2 text-sm font-semibold">
            <p className="font-extrabold">{a.nome}</p>
            <p>💥 Dano {a.dano}{a.projeteis > 1 ? ` × ${a.projeteis} projéteis` : ''} · 🎯 Perfuração {a.perfuracao} · ⏱ a cada {String(a.recarga_s).replace('.', ',')} s{a.tipo_dano ? ` · ${TIPO_DANO[a.tipo_dano] ?? a.tipo_dano}` : ''}</p>
            {a.extra.length > 0 && <p className="text-black/70">{a.extra.join(' · ')}</p>}
            {a.nao_estoura.length > 0 && <p className="text-black/70">Não estoura: {a.nao_estoura.join(', ')}</p>}
          </div>
        ))}
      </div>

      <PainelLentidao itens={s.lentidao} titulo="dela" />
      <p className="mt-4 text-xs text-black/50">Fonte: {s.fonte}</p>
    </Modal>
  );
}
