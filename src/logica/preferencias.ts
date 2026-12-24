// Preferências do dono que valem fora de um desafio específico.
// Ficam neste navegador. O modo/evento diz se a regra pode ser usada, mas não apaga o que o dono tem.
const CHAVE_DINHEIRO_DOBRO = 'btd6:tem-dinheiro-dobrado';
let dinheiroDobro: boolean | null = null;

/** O dono tem Dinheiro Dobrado? `padrao` vale na primeira visita, antes de ele escolher. */
export function donoTemDinheiroDobrado(padrao = true): boolean {
  if (dinheiroDobro !== null) return dinheiroDobro;
  try {
    const v = localStorage.getItem(CHAVE_DINHEIRO_DOBRO);
    if (v !== null) { dinheiroDobro = v === '1'; return dinheiroDobro; }
  } catch { /* sem localStorage: usa o padrão */ }
  return padrao;
}

export function salvarDonoDinheiroDobrado(tem: boolean): void {
  dinheiroDobro = tem;
  try { localStorage.setItem(CHAVE_DINHEIRO_DOBRO, tem ? '1' : '0'); } catch { /* sem localStorage: fica só nesta sessão */ }
}