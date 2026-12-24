// Testes do fallback da Ninja Kiwi, com a API falsa (não usa internet).
// Roda com: npx rolldown scripts/testar-eventos.ts --file .wiki-cache/testar-eventos.mjs --format esm --platform node && node .wiki-cache/testar-eventos.mjs
import { API_NK, buscarEventos, type EventosNK, type JogoNK } from '../src/logica/ninjaKiwi';

let testes = 0, falhas = 0;
const ok = (cond: boolean, texto: string) => {
  testes++;
  if (!cond) falhas++;
  console.log(`${cond ? '✅' : '❌'} ${texto}`);
};

const storage = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    limpar: () => m.clear(),
  };
};
const local = storage(), sessao = storage();
Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true });
Object.defineProperty(globalThis, 'sessionStorage', { value: sessao, configurable: true });

const agora = Date.now();
const URL_STD = 'https://teste.local/std';
const URL_ADV = 'https://teste.local/adv';
const jogoFalso = { name: 'jogo de teste' } as unknown as JogoNK;
const resposta = (body: unknown, success = true) => ({ ok: true, status: 200, json: async () => ({ success, error: success ? null : 'falha de teste', body }) });
let falhar: 'std' | 'adv' | null = null;
let falharLista = false;

globalThis.fetch = (async (entrada: unknown) => {
  const u = String(entrada);
  if (u === `${API_NK}/challenges/filter/daily`) {
    if (falharLista) return resposta(null, false);
    return resposta([
      { name: 'Standard: Teste', id: 'std', createdAt: agora, metadata: URL_STD },
      { name: 'Advanced: Teste', id: 'adv', createdAt: agora, metadata: URL_ADV },
    ]);
  }
  if (u === `${API_NK}/bosses` || u === `${API_NK}/odyssey` || u === `${API_NK}/races` || u === `${API_NK}/ct`) return resposta([]);
  if (u === URL_STD) return falhar === 'std' ? resposta(null, false) : resposta(jogoFalso);
  if (u === URL_ADV) return falhar === 'adv' ? resposta(null, false) : resposta(jogoFalso);
  return resposta(null, false);
}) as typeof fetch;

const copiaBoa: EventosNK = {
  buscado: agora - 60_000,
  diarios: [
    { tipo: 'Standard', nome: 'Standard: cópia', id: 'std', criado: agora - 60_000, ate: agora + 3_600_000, jogo: jogoFalso },
    { tipo: 'Advanced', nome: 'Advanced: cópia', id: 'adv', criado: agora - 60_000, ate: agora + 3_600_000, jogo: jogoFalso },
  ],
  chefes: [], odisseias: [], corridas: [], territorios: [], falhas: [],
};

// 1) a lista vem, mas um detalhe falha: usa a cópia boa e não sobrescreve ela
local.setItem('btd6:nk-ultima-boa', JSON.stringify(copiaBoa));
const boaAntes = local.getItem('btd6:nk-ultima-boa');
falhar = 'std';
const ev1 = await buscarEventos(true);
ok(ev1.daCopia?.partes.includes('desafios diários') === true, 'detalhe que falhou usa a cópia boa');
ok(ev1.diarios.length === 2 && ev1.diarios.every((x) => !!x.jogo), 'a parte incompleta é substituída por eventos com regras');
ok(!ev1.falhas.includes('desafios diários'), 'parte recuperada não fica como falha');
ok(local.getItem('btd6:nk-ultima-boa') === boaAntes, 'resposta incompleta não sobrescreve a cópia boa');

// 2) sem cópia boa: a falha fica registrada e nada é guardado como completo
local.removeItem('btd6:nk-ultima-boa');
sessao.limpar();
falhar = 'adv';
const ev2 = await buscarEventos(true);
ok(ev2.falhas.includes('desafios diários'), 'sem cópia, falha de detalhe fica registrada');
ok(ev2.diarios.some((x) => !x.jogo), 'não inventa regras quando o detalhe não vem');
ok(local.getItem('btd6:nk-ultima-boa') === null, 'não guarda cópia boa incompleta');

// 3) tudo certo: guarda a cópia completa
falhar = null;
const ev3 = await buscarEventos(true);
ok(ev3.falhas.length === 0, 'resposta completa não tem falhas');
const guardada = JSON.parse(local.getItem('btd6:nk-ultima-boa') || 'null') as EventosNK | null;
ok(!!guardada && guardada.diarios.length === 2 && guardada.diarios.every((x) => !!x.jogo), 'resposta completa vira cópia boa com todos os detalhes');

// 4) a lista inteira cai: o comportamento antigo continua valendo
falharLista = true;
const ev4 = await buscarEventos(true);
ok(ev4.daCopia?.partes.includes('desafios diários') === true, 'lista que cai também usa a cópia boa');
ok(ev4.diarios.every((x) => !!x.jogo), 'fallback da lista traz eventos com regras');

console.log(`\n${testes} verificações: ${testes - falhas} ✅, ${falhas} ❌`);
process.exitCode = falhas ? 1 : 0;