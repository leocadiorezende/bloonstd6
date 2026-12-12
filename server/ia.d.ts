// Tipos do server/ia.js (usado também pelo site no navegador).
export const MODELOS_IA: { id: string; nome: string }[];
export const MODELO_PADRAO: string;
export const URL_API: string;
export const LIMITE_PERGUNTA: number;
export const LIMITE_CONTEXTO: number;
export function montarPedido(pergunta: string, contexto: string, modelo?: string): unknown;
export function lerResposta(r: Response): Promise<{ texto?: string; erro?: string; cortada?: boolean }>;
export function chamarAPI(o: { chave: string; pergunta: string; contexto: string; modelo?: string; doNavegador?: boolean }): Promise<{ texto?: string; erro?: string; cortada?: boolean }>;
