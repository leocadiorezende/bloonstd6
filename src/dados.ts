// Carrega os arquivos de data/*.json (o site recarrega sozinho quando eles mudam)
import towersJson from '../data/towers.json';
import heroesJson from '../data/heroes.json';
import bloonsJson from '../data/bloons.json';
import mapsJson from '../data/maps.json';
import roundsJson from '../data/rounds.json';
import type { Balao, Heroi, Macaco, Mapa, Propriedade, Rodada } from './tipos';

export const MACACOS = (towersJson as unknown as { macacos: Macaco[] }).macacos;
export const HEROIS = (heroesJson as unknown as { herois: Heroi[] }).herois;
export const BALOES = (bloonsJson as unknown as { baloes: Balao[] }).baloes;
export const PROPRIEDADES = (bloonsJson as unknown as { propriedades: Propriedade[] }).propriedades;
export const TIPOS_DANO = (bloonsJson as unknown as { tipos_dano: Record<string, Record<string, boolean> | string> }).tipos_dano;

export const MAPAS = (mapsJson as unknown as { mapas: Mapa[] }).mapas;
export const RODADAS = (roundsJson as unknown as { rodadas: Rodada[] }).rodadas;
export const REGRAS_XP = (roundsJson as unknown as { regras_xp: { bonus_mapa: Record<string, number> } }).regras_xp;
export const rodada = (n: number) => RODADAS.find((r) => r.rodada === n);

export const VERSOES = {
  towers: (towersJson as { versao_jogo: string }).versao_jogo,
  heroes: (heroesJson as { versao_jogo: string }).versao_jogo,
  bloons: (bloonsJson as { versao_jogo: string }).versao_jogo,
};

export const macacoPorId = (id: string) => MACACOS.find((m) => m.id === id);
export const balaoPorId = (id: string) => BALOES.find((b) => b.id === id);
