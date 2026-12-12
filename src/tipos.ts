export type Dificuldade = 'easy' | 'medium' | 'hard' | 'impoppable';
export type Preco = Record<Dificuldade, number>;
export type Nome = { en: string; pt: string };
export type Cap = 'camo' | 'lead' | 'purple' | 'black' | 'white' | 'frozen' | 'moab' | 'lead_e_preto';
export type Categoria = 'Primary' | 'Military' | 'Magic' | 'Support';

export interface ComVerificar {
  verificar: boolean;
  verificar_campos: string[];
}

export interface Stats {
  dano: number | null;
  perfuracao: number | string | null;
  projeteis: number | null;
  recarga_s: number | null;
  alcance: number | string | null;
}

export interface Upgrade extends ComVerificar {
  tier: number;
  nome: Nome;
  preco: Preco;
  xp_desbloqueio: number | null;
  descricao_jogo: string | null;
  efeito: string;
  efeito_wiki: string | null;
  muda: Partial<Stats> & { tipo_dano?: string[]; [k: string]: unknown };
  ganha: string[];
  habilidade: string | null;
}

export interface Caminho {
  caminho: 'top' | 'middle' | 'bottom';
  upgrades: Upgrade[];
}

export interface Macaco extends ComVerificar {
  id: string;
  nome: Nome;
  categoria: Categoria;
  onde_coloca: 'terra' | 'agua' | 'ambos';
  preco: Preco;
  tipo_dano: string[];
  stats: Stats;
  capacidades: Partial<Record<Cap, boolean>>;
  paragon: string | null;
  fontes: string[];
  caminhos: Caminho[];
}

export interface NivelHeroi {
  nivel: number;
  xp: number | null;
  descricao_jogo: string | null;
  efeito: string;
  efeito_wiki: string | null;
  muda: Record<string, unknown>;
  ganha: string[];
}

export interface Heroi extends ComVerificar {
  id: string;
  nome: Nome;
  estilo: string;
  preco: Preco;
  capacidades: Partial<Record<Cap, boolean>>;
  stats: Stats;
  renda_por_rodada?: Record<string, number>;
  niveis: NivelHeroi[];
  habilidades: { nivel: number | null; nome: string }[];
  fontes: string[];
}

export interface Balao extends ComVerificar {
  id: string;
  nome: Nome;
  classe: 'normal' | 'moab';
  vida: number;
  vida_fortified?: number;
  rbe: number | null;
  rbe_fortified?: number;
  velocidade: number;
  filhos: { id: string; qtd: number; props?: string[] }[];
  imunidades: string[];
  exige: Cap[];
  detalhe: string;
  nota_verificar?: string;
}

export interface Propriedade extends ComVerificar {
  id: string;
  nome: Nome;
  efeito: string;
  exige: Cap[];
  multiplicador_vida?: number;
}

export type DificuldadeMapa = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export interface Mapa extends ComVerificar {
  id: string;
  nome: Nome;
  dificuldade: DificuldadeMapa;
  bonus_xp: number;
  update: number | null;
  agua: boolean | null;
  entradas: number | null;
  saidas: number | null;
  comprimento_rbs: number | null;
  detalhes_wiki: Record<string, string | null>;
  mecanica: string | null;
  grade: { colunas: number; linhas: number };
  caminho: [number, number][][] | null;
  caminho_fonte: string | null;
  fontes: string[];
}

export interface Rodada extends ComVerificar {
  rodada: number;
  texto_wiki: string;
  baloes: { id: string; qtd: number; props: string[] }[];
  xp: number;
  rbe: number | null;
  dinheiro_estouros: number | null;
  dinheiro_total: number | null;
  ameacas: string[];
  nota?: string;
}
