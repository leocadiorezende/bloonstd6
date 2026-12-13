import { useMemo, useState } from 'react';
import { HEROIS, MACACOS } from '../dados';
import type { Categoria, Heroi, Macaco } from '../tipos';
import { Botao, COR_CATEGORIA, IconeTorre, NOME_CATEGORIA, Selo, useDificuldade, Titulo } from '../componentes/ui';
import { fmtDinheiro } from '../logica/torres';
import DetalheMacaco from './DetalheMacaco';
import { GaleriaMacaco } from '../componentes/ImagensUpgrade';
import DetalheHeroi from './DetalheHeroi';

const CATEGORIAS: Categoria[] = ['Primary', 'Military', 'Magic', 'Support'];
const tirarAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Macacos() {
  const { dif } = useDificuldade();
  const [aba, setAba] = useState<'macacos' | 'galeria' | 'herois'>('macacos');
  const [cat, setCat] = useState<Categoria | 'todas'>('todas');
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<Macaco | null>(null);
  const [heroi, setHeroi] = useState<Heroi | null>(null);

  const q = tirarAcento(busca);
  const lista = useMemo(
    () =>
      MACACOS.filter((m) => (cat === 'todas' || m.categoria === cat) &&
        (!q || tirarAcento(m.nome.pt + ' ' + m.nome.en + ' ' + m.caminhos.flatMap((c) => c.upgrades.map((u) => u.nome.pt + ' ' + u.nome.en)).join(' ')).includes(q))),
    [cat, q],
  );
  const herois = useMemo(() => HEROIS.filter((h) => !q || tirarAcento(h.nome.pt + ' ' + h.estilo).includes(q)), [q]);

  return (
    <section className="anima-subir">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Titulo>{aba === 'macacos' ? 'Macacos' : aba === 'galeria' ? 'Todos os upgrades' : 'Heróis'}</Titulo>
        <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
          <Botao cor="botao-azul" className="!px-2 text-sm sm:!px-4 sm:text-base" ativo={aba === 'macacos'} onClick={() => setAba('macacos')}>🐵 Macacos ({MACACOS.length})</Botao>
          <Botao cor="botao-verde" className="!px-2 text-sm sm:!px-4 sm:text-base" ativo={aba === 'galeria'} onClick={() => setAba('galeria')}><span className="sm:hidden">📸 Upgrades</span><span className="hidden sm:inline">📸 Todos os upgrades com imagem</span></Botao>
          <Botao cor="botao-amarelo" className="!px-2 text-sm sm:!px-4 sm:text-base" ativo={aba === 'herois'} onClick={() => setAba('herois')}>⭐ Heróis ({HEROIS.length})</Botao>
        </div>
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="🔎 Buscar macaco ou upgrade…"
          aria-label="Buscar macaco ou upgrade"
          className="w-full rounded-xl border-[3px] border-[var(--color-madeira-escura)] bg-[var(--color-creme)] px-3 py-2 font-semibold shadow-[0_4px_0_rgba(60,30,5,0.45)] outline-none focus:ring-4 focus:ring-yellow-300 sm:ml-auto sm:w-72"
        />
      </div>

      {aba === 'galeria' && (
        <>
          <div className="rolagem-x -mx-2 mb-3 flex gap-2 px-2 pt-1 pb-2 sm:mx-0 sm:mb-4 sm:flex-wrap sm:px-0">
            <Botao cor="botao-cinza" className="shrink-0 text-sm sm:text-base" ativo={cat === 'todas'} onClick={() => setCat('todas')}>Todos</Botao>
            {CATEGORIAS.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} className={`botao-jogo shrink-0 text-sm sm:text-base ${cat === c ? 'apertado ring-4 ring-yellow-300' : ''}`} style={{ background: COR_CATEGORIA[c] }}>
                {NOME_CATEGORIA[c]}
              </button>
            ))}
          </div>
          <p className="texto-jogo-fino mb-3 text-base sm:text-lg">Cada macaco com a aparência sem upgrade, os 15 upgrades (ícone, como fica, nome em português e inglês, preço e o que ganha) e as cenas de crosspath. Clique no nome do macaco pra abrir os detalhes.</p>
          {lista.map((m) => (
            <section key={m.id} className="painel mb-5 p-3 sm:p-4">
              <button type="button" onClick={() => setAberto(m)} className="mb-3 flex items-center gap-3 text-left transition-transform hover:scale-[1.02]">
                <IconeTorre id={m.id} categoria={m.categoria} tamanho={52} />
                <span className="min-w-0"><span className="texto-jogo quebra block text-2xl leading-none sm:text-3xl">{m.nome.pt}</span><span className="text-sm font-bold text-black/60">{m.nome.en} · {NOME_CATEGORIA[m.categoria]}</span></span>
              </button>
              <GaleriaMacaco m={m} dif={dif} compacta />
            </section>
          ))}
          {lista.length === 0 && <p className="texto-jogo-fino p-6 text-center text-xl">Nenhum macaco encontrado.</p>}
        </>
      )}

      {aba === 'macacos' && (
        <>
          <div className="rolagem-x -mx-2 mb-3 flex gap-2 px-2 pt-1 pb-2 sm:mx-0 sm:mb-4 sm:flex-wrap sm:px-0">
            <Botao cor="botao-cinza" className="shrink-0 text-sm sm:text-base" ativo={cat === 'todas'} onClick={() => setCat('todas')}>Todos</Botao>
            {CATEGORIAS.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} className={`botao-jogo shrink-0 text-sm sm:text-base ${cat === c ? 'apertado ring-4 ring-yellow-300' : ''}`} style={{ background: COR_CATEGORIA[c] }}>
                {NOME_CATEGORIA[c]}
              </button>
            ))}
          </div>
          <div className="painel-madeira p-3 sm:p-4">
            <div className="grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 sm:grid-cols-5 sm:gap-3 md:grid-cols-7 lg:grid-cols-9">
              {lista.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAberto(m)}
                  className="card-torre anima-pop flex flex-col items-center px-1 pt-2 pb-1"
                  style={{ animationDelay: `${i * 18}ms` }}
                  title={`${m.nome.pt} (${m.nome.en})`}
                >
                  <span className="absolute left-1 top-1 h-3 w-3 rounded-full border-2 border-black/60" style={{ background: COR_CATEGORIA[m.categoria] }} />
                  <IconeTorre id={m.id} categoria={m.categoria} tamanho={56} />
                  <span className="texto-jogo-fino mt-1 line-clamp-2 min-h-[2.2em] text-center text-[12px] leading-tight">{m.nome.pt}</span>
                  <span key={dif} className="texto-jogo-fino anima-numero text-[15px]">{fmtDinheiro(m.preco[dif])}</span>
                  {m.verificar && <span className="absolute right-1 top-1 text-xs" title="Tem item pra conferir">⚠</span>}
                </button>
              ))}
            </div>
            {lista.length === 0 && <p className="texto-jogo-fino p-6 text-center text-xl">Nenhum macaco encontrado.</p>}
          </div>
        </>
      )}

      {aba === 'herois' && (
        <div className="painel-madeira p-3 sm:p-4">
          <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
            {herois.map((h, i) => (
              <button key={h.id} type="button" onClick={() => setHeroi(h)} className="card-torre card-heroi anima-pop flex flex-col items-center p-2" style={{ animationDelay: `${i * 22}ms` }}>
                <IconeTorre id={h.id} tipo="heroes" tamanho={60} />
                <span className="texto-jogo-fino mt-1 text-center text-sm leading-tight">{h.nome.pt}</span>
                <span key={dif} className="texto-jogo-fino anima-numero text-base">{fmtDinheiro(h.preco[dif])}</span>
                <span className="mt-1 line-clamp-2 text-center text-[11px] font-semibold text-black/80">{h.estilo}</span>
                <span className="absolute right-1 top-1"><Selo item={h} /></span>
              </button>
            ))}
          </div>
        </div>
      )}

      {aberto && <DetalheMacaco macaco={aberto} aoFechar={() => setAberto(null)} />}
      {heroi && <DetalheHeroi heroi={heroi} aoFechar={() => setHeroi(null)} />}
    </section>
  );
}
