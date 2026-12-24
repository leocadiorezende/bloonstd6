// Prints do site em tamanho de celular + lista do que passa da borda da tela.
// Uso: node scripts/testar-celular.mjs  (site rodando; CHROME=... ; LARGURA=390 ALTURA=844 ; ROTEIRO=macacos,baloes,mapas,desafio,perguntas)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const URL_SITE = process.env.URL_SITE || 'http://localhost:5173/';
const CHROME = process.env.CHROME || 'chrome';
const L = Number(process.env.LARGURA || 390), A = Number(process.env.ALTURA || 844);
const PASTA = path.resolve(process.env.PASTA || '.wiki-cache/shots-cel');
fs.mkdirSync(PASTA, { recursive: true });
const perfil = path.resolve('.wiki-cache/chrome-perfil-cel');
fs.mkdirSync(perfil, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-crash-reporter', '--disable-breakpad', '--no-zygote', `--user-data-dir=${perfil}`, '--remote-debugging-port=9334', `--window-size=${L},${A}`, 'about:blank'], { stdio: 'ignore', env: { ...process.env, HOME: perfil } });
let alvo;
for (let i = 0; i < 40 && !alvo; i++) { await sleep(250); try { alvo = (await (await fetch('http://127.0.0.1:9334/json')).json()).find((t) => t.type === 'page'); } catch {} }
if (!alvo) { console.error('Chrome não abriu'); chrome.kill(); process.exit(1); }
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let n = 0; const espera = new Map(); const erros = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && espera.has(m.id)) { espera.get(m.id)(m); espera.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) erros.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (m.method === 'Runtime.exceptionThrown') erros.push('exceção: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
});
const cdp = (method, params = {}) => new Promise((r) => { const id = ++n; espera.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
// inteira = estica a tela até caber tudo (página ou janela aberta) e corta em pedaços de 1400 px
const foto = async (nome, inteira = false) => {
  const p = { format: 'jpeg', quality: 60 };
  if (!inteira) {
    const r = await cdp('Page.captureScreenshot', p);
    return fs.writeFileSync(path.join(PASTA, nome), Buffer.from(r.result.data, 'base64'));
  }
  const h = await js(`(() => { const m = document.querySelector('.fundo-modal'); return Math.min(9800, m ? m.scrollHeight : document.documentElement.scrollHeight); })()`);
  await cdp('Emulation.setDeviceMetricsOverride', { width: L, height: h, deviceScaleFactor: 1, mobile: true });
  await sleep(500);
  for (let k = 0; k * 1400 < h; k++) {
    const r = await cdp('Page.captureScreenshot', { ...p, clip: { x: 0, y: k * 1400, width: L, height: Math.min(1400, h - k * 1400), scale: 1 } });
    fs.writeFileSync(path.join(PASTA, nome.replace('.jpg', `-${k + 1}.jpg`)), Buffer.from(r.result.data, 'base64'));
  }
  await cdp('Emulation.setDeviceMetricsOverride', { width: L, height: A, deviceScaleFactor: 1, mobile: true });
  await sleep(300);
};
const clicarTexto = (seletor, texto) => js(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(seletor)})].find(e => !e.closest('[hidden]') && e.textContent.includes(${JSON.stringify(texto)})); if (!el) return false; el.click(); return true; })()`);
// elementos que passam da borda direita da tela (e não estão dentro de algo com rolagem horizontal)
const vazando = (onde) => js(`(() => {
  const W = document.documentElement.clientWidth; const out = [];
  const rola = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const c = (p.className?.baseVal ?? p.className ?? '').toString(); if (/overflow-x-auto|overflow-auto|overflow-hidden|rolagem-x/.test(c)) return true; } return false; };
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > W + 1 || r.left < -1) && !rola(el)) out.push(el.tagName + '.' + (el.className?.baseVal ?? el.className).toString().slice(0, 60) + ' [' + (el.textContent || '').trim().slice(0, 30) + '] ' + Math.round(r.left) + '..' + Math.round(r.right));
  }
  return { largura: W, scrollW: document.documentElement.scrollWidth, n: out.length, ex: out.slice(0, 8) };
})()`).then((r) => console.log(onde, JSON.stringify(r)));

await cdp('Runtime.enable'); await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: L, height: A, deviceScaleFactor: 1, mobile: true });
await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
await cdp('Page.navigate', { url: URL_SITE });
await sleep(3500);

const so = (process.env.ROTEIRO || 'todas').split(',');
const quer = (x) => so.includes('todas') || so.includes(x);
if (quer('macacos')) {
  await foto('01-macacos-topo.jpg'); await vazando('macacos'); await foto('01b-macacos.jpg', true);
  await clicarTexto('.card-torre', 'Macaco Dardo'); await sleep(900);
  await foto('02-dart.jpg'); await vazando('detalhe dart'); await foto('02b-dart.jpg', true);
  await clicarTexto('button[aria-label="Fechar"]', 'X'); await sleep(300);
  await clicarTexto('button', 'Heróis ('); await sleep(600); await foto('03-herois.jpg', true); await vazando('heróis');
  await clicarTexto('.card-torre', 'Quincy'); await sleep(800); await foto('03b-heroi.jpg', true); await vazando('detalhe herói');
  await clicarTexto('button[aria-label="Fechar"]', 'X'); await sleep(300);
  await clicarTexto('button', 'Todos os upgrades'); await sleep(900); await foto('04-galeria.jpg'); await vazando('galeria');
}
const aba = async (t) => { await js(`window.scrollTo(0,0)`); await clicarTexto('nav button', t); await sleep(900); };
if (quer('baloes')) {
  await aba('Balões'); await foto('05-baloes.jpg', true); await vazando('balões');
  const ok = await js(`(() => { const b = [...document.querySelectorAll('main button')].find(b => b.textContent.includes('MOAB')); if (!b) return false; b.click(); return true; })()`);
  await sleep(800); if (ok) { await foto('05b-balao.jpg', true); await vazando('detalhe balão'); await clicarTexto('button[aria-label="Fechar"]', 'X'); }
}
if (quer('mapas')) {
  await aba('Mapas'); await foto('06-mapas.jpg'); await vazando('mapas');
  // marcações antigas (por casa da grade, de antes das regras): devem aparecer em vermelho
  await js(`localStorage.setItem('btd6:marcacoes:monkey-meadow', JSON.stringify([{ celula: 'F6', macacoId: 'dart-monkey' }, { celula: 'G6', macacoId: 'monkey-sub' }]))`);
  await clicarTexto('main button', 'Campo dos Símios'); await sleep(1500);
  console.log('cards na grade de macacos:', await js(`document.querySelectorAll('.fundo-modal .card-torre').length`));
  const tocar = async (px, py) => {
    const r = await js(`(() => { const g = document.querySelector('.fundo-modal .cursor-crosshair'); const b = g.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
    const x = r[0] + (px / 100) * r[2], y = r[1] + (py / 100) * r[3];
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(400);
  };
  await js(`document.querySelector('.fundo-modal .card-torre[aria-label^="Macaco Ninja"]')?.click()`); await sleep(300);
  await tocar(11.29, 84.78); // grama
  await tocar(17.74, 73.43); // pista: aviso
  console.log('aviso:', await js(`document.querySelector('.fundo-modal [role="alert"]')?.textContent ?? null`));
  // arrastar o dedo (como no jogo): encosta na pista, arrasta pra grama e solta
  const rect = await js(`(() => { const b = document.querySelector('.fundo-modal .cursor-crosshair').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
  const ponto = (px, py) => ({ x: rect[0] + (px / 100) * rect[2], y: rect[1] + (py / 100) * rect[3] });
  await js(`document.querySelector('.fundo-modal .card-torre[aria-label^="Macaco Dardo"]')?.click()`); await sleep(300);
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto(30, 40)] }); await sleep(150);
  await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [ponto(30, 36.5)] }); await sleep(300);
  console.log('arrastando em cima da pista: círculos', await js(`[...document.querySelectorAll('.fundo-modal svg[aria-hidden] circle')].map(c => c.getAttribute('fill') + '/' + c.getAttribute('r')).join(' ')`));
  await foto('07e-arrastando-pista.jpg');
  await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [ponto(30, 16)] }); await sleep(300);
  console.log('arrastando na grama: círculos', await js(`[...document.querySelectorAll('.fundo-modal svg[aria-hidden] circle')].map(c => c.getAttribute('fill') + '/' + c.getAttribute('r')).join(' ')`));
  await foto('07f-arrastando-grama.jpg');
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(400);
  // arrastar pra fora do mapa e soltar = desistir
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto(60, 20)] }); await sleep(100);
  await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [ponto(60, 130)] }); await sleep(200);
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(400);
  // soltou no vermelho: o macaco continua selecionado; arrastar em qualquer lugar move ele devagar (metade do dedo)
  await tocar(17.74, 73.43);
  console.log('continua selecionado:', await js(`[...document.querySelectorAll('.fundo-modal div')].some(d => d.textContent.startsWith('✋'))`));
  const previa = () => js(`(() => { const c = [...document.querySelectorAll('.fundo-modal svg[aria-hidden] circle')].find(c => c.getAttribute('stroke-dasharray')); return c ? [Math.round(c.getAttribute('cx')), Math.round(c.getAttribute('cy'))] : null; })()`);
  const antes = await previa();
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto(50, 40)] }); await sleep(100);
  await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [ponto(50, 20)] }); await sleep(300);
  console.log('arrasto devagar (prévia antes → depois):', JSON.stringify(antes), '→', JSON.stringify(await previa()));
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(400);
  console.log('depois de soltar, ainda selecionado?', await js(`[...document.querySelectorAll('.fundo-modal div')].some(d => d.textContent.startsWith('✋'))`));
  await clicarTexto('.fundo-modal button', 'Cancelar'); await sleep(200);
  console.log('marcações:', await js(`localStorage.getItem('btd6:marcacoes:monkey-meadow')`));
  await foto('07-mapa.jpg'); await vazando('detalhe mapa'); await foto('07b-mapa.jpg', true);
  await clicarTexto('.fundo-modal button', 'Ampliar'); await sleep(500); await foto('07c-mapa-ampliado.jpg');
  await js(`document.querySelector('.fundo-modal').scrollTo(0, 2000)`); await sleep(400); await foto('07d-mapa-rolado.jpg');
  await clicarTexto('button[aria-label="Fechar"]', 'X');
}
if (so.includes('estrategia')) {
  await aba('Mapas');
  await clicarTexto('main button', 'Campo dos Símios'); await sleep(1200);
  await clicarTexto('.fundo-modal button', 'Montar estratégia'); await sleep(400);
  await js(`[...document.querySelectorAll('.fundo-modal button[aria-pressed]')].find(b => b.textContent.startsWith('CHIMPS'))?.click()`); await sleep(300);
  await clicarTexto('.fundo-modal button', 'Montar o plano'); await sleep(7000);
  await vazando('estratégia no mapa'); await foto('11-estrategia.jpg', true);
}
if (so.includes('chefe')) {
  await aba('Balões'); await sleep(800);
  await clicarTexto('main .card-torre', 'Dreadbloon'); await sleep(800); await vazando('ficha do chefão'); await foto('12-chefe.jpg', true);
  await clicarTexto('button[aria-label="Fechar"]', 'X'); await sleep(300);
  await aba('Desafio');
  await js(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'chefe')); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'chefe'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(1500); await vazando('desafio chefão'); await foto('13-desafio-chefe.jpg', true);
}
if (quer('desafio')) {
  await js(`localStorage.removeItem('btd6:janelas')`);
  await aba('Desafio'); await foto('08-desafio.jpg', true); await vazando('desafio');
  // janelas: no celular as menos usadas começam fechadas; "Abrir tudo" / "Fechar tudo" mexem em todas
  const contar = () => js(`(() => { const j = [...document.querySelectorAll('main > div:not([hidden]) [data-janela]')]; return { total: j.length, abertas: j.filter(e => e.querySelector('[aria-expanded="true"]')).length, altura: document.documentElement.scrollHeight }; })()`);
  console.log('janelas no começo:', JSON.stringify(await contar()));
  await clicarTexto('button', 'Abrir tudo'); await sleep(500); console.log('depois de abrir tudo:', JSON.stringify(await contar()));
  await clicarTexto('button', 'Fechar tudo'); await sleep(500); console.log('depois de fechar tudo:', JSON.stringify(await contar()));
  await foto('08b-desafio-fechado.jpg', true);
  await js(`localStorage.removeItem('btd6:janelas')`); await js(`location.reload()`); await sleep(3000); await aba('Desafio'); await sleep(500);
  await clicarTexto('button', 'Desafio de teste'); await sleep(300);
  await clicarTexto('button', 'Gerar estratégias'); await sleep(9000);
  await foto('09-resultado.jpg', true); await vazando('resultado');
}
if (quer('perguntas')) {
  await aba('Perguntas'); await foto('10-perguntas.jpg', true); await vazando('perguntas');
}
console.log('erros:', erros.length ? erros.slice(0, 10) : 'nenhum');
ws.close(); chrome.kill(); process.exitCode = erros.length ? 1 : 0;
