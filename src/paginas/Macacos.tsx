import { useMemo, useState } from 'react';
import { HEROIS, MACACOS } from '../dados';
import type { Categoria, Heroi, Macaco } from '../tipos';
import { Botao, CardTorre, COR_CATEGORIA, IconeTorre, NOME_CATEGORIA, Selo, arquivo, useDificuldade, useTelaPequena, Titulo } from '../componentes/ui';
import { fmtDinheiro } from '../logica/torres';
import DetalheMacaco from './DetalheMacaco';
import { GaleriaMacaco } from '../componentes/ImagensUpgrade';
import DetalheHeroi from './DetalheHeroi';
import DetalheSheriff from './DetalheSheriff';

const CATEGORIAS: Categoria[] = ['Primary', 'Military', 'Magic', 'Support'];
// macaco que aparece na bolinha de cada categoria (como os botões de baixo da tela de macacos do jogo)
const ROSTO: Record<Categoria, string> = { Primary: 'dart-monkey', Military: 'sniper-monkey', Magic: 'wizard-monkey', Support: 'monkey-village' };
const ORDEM: (Categoria | 'todas')[] = ['todas', ...CATEGORIAS];

/** Botões redondos de categoria + setas amarelas dos lados, como no jogo. */
function EscolherCategoria({ cat, setCat }: { cat: Categoria | 'todas'; setCat: (c: Categoria | 'todas', lado: 'dir' | 'esq') => void }) {
  const i = ORDEM.indexOf(cat);
  const ir = (passo: number) => setCat(ORDEM[(i + passo + ORDEM.length) % ORDEM.length], passo > 0 ? 'dir' : 'esq');
  return (
    <div className="mb-4 flex items-center justify-center gap-1 sm:gap-3">
      <button type="button" className="seta-jogo shrink-0 scale-75 sm:scale-100" onClick={() => ir(-1)} aria-label="Categoria anterior"><span /></button>
      <div className="rolagem-x flex items-start gap-2.5 px-2 pt-3 pb-4 sm:gap-6">
        {ORDEM.map((c, k) => (
          <button key={c} type="button" onClick={() => setCat(c, k > i ? 'dir' : 'esq')} aria-pressed={cat === c} className={`botao-redondo shrink-0 ${cat === c ? 'ativo' : ''}`} style={{ ['--cor' as string]: c === 'todas' ? '#ffd23f' : COR_CATEGORIA[c] }}>
            <span className="bola">{c === 'todas' ? <span className="text-3xl sm:text-4xl">⭐</span> : <img src={arquivo(`img/towers/${ROSTO[c]}.png`)} alt="" />}</span>
            <span className="texto-jogo-fino mt-1 text-[12px] sm:text-base">{c === 'todas' ? 'Todos' : NOME_CATEGORIA[c]}</span>
          </button>
        ))}
      </div>
      <button type="button" className="seta-jogo direita shrink-0 scale-75 sm:scale-100" onClick={() => ir(1)} aria-label="Próxima categoria"><span /></button>
    </div>
  );
}
const tirarAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Macacos() {
  const { dif } = useDificuldade();
  const pequena = useTelaPequena();
  const [aba, setAba] = useState<'macacos' | 'galeria' | 'herois'>('macacos');
  const [cat, setCatBruto] = useState<Categoria | 'todas'>('todas');
  const [ladoCat, setLadoCat] = useState<'dir' | 'esq'>('dir');
  const setCat = (c: Categoria | 'todas', lado: 'dir' | 'esq' = 'dir') => { setLadoCat(lado); setCatBruto(c); };
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<Macaco | null>(null);
  const [heroi, setHeroi] = useState<Heroi | null>(null);
  const [sheriff, setSheriff] = useState(false);

  const q = tirarAcento(busca);
  const lista = useMemo(
    () =>
      MACACOS.filter((m) => (cat === 'todas' || m.categoria === cat) &&
        (!q || tirarAcento(m.nome.pt + ' ' + m.nome.en + ' ' + m.caminhos.flatMap((c) => c.upgrades.map((u) => u.nome.pt + ' ' + u.nome.en)).join(' ')).includes(q))),
    [cat, q],
  );
  const herois = useMemo(() => HEROIS.filter((h) => !q || tirarAcento(h.nome.pt + ' ' + h.estilo).includes(q)), [q]);
  const mostraSheriff = !q || tirarAcento('sheriff xerife fronteira frontier').includes(q);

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
          <EscolherCategoria cat={cat} setCat={setCat} />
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
          <EscolherCategoria cat={cat} setCat={setCat} />
          <div className="painel p-2.5 sm:p-4">
            <div key={cat} className={`grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 sm:grid-cols-5 sm:gap-3 md:grid-cols-6 lg:grid-cols-7 ${ladoCat === 'dir' ? 'anima-cards-dir' : 'anima-cards-esq'}`}>
              {lista.map((m, i) => (
                <CardTorre
                  key={m.id}
                  id={m.id}
                  categoria={m.categoria}
                  nome={m.nome.pt}
                  titulo={`${m.nome.pt} (${m.nome.en})`}
                  i={i}
                  onClick={() => setAberto(m)}
                  tamanho={pequena ? 62 : 84}
                  className="min-h-[9.5rem] sm:min-h-[12rem]"
                  rodape={<span key={dif} className="texto-dinheiro anima-numero text-[15px] sm:text-lg">{fmtDinheiro(m.preco[dif])}</span>}
                  canto={m.verificar ? <span className="absolute right-1 top-1 text-xs" title="Tem item pra conferir">⚠</span> : undefined}
                />
              ))}
            </div>
            {lista.length === 0 && <p className="texto-jogo-fino p-6 text-center text-xl">Nenhum macaco encontrado.</p>}
          </div>
        </>
      )}

      {aba === 'herois' && (
        <div className="painel p-2.5 sm:p-4">
          <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
            {herois.map((h, i) => (
              <CardTorre
                key={h.id}
                id={h.id}
                tipo="heroes"
                nome={h.nome.pt}
                i={i}
                tamanho={pequena ? 72 : 92}
                onClick={() => setHeroi(h)}
                rodape={<>
                  <span key={dif} className="texto-dinheiro anima-numero block text-base sm:text-lg">{fmtDinheiro(h.preco[dif])}</span>
                  <span className="line-clamp-2 block px-1 text-center text-[11px] font-bold leading-tight text-white [text-shadow:0_1px_0_#000]">{h.estilo}</span>
                </>}
                canto={<span className="absolute right-1 top-1"><Selo item={h} /></span>}
              />
            ))}
            {mostraSheriff && (
              <CardTorre
                id="sheriff"
                tipo="heroes"
                nome="Sheriff"
                i={herois.length}
                tamanho={pequena ? 72 : 92}
                onClick={() => setSheriff(true)}
                rodape={<span className="line-clamp-2 block px-1 text-center text-[11px] font-bold leading-tight text-white [text-shadow:0_1px_0_#000]">Só no modo Fronteira · melhora com equipamentos</span>}
              />
            )}
          </div>
        </div>
      )}

      {sheriff && <DetalheSheriff aoFechar={() => setSheriff(false)} />}
      {aberto && <DetalheMacaco macaco={aberto} aoFechar={() => setAberto(null)} />}
      {heroi && <DetalheHeroi heroi={heroi} aoFechar={() => setHeroi(null)} />}
    </section>
  );
}
