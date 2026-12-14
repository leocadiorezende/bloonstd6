import { useContext, useMemo, useState } from 'react';
import { BALOES, PROPRIEDADES, TIPOS_DANO, balaoPorId } from '../dados';
import type { Balao } from '../tipos';
import { Botao, Cap, IconeTorre, ImagensCtx, arquivo, Modal, Selo, Titulo, mostra, useDificuldade, useTelaPequena } from '../componentes/ui';
import { exigenciasCompletas, fmtCrosspath, fmtDinheiro, quemDaConta } from '../logica/torres';
import SecaoChefoes from '../componentes/Chefoes';

const CORES: Record<string, [string, string]> = {
  red: ['#ff4b3a', '#b81d12'], blue: ['#46a8ff', '#1661b3'], green: ['#7fe04b', '#3b8d16'], yellow: ['#ffe94a', '#c9a400'],
  pink: ['#ff8fc4', '#d14a8a'], black: ['#3a3a3a', '#0d0d0d'], white: ['#ffffff', '#c9d3db'], purple: ['#b46cff', '#6a1fc2'],
  lead: ['#b9c2cb', '#646e78'], zebra: ['#ffffff', '#1a1a1a'], rainbow: ['#ff5a5a', '#5a8bff'], ceramic: ['#d68a3c', '#8a4b13'],
  'super-ceramic': ['#e8a456', '#7a3c0a'], moab: ['#4f8fff', '#16449c'], bfb: ['#ff4b4b', '#8f1010'], zomg: ['#7fe04b', '#1d1d1d'],
  ddt: ['#5d636b', '#16181b'], bad: ['#c05cff', '#3d0b63'],
};

export function DesenhoBalao({ b, tamanho = 64, camo = false }: { b: Balao; tamanho?: number; camo?: boolean }) {
  const imgs = useContext(ImagensCtx);
  if (imgs.bloons?.includes(b.id)) {
    const w = b.classe === 'moab' ? tamanho * 1.5 : tamanho;
    return <img src={arquivo(`img/bloons/${b.id}.png`)} alt={b.nome.pt} style={{ width: w, height: tamanho, objectFit: 'contain', filter: camo ? 'saturate(0.6) contrast(1.1)' : undefined }} className="drop-shadow-[0_4px_0_rgba(0,0,0,0.35)]" />;
  }
  const [c1, c2] = CORES[b.id] || ['#ccc', '#666'];
  const listras = b.id === 'zebra' ? 'repeating-linear-gradient(35deg,#111 0 6px,#fff 6px 12px)'
    : b.id === 'rainbow' ? 'linear-gradient(180deg,#ff5a5a,#ffb84a,#fff04a,#6ee05a,#5ab0ff,#a06aff)'
    : `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.85) 0 8%, transparent 22%), linear-gradient(160deg, ${c1}, ${c2})`;
  const camoFundo = camo ? ', repeating-radial-gradient(circle at 30% 40%, rgba(60,90,30,0.55) 0 5px, transparent 5px 11px)' : '';
  if (b.classe === 'moab') {
    return (
      <div style={{ width: tamanho * 1.5, height: tamanho * 0.75, background: `radial-gradient(ellipse at 40% 30%, rgba(255,255,255,0.6) 0 10%, transparent 30%), linear-gradient(180deg, ${c1}, ${c2})${camoFundo}`, borderRadius: '50%', border: '3px solid #000', boxShadow: '0 4px 0 rgba(0,0,0,0.4)', position: 'relative' }}>
        <span className="texto-jogo-fino absolute inset-0 flex items-center justify-center" style={{ fontSize: tamanho * 0.22 }}>{b.nome.en}</span>
        <span style={{ position: 'absolute', right: -tamanho * 0.12, top: '30%', width: tamanho * 0.2, height: '40%', background: c2, border: '3px solid #000', borderRadius: 4 }} />
      </div>
    );
  }
  return (
    <div className="relative" style={{ width: tamanho * 0.8, height: tamanho }}>
      <div style={{ width: '100%', height: '88%', background: listras + camoFundo, borderRadius: '50% 50% 48% 48% / 55% 55% 45% 45%', border: '3px solid #000', boxShadow: '0 4px 0 rgba(0,0,0,0.35)' }} />
      <div style={{ position: 'absolute', left: '50%', bottom: 0, width: 10, height: 10, marginLeft: -5, background: c2, border: '2px solid #000', clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />
    </div>
  );
}

function contarDescendentes(b: Balao): Record<string, number> {
  const out: Record<string, number> = {};
  const ir = (bb: Balao, mult: number) => {
    for (const f of bb.filhos) {
      const fb = balaoPorId(f.id);
      if (!fb) continue;
      out[fb.id] = (out[fb.id] || 0) + f.qtd * mult;
      ir(fb, f.qtd * mult);
    }
  };
  ir(b, 1);
  return out;
}

function DetalheBalao({ b, aoFechar, abrir }: { b: Balao; aoFechar: () => void; abrir: (b: Balao) => void }) {
  const { dif } = useDificuldade();
  const [camo, setCamo] = useState(b.id === 'ddt');
  const [fort, setFort] = useState(false);
  const [todos, setTodos] = useState(false);
  const props = camo ? ['camo'] : [];
  const req = exigenciasCompletas(b, props);
  const sol = useMemo(() => quemDaConta(b, dif, props), [b, dif, camo]); // eslint-disable-line react-hooks/exhaustive-deps
  const desc = contarDescendentes(b);
  const vida = fort && b.vida_fortified ? b.vida_fortified : b.vida;
  const rbe = fort && b.rbe_fortified ? b.rbe_fortified : b.rbe;
  const pequena = useTelaPequena();

  return (
    <Modal aberto aoFechar={aoFechar}>
      <div className="flex flex-wrap items-center gap-3 pr-8 sm:gap-5 sm:pr-0">
        <div className="anima-quicar shrink-0"><DesenhoBalao b={b} tamanho={pequena ? 80 : 110} camo={camo} /></div>
        <div className="min-w-[12rem] flex-1">
          <h2 className="texto-jogo quebra text-3xl leading-none sm:text-4xl">{b.nome.pt}</h2>
          <p className="mt-1 font-bold text-black/60">Em inglês: {b.nome.en} <Selo item={b} nota={b.nota_verificar} /></p>
          <p className="mt-2 font-semibold">{b.detalhe}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Botao cor="botao-verde" ativo={camo} onClick={() => setCamo((v) => !v)} className="text-sm">👁️ Camo</Botao>
            <Botao cor="botao-cinza" ativo={fort} onClick={() => setFort((v) => !v)} className="text-sm">🛡️ Fortified</Botao>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['❤️ Vida da camada', mostra(vida)],
          ['🎈 RBE (vale quantos vermelhos)', mostra(rbe)],
          ['💨 Velocidade', `${mostra(b.velocidade)}× o vermelho`],
          ['🏷️ Classe', b.classe === 'moab' ? 'Dirigível (MOAB)' : 'Balão comum'],
        ].map(([r, v]) => (
          <div key={r} className="painel-madeira min-w-0 p-2 text-center"><div className="text-xs font-extrabold text-white/90">{r}</div><div key={String(v)} className="texto-jogo-fino anima-numero quebra text-xl leading-tight sm:text-2xl">{v}</div></div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border-[3px] border-[var(--color-madeira-escura)] bg-white/70 p-3">
          <p className="font-extrabold">Solta quando estoura:</p>
          {b.filhos.length === 0 ? <p className="text-sm">Nada — é o último.</p> : (
            <div className="mt-2 flex flex-wrap gap-3">
              {b.filhos.map((f) => {
                const fb = balaoPorId(f.id)!;
                return (
                  <button key={f.id} type="button" onClick={() => abrir(fb)} className="flex flex-col items-center rounded-xl p-1 transition-transform hover:-translate-y-1 active:scale-95">
                    <DesenhoBalao b={fb} tamanho={44} camo={camo || f.props?.includes('camo')} />
                    <span className="text-sm font-extrabold">{f.qtd}× {fb.nome.pt}{f.props?.length ? ` (${f.props.join(', ')})` : ''}</span>
                  </button>
                );
              })}
            </div>
          )}
          {Object.keys(desc).length > 1 && (
            <p className="mt-2 text-xs font-semibold text-black/60">No total sai: {Object.entries(desc).map(([id, n]) => `${n.toLocaleString('pt-BR')} ${balaoPorId(id)?.nome.pt}`).join(', ')}.</p>
          )}
        </div>
        <div className="rounded-xl border-[3px] border-[var(--color-madeira-escura)] bg-white/70 p-3">
          <p className="font-extrabold">Imune a:</p>
          <p className="text-sm">{b.imunidades.length ? b.imunidades.join(', ') : 'nada em especial'}</p>
          <p className="mt-2 font-extrabold">Pra estourar ele e todos os filhos, a torre precisa:</p>
          <div className="mt-1 flex flex-wrap gap-1.5">{[...req].length ? [...req].map((r) => <Cap key={r} id={r} />) : <span className="text-sm">qualquer dano serve</span>}</div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <h3 className="texto-jogo text-2xl">Quem dá conta sozinho</h3>
        <span className="text-sm font-bold text-black/60">Montagem mais barata de cada macaco que detecta e estoura tudo isso ({sol.length} macacos).</span>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {(todos ? sol : sol.slice(0, 12)).map((s, i) => (
          <div key={s.macaco.id} className="anima-subir flex items-center gap-2 rounded-xl border-[3px] border-black/70 bg-gradient-to-b from-sky-100 to-sky-300 p-2 shadow-[0_3px_0_#0c2c4a]" style={{ animationDelay: `${i * 25}ms` }}>
            <IconeTorre id={s.macaco.id} categoria={s.macaco.categoria} tamanho={40} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-extrabold">{s.macaco.nome.pt}</div>
              <div className="text-xs font-bold text-black/60">a partir de <span className="font-jogo text-base text-black">{fmtCrosspath(s.crosspath)}</span></div>
            </div>
            <span className="texto-jogo-fino text-lg">{fmtDinheiro(s.preco)}</span>
          </div>
        ))}
      </div>
      {sol.length > 12 && <div className="mt-2"><Botao cor="botao-azul" onClick={() => setTodos((v) => !v)} className="text-sm">{todos ? 'Mostrar menos' : `Mostrar todos (${sol.length})`}</Botao></div>}
      <p className="mt-3 text-xs text-black/50">Isso diz quem CONSEGUE estourar (detecção e tipo de dano). Não diz se tem força suficiente — isso o simulador estima no Desafio do Dia. Apoios como a Monkey Village com Radar Scanner também resolvem Camo pra quem estiver perto.</p>
    </Modal>
  );
}

export default function Baloes() {
  const [aberto, setAberto] = useState<Balao | null>(null);
  const comuns = BALOES.filter((b) => b.classe === 'normal');
  const moabs = BALOES.filter((b) => b.classe === 'moab');
  const tipos = Object.entries(TIPOS_DANO).filter(([k]) => !k.startsWith('_')) as [string, Record<string, boolean>][];

  const grade = (lista: Balao[]) => (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-6 lg:grid-cols-7">
      {lista.map((b, i) => (
        <button key={b.id} type="button" onClick={() => setAberto(b)} className="anima-pop group flex min-w-0 flex-col items-center rounded-2xl border-[3px] border-black/50 bg-white/70 p-1.5 shadow-[0_4px_0_rgba(0,0,0,0.35)] transition-transform duration-200 ease-[cubic-bezier(.3,1.8,.5,1)] hover:-translate-y-1 hover:rotate-1 active:translate-y-1 active:scale-95 active:duration-75 sm:p-2" style={{ animationDelay: `${i * 25}ms` }}>
          <div className="transition-transform duration-200 group-hover:scale-110 group-active:scale-125"><DesenhoBalao b={b} tamanho={b.classe === 'moab' ? 50 : 56} /></div>
          <span className="quebra mt-1 w-full text-center text-sm font-extrabold leading-tight sm:text-base">{b.nome.pt}</span>
          <span className="text-center text-[11px] font-bold leading-tight text-black/60 sm:text-xs">❤️ {b.vida.toLocaleString('pt-BR')} · RBE {mostra(b.rbe)}</span>
          {b.verificar && b.verificar_campos.some((c) => c !== 'nome.pt') && <Selo item={b} />}
        </button>
      ))}
    </div>
  );

  return (
    <section className="anima-subir">
      <Titulo className="mb-4">Balões</Titulo>
      <div className="painel p-4">
        <h3 className="texto-jogo mb-3 text-2xl">Balões comuns</h3>
        {grade(comuns)}
        <h3 className="texto-jogo mb-3 mt-6 text-2xl">Dirigíveis (classe MOAB)</h3>
        {grade(moabs)}
      </div>

      <SecaoChefoes />

      <div className="painel mt-5 p-4">
        <h3 className="texto-jogo mb-3 text-2xl">Propriedades</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {PROPRIEDADES.map((p) => (
            <div key={p.id} className="anima-subir rounded-xl border-[3px] border-black/50 bg-white/80 p-3">
              <p className="texto-jogo text-xl">{p.nome.pt} <span className="font-sans text-sm font-bold text-black/50 [text-shadow:none]">({p.nome.en})</span> <Selo item={p} /></p>
              <p className="mt-1 text-sm font-semibold">{p.efeito}</p>
              {p.exige.length > 0 && <div className="mt-1 flex gap-1">Precisa: {p.exige.map((e) => <Cap key={e} id={e} pequeno />)}</div>}
            </div>
          ))}
        </div>
      </div>

      <div className="painel mt-5 overflow-x-auto p-4">
        <h3 className="texto-jogo mb-1 text-2xl">Tipo de dano × balão</h3>
        <p className="mb-3 text-sm font-semibold text-black/60">✅ = esse tipo de dano estoura o balão. ❌ = o balão é imune. Fonte: tabela “Damage Types” do Bloons Wiki.</p>
        <table className="w-full border-separate border-spacing-1 text-center text-sm font-bold">
          <thead><tr><th className="text-left">Tipo</th>{['black', 'white', 'lead', 'purple', 'frozen'].map((k) => <th key={k}><Cap id={k} pequeno /></th>)}</tr></thead>
          <tbody>
            {tipos.map(([t, v]) => (
              <tr key={t}><td className="rounded bg-white/70 px-2 text-left">{t}</td>{['black', 'white', 'lead', 'purple', 'frozen'].map((k) => <td key={k} className={`rounded ${v[k] ? 'bg-green-200' : 'bg-red-200'}`}>{v[k] ? '✅' : '❌'}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>

      {aberto && <DetalheBalao key={aberto.id} b={aberto} aoFechar={() => setAberto(null)} abrir={setAberto} />}
    </section>
  );
}
