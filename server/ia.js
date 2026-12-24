// Pedido pra IA (API da Anthropic). Usado pelo servidor local (chave no .env)
// e pelo navegador no link online (chave salva só no navegador do dono).
// Não guarda nem registra a chave em lugar nenhum.

export const MODELOS_IA = [
  { id: 'claude-sonnet-5-5', nome: 'Claude Sonnet 5.5 (recomendado: rápido e bom)' },
  { id: 'claude-haiku-5-5', nome: 'Claude Haiku 5.5 (mais rápido e barato)' },
  { id: 'claude-opus-5-5', nome: 'Claude Opus 5.5 (mais caprichado, mais caro)' },
];
export const MODELO_PADRAO = MODELOS_IA[0].id;
export const URL_API = 'https://api.anthropic.com/v1/messages';
export const LIMITE_PERGUNTA = 1000;
export const LIMITE_CONTEXTO = 120000;

const SISTEMA = `Você responde perguntas sobre o jogo Bloons TD 6 (versão 58.2) pro dono de um site pessoal. Ele não é programador e fala português do Brasil.
Regras:
- Responda em português simples, curto e direto, em passos ou tópicos quando ajudar.
- Use primeiro os DADOS DO SITE que vêm junto da pergunta. Eles são a fonte mais confiável (vêm do Bloons Wiki e do documento de regras do dono).
- Nunca invente números (preços, vida, rodadas, dano) nem nomes de upgrade. Se o número não está nos dados, diga que não está e, se souber pelo seu conhecimento do jogo, avise que é de memória e pode estar desatualizado.
- Escreva o nome do macaco/upgrade em português e, entre parênteses, em inglês quando ajudar.
- Montagens no formato do jogo: 0-2-4 (caminho de cima, do meio, de baixo).
- Não use tabelas grandes. Pode usar **negrito** e listas com "-".`;

/** Monta o corpo do pedido pra API de Messages. */
export function montarPedido(pergunta, contexto, modelo) {
  return {
    model: MODELOS_IA.some((m) => m.id === modelo) ? modelo : MODELO_PADRAO,
    max_tokens: 2000,
    system: SISTEMA,
    messages: [{ role: 'user', content: `DADOS DO SITE:\n${String(contexto).slice(0, LIMITE_CONTEXTO)}\n\nPERGUNTA: ${String(pergunta).slice(0, LIMITE_PERGUNTA)}` }],
  };
}

/** Lê a resposta da API e devolve { texto } ou { erro } em português. */
export async function lerResposta(r) {
  let corpo = null;
  try { corpo = await r.json(); } catch { /* resposta sem JSON */ }
  if (r.ok) {
    const texto = (corpo?.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    return texto ? { texto, cortada: corpo.stop_reason === 'max_tokens' } : { erro: 'A IA não mandou texto. Tente de novo.' };
  }
  const msg = corpo?.error?.message || '';
  if (r.status === 401) return { erro: 'A chave da IA não foi aceita. Confira se copiou a chave inteira (começa com "sk-ant-").' };
  if (r.status === 403) return { erro: 'A chave não tem permissão pra usar esse modelo. Tente outro modelo em "Configurar IA".' };
  if (r.status === 404) return { erro: 'Modelo não encontrado. Escolha outro modelo em "Configurar IA".' };
  if (r.status === 429) return { erro: 'Muitas perguntas em pouco tempo ou o crédito acabou. Espere um pouco ou confira o saldo em console.anthropic.com.' };
  if (r.status === 400 && /credit/i.test(msg)) return { erro: 'Sua conta da Anthropic está sem crédito. Coloque crédito em console.anthropic.com (Billing).' };
  if (r.status >= 500) return { erro: 'O serviço da IA está fora do ar ou ocupado agora. Tente de novo em alguns minutos.' };
  return { erro: `A IA recusou o pedido (código ${r.status}). ${msg}`.trim() };
}

/** Faz a pergunta direto na API (servidor local ou navegador). */
export async function chamarAPI({ chave, pergunta, contexto, modelo, doNavegador = false }) {
  const headers = { 'content-type': 'application/json', 'x-api-key': chave, 'anthropic-version': '2023-06-01' };
  if (doNavegador) headers['anthropic-dangerous-direct-browser-access'] = 'true';
  let r;
  try {
    r = await fetch(URL_API, { method: 'POST', headers, body: JSON.stringify(montarPedido(pergunta, contexto, modelo)) });
  } catch {
    return { erro: 'Não consegui falar com a IA. Confira a internet.' };
  }
  return lerResposta(r);
}
