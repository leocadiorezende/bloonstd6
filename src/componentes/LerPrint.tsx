// "📸 Montar pelo print": o dono escolhe os prints da tela "Regras do Desafio", a IA lê e preenche tudo. Ele confere antes de gerar.
import { useRef, useState } from 'react';
import type { Desafio } from '../logica/simulador';
import { aplicarLeitura, lerPrints, prepararImagem, type ImagemPrint } from '../logica/lerPrint';
import { chaveSalva } from '../logica/ia';
import { Caixa } from './RegrasDesafio';

export default function LerPrint({ d, setD }: { d: Desafio; setD: (f: (x: Desafio) => Desafio) => void }) {
  const [imgs, setImgs] = useState<ImagemPrint[]>([]);
  const [dica, setDica] = useState('');
  const [lendo, setLendo] = useState(false);
  const [res, setRes] = useState<{ mudou: string[]; duvidas: string[]; antes: Desafio } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const temChave = !!chaveSalva();

  const escolher = async (files: FileList | null) => {
    if (!files) return;
    setErro(null);
    try {
      const novas = await Promise.all([...files].filter((f) => f.type.startsWith('image/')).slice(0, 12).map(prepararImagem));
      setImgs((a) => [...a, ...novas].slice(0, 12));
    } catch (e) { setErro((e as Error).message); }
  };
  const ler = async () => {
    setLendo(true); setErro(null); setRes(null);
    const r = await lerPrints(imgs, dica);
    setLendo(false);
    if (r.erro || !r.leitura) { setErro(r.erro ?? 'Não deu pra ler.'); return; }
    const antes = d;
    const { d: novo, mudou } = aplicarLeitura(d, r.leitura);
    setD(() => novo);
    setRes({ mudou, duvidas: r.leitura.duvidas ?? [], antes });
  };

  return (
    <Caixa titulo="📸 Montar pelo print" extra={imgs.length > 0 && <button type="button" className="botao-jogo botao-cinza !px-2 !py-1 text-xs" onClick={() => { setImgs([]); setRes(null); setErro(null); }}>Limpar</button>}>
      <p className="text-sm font-semibold">Tire print da tela "Regras do Desafio" (pode ser mais de um, se a lista de macacos não couber) e mande aqui. A IA lê e preenche tudo; depois confira e aperte Gerar.</p>
      {!temChave && <p className="mt-1 text-xs font-extrabold text-amber-800">Precisa da chave da IA: vá em Perguntas → Configurar IA e cole a chave (fica só neste navegador).</p>}
      <input ref={entrada} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { escolher(e.target.files); e.target.value = ''; }} aria-label="Escolher prints" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="botao-jogo botao-azul text-sm" onClick={() => entrada.current?.click()}>🖼️ Escolher prints</button>
        {imgs.map((i, k) => (
          <span key={k} className="anima-pop relative">
            <img src={`data:${i.tipo};base64,${i.base64}`} alt={i.nome} className="h-14 w-20 rounded-lg border-2 border-black object-cover" />
            <button type="button" className="absolute -right-2 -top-2 h-5 w-5 rounded-full border-2 border-black bg-red-500 text-[10px] font-black text-white" aria-label={`Tirar ${i.nome}`} onClick={() => setImgs((a) => a.filter((_, j) => j !== k))}>✕</button>
          </span>
        ))}
      </div>
      {imgs.length > 0 && <>
        <input value={dica} onChange={(e) => setDica(e.target.value)} placeholder='Aviso pra IA (opcional), ex.: "é Território Contestado, mapa Toras"' className="mt-2 w-full rounded-lg border-2 px-2 py-1 text-sm font-bold" />
        <button type="button" disabled={lendo || !temChave} onClick={ler} className="botao-jogo botao-verde mt-2 w-full text-lg sm:w-auto">{lendo ? <><span className="anima-girar">🔍</span> Lendo os prints...</> : `🤖 Ler ${imgs.length} print${imgs.length > 1 ? 's' : ''} com a IA`}</button>
      </>}
      {erro && <p role="alert" className="anima-tremer mt-2 rounded-xl border-2 border-red-800 bg-red-100 px-3 py-1.5 text-sm font-extrabold text-red-800">🚫 {erro}</p>}
      {res && (
        <div className="balao-dica anima-pop mt-3 p-3 text-sm">
          <p className="font-black">✅ Preenchi assim (confira com o jogo):</p>
          <ul className="mt-1 list-disc pl-5 font-semibold">{res.mudou.map((m) => <li key={m}>{m}</li>)}</ul>
          {res.duvidas.length > 0 && <><p className="mt-2 font-black">❓ A IA ficou em dúvida:</p><ul className="list-disc pl-5 font-semibold">{res.duvidas.map((m) => <li key={m}>{m}</li>)}</ul></>}
          <button type="button" className="botao-jogo botao-cinza mt-2 !py-1 text-xs" onClick={() => { setD(() => res.antes); setRes(null); }}>↩ Desfazer</button>
        </div>
      )}
    </Caixa>
  );
}
