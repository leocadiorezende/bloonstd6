import { useState } from 'react';
import AvisoNovidades from './componentes/AvisoNovidades';
import type { Dificuldade } from './tipos';
import { BaloesFundo, DIFICULDADES, DificuldadeCtx, ImagensCtx, arquivo, useImagens } from './componentes/ui';
import { VERSOES } from './dados';
import Macacos from './paginas/Macacos';
import Baloes from './paginas/Baloes';
import Mapas from './paginas/Mapas';
import Desafio from './paginas/Desafio';
import Perguntas from './paginas/Perguntas';

type Aba = 'macacos' | 'baloes' | 'mapas' | 'desafio' | 'perguntas';
// img = imagem dentro da bolinha (como os botões redondos do menu principal do jogo); sem imagem, usa o emoji
const ABAS: { id: Aba; nome: string; curto: string; emoji: string; cor: string; fundo: string; img?: string }[] = [
  { id: 'macacos', nome: 'Macacos', curto: 'Macacos', emoji: '🐵', cor: 'botao-azul', fundo: '#3aa0e8', img: 'img/towers/dart-monkey.png' },
  { id: 'baloes', nome: 'Balões', curto: 'Balões', emoji: '🎈', cor: 'botao-vermelho', fundo: '#ff8a7a', img: 'img/bloons/red.png' },
  { id: 'mapas', nome: 'Mapas', curto: 'Mapas', emoji: '🗺️', cor: 'botao-verde', fundo: '#6bd35a' },
  { id: 'desafio', nome: 'Desafio do Dia', curto: 'Desafio', emoji: '📅', cor: 'botao-amarelo', fundo: '#ffc928' },
  { id: 'perguntas', nome: 'Perguntas', curto: 'Perguntas', emoji: '❓', cor: 'botao-roxo', fundo: '#b57cf0', img: 'img/towers/wizard-monkey.png' },
];
const LOGO = ['M', 'e', 'u'];
const LOGO2 = ['B', 'T', 'D', '6'];
const posicao = (a: Aba) => ABAS.findIndex((x) => x.id === a);

export default function App() {
  const [aba, setAba] = useState<Aba>('macacos');
  // abas já abertas ficam guardadas (escondidas): voltar nelas é na hora, sem montar tudo de novo
  const [abertas, setAbertas] = useState<Set<Aba>>(() => new Set(['macacos']));
  const [lado, setLado] = useState<'direita' | 'esquerda'>('direita');
  const [dif, setDif] = useState<Dificuldade>('medium');
  const imagens = useImagens();

  // troca de aba: a tela nova desliza do lado da aba escolhida e começa do topo
  const irPara = (a: Aba) => {
    if (a === aba) return;
    setLado(posicao(a) > posicao(aba) ? 'direita' : 'esquerda');
    setAba(a);
    setAbertas((x) => (x.has(a) ? x : new Set([...x, a])));
    window.scrollTo(0, 0);
  };

  return (
    <ImagensCtx.Provider value={imagens}>
      <DificuldadeCtx.Provider value={{ dif, setDif }}>
        <BaloesFundo />
        <div className="mx-auto max-w-7xl px-2 pb-28 sm:px-6 md:pb-16">
          <header className="barra-topo anima-pop z-40 mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-5 sm:py-2.5 md:sticky md:top-2">
            <h1 className="texto-jogo flex items-end gap-2 text-3xl leading-none sm:text-[2.6rem]" aria-label="Meu BTD6">
              <span className="anima-balancar inline-block text-4xl sm:text-5xl" aria-hidden>🎈</span>
              <span aria-hidden>
                {LOGO.map((l, i) => <span key={i} className="logo-letra logo-meu" style={{ animationDelay: `${i * 70}ms` }}>{l}</span>)}{' '}
                {LOGO2.map((l, i) => <span key={i} className="logo-letra logo-btd6 text-[1.15em]" style={{ animationDelay: `${(i + 3) * 70}ms` }}>{l}</span>)}
              </span>
            </h1>
            {/* abas em cima: computador e tablet deitado (botões redondos do menu do jogo) */}
            <nav className="hidden flex-wrap gap-4 pb-1 md:flex lg:gap-6" aria-label="Abas">
              {ABAS.map((a) => (
                <button key={a.id} type="button" onClick={() => irPara(a.id)} aria-current={aba === a.id ? 'page' : undefined} className={`botao-menu ${aba === a.id ? 'ativo' : ''}`} style={{ ['--cor' as string]: a.fundo }}>
                  <span className="bola">{a.img ? <img src={arquivo(a.img)} alt="" /> : <span>{a.emoji}</span>}</span>
                  <span className="texto-jogo-fino mt-1.5 text-sm lg:text-[15px]">{a.nome}</span>
                </button>
              ))}
            </nav>
            <div className="flex w-full items-center justify-between gap-1 rounded-xl bg-black/25 p-1 min-[480px]:ml-auto min-[480px]:w-auto" role="group" aria-label="Dificuldade dos preços">
              {DIFICULDADES.map((d) => (
                <button key={d.id} type="button" onClick={() => setDif(d.id)} aria-pressed={dif === d.id} className={`botao-jogo ${d.cor} flex-auto !px-2 !py-1 text-xs min-[480px]:flex-none ${dif === d.id ? 'apertado ring-4 ring-yellow-300' : 'opacity-80'}`} title="Os preços do site mudam pra essa dificuldade">
                  {d.nome}
                </button>
              ))}
            </div>
          </header>
          <AvisoNovidades abrir={() => irPara('desafio')} />

          <main className="mt-4 sm:mt-5">
            {/* a tela escondida (display: none) volta com a animação de deslizar, porque o navegador reinicia a animação */}
            {ABAS.filter((a) => abertas.has(a.id)).map((a) => (
              <div key={a.id} hidden={aba !== a.id} className={aba === a.id ? (lado === 'direita' ? 'anima-direita' : 'anima-esquerda') : undefined}>
                {a.id === 'macacos' && <Macacos />}
                {a.id === 'baloes' && <Baloes />}
                {a.id === 'mapas' && <Mapas />}
                {a.id === 'desafio' && <Desafio />}
                {a.id === 'perguntas' && <Perguntas />}
              </div>
            ))}
          </main>

          <footer className="texto-jogo-fino mt-10 text-center text-sm">
            Dados do jogo versão {VERSOES.towers} · Fontes: docs/regras-base.md e Bloons Wiki · Site pessoal, não oficial
          </footer>
        </div>

        {/* abas embaixo: celular (fica sempre à mão do dedão, como num app) */}
        <nav className="barra-abas fixed inset-x-0 bottom-0 z-40 md:hidden" aria-label="Abas">
          <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-2 pb-1.5">
            {ABAS.map((a) => (
              <button key={a.id} type="button" onClick={() => irPara(a.id)} aria-current={aba === a.id ? 'page' : undefined} className={`aba-baixo flex flex-col items-center gap-1 ${aba === a.id ? 'ativa' : ''}`}>
                <span className={`bolha botao-jogo ${a.cor} flex h-10 w-10 items-center justify-center overflow-hidden !p-0 text-xl`}>{a.img ? <img src={arquivo(a.img)} alt="" className="h-9 w-9 object-contain" /> : a.emoji}</span>
                <span className="texto-jogo-fino text-[11px] leading-none">{a.curto}</span>
              </button>
            ))}
          </div>
        </nav>
      </DificuldadeCtx.Provider>
    </ImagensCtx.Provider>
  );
}
