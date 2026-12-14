// Ferramenta de manutenção: baixa páginas do Bloons Wiki (bloons.fandom.com) e guarda em .wiki-cache/
// Não faz parte do site. Uso: node scripts/wiki.mjs (chamado pelos outros scripts)
import fs from 'node:fs';
import path from 'node:path';

const CACHE = path.resolve('.wiki-cache');
fs.mkdirSync(CACHE, { recursive: true });

const API = 'https://bloons.fandom.com/api.php';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function arquivo(tipo, pagina) {
  return path.join(CACHE, `${tipo}__${pagina.replace(/[^\w()'.-]+/g, '_')}.json`);
}

async function pedir(params) {
  const url = API + '?' + new URLSearchParams({ format: 'json', redirects: '1', ...params });
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'btd6-site-pessoal/1.0 (uso local)' } });
      if (r.ok) return await r.json();
    } catch {}
    await sleep(1000 * tentativa);
  }
  throw new Error('Falha ao baixar ' + url);
}

// prop = 'wikitext' ou 'text' (HTML já montado)
export async function pagina(nome, prop = 'wikitext') {
  const f = arquivo(prop, nome);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const d = await pedir({ action: 'parse', page: nome, prop });
  const out = d.error ? { erro: d.error.info } : { titulo: d.parse.title, conteudo: d.parse[prop]['*'] };
  fs.writeFileSync(f, JSON.stringify(out));
  await sleep(150);
  return out;
}

export async function modulo(nome) {
  const f = arquivo('module', nome);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const d = await pedir({ action: 'query', prop: 'revisions', rvprop: 'content|timestamp', rvslots: 'main', titles: nome });
  const p = Object.values(d.query.pages)[0];
  const out = { titulo: nome, editado_em: p.revisions[0].timestamp, conteudo: p.revisions[0].slots.main['*'] };
  fs.writeFileSync(f, JSON.stringify(out));
  return out;
}

// HTML -> texto simples
export function htmlParaTexto(h) {
  return h
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
    .replace(/<br\s*\/?>|<\/p>|<\/tr>|<\/li>|<\/div>|<\/td>|<\/th>|<\/h\d>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n');
}

// Remove marcação wiki simples: [[a|b]] -> b, {{Tpl}} -> '', '''x''' -> x
export function limparWiki(s) {
  if (!s) return s;
  return s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<abbr[^>]*>|<\/abbr>/g, '')
    .replace(/<br\s*\/?>/g, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/'''?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Lê os campos "|chave = valor" do primeiro {{Infobox ...}}
export function infobox(w) {
  const i = w.search(/\{\{\s*Infobox[ _/]/i);
  if (i < 0) return {};
  let nivel = 0, j = i;
  for (; j < w.length - 1; j++) {
    if (w[j] === '{' && w[j + 1] === '{') { nivel++; j++; }
    else if (w[j] === '}' && w[j + 1] === '}') { nivel--; j++; if (nivel === 0) break; }
  }
  const corpo = w.slice(i + 2, j - 1);
  const campos = {};
  let atual = null, prof = 0, buf = '';
  // divide nos "|" de nível zero
  const partes = [];
  for (let k = 0; k < corpo.length; k++) {
    const c = corpo[k], n = corpo[k + 1];
    if ((c === '{' && n === '{') || (c === '[' && n === '[')) { prof++; buf += c + n; k++; continue; }
    if ((c === '}' && n === '}') || (c === ']' && n === ']')) { prof--; buf += c + n; k++; continue; }
    if (c === '|' && prof === 0) { partes.push(buf); buf = ''; continue; }
    buf += c;
  }
  partes.push(buf);
  for (const p of partes.slice(1)) {
    const m = p.match(/^\s*([^=]+?)\s*=([\s\S]*)$/);
    if (m) campos[m[1].trim().toLowerCase()] = m[2].trim();
  }
  return campos;
}
