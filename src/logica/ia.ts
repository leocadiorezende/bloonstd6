// De onde vem a IA:
// 1) rodando no seu computador com a chave no .env -> o servidor local pergunta (a chave não sai de lá);
// 2) no link online (ou sem .env) -> a chave que você colou em "Configurar IA", salva só neste navegador.
// Sem nenhuma das duas: só a busca local.
import { MODELOS_IA, MODELO_PADRAO, chamarAPI } from '../../server/ia.js';
import { arquivo } from '../componentes/ui';

export { MODELOS_IA, MODELO_PADRAO };
const CHAVE_LS = 'btd6:ia-chave';
const MODELO_LS = 'btd6:ia-modelo';

export type FonteIA = 'servidor' | 'navegador' | null;
export interface RespostaIA { texto?: string; erro?: string; cortada?: boolean }

export const chaveSalva = () => localStorage.getItem(CHAVE_LS) || '';
export const modeloSalvo = () => localStorage.getItem(MODELO_LS) || MODELO_PADRAO;
export function salvarConfig(chave: string, modelo: string) {
  if (chave) localStorage.setItem(CHAVE_LS, chave.trim()); else localStorage.removeItem(CHAVE_LS);
  localStorage.setItem(MODELO_LS, modelo);
}
export const apagarChave = () => localStorage.removeItem(CHAVE_LS);

/** O servidor local tem chave? (no link online não tem servidor: devolve false) */
export async function servidorTemIA(): Promise<boolean> {
  if (import.meta.env.BASE_URL !== '/') return false; // versão do link (GitHub Pages): não tem servidor
  try {
    const r = await fetch(arquivo('api/status'));
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return false;
    return Boolean((await r.json()).ia_configurada);
  } catch {
    return false;
  }
}

export async function fonteIA(): Promise<FonteIA> {
  if (await servidorTemIA()) return 'servidor';
  return chaveSalva() ? 'navegador' : null;
}

export async function perguntarIA(fonte: FonteIA, pergunta: string, contexto: string, chave = chaveSalva(), modelo = modeloSalvo()): Promise<RespostaIA> {
  if (fonte === 'servidor') {
    try {
      const r = await fetch(arquivo('api/perguntar'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pergunta, contexto, modelo }) });
      return (await r.json()) as RespostaIA;
    } catch {
      return { erro: 'O servidor local não respondeu. Ele ainda está aberto?' };
    }
  }
  if (fonte === 'navegador' && chave) return chamarAPI({ chave, pergunta, contexto, modelo, doNavegador: true });
  return { erro: 'A IA não está configurada.' };
}
