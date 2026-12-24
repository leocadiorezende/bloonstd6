// Teste automático: abre o site num Chrome invisível, clica nas telas e junta os erros do console.
// Uso: node scripts/testar-navegador.mjs  (precisa do site rodando e do Chrome instalado)
// Não usa nenhuma biblioteca extra: conversa com o Chrome pelo protocolo de depuração (WebSocket do Node).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const URL_SITE = process.env.URL_SITE || 'http://localhost:5173/';
const CHROME = process.env.CHROME || 'chrome';
const PASTA = path.resolve('.wiki-cache/shots');
fs.mkdirSync(PASTA, { recursive: true });
const perfil = path.resolve('.wiki-cache/chrome-perfil');
fs.mkdirSync(perfil, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-crash-reporter', '--disable-breakpad', '--no-zygote', `--user-data-dir=${perfil}`, '--remote-debugging-port=9333', '--window-size=1366,1000', 'about:blank'], { stdio: 'ignore', env: { ...process.env, HOME: perfil } });
let alvo;
for (let i = 0; i < 40 && !alvo; i++) {
  await sleep(250);
  try { alvo = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page'); } catch {}
}
if (!alvo) { console.error('Chrome não abriu'); chrome.kill(); process.exit(1); }

const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let n = 0; const espera = new Map(); const erros = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && espera.has(m.id)) { espera.get(m.id)(m); espera.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) erros.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (m.method === 'Runtime.exceptionThrown') erros.push('exceção: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) erros.push(`log ${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url || ''}`);
});
const cdp = (method, params = {}) => new Promise((r) => { const id = ++n; espera.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const foto = async (nome) => {
  const r = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(PASTA, nome), Buffer.from(r.result.data, 'base64'));
};
const clicarTexto = (seletor, texto) => js(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(seletor)})].find(e => !e.closest('[hidden]') && e.textContent.includes(${JSON.stringify(texto)})); if (!el) return false; el.click(); return true; })()`);

await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 1000, deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: URL_SITE });
await sleep(3500);

const passos = [];
const passo = async (nome, fn) => { const r = await fn(); passos.push(`${nome}: ${JSON.stringify(r)}`); await sleep(700); };

const roteiro = (process.env.ROTEIRO || 'macacos').split(',');
if (roteiro.includes('foto')) await foto('foto.png'); // só tira um print da página aberta (URL_SITE)
if (roteiro.includes('macacos')) {
  await passo('cards de macacos', () => js(`document.querySelectorAll('.card-torre').length`));
  await foto('1-macacos.png');
  await passo('abrir Dart Monkey', () => clicarTexto('.card-torre', 'Macaco Dardo'));
  await passo('clicar tier 2 de baixo (Mira Melhorada)', () => clicarTexto('button', 'Mira Melhorada'));
  await passo('clicar tier 4 de cima (Juggernaut)', () => clicarTexto('button', 'Juggernaut'));
  await passo('montagem mostrada', () => js(`[...document.querySelectorAll('.texto-jogo')].map(e=>e.textContent).find(t=>/^\\d-\\d-\\d$/.test(t))`));
  await foto('2-dart-detalhe.png');
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
  await passo('aba heróis', () => clicarTexto('button', 'Heróis ('));
  await passo('cards de heróis', () => js(`document.querySelectorAll('.card-torre').length`));
  await passo('abrir Sauda', () => clicarTexto('.card-torre', 'Sauda'));
  await foto('3-heroi.png');
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
}
if (roteiro.includes('sheriff')) {
  await passo('aba heróis', () => clicarTexto('button', 'Heróis ('));
  await passo('abrir Sheriff', () => clicarTexto('.card-torre', 'Sheriff'));
  await passo('equipamentos da Sheriff', () => js(`[...document.querySelectorAll('.fundo-modal li')].filter(e=>/^(Dano|Alcance|Moral) \\d:/.test(e.textContent)).length`));
  await passo('lentidão da Sheriff', () => js(`[...document.querySelectorAll('.fundo-modal p')].some(e=>e.textContent.includes('Lentidão e atordoar'))`));
  await foto('sheriff.png');
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
  await passo('lista de macacos', () => clicarTexto('button', 'Macacos ('));
  await passo('abrir Gelo', () => clicarTexto('.card-torre', 'Macaco de Gelo'));
  for (let k = 0; k < 5; k++) await passo(`gelo meio tier ${k + 1}`, () => js(`(() => { const l = document.querySelectorAll('.fundo-modal .linha-caminho')[1]; const b = l?.querySelectorAll('button')[${k}]; if (!b) return false; b.click(); return true; })()`));
  await passo('lentidão do Gelo 0-5-0', () => js(`[...document.querySelectorAll('.fundo-modal li')].map(e=>e.textContent).filter(t=>/velocidade/.test(t)).slice(0,3)`));
  await foto('gelo-050.png');
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
}
if (roteiro.includes('comunidade')) {
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio'));
  await passo('seção da comunidade', () => js(`[...document.querySelectorAll('h3')].some(e=>e.textContent.includes('Estratégias da comunidade'))`));
  await passo('receitas no mapa', () => js(`[...document.querySelectorAll('p')].some(e=>e.textContent.includes('Receitas da comunidade no'))`));
  await passo('abrir todos os mapas', () => clicarTexto('button', 'CHIMPS em todos os mapas'));
  const linhasMapa = `[...document.querySelectorAll('div.rolagem > div')].filter(e=>/Guia que venceu|Receita:|Do site:/.test(e.textContent))`;
  await passo('linhas de mapas', () => js(`${linhasMapa}.length`));
  await passo('ver o guia do No Loop', () => js(`(() => { const l=${linhasMapa}.find(e=>e.textContent.includes('No Loop')); const b=l?.querySelector('button'); if(!b) return false; b.click(); return true; })()`));
  await sleep(6000);
  await passo('passo a passo apareceu', () => js(`document.body.innerText.includes('Passo do guia')`));
  await foto('comunidade.png');
}
if (roteiro.includes('galeria')) {
  await passo('aba macacos', () => clicarTexto('nav button', 'Macacos'));
  await passo('lista de macacos', () => clicarTexto('button', 'Macacos ('));
  await passo('abrir Dart Monkey', () => clicarTexto('.card-torre', 'Macaco Dardo'));
  await sleep(800);
  await passo('ícones de upgrade nos botões', () => js(`document.querySelectorAll('.fundo-modal img[src*="img/upgrades/dart-monkey/"]').length`));
  await passo('cartões da galeria (base + 15)', () => js(`document.querySelectorAll('.fundo-modal figure').length`));
  await passo('imagens de aparência quebradas', () => js(`(async () => { const imgs = [...document.querySelectorAll('.fundo-modal img')]; for (const i of imgs) { i.loading = 'eager'; } await new Promise(r => setTimeout(r, 2500)); return imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute('src')); })()`));
  await passo('clicar Juggernaut', () => clicarTexto('.fundo-modal button', 'Juggernaut'));
  await js(`document.querySelector('.fundo-modal').scrollTo(0, 0)`);
  await foto('11-dart-com-imagens.png');
  await js(`(() => { const h = [...document.querySelectorAll('.fundo-modal h3')].find(h => h.textContent.includes('Como fica')); h.scrollIntoView(); })()`);
  await sleep(1500);
  await foto('12-dart-galeria.png');
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
  await passo('aba todos os upgrades', () => clicarTexto('button', 'Todos os upgrades com imagem'));
  await sleep(1000);
  await passo('macacos na galeria', () => js(`document.querySelectorAll('main section.painel').length`));
  await passo('cartões no total (27 × 16)', () => js(`document.querySelectorAll('main section.painel figure').length`));
  await passo('cenas de crosspath no total', () => js(`document.querySelectorAll('main img[src*="-crosspaths"]').length`));
  await passo('imagens que não existem (src sem arquivo)', () => js(`(async () => { const srcs = [...new Set([...document.querySelectorAll('main img')].map(i => i.src))]; const ruins = []; for (const s of srcs) { const r = await fetch(s, { method: 'HEAD' }); if (!r.ok) ruins.push(s); } return { testadas: srcs.length, ruins }; })()`));
  await foto('13-todos-upgrades.png');
}
if (roteiro.includes('baloes')) {
  await passo('aba balões', () => clicarTexto('nav button', 'Balões'));
  await foto('4-baloes.png');
  await passo('abrir DDT', () => clicarTexto('button', 'DDT'));
  await passo('quem dá conta (qtd de cards)', () => js(`document.querySelectorAll('.fundo-modal .anima-subir').length`));
  await foto('5-ddt.png');
}
if (roteiro.includes('mapas')) {
  await passo('aba mapas', () => clicarTexto('nav button', 'Mapas'));
  await passo('cards de mapas', () => js(`document.querySelectorAll('section .anima-pop').length`));
  await passo('abrir guia de XP', () => clicarTexto('button', 'Ver tabela'));
  await foto('6-mapas.png');
  await passo('abrir Campo dos Símios (Monkey Meadow)', () => clicarTexto('button', 'Campo dos Símios'));
  await sleep(1000);
  await passo('mapa clicável no ponto exato (regras do jogo)', () => js(`!!document.querySelector('.fundo-modal .cursor-crosshair')`)); // marcar: ROTEIRO=colocar
  await foto('7-monkey-meadow.png');
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
}
if (roteiro.includes('colocar')) {
  // marcar macaco à mão no mapa: só onde o jogo deixa (Campo dos Símios: não tem água)
  const clicarNoMapa = async (px, py) => {
    const r = await js(`(() => { const g = document.querySelector('.fundo-modal .cursor-crosshair'); if (!g) return null; const b = g.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
    if (!r) return 'sem mapa clicável';
    const x = r[0] + (px / 100) * r[2], y = r[1] + (py / 100) * r[3];
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    await sleep(350);
    return true;
  };
  const aviso = () => js(`document.querySelector('.fundo-modal [role="alert"]')?.textContent ?? null`);
  const noMapa = () => js(`[...document.querySelectorAll('.fundo-modal .texto-jogo-fino')].map(e => e.textContent).find(t => t.startsWith('No mapa'))`);
  await js(`localStorage.removeItem('btd6:marcacoes:monkey-meadow')`);
  await passo('aba mapas', () => clicarTexto('nav button', 'Mapas'));
  await passo('abrir Campo dos Símios', () => clicarTexto('button', 'Campo dos Símios'));
  await sleep(1200);
  await passo('Macaco Dardo na pista', async () => { await clicarNoMapa(17.74, 73.43); return [await aviso(), await noMapa()]; });
  await passo('Macaco Dardo na grama', async () => { await clicarNoMapa(11.29, 84.78); return [await aviso(), await noMapa()]; });
  await passo('outro Dardo encostado no primeiro', async () => { await clicarNoMapa(14.19, 84.78); return [await aviso(), await noMapa()]; });
  await passo('outro Dardo com espaço', async () => { await clicarNoMapa(15.2, 84.78); return [await aviso(), await noMapa()]; });
  await passo('prévia com o mouse em cima da pista', async () => {
    const r = await js(`(() => { const b = document.querySelector('.fundo-modal .cursor-crosshair').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r[0] + 0.1774 * r[2], y: r[1] + 0.7343 * r[3] }); await sleep(300);
    return js(`[...document.querySelectorAll('.fundo-modal svg[aria-hidden] circle')].map(c => c.getAttribute('fill') + '/' + c.getAttribute('r')).join(' ')`);
  });
  await foto('15b-previa-pista.png');
  await passo('escolher Macaco Sub', () => js(`(() => { const b = document.querySelector('.fundo-modal .card-torre[aria-label^="Macaco Sub"]'); b?.click(); return !!b; })()`));
  await sleep(300);
  await passo('Macaco Sub na grama', async () => { await clicarNoMapa(30, 30); return [await aviso(), await noMapa()]; });
  await passo('prévia (mouse em cima da pista)', async () => { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 }); return true; });
  await foto('15-colocar.png');
  await passo('tocar no Dardo do mapa tira ele', async () => { await clicarNoMapa(11.29, 84.78); return await noMapa(); });
  await passo('marcações salvas', () => js(`localStorage.getItem('btd6:marcacoes:monkey-meadow')`));
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
}
if (roteiro.includes('estrategia')) {
  // montar estratégia no mapa escolhendo o modo, com o passo a passo por fase
  await passo('aba mapas', () => clicarTexto('nav button', 'Mapas'));
  await passo('abrir Campo dos Símios', () => clicarTexto('button', 'Campo dos Símios'));
  await sleep(800);
  await passo('aba Montar estratégia', () => clicarTexto('.fundo-modal button', 'Montar estratégia'));
  for (const modo of ['Apenas Macacos Mágicos', 'CHIMPS', 'Reverso', 'Estouralipse']) {
    await passo(`modo ${modo}`, () => js(`(() => { const b = [...document.querySelectorAll('.fundo-modal button[aria-pressed]')].find(b => b.textContent.startsWith(${JSON.stringify(modo)})); if (!b) return false; b.click(); return true; })()`));
    await sleep(300);
    await passo('resumo do modo', () => js(`[...document.querySelectorAll('.fundo-modal .anima-pop p')].map(p => p.textContent).join(' | ').slice(0, 160)`));
    const pode = await js(`!document.querySelector('.fundo-modal button.botao-verde.w-full')?.disabled`);
    if (!pode) { passos.push(`  (${modo} indisponível, como esperado)`); continue; }
    await passo('montar', () => clicarTexto('.fundo-modal button', 'Montar o plano'));
    await sleep(modo === 'CHIMPS' ? 15000 : 5000);
    await passo('estratégias', () => js(`[...document.querySelectorAll('.fundo-modal button .texto-jogo')].map(e=>e.textContent).filter(t=>/^\\dº/.test(t))`));
    await passo('fases', () => js(`[...document.querySelectorAll('.fundo-modal [role="tablist"][aria-label="Fases"] button')].map(b => b.textContent).join(' | ')`));
    await passo('macacos usados (categorias)', () => js(`[...new Set([...document.querySelectorAll('.fundo-modal .painel-madeira ol li')].map(li => li.querySelector('.font-extrabold')?.textContent.replace(/^(Coloque|Compre)\\s+/, '').split(/ #| em | no /)[0]))].slice(0, 8)`));
    await passo('primeiro passo', () => js(`(() => { const li = document.querySelector('.fundo-modal .painel-madeira ol li'); return li ? li.innerText.replace(/\\n+/g, ' / ').slice(0, 420) : null; })()`));
    await foto(`16-estrategia-${modo.replace(/\W+/g, '_')}.png`);
  }
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
}
if (roteiro.includes('chefe')) {
  // chefões: ficha na tela Balões e Evento de Chefão no Desafio do Dia
  await passo('aba balões', () => clicarTexto('nav button', 'Balões'));
  await sleep(1200);
  await passo('cartões de chefão', () => js(`[...document.querySelectorAll('main .card-torre')].map(b => b.textContent.split('❤')[0]).join(', ')`));
  await passo('imagens dos chefões', () => js(`[...document.querySelectorAll('main img[src*="img/bosses/"]')].filter(i => i.complete && i.naturalWidth > 0).length`));
  await passo('abrir Lych', () => clicarTexto('main .card-torre', 'Lych'));
  await sleep(600);
  await passo('tier 3 Elite', async () => { await clicarTexto('.fundo-modal button', 'Elite'); await sleep(200); await js(`[...document.querySelectorAll('.fundo-modal button')].find(b => b.textContent === '3')?.click()`); await sleep(300); return js(`[...document.querySelectorAll('.fundo-modal .painel-madeira')].map(p => p.innerText.replace(/\\n/g, ' ')).join(' | ')`); });
  await foto('17-chefe-lych.png');
  await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio do Dia'));
  await passo('modo Evento de Chefão', () => js(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'chefe')); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'chefe'); s.dispatchEvent(new Event('change', { bubbles: true })); return s.value; })()`));
  await sleep(1200);
  await passo('escolher Dreadbloon', () => clicarTexto('.card-torre', 'Dreadbloon'));
  await passo('até o tier 2', () => js(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.textContent.startsWith('Tier 2 '))); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, '2'); s.dispatchEvent(new Event('change', { bubbles: true })); return s.value; })()`));
  await passo('resumo do chefão', () => js(`[...document.querySelectorAll('section .anima-pop')].map(e => e.innerText).find(t => t.includes('Dreadbloon'))?.replace(/\\n/g, ' ')`));
  await passo('rodada final', () => js(`document.querySelector('input[aria-label="Rodada final"]')?.value`));
  await passo('gerar', () => clicarTexto('button', 'Gerar estratégias'));
  await sleep(6000);
  await passo('estratégias', () => js(`[...document.querySelectorAll('main > div:not([hidden]) button .texto-jogo, .fundo-modal button .texto-jogo')].map(e=>e.textContent).filter(t=>/^\\dº/.test(t))`));
  await passo('avisos do chefão', () => js(`[...document.querySelectorAll('p')].map(p => p.textContent).filter(t => /Dreadbloon/.test(t)).map(t => t.slice(0, 220))`));
  await passo('fases', () => js(`[...document.querySelectorAll('[role="tablist"][aria-label="Fases"] button')].map(b => b.textContent).join(' | ')`));
  await passo('rodada 40 na tabela', () => js(`[...document.querySelectorAll('main > div:not([hidden]) tbody tr')].find(tr => tr.firstElementChild.textContent.split(' ')[0] === '40')?.lastElementChild.textContent.slice(0, 240)`));
  await foto('18-desafio-chefe.png');
}
if (roteiro.includes('areas')) {
  // mapas com as áreas do jogo: abre cada um com a camada "onde pode colocar macaco"
  await passo('aba mapas', () => clicarTexto('nav button', 'Mapas'));
  for (const [nome, arq] of [['Campo dos Símios', 'a1-campo-dos-simios'], ['No Loop', 'a2-no-loop'], ['Ajuste da Caveira', 'a3-ajuste-da-caveira'], ['Um Dois Três', 'a10-um-dois-tres'], ['Ilha de Lótus', 'a15-ilha-de-lotus'], ['Fontes Sulfúricas', 'a31-fontes-sulfuricas'], ['Rodada de Três Minas', 'a4-tres-minas'], ['Portal Antigo', 'a30-portal-antigo'], ['Equilíbrio', 'a38-equilibrio'], ['Erosão', 'a62-erosao'], ['Mesa', 'a66-mesa'], ['Altas Finanças', 'a72-altas-financas'], ['Oficina', 'a85-oficina']]) {
    await passo('abrir ' + nome, () => clicarTexto('button', nome));
    await sleep(1200);
    await passo('camada de áreas desenhada', () => js(`document.querySelectorAll('svg[aria-label="Onde pode colocar macaco"] polygon, svg[aria-label="Onde pode colocar macaco"] circle').length`));
    await foto(arq + '.png');
    await passo('fechar', () => clicarTexto('button[aria-label="Fechar"]', 'X'));
  }
}
if (roteiro.includes('desafio')) {
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio do Dia'));
  await passo('carregar desafio de teste', () => clicarTexto('button', 'Desafio de teste'));
  await passo('macacos liberados', () => js(`[...document.querySelectorAll('h3')].map(h=>h.textContent).find(t=>t.includes('liberados'))`));
  await foto('8-desafio-form.png');
  await passo('gerar', () => clicarTexto('button', 'Gerar estratégias'));
  await sleep(2500);
  await passo('XP de conta', () => js(`[...document.querySelectorAll('.texto-jogo')].map(e=>e.textContent).find(t=>t.includes('XP de conta'))`));
  await passo('estratégias mostradas', () => js(`[...document.querySelectorAll('main > div:not([hidden]) button .texto-jogo, .fundo-modal button .texto-jogo')].map(e=>e.textContent).filter(t=>/^\\dº/.test(t))`));
  await passo('linhas da cobertura (uma por rodada)', () => js(`document.querySelectorAll('main > div:not([hidden]) tbody tr').length`));
  await passo('rodadas por cor', () => js(`(() => { const c = {}; document.querySelectorAll('main > div:not([hidden]) tbody tr').forEach(tr => { const s = tr.lastElementChild.querySelector('span').textContent; c[s] = (c[s]||0)+1; }); return c; })()`));
  await passo('rodadas na linha do tempo', () => js(`[...document.querySelectorAll('button')].filter(b=>/^Rodada \\d+ · /.test(b.textContent)).length`));
  await passo('ir pra rodada 40', () => js(`(() => { const b = [...document.querySelectorAll('[aria-label="Rodadas"] button')].find(b => b.textContent === '40'); if (!b) return false; b.click(); return true; })()`));
  await passo('macacos no mapa na rodada 40', () => js(`document.querySelectorAll('.anima-pop.absolute').length`));
  await passo('próximas melhorias no mapa', () => js(`[...document.querySelectorAll('[aria-label^="Ver alcance"] span')].map(s => s.textContent).filter(t => t.startsWith('⏭')).slice(0, 3)`));
  // rodada com compra: bolinha da ordem no mapa, mudança e a fila do macaco tocado
  await passo('ir pra uma rodada com compra', () => js(`(() => { const b = [...document.querySelectorAll('button')].filter(b => /^Rodada \\d+ · /.test(b.textContent))[3]; if (!b) return false; b.click(); return b.textContent.slice(0, 12); })()`));
  await sleep(500);
  await passo('bolinhas de ordem no mapa', () => js(`[...document.querySelectorAll('[title="Ordem de compra nesta rodada"]')].map(s => s.textContent)`));
  await passo('o que muda (no mapa)', () => js(`[...document.querySelectorAll('[aria-label^="Ver alcance"] span')].map(s => s.textContent).filter(t => /^(⬆|🆕)/.test(t))`));
  await passo('tocar no macaco com bolinha', () => js(`(() => { const b = [...document.querySelectorAll('[aria-label^="Ver alcance"]')].find(b => b.querySelector('[title="Ordem de compra nesta rodada"]')); if (!b) return false; b.click(); return b.getAttribute('aria-label'); })()`));
  await sleep(400);
  await passo('fila de melhorias dele', () => js(`[...document.querySelectorAll('.balao-dica li')].map(l => l.textContent).slice(0, 4)`));
  // mapa em tela cheia: abre, troca de rodada e fecha
  await passo('abrir tela cheia', () => clicarTexto('button', 'Tela cheia'));
  await sleep(600);
  await passo('tela cheia aberta', () => js(`(() => { const t = document.querySelector('[aria-label="Mapa em tela cheia"]'); if (!t) return false; const m = t.querySelector('img'); return { mapa: m ? Math.round(m.getBoundingClientRect().width) + 'x' + Math.round(m.getBoundingClientRect().height) : 'sem imagem', tela: innerWidth + 'x' + innerHeight }; })()`));
  await passo('próxima rodada na tela cheia', () => js(`(() => { const t = document.querySelector('[aria-label="Mapa em tela cheia"]'); t.querySelector('[aria-label="Próxima rodada"]').click(); return true; })()`));
  await sleep(300);
  await passo('rodada mudou', () => js(`document.querySelector('[aria-label="Mapa em tela cheia"] .texto-jogo')?.textContent`));
  await foto('9c-tela-cheia.png');
  await passo('fechar tela cheia', () => js(`(() => { document.querySelector('[aria-label="Fechar tela cheia"]').click(); return true; })()`));
  await sleep(300);
  await passo('fechou', () => js(`!document.querySelector('[aria-label="Mapa em tela cheia"]')`));
  await js(`document.querySelector('.balao-dica')?.scrollIntoView({ block: 'end' })`);
  await sleep(500);
  await foto('9b-ordem-no-mapa.png');
  await js(`[...document.querySelectorAll('.balao-dica button')].find(b => b.textContent === 'fechar')?.click()`);
  await js(`window.scrollTo(0, [...document.querySelectorAll('h3')].find(h=>h.textContent.includes('º')||h.closest('.painel')&&h.textContent.length<60&&h.parentElement.querySelector('[aria-label="Rodadas"]'))?.getBoundingClientRect().top + window.scrollY - 80 || 0)`);
  await sleep(600);
  await foto('9-desafio-resultado.png');
}
if (roteiro.includes('remover')) {
  // obstáculo removível: na Mansão da Meia-Noite o plano paga pra tirar um quadro e pôr o herói grande lá
  await js(`localStorage.removeItem('btd6:desafio')`);
  await passo('recarregar com o desafio padrão', () => js(`location.reload(), true`));
  await sleep(3000);
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio do Dia'));
  await passo('escolher Mansão da Meia-Noite', () => js(`(() => { const s = document.querySelector('select[aria-label="Mapa"]'); if (!s) return false; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'midnight-mansion'); s.dispatchEvent(new Event('change', { bubbles: true })); return s.value; })()`));
  await sleep(1500);
  await passo('gerar', () => clicarTexto('button', 'Gerar estratégias'));
  await sleep(6000);
  await passo('linhas de remover na lista de ações', () => js(`[...document.querySelectorAll('main > div:not([hidden]) span.font-extrabold')].map(e => e.textContent).filter(t => t.startsWith('Remov')).slice(0, 3)`));
  await passo('passo a passo com remover', () => js(`[...document.querySelectorAll('main > div:not([hidden]) li span.font-extrabold')].map(e => e.textContent).filter(t => t.startsWith('Remova')).slice(0, 3)`));
  await js(`(() => { const e = [...document.querySelectorAll('main > div:not([hidden]) span.font-extrabold')].find(e => e.textContent.startsWith('Remov')); if (e) e.scrollIntoView({ block: 'center' }); })()`);
  await sleep(600);
  await foto('15-remover.png');
}
if (roteiro.includes('vazou')) {
  // "vazou nesta rodada no jogo": anota, aparece em "Suas partidas" e o ajuste entra na conta
  await js(`localStorage.removeItem('btd6:vazamentos'); localStorage.removeItem('btd6:desafio')`);
  await passo('recarregar', () => js(`location.reload(), true`));
  await sleep(3000);
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio do Dia'));
  await passo('gerar', () => clicarTexto('button', 'Gerar estratégias'));
  await sleep(5000);
  await passo('ir pra rodada 30', () => js(`(() => { const b = [...document.querySelectorAll('main > div:not([hidden]) [aria-label="Rodadas"] button')].find(b => b.textContent === '30'); if (!b) return false; b.click(); return true; })()`));
  await sleep(400);
  await passo('tocar em "vazou"', () => clicarTexto('button', 'Vazou nesta rodada no jogo'));
  await passo('anotado', () => js(`[...document.querySelectorAll('p')].map(p => p.textContent).find(t => t.startsWith('✅ Anotado'))`));
  await passo('aparece em Suas partidas', () => js(`[...document.querySelectorAll('li span')].map(s => s.textContent).find(t => t.startsWith('Rodada 30 ·'))`));
  await passo('macacos guardados no vazou', () => js(`JSON.parse(localStorage.getItem('btd6:vazamentos'))[0].torres?.slice(0, 80)`));
  await passo('copiar minhas partidas', () => clicarTexto('button', 'Copiar minhas partidas'));
  await sleep(400);
  await passo('copiado (ou texto pra copiar à mão)', () => js(`[...document.querySelectorAll('span, textarea')].map(e => e.value || e.textContent).find(t => t.startsWith('✅ Copiado') || t.startsWith('Minhas partidas'))?.slice(0, 80)`));
  await passo('passo a passo com "O que faz"', () => js(`[...document.querySelectorAll('main > div:not([hidden]) li p')].map(p => p.textContent).filter(t => t.startsWith('O que faz:')).slice(0, 3)`));
  await passo('ligar o ajuste', () => js(`(() => { const l = [...document.querySelectorAll('label')].find(l => l.textContent.startsWith('Usar minhas partidas')); if (!l) return 'sem opção (força < 1×)'; l.querySelector('input').click(); return l.textContent; })()`));
  await sleep(500);
  await passo('gerar de novo', () => clicarTexto('button', 'Gerar estratégias'));
  await sleep(5000);
  await passo('aviso do ajuste', () => js(`[...document.querySelectorAll('li, p')].map(p => p.textContent).find(t => t.includes('Ajuste das suas partidas ligado'))?.slice(0, 120)`));
  await foto('16-vazou.png');
  await js(`localStorage.removeItem('btd6:vazamentos'); localStorage.removeItem('btd6:desafio')`);
}
if (roteiro.includes('jogo')) {
  // "🎮 Agora no jogo": busca na Ninja Kiwi de verdade e monta o Desafio Avançado de hoje
  await js(`sessionStorage.removeItem('btd6:nk-cache'); localStorage.removeItem('btd6:nk-ultima-boa'); localStorage.removeItem('btd6:desafio'); localStorage.removeItem('btd6:eventos-vistos')`);
  await passo('recarregar', () => js(`location.reload(), true`));
  await sleep(3000);
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio do Dia'));
  let cartoes = null;
  for (let i = 0; i < 30 && !(cartoes && cartoes.length); i++) { await sleep(1000); cartoes = await js(`[...document.querySelectorAll('.font-jogo')].map(e => e.textContent).filter(t => /Desafio (Diário|Avançado|Coop)|Chefão:|Odisseia:|Corrida:|Território/.test(t))`); }
  await passo('cartões do jogo', () => cartoes);
  await passo('aviso de novidades no topo', () => js(`document.querySelector('[aria-label="Novidades no jogo"]')?.textContent.slice(0, 160) ?? 'sem aviso'`));
  // Ninja Kiwi fora do ar: o site mostra a última busca boa em vez do erro
  // (sem nada guardado no navegador: tem que vir da cópia que vai junto no site, public/eventos-nk.json)
  await js(`localStorage.removeItem('btd6:nk-ultima-boa'); window.__fetchNK = window.fetch; window.fetch = (u, o) => String(u).includes('ninjakiwi') ? Promise.reject(new TypeError('Failed to fetch')) : window.__fetchNK(u, o)`);
  await passo('atualizar com a Ninja Kiwi fora', () => clicarTexto('button', 'Atualizar'));
  for (let i = 0; i < 25; i++) { await sleep(1000); if (await js(`[...document.querySelectorAll('p')].some(p => p.textContent.includes('não respondeu agora'))`)) break; }
  await passo('usou a cópia boa', () => js(`[...document.querySelectorAll('p')].map(p => p.textContent).find(t => t.includes('não respondeu agora'))?.slice(0, 200)`));
  await passo('cartões continuam', () => js(`[...document.querySelectorAll('.font-jogo')].map(e => e.textContent).filter(t => /Desafio (Diário|Avançado)|Chefão:/.test(t)).length`));
  await js(`window.fetch = window.__fetchNK`);
  await passo('esconder novidades', () => js(`(() => { const b = document.querySelector('[aria-label="Esconder novidades"]'); if (!b) return 'sem aviso'; b.click(); return !!localStorage.getItem('btd6:eventos-vistos'); })()`));
  await passo('prazos', () => js(`[...document.querySelectorAll('div')].map(e => e.textContent).filter(t => /^(⏰ até|🔜 começa)/.test(t)).slice(0, 6)`));
  await passo('ilhas da odisseia', () => js(`[...document.querySelectorAll('li')].map(l => l.textContent).filter(t => t.startsWith('Ilha ')).map(t => t.replace('📥 Montar', '')).slice(0, 5)`));
  await passo('montar o Avançado (ou o Diário)', () => js(`(() => { const t = [...document.querySelectorAll('.font-jogo')]; const c = (t.find(e => e.textContent.includes('Desafio Avançado')) ?? t.find(e => e.textContent.includes('Desafio Diário')))?.closest('.anima-subir'); const b = c && [...c.querySelectorAll('button')].find(b => b.textContent.includes('Montar')); if (!b) return false; b.click(); return true; })()`));
  await sleep(600);
  await passo('preencheu', () => js(`[...document.querySelectorAll('.balao-dica li')].map(l => l.textContent).slice(0, 12)`));
  for (let i = 0; i < 40; i++) { await sleep(1000); if (await js(`[...document.querySelectorAll('li, p')].some(p => p.textContent.includes('Regras puxadas do jogo'))`)) break; }
  await passo('Montar já gerou as estratégias', () => js(`[...document.querySelectorAll('li, p')].some(p => p.textContent.includes('Regras puxadas do jogo'))`));
  await foto('19-agora-no-jogo.png');
  await passo('gerar', () => clicarTexto('button', 'Gerar estratégias'));
  await sleep(8000);
  await passo('aviso de onde veio', () => js(`[...document.querySelectorAll('li, p')].map(p => p.textContent).filter(t => t.includes('Regras puxadas do jogo') || t.includes('Baseado no modo')).map(t => t.slice(0, 140))`));
  await passo('estratégias', () => js(`[...document.querySelectorAll('main > div:not([hidden]) button .texto-jogo')].map(e=>e.textContent).filter(t=>/^\\dº/.test(t))`));
  // chefão de agora (5 tiers, o caso mais pesado): monta pelo jogo e mede o tempo (roda nos Web Workers)
  await js(`window.scrollTo(0, 0)`);
  await passo('montar chefão normal', () => js(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Montar Normal')); if (!b) return false; b.click(); return true; })()`));
  await sleep(600);
  await passo('chefão preenchido', () => js(`[...document.querySelectorAll('.balao-dica li')].map(l => l.textContent).filter(t => /chefão|Rodadas|Dinheiro inicial/.test(t))`));
  const t0 = Date.now();
  await passo('chefão já calculando (o Montar gera sozinho)', () => js(`[...document.querySelectorAll('button')].some(b => b.textContent.includes('Calculando'))`));
  let est = [];
  for (let i = 0; i < 200 && !est.length; i++) {
    await sleep(1000);
    const novo = await js(`[...document.querySelectorAll('li, p')].some(p => p.textContent.includes('Regras puxadas do jogo: Evento de Chefão'))`);
    if (novo) est = await js(`[...document.querySelectorAll('main > div:not([hidden]) button .texto-jogo')].map(e=>e.textContent).filter(t=>/^\\dº/.test(t))`);
  }
  await passo(`chefão calculado em ${Math.round((Date.now() - t0) / 1000)} s`, () => est);
  await passo('aviso da vida do chefão', () => js(`[...document.querySelectorAll('li, p')].map(p => p.textContent).find(t => t.includes('Regras deste evento'))`));
  await js(`localStorage.removeItem('btd6:desafio')`);
}
if (roteiro.includes('print')) {
  // "Montar pelo print" com uma IA falsa (sem gastar crédito): 1) não responde → contador e Cancelar; 2) responde → preenche
  await js(`localStorage.setItem('btd6:ia-chave', 'sk-ant-teste'); localStorage.removeItem('btd6:desafio')`);
  await passo('recarregar', () => js(`location.reload(), true`));
  await sleep(3000);
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio do Dia'));
  await passo('pôr um print', () => js(`(async () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 40; c.getContext('2d').fillRect(0, 0, 64, 40);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    const inp = document.querySelector('input[aria-label="Escolher prints"]'); if (!inp) return false;
    const dt = new DataTransfer(); dt.items.add(new File([b], 'regras.png', { type: 'image/png' })); inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`));
  await sleep(800);
  await js(`window.__fetch = window.__fetch || window.fetch; window.fetch = (u, o) => String(u).includes('anthropic') ? new Promise((_, no) => o?.signal?.addEventListener('abort', () => no(new DOMException('abort', 'AbortError')))) : window.__fetch(u, o)`);
  await passo('ler com a IA (que trava)', () => clicarTexto('button', 'com a IA'));
  await sleep(2300);
  await passo('contador andando', () => js(`[...document.querySelectorAll('button')].map(b => b.textContent).find(t => t.includes('Lendo os prints'))`));
  await passo('aviso de não sair da tela', () => js(`[...document.querySelectorAll('p')].some(p => p.textContent.startsWith('📱 Fique nesta tela'))`));
  await passo('cancelar', () => clicarTexto('button', 'Cancelar'));
  await sleep(400);
  await passo('mensagem de cancelado', () => js(`document.querySelector('[role="alert"]')?.textContent`));
  // IA falsa que responde com as regras do Desfile da Festa (Desafio Avançado de 14/12/2026)
  await js(`window.fetch = (u, o) => String(u).includes('anthropic') ? Promise.resolve(new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ tipo: 'dia', mapa: 'party-parade', dificuldade: 'hard', max_macacos: null, dinheiro_inicial: 20000, vidas: 1, rodada_inicial: 76, rodada_final: 76, macacos: 'todos', herois: 'nenhum', modificadores: { regeneracao_pct: 5 }, regras: { conhecimento_simio: false, poderes: false, vender: false, nenhuma_vida_perdida: true, recompensa_100: false }, pontuacao: 'nenhuma', recorde: null, duvidas: [] }) }] }), { status: 200, headers: { 'content-type': 'application/json' } })) : window.__fetch(u, o)`);
  await passo('ler de novo (IA responde)', () => clicarTexto('button', 'com a IA'));
  await sleep(1200);
  await passo('preencheu', () => js(`[...document.querySelectorAll('.balao-dica li')].map(l => l.textContent).slice(0, 8)`));
  await js(`window.fetch = window.__fetch; localStorage.removeItem('btd6:ia-chave'); localStorage.removeItem('btd6:desafio')`);
}
if (roteiro.includes('abr')) {
  // modo ABR (rodadas alternativas, arquivos do jogo) no Desafio e nas Perguntas
  await passo('aba desafio', () => clicarTexto('nav button', 'Desafio do Dia'));
  await passo('escolher modo ABR', () => js(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'abr')); if (!s) return false; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'abr'); s.dispatchEvent(new Event('change', { bubbles: true })); return s.value; })()`));
  await passo('aviso de modo indisponível', () => js(`[...document.querySelectorAll('p')].some(p => p.textContent.startsWith('⛔'))`));
  await passo('nota do ABR', () => js(`[...document.querySelectorAll('p')].map(p => p.textContent).find(t => t.startsWith('ℹ Rodadas Alternativas'))?.slice(0, 60)`));
  await passo('gerar', () => clicarTexto('button', 'Gerar estratégias'));
  await sleep(4000);
  await passo('estratégias ABR', () => js(`[...document.querySelectorAll('main > div:not([hidden]) button .texto-jogo, .fundo-modal button .texto-jogo')].map(e=>e.textContent).filter(t=>/^\\dº/.test(t))`));
  await passo('linhas da cobertura (3 a 80 = 78)', () => js(`document.querySelectorAll('main > div:not([hidden]) tbody tr').length`));
  await foto('14-abr.png');
  await passo('aba perguntas', () => clicarTexto('nav button', 'Perguntas'));
  await passo('perguntar rodada 30 abr', () => js(`(() => { const i = document.querySelector('input[aria-label="Sua pergunta"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'rodada 30 abr'); i.dispatchEvent(new Event('input', { bubbles: true })); i.form.requestSubmit(); return true; })()`));
  await passo('resposta', () => js(`[...document.querySelectorAll('.text-lg.font-black')].map(e=>e.textContent)[0]`));
  await passo('balões', () => js(`[...document.querySelectorAll('p')].map(p=>p.textContent).find(t=>t.startsWith('Balões:'))`));
  await passo('perguntar conhecimento', () => js(`(() => { const i = document.querySelector('input[aria-label="Sua pergunta"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'o que faz o conhecimento lâminas estourantes?'); i.dispatchEvent(new Event('input', { bubbles: true })); i.form.requestSubmit(); return true; })()`));
  await passo('resposta conhecimento', () => js(`[...document.querySelectorAll('.text-lg.font-black')].map(e=>e.textContent)[0]`));
  await passo('texto do conhecimento', () => js(`[...document.querySelectorAll('p')].map(p=>p.textContent).find(t=>t.startsWith('O que faz:'))`));
}
if (roteiro.includes('perguntas')) {
  await js(`localStorage.removeItem('btd6:ia-chave')`);
  await passo('aba perguntas', () => clicarTexto('nav button', 'Perguntas'));
  await sleep(800);
  await passo('situação da IA', () => js(`[...document.querySelectorAll('span')].map(s=>s.textContent).find(t=>t.startsWith('🤖 IA'))`));
  await passo('perguntar (exemplo camuflado)', () => clicarTexto('button', 'qual macaco detecta camuflado e a partir de qual tier?'));
  await passo('veio da busca local (sem IA)', () => js(`[...document.querySelectorAll('div')].some(d=>d.textContent.startsWith('📚 Resposta dos dados do site (sem IA)'))`));
  await passo('título da resposta', () => js(`[...document.querySelectorAll('.text-lg.font-black')].map(e=>e.textContent)[0]`));
  await passo('linhas da tabela', () => js(`document.querySelectorAll('main > div:not([hidden]) table tbody tr').length`));
  await passo('primeiras linhas', () => js(`[...document.querySelectorAll('main > div:not([hidden]) table tbody tr')].slice(0,3).map(tr=>[...tr.children].map(td=>td.textContent).join(' | '))`));
  await passo('chamou a IA?', () => js(`[...document.querySelectorAll('div,p')].some(d=>d.textContent.startsWith('🤖 Resposta da IA') || d.textContent.includes('Perguntando pra IA'))`));
  await foto('10-perguntas.png');
  if (process.env.CHAVE_FALSA) {
    await js(`localStorage.setItem('btd6:ia-chave', 'sk-ant-chave-falsa-de-teste')`);
    await passo('recarregar com chave falsa', () => js(`location.reload(), true`));
    await sleep(3000);
    await passo('aba perguntas', () => clicarTexto('nav button', 'Perguntas'));
    await sleep(800);
    await passo('situação da IA', () => js(`[...document.querySelectorAll('span')].map(s=>s.textContent).find(t=>t.startsWith('🤖 IA'))`));
    await passo('perguntar (melhor herói)', () => clicarTexto('button', 'qual o melhor herói pra CHIMPS?'));
    await sleep(5000);
    await passo('erro da IA mostrado', () => js(`[...document.querySelectorAll('p')].map(p=>p.textContent).find(t=>t.startsWith('🤖 '))`));
    await js(`localStorage.removeItem('btd6:ia-chave')`);
  }
}
for (const extra of (process.env.EXTRA || '').split(',').filter(Boolean)) {
  await passo('aba ' + extra, () => clicarTexto('nav button', extra));
  await foto(`x-${extra.replace(/\W+/g, '_')}.png`);
}

console.log('PASSOS:\n - ' + passos.join('\n - '));
console.log('ERROS/AVISOS NO CONSOLE:', erros.length ? '\n - ' + erros.join('\n - ') : 'nenhum');
ws.close(); chrome.kill();
process.exitCode = erros.length ? 1 : 0;
