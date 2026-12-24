// Tela PERGUNTAS: primeiro a busca nos dados do site; se não achar resposta boa, pergunta pra IA.
import { useEffect, useState, type ReactNode } from 'react';
import { Botao, Modal, Titulo, useDificuldade } from '../componentes/ui';
import { buscarLocal, type Bloco, type RespostaLocal } from '../logica/perguntas';
import { MODELOS_IA, apagarChave, chaveSalva, fonteIA, modeloSalvo, perguntarIA, salvarConfig, servidorTemIA, type FonteIA, type RespostaIA } from '../logica/ia';

const CONFIANCA_BOA = 0.7;
const EXEMPLOS = [
  'qual macaco detecta camuflado e a partir de qual tier?',
  'como mato um DDT?',
  'quanto custa o super macaco 0-2-4?',
  'o que faz o Juggernaut?',
  'rodada 63',
  'quem estoura chumbo?',
  'qual o melhor herói pra CHIMPS?',
];

interface Item { id: number; pergunta: string; local: RespostaLocal; ia: RespostaIA | null; carregandoIA: boolean }

export default function Perguntas() {
  const { dif } = useDificuldade();
  const [texto, setTexto] = useState('');
  const [itens, setItens] = useState<Item[]>([]);
  const [fonte, setFonte] = useState<FonteIA | 'carregando'>('carregando');
  const [config, setConfig] = useState(false);
  const atualizarFonte = () => { fonteIA().then(setFonte); };
  useEffect(atualizarFonte, []);

  const mudarItem = (id: number, p: Partial<Item>) => setItens((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const chamarIA = async (item: Item) => {
    if (fonte === 'carregando' || !fonte) return;
    mudarItem(item.id, { carregandoIA: true });
    const ia = await perguntarIA(fonte, item.pergunta, item.local.contextoIA);
    mudarItem(item.id, { ia, carregandoIA: false });
  };

  const perguntar = (q: string) => {
    const pergunta = q.trim();
    if (!pergunta) return;
    const local = buscarLocal(pergunta, dif);
    const item: Item = { id: Date.now() + Math.random(), pergunta, local, ia: null, carregandoIA: false };
    setItens((xs) => [item, ...xs]);
    setTexto('');
    // resposta fraca nos dados: pergunta pra IA sozinho (se tiver IA)
    if (local.confianca < CONFIANCA_BOA && fonte && fonte !== 'carregando') setTimeout(() => chamarIA(item), 0);
  };

  return (
    <div>
      <Titulo className="mb-3">❓ Perguntas</Titulo>
      <div className="painel anima-pop mb-4 p-3 sm:p-4">
        <form onSubmit={(e) => { e.preventDefault(); perguntar(texto); }} className="flex flex-col gap-2 sm:flex-row">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} placeholder='Ex.: "como mato um DDT?"' aria-label="Sua pergunta" enterKeyHint="send"
            className="min-w-0 flex-1 rounded-xl border-4 border-black bg-white px-3 py-2 text-lg font-bold outline-none transition-shadow focus:ring-4 focus:ring-yellow-300" />
          <button type="submit" className="botao-jogo botao-verde px-6 py-2 text-xl">Perguntar</button>
        </form>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXEMPLOS.map((e) => (
            <button key={e} type="button" onClick={() => perguntar(e)} className="rounded-full border-2 border-black/60 bg-white/70 px-2 py-0.5 text-xs font-extrabold transition-transform hover:scale-105 active:scale-95">{e}</button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-extrabold">
          <span>Primeiro o site procura nos dados dele. Se não achar uma resposta boa, pergunta pra IA.</span>
          <span className="sm:ml-auto">{fonte === 'carregando' ? '…' : fonte === 'servidor' ? '🤖 IA ligada (chave no seu computador)' : fonte === 'navegador' ? '🤖 IA ligada (chave salva neste navegador)' : '🤖 IA desligada: só a busca nos dados'}</span>
          <Botao cor="botao-amarelo" className="!px-3 !py-1 text-sm" onClick={() => setConfig(true)}>⚙ Configurar IA</Botao>
        </div>
      </div>

      {itens.map((it) => (
        <div key={it.id} className="painel anima-pop mb-4 p-3 sm:p-4">
          <div className="texto-jogo quebra mb-2 text-xl sm:text-2xl">“{it.pergunta}”</div>
          {it.local.blocos.length > 0 ? (
            <div className="mb-2">
              <div className="mb-1 text-sm font-black text-green-800">📚 Resposta dos dados do site (sem IA){it.local.entendi.length ? ` · entendi: ${it.local.entendi.join(', ')}` : ''}</div>
              {it.local.blocos.map((b, k) => <BlocoResposta key={k} b={b} />)}
            </div>
          ) : (
            <p className="mb-2 font-extrabold">📚 Não achei isso nos dados do site.</p>
          )}
          {it.ia && <RespostaDaIA r={it.ia} />}
          {it.carregandoIA && <p className="mt-2 font-black"><span className="anima-girar">🤖</span> Perguntando pra IA...</p>}
          {!it.ia && !it.carregandoIA && (
            fonte && fonte !== 'carregando'
              ? <Botao cor="botao-azul" className="mt-2 text-sm" onClick={() => chamarIA(it)}>🤖 {it.local.confianca < CONFIANCA_BOA ? 'Perguntar pra IA' : 'Perguntar também pra IA'}</Botao>
              : it.local.confianca < CONFIANCA_BOA && <p className="mt-2 text-sm font-bold text-amber-800">Pra uma resposta melhor, ligue a IA em <b>⚙ Configurar IA</b>.</p>
          )}
        </div>
      ))}

      <ConfigurarIA aberto={config} aoFechar={() => { setConfig(false); atualizarFonte(); }} />
    </div>
  );
}

function BlocoResposta({ b }: { b: Bloco }) {
  return (
    <div className="anima-subir mb-3 rounded-xl border-2 border-black/30 bg-white/60 p-2 sm:p-3">
      <div className="mb-1 text-lg font-black">{b.titulo}</div>
      {b.paragrafos.map((p, i) => <p key={i} className="text-sm font-semibold">{p}</p>)}
      {b.tabela && (
        <div className="rolagem mt-2 max-h-96 overflow-auto rounded-lg border-2 border-black/30">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[var(--color-madeira)] text-white"><tr>{b.tabela.cabecalho.map((c) => <th key={c} className="p-1">{c}</th>)}</tr></thead>
            <tbody>{b.tabela.linhas.map((l, i) => <tr key={i} className="border-b border-black/10 odd:bg-white/70">{l.map((c, k) => <td key={k} className="p-1 font-bold">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      <p className="mt-1 text-[11px] font-bold text-black/50">Fonte: {b.fontes.join(' · ')}</p>
    </div>
  );
}

/* texto da IA com **negrito**, listas e títulos simples (sem HTML) */
function negrito(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p));
}
function TextoIA({ texto }: { texto: string }) {
  const out: ReactNode[] = [];
  let lista: ReactNode[] = [];
  const fechar = () => { if (lista.length) { out.push(<ul key={out.length} className="my-1 list-disc pl-5">{lista}</ul>); lista = []; } };
  for (const linha of texto.split('\n')) {
    const l = linha.trim();
    if (!l) { fechar(); continue; }
    const item = l.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (item) { lista.push(<li key={lista.length}>{negrito(item[1])}</li>); continue; }
    fechar();
    const tit = l.match(/^#{1,4}\s+(.*)$/);
    out.push(tit ? <p key={out.length} className="mt-2 font-black">{negrito(tit[1])}</p> : <p key={out.length} className="my-1">{negrito(l)}</p>);
  }
  fechar();
  return <div className="text-sm font-semibold">{out}</div>;
}
function RespostaDaIA({ r }: { r: RespostaIA }) {
  if (r.erro) return <p className="mt-2 rounded-xl border-2 border-red-700 bg-red-100 p-2 font-extrabold text-red-800">🤖 {r.erro}</p>;
  return (
    <div className="mt-2 rounded-xl border-2 border-sky-700 bg-sky-50 p-3">
      <div className="mb-1 text-sm font-black text-sky-800">🤖 Resposta da IA (usou os dados do site como base; confira números importantes)</div>
      <TextoIA texto={r.texto || ''} />
      {r.cortada && <p className="mt-1 text-xs font-bold text-amber-800">A resposta ficou comprida e foi cortada no fim.</p>}
    </div>
  );
}

/* ---------- Configurar IA ---------- */
function ConfigurarIA({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const [chave, setChave] = useState('');
  const [modelo, setModelo] = useState(modeloSalvo());
  const [temSalva, setTemSalva] = useState(false);
  const [servidor, setServidor] = useState(false);
  const [teste, setTeste] = useState<string | null>(null);
  useEffect(() => {
    if (!aberto) return;
    setTemSalva(!!chaveSalva()); setChave(''); setTeste(null); setModelo(modeloSalvo());
    servidorTemIA().then(setServidor);
  }, [aberto]);

  const salvar = () => { salvarConfig(chave || chaveSalva(), modelo); setTemSalva(!!(chave || chaveSalva())); setChave(''); setTeste('✅ Salvo neste navegador.'); };
  const testar = async () => {
    const c = chave.trim() || chaveSalva();
    if (!c && !servidor) { setTeste('Cole a chave primeiro.'); return; }
    setTeste('⏳ Testando...');
    const r = await perguntarIA(servidor && !chave.trim() ? 'servidor' : 'navegador', 'Responda só: funcionando', '(teste)', c, modelo);
    setTeste(r.erro ? '❌ ' + r.erro : '✅ A IA respondeu: ' + (r.texto || '').slice(0, 80));
  };

  return (
    <Modal aberto={aberto} aoFechar={aoFechar}>
      <h2 className="texto-jogo mb-3 text-3xl">⚙ Configurar IA</h2>
      {servidor && <p className="mb-3 rounded-xl border-2 border-green-700 bg-green-100 p-2 font-extrabold">✅ O site está rodando no seu computador e já tem a chave no arquivo .env. Não precisa colar nada aqui.</p>}
      <ol className="mb-3 list-decimal space-y-1 pl-6 font-semibold">
        <li>Entre em <a className="font-black text-sky-800 underline" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">console.anthropic.com → API Keys</a> (precisa de conta e crédito; cada pergunta custa uma fração de centavo de dólar).</li>
        <li>Clique em <b>Create Key</b>, dê um nome (ex.: "site btd6") e copie a chave (começa com <code>sk-ant-</code>).</li>
        <li>Cole aqui embaixo, escolha o modelo e clique em <b>Salvar</b>. Depois clique em <b>Testar</b>.</li>
      </ol>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-extrabold">Chave da API {temSalva && <span className="text-green-800">(já tem uma salva; deixe vazio pra manter)</span>}
          <input type="password" value={chave} onChange={(e) => setChave(e.target.value)} placeholder={temSalva ? '•••••••• (salva)' : 'sk-ant-...'} autoComplete="off" className="rounded-lg border-2 border-black bg-white px-2 py-1 font-bold" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-extrabold">Modelo
          <select value={modelo} onChange={(e) => setModelo(e.target.value)} className="rounded-lg border-2 border-black bg-white px-2 py-1 font-bold">
            {MODELOS_IA.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Botao cor="botao-verde" onClick={salvar}>💾 Salvar</Botao>
        <Botao cor="botao-azul" onClick={testar}>🧪 Testar</Botao>
        {temSalva && <Botao cor="botao-vermelho" onClick={() => { apagarChave(); setTemSalva(false); setTeste('Chave apagada deste navegador.'); }}>🗑 Apagar chave</Botao>}
      </div>
      {teste && <p className="mt-2 font-extrabold">{teste}</p>}
      <div className="mt-4 rounded-xl border-2 border-black/30 bg-white/60 p-3 text-sm font-semibold">
        <p className="font-black">🔒 Onde a chave fica</p>
        <ul className="list-disc pl-5">
          <li>Só neste navegador, neste computador. Ela não vai pro GitHub nem pro código do site.</li>
          <li>A pergunta vai direto do seu navegador pra Anthropic. Quem abrir o link em outro computador não usa a sua chave.</li>
          <li>Não salve a chave em computador dos outros. Se achar que alguém viu a chave, apague ela no console da Anthropic e crie outra.</li>
        </ul>
      </div>
    </Modal>
  );
}
