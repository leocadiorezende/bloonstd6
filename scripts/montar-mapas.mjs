// Monta data/maps.json: lista e dificuldade do docs/regras-base.md, conferidas com o quadro de cada mapa no Bloons Wiki.
// Os caminhos desenhados ficam em scripts/caminhos-mapas.json (traçados a partir de prints do jogo) e são preservados.
import fs from 'node:fs';
import { infobox, limparWiki } from './wiki.mjs';
import { MAPAS, paginaMapa } from './baixar-mapas.mjs';

const id = (s) => s.toLowerCase().replace(/[#']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const caminhos = fs.existsSync('scripts/caminhos-mapas.json') ? JSON.parse(fs.readFileSync('scripts/caminhos-mapas.json', 'utf8')) : {};
// nome em português tirado dos arquivos do jogo (scripts/montar-areas-mapas.mjs)
const areasIndice = fs.existsSync('data/areas-indice.json') ? JSON.parse(fs.readFileSync('data/areas-indice.json', 'utf8')).mapas : {};

// update em que o mapa entrou (docs/regras-base.md, seção 6)
const UPDATE_DOC = { 'Spa Pits': 48, "Three Mines 'Round": 51, 'Skull Tweak': 55, 'Lost Crevasse': 50, 'Scrapyard Derby': 58, 'Sunset Gulch': 49, 'Party Parade': 53, 'Mushroom Grotto': 54, Ascent: 56, 'Ship Capture': 57, 'Tricky Tracks': 52 };
// mecânicas citadas no docs/regras-base.md
const MECANICA_DOC = {
  'The Cabin': 'Tem objetos removíveis (ex.: carro por $500).',
  Skates: 'Libera água depois.', 'Ship Capture': 'Libera água depois (abrindo a escotilha).',
  Quarry: 'Ganha uma segunda entrada a partir da rodada 39.', 'Sunset Gulch': 'Ganha uma segunda entrada a partir da rodada 39.',
  Geared: 'O terreno gira.', Balance: '8 entradas, 2 ativas por vez.', 'Last Resort': 'As pistas trocam a cada rodada.',
  Erosion: 'A borda cai na água e leva as torres junto.', "Three Mines 'Round": 'Dá pra minerar cristais por dinheiro.',
};
const XP = { Beginner: 1.0, Intermediate: 1.1, Advanced: 1.2, Expert: 1.3 };
// água com condição (campo "Water?" do wiki + docs/regras-base.md). agua = se dá pra usar macaco de água.
const AGUA_COND = {
  'One Two Tree': { agua: true, nota: 'A água só aparece a partir da rodada 4.' },
  Cracked: { agua: true, nota: 'A água só fica livre depois de remover a pedra (custa dinheiro).' },
  Encrypted: { agua: true, nota: 'A água do altar militar só aceita macacos Militares; as outras águas aceitam qualquer macaco de água.' },
  'Ship Capture': { agua: true, nota: 'A água só fica livre depois de remover a escotilha (custa dinheiro).' },
  Skates: { agua: true, nota: 'Parte da água já começa livre; a água da direita só libera depois de tirar o gelo (removível de $500 no Médio).' },
  '#Ouch': { agua: true, nota: 'O wiki diz "Yes (Removable)": a água depende de um objeto removível. ⚠ Conferir no jogo.' },
  Ravine: { agua: true, nota: 'A água do rio é livre pra macaco de água, mas fica cercada por paredes que bloqueiam a visão: lá embaixo o macaco quase não enxerga os balões (é isso que o wiki chama de "bloqueada").' },
};

const sim = (t) => (/^yes/i.test(t) ? true : /^no/i.test(t) ? false : null);
const primeiroNum = (t) => { const m = (t || '').match(/\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };

const mapas = [];
const avisos = [];
for (const [dif, lista] of Object.entries(MAPAS)) {
  for (const nome of lista) {
    const p = await paginaMapa(nome);
    const ib = p ? infobox(p.conteudo) : {};
    const f = (k) => limparWiki(ib[k.toLowerCase()] || '');
    const difWiki = f('Difficulty');
    const verif = ['nome.pt'];
    if (!p) { verif.push('dificuldade'); avisos.push('Sem página no wiki: ' + nome); }
    else if (difWiki && !difWiki.toLowerCase().startsWith(dif.toLowerCase())) { verif.push('dificuldade'); avisos.push(`${nome}: doc diz ${dif}, wiki diz ${difWiki}`); }
    const mid = id(nome);
    if (/^yes./i.test(limparWiki(ib['water?'] || '')) && !AGUA_COND[nome]) avisos.push(`${nome}: água com condição no wiki ("${limparWiki(ib['water?'])}"), falta pôr em AGUA_COND`);
    const cam = caminhos[mid];
    if (!cam) verif.push('caminho');
    if (areasIndice[mid]) verif.splice(verif.indexOf('nome.pt'), 1);
    const detalhes = {
      agua: f('Water?') || null,
      entradas: f('Entrances') || null,
      saidas: f('Exits') || null,
      removiveis: f('Removable Object?') || null,
      terreno: f('Terrain') || null,
      tipo: f('Type') || null,
    };
    mapas.push({
      id: mid,
      nome: { en: nome, pt: areasIndice[mid]?.nome_pt ?? nome },
      dificuldade: dif,
      bonus_xp: XP[dif],
      update: UPDATE_DOC[nome] ?? null,
      agua: AGUA_COND[nome]?.agua ?? sim(detalhes.agua || ''),
      agua_nota: AGUA_COND[nome]?.nota ?? null,
      entradas: primeiroNum(detalhes.entradas),
      saidas: primeiroNum(detalhes.saidas),
      comprimento_rbs: primeiroNum(f('Length')),
      detalhes_wiki: detalhes,
      mecanica: MECANICA_DOC[nome] || null,
      grade: { colunas: 20, linhas: 12 },
      caminho: cam ? cam.trilhas : null,
      caminho_fonte: cam ? cam.fonte : null,
      fontes: ['docs/regras-base.md', p ? `https://bloons.fandom.com/wiki/${encodeURIComponent(p.titulo.replace(/ /g, '_'))}` : null].filter(Boolean),
      verificar: true,
      verificar_campos: verif,
    });
  }
}

fs.writeFileSync('data/maps.json', JSON.stringify({
  _sobre: 'Mapas do Bloons TD 6. A lista e a dificuldade vêm do docs/regras-base.md e foram conferidas com o Bloons Wiki. "caminho" = lista de trilhas; cada trilha é uma lista de pontos [x, y] em % da imagem do mapa (0 a 100, da esquerda pra direita e de cima pra baixo), na ordem em que os balões andam. Mapas sem caminho mostram só a grade. A grade tem 20 colunas (A a T) e 12 linhas (1 a 12). Imagem do mapa: public/img/maps/<id>.png (você coloca o print). comprimento_rbs = quantos segundos um balão vermelho leva pra atravessar o mapa (wiki).',
  versao_jogo: '58.2',
  consultado_em: new Date().toISOString().slice(0, 10),
  mapas,
}, null, 2) + '\n');
console.log('Mapas:', mapas.length, '| com caminho:', mapas.filter((m) => m.caminho).length, '| avisos:', avisos.length ? '\n - ' + avisos.join('\n - ') : 'nenhum');
