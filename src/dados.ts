// Carrega os arquivos de data/*.json (o site recarrega sozinho quando eles mudam)
import towersJson from '../data/towers.json';
import heroesJson from '../data/heroes.json';
import bloonsJson from '../data/bloons.json';
import mapsJson from '../data/maps.json';
import roundsJson from '../data/rounds.json';
import roundsAbrJson from '../data/rounds-abr.json';
import knowledgeJson from '../data/knowledge.json';
import areasIndiceJson from '../data/areas-indice.json';
import modosJson from '../data/modos.json';
import paragonsJson from '../data/paragons.json';
import forcaJson from '../data/forca.json';
import fazendaJson from '../data/fazenda.json';
import lentidaoJson from '../data/lentidao.json';
import sheriffJson from '../data/sheriff.json';
import recomendadosWikiJson from '../data/recomendados-wiki.json';
import type { ArquivoForca, Balao, Heroi, Macaco, Mapa, PontoMK, Propriedade, Rodada } from './tipos';

/** Linhas de ataque e buffs de cada montagem e de cada nível de herói (arquivos do jogo, scripts/aplicar-forca.mjs). */
export const FORCA = forcaJson as unknown as ArquivoForca;

/** Renda de cada montagem da Fazenda de Bananas (arquivos do jogo, scripts/aplicar-renda.mjs). */
export interface RendaFazenda { bananas: number; valor: number; bonus: number; fixo: number; banco: { capacidade: number; juros: number } | null; central: number; mercado: number; auto: boolean }
export const FAZENDA = (fazendaJson as unknown as { montagens: Record<string, RendaFazenda> }).montagens;

/** Um efeito de lentidão/atordoar/congelar/empurrar (data/lentidao.json): texto em português e bônus de força (n = comuns, m = MOABs). */
export interface ItemLentidao { onde: string; linhas: string[]; ef: { id: string; k: string; n: number; m: number }[]; montagens: string[] }
export interface ArquivoLentidao {
  versao_jogo: string; regras: string[];
  macacos: Record<string, ItemLentidao[]>; herois: Record<string, ItemLentidao[]>;
  melhores_moab: { id: string; montagem: string; m: number; texto: string }[];
}
export const LENTIDAO = lentidaoJson as unknown as ArquivoLentidao;

/** Sheriff: heroína do modo Fronteira (data/sheriff.json). Só nível 1; melhora com equipamentos. */
export interface Sheriff {
  versao_jogo: string; id: string; nome: { pt: string; en: string }; resumo: string; alcance: number;
  pode_estourar: Record<string, boolean>;
  ataques: { nome: string; recarga_s: number; projeteis: number; dano: number; perfuracao: number; tipo_dano: string; nao_estoura: string[]; extra: string[] }[];
  habilidade: string;
  equipamentos: { id: string; grupo: string; nivel: number; nome: { pt: string; en: string }; efeito: { pt: string; en: string } }[];
  como_ganha: { pt: string; en: string } | null;
  lentidao: ItemLentidao[];
  fonte: string;
}
export const SHERIFF = sheriffJson as unknown as Sheriff;
/** Heróis e montagens que o Bloons Wiki recomenda em cada mapa (scripts/aplicar-wiki-recomendados.mjs). */
export const RECOMENDADOS_WIKI = recomendadosWikiJson as unknown as { gerado_em: string; mapas: Record<string, { pagina: string; herois: string[]; montagens: { id: string; cp: [number, number, number] }[] }> };

/** Paragon de cada macaco (pelo id do macaco): nome, preço por dificuldade e frase do jogo. */
export interface Paragon { nome: { en: string; pt: string | null }; preco: Record<'easy' | 'medium' | 'hard' | 'impoppable', number>; descricao_jogo: string | null }
export const PARAGONS = (paragonsJson as unknown as { paragons: Record<string, Paragon> }).paragons;

export const MACACOS = (towersJson as unknown as { macacos: Macaco[] }).macacos;
export const HEROIS = (heroesJson as unknown as { herois: Heroi[] }).herois;
export const BALOES = (bloonsJson as unknown as { baloes: Balao[] }).baloes;
export const PROPRIEDADES = (bloonsJson as unknown as { propriedades: Propriedade[] }).propriedades;
export const TIPOS_DANO = (bloonsJson as unknown as { tipos_dano: Record<string, Record<string, boolean> | string> }).tipos_dano;

export const MAPAS = (mapsJson as unknown as { mapas: Mapa[] }).mapas;
/** Regras de cada modo tiradas dos arquivos do jogo (data/modos.json). */
export const MODOS_JOGO = (modosJson as unknown as { modos: unknown[] }).modos;
/** Velocidade base de cada balão (unidades do mapa por segundo), pelo nome em inglês: Red = 25. */
export const VELOCIDADE_BALOES = (modosJson as unknown as { velocidade_baloes: Record<string, number> }).velocidade_baloes;
/** Mapas com as áreas do jogo (terra, água, proibido) em data/areas/<id>.json. */
export const MAPAS_COM_AREAS = new Set(Object.keys((areasIndiceJson as { mapas: Record<string, unknown> }).mapas));
/** Posição do mapa na lista do jogo (só nos mapas que já vieram dos arquivos do jogo). */
export const NUMERO_NO_JOGO: Record<string, number> = Object.fromEntries(
  Object.entries((areasIndiceJson as { mapas: Record<string, { numero_no_jogo: number }> }).mapas).map(([id, v]) => [id, v.numero_no_jogo]),
);
export const RODADAS = (roundsJson as unknown as { rodadas: Rodada[] }).rodadas;
/** Rodadas Alternativas de Balões (modo ABR), arquivos do jogo. */
export const RODADAS_ABR = (roundsAbrJson as unknown as { rodadas: Rodada[] }).rodadas;
export const REGRAS_XP = (roundsJson as unknown as { regras_xp: { bonus_mapa: Record<string, number> } }).regras_xp;
export const rodada = (n: number) => RODADAS.find((r) => r.rodada === n);

export const MK = (knowledgeJson as unknown as { pontos: PontoMK[] }).pontos;
export const MK_ULTIMO = (knowledgeJson as unknown as { ultimo_update: { versao: string; data: string; pontos_novos: string[] } }).ultimo_update;
export const MK_VERSAO = (knowledgeJson as { versao_jogo: string }).versao_jogo;

export const VERSOES = {
  towers: (towersJson as { versao_jogo: string }).versao_jogo,
  heroes: (heroesJson as { versao_jogo: string }).versao_jogo,
  bloons: (bloonsJson as { versao_jogo: string }).versao_jogo,
};

export const macacoPorId = (id: string) => MACACOS.find((m) => m.id === id);
export const heroiPorId = (id: string) => HEROIS.find((h) => h.id === id);
export const mapaPorId = (id: string) => MAPAS.find((m) => m.id === id);
export const balaoPorId = (id: string) => BALOES.find((b) => b.id === id);
