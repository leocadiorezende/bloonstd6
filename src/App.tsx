import { useState } from 'react';
import type { Dificuldade } from './tipos';
import { DIFICULDADES, DificuldadeCtx, ImagensCtx, useImagens } from './componentes/ui';
import { VERSOES } from './dados';
import Macacos from './paginas/Macacos';
import Baloes from './paginas/Baloes';

type Aba = 'macacos' | 'baloes' | 'mapas' | 'desafio' | 'perguntas';
const ABAS: { id: Aba; nome: string; emoji: string; cor: string }[] = [
  { id: 'macacos', nome: 'Macacos', emoji: '🐵', cor: 'botao-azul' },
  { id: 'baloes', nome: 'Balões', emoji: '🎈', cor: 'botao-vermelho' },
  { id: 'mapas', nome: 'Mapas', emoji: '🗺️', cor: 'botao-verde' },
  { id: 'desafio', nome: 'Desafio do Dia', emoji: '📅', cor: 'botao-amarelo' },
  { id: 'perguntas', nome: 'Perguntas', emoji: '❓', cor: 'botao-cinza' },
];

function EmBreve({ etapa, texto }: { etapa: number; texto: string }) {
  return (
    <div className="painel anima-pop mx-auto mt-10 max-w-xl p-8 text-center">
      <div className="anima-quicar text-6xl">🚧</div>
      <p className="texto-jogo mt-3 text-3xl">Em construção</p>
      <p className="mt-2 font-semibold">{texto} Fica pronto na etapa {etapa}.</p>
    </div>
  );
}

export default function App() {
  const [aba, setAba] = useState<Aba>('macacos');
  const [dif, setDif] = useState<Dificuldade>('medium');
  const imagens = useImagens();

  return (
    <ImagensCtx.Provider value={imagens}>
      <DificuldadeCtx.Provider value={{ dif, setDif }}>
        <div className="mx-auto max-w-7xl px-3 pb-16 sm:px-6">
          <header className="painel-madeira sticky top-2 z-40 mt-2 flex flex-wrap items-center gap-3 px-4 py-3">
            <h1 className="texto-jogo flex items-center gap-2 text-3xl sm:text-4xl">
              <span className="anima-balancar inline-block">🎈</span> Meu BTD6
            </h1>
            <nav className="flex flex-wrap gap-2">
              {ABAS.map((a) => (
                <button key={a.id} type="button" onClick={() => setAba(a.id)} className={`botao-jogo ${a.cor} text-sm sm:text-base ${aba === a.id ? 'apertado ring-4 ring-yellow-300' : ''}`}>
                  {a.emoji} {a.nome}
                </button>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-1 rounded-xl bg-black/25 p-1">
              {DIFICULDADES.map((d) => (
                <button key={d.id} type="button" onClick={() => setDif(d.id)} className={`botao-jogo ${d.cor} !px-2 !py-1 text-xs ${dif === d.id ? 'apertado ring-4 ring-yellow-300' : 'opacity-80'}`} title="Os preços do site mudam pra essa dificuldade">
                  {d.nome}
                </button>
              ))}
            </div>
          </header>

          <main key={aba} className="mt-5">
            {aba === 'macacos' && <Macacos />}
            {aba === 'baloes' && <Baloes />}
            {aba === 'mapas' && <EmBreve etapa={3} texto="Todos os mapas com dificuldade, esquema do caminho e grade de coordenadas." />}
            {aba === 'desafio' && <EmBreve etapa={4} texto="Formulário do desafio do dia, motor de estratégias e simulador rodada a rodada." />}
            {aba === 'perguntas' && <EmBreve etapa={5} texto="Perguntas respondidas pelos dados do site e, se precisar, pela IA." />}
          </main>

          <footer className="texto-jogo-fino mt-10 text-center text-sm">
            Dados do jogo versão {VERSOES.towers} · Fontes: docs/regras-base.md e Bloons Wiki · Site pessoal, não oficial
          </footer>
        </div>
      </DificuldadeCtx.Provider>
    </ImagensCtx.Provider>
  );
}
