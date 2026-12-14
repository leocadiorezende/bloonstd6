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
  descricao_jogo_pt?: string | null; // texto oficial em português (arquivos do jogo)
  muda: Partial<Stats> & { tipo_dano?: string[]; [k: string]: unknown };
  ganha: string[];
  habilidade: string | null;
}

export interface Caminho {
  caminho: 'top' | 'middle' | 'bottom';
  upgrades: Upgrade[];
}

/** Espaço que o macaco ocupa no chão, em unidades do mapa (círculo ou retângulo centrado nele). */
export type Tamanho = { formato: 'circulo'; raio: number } | { formato: 'retangulo'; largura_x: number; largura_z: number };

export interface Macaco extends ComVerificar {
  id: string;
  nome: Nome;
  categoria: Categoria;
  onde_coloca: 'terra' | 'agua' | 'ambos';
  tamanho?: Tamanho; // espaço no chão (arquivos do jogo)
  classe_tamanho?: string; // pequeno, medio, grande, extra_grande (algumas áreas só aceitam alguns)
  tamanho_upgrades?: { versao: string; tamanho: Tamanho; onde_coloca: 'terra' | 'agua' | 'ambos' }[];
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
  xp: number | null; // XP pra subir do nível anterior pra este
  xp_total?: number; // XP somado desde o nível 1 (arquivos do jogo)
  descricao_jogo: string | null;
  descricao_jogo_pt?: string | null;
  efeito: string;
  efeito_wiki: string | null;
  muda: Record<string, unknown>;
  ganha: string[];
}

export interface Heroi extends ComVerificar {
  id: string;
  nome: Nome;
  estilo: string;
  onde_coloca: 'terra' | 'agua' | 'ambos';
  tamanho?: Tamanho;
  classe_tamanho?: string;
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
  agua_nota: string | null; // quando a água depende de algo (rodada, objeto removível, só Militares...)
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

/** Áreas do mapa tiradas dos arquivos do jogo (data/areas/<id>.json). Coordenadas do jogo: x -155..155, z -115..115. */
export type TipoArea = 'pista' | 'agua' | 'terra' | 'proibido' | 'clicavel_easter_egg' | 'bloqueia_visao';
export interface AreaMapa {
  nome: string;
  tipo: TipoArea;
  altura?: number; // num ponto vale a área mais alta (empate: terra < água < proibido < pista)
  desligada: boolean;
  quando: string | null;
  bloqueia_visao?: boolean;
  so_categorias?: string[]; // só aceita macacos dessas categorias (Primary, Military, Magic, Support)
  so_tamanhos?: string[]; // só aceita macacos desses tamanhos (pequeno, medio, grande, extra_grande)
  nao_tamanhos?: string[]; // não aceita macacos desses tamanhos
  nao_macacos?: string[]; // não aceita esses macacos (ids)
  bonus?: string[]; // bônus pro macaco que fica aqui
  poligonos: [number, number][][];
  circulos: [number, number, number][]; // [x, z, raio]
}
export interface CaminhoMapa {
  nome: string;
  ativo_no_inicio: boolean;
  principal?: boolean; // pista dos balões comuns no começo da partida
  usado_por: string | null;
  quando: string | null;
  pontos: [number, number][];
}
export interface RemovivelMapa {
  nome: string;
  tipo: string | null;
  preco_por_dificuldade: { facil: number; medio: number; dificil: number; impoppable: number } | null;
  preco_base: number | null;
  aparece_no_inicio: boolean;
  quando_aparece: string | null;
  easter_egg: boolean;
  posicao: { centro: [number, number]; caixa: [number, number, number, number]; lado?: string } | null;
  vira_depois_de_remover: string | null;
  areas_liberadas: string[];
  rodadas_para_terminar?: number;
  dinheiro_que_devolve?: number;
  aumento_de_preco?: number;
  obs_dados?: string; // aviso: o resultado de remover pode não bater com o jogo
}
export interface AreasMapa {
  id: string;
  id_interno: string;
  numero_no_jogo: number;
  nome_pt: string;
  versao_jogo: string | null;
  dificuldade_no_jogo?: string | null;
  tem_agua_no_jogo?: boolean | null;
  terreno_padrao: 'terra' | 'agua' | 'proibido';
  comprimento_na_tela?: number; // quanto da rota de um balão aparece na tela (unidades do mapa)
  caminho_confiavel?: boolean; // false = o caminho veio incompleto dos arquivos: usa a área da pista
  velocidade_mapa?: number; // o mapa acelera os balões (Oficina 1,5×)
  pista_pelo_caminho?: boolean; // a faixa do caminho vale como pista (Erosão)
  removiveis_constroem?: boolean; // os "removíveis" são prédios pra construir (Altas Finanças)
  ordem_das_pistas?: string | null;
  o_que_muda?: string[];
  caminhos: CaminhoMapa[];
  areas: AreaMapa[];
  removiveis: RemovivelMapa[];
}

export interface Rodada extends ComVerificar {
  rodada: number;
  texto: string; // balões da rodada em português (arquivos do jogo)
  texto_wiki?: string; // como o Bloons Wiki escreve (só nas rodadas normais)
  baloes: { id: string; qtd: number; props: string[] }[];
  xp: number;
  rbe: number | null;
  dinheiro_estouros: number | null;
  dinheiro_total: number | null;
  ameacas: string[];
  duracao_s?: number; // segundo em que sai o último balão (velocidade 1x)
  /** Fila de cada grupo: [balão, propriedades separadas por vírgula, quantos, segundo do 1º, segundo do último] (arquivos do jogo). */
  grupos_tempo?: [string, string, number, number, number][];
  nota?: string;
}

/* ---------- Força do jogo (data/forca.json, scripts/aplicar-forca.mjs) ---------- */
/** Uma linha de ataque: um projétil que causa dano, com quantos saem por tiro e o peso. */
export interface LinhaForca {
  o: string; // de onde vem (nome do ataque, sub-torre ou habilidade)
  r: number; // segundos entre tiros
  n: number; // projéteis por tiro
  d: number; // dano por acerto
  p: number; // perfuração (999 = sem limite)
  m?: [number, number]; // bônus contra MOAB [soma, multiplica]
  c?: [number, number]; // bônus contra Cerâmica [soma, multiplica]
  e?: number; // bônus contra balão atordoado/grudado (já com o peso)
  a?: 1 | 2; // 1 = só MOAB; 2 = não acerta MOAB
  t?: number; // dano contínuo por aplicação
  tps?: number; // dano contínuo máximo por segundo num balão (efeito de vários tiques: pegar de novo renova)
  z?: 1; // anda pela pista (zumbis do Necromante)
  ne?: string[]; // o que esse dano não estoura
  f?: number; // peso (arma alternada, limitada, habilidade = duração ÷ recarga)
  h?: 1; // vem de habilidade
  mata?: 1; // destrói o balão de uma vez (dano 9999999 no jogo)
  g?: 1; // zona na pista (Espírito da Floresta): pega todos os balões que passam, até PERFURACAO_ZONA por tique
}
export interface PocaoForca { d: number; p: number; vel: number; dura: number; cap: number; bloq: number; r: number; ign: string[] }
/** Buff que uma montagem dá pros outros macacos (ou pra ela mesma). */
export interface BuffForca {
  k: 'vel' | 'perf' | 'perfx' | 'dano' | 'danox' | 'brew' | 'zumbi';
  v: number;
  up: number; // parte do tempo em que vale (habilidade = duração ÷ recarga)
  raio: number; // 0 = mapa todo
  uniq: string; // buffs com o mesmo nome não somam (vale o maior)
  cat?: Categoria[]; nao_cat?: Categoria[]; ids?: string[];
  si?: 1; // vale também pro próprio macaco
  so_eu?: 1; // só pro próprio macaco (Tiro Rápido do Quincy)
  h?: 1; // vem de habilidade
  brew?: PocaoForca;
}
export interface EntradaForca { l: LinhaForca[]; b?: BuffForca[]; alcance?: number }
/** Regras de grau do Paragon (paragonDegreeData.json do jogo). */
export interface GrausParagon {
  powerDegreeRequirements: number[]; maxPowerFromMoneySpent: number; moneySpentOverX: number; maxPowerFromTier5Count: number; tier5TowersMultByX: number;
  attackCooldownReductionX: number; piercePercentPerDegree: number; pierceIncreasePerDegree: number; damagePercentPerDegree: number; damageIncreaseForDegrees: number;
}
export interface ArquivoForca { versao_jogo: string; macacos: Record<string, Record<string, EntradaForca>>; herois: Record<string, Record<string, EntradaForca>>; paragon_graus?: GrausParagon }

export type EfeitoMK =
  | { tipo: 'dinheiro_inicial'; valor: number }
  | { tipo: 'torre_gratis'; torre: string }
  | { tipo: 'desconto_base'; torres: string[]; valor: number }
  | { tipo: 'desconto_base_pct'; torres?: string[]; categoria?: Categoria; herois?: boolean; pct: number }
  | { tipo: 'desconto_upgrade'; torre: string; caminho: number; tier: number; valor: number; so_primeiro?: boolean }
  | { tipo: 'desconto_primeiro'; torres: string[]; valor: number }
  | { tipo: 'desconto_primeiro_pct'; categoria: Categoria; pct: number }
  | { tipo: 'perfuracao'; torres: string[]; valor: number; tier_min?: number }
  | { tipo: 'velocidade'; torres?: string[]; todas?: boolean; herois?: boolean; pct: number }
  | { tipo: 'capacidade'; torres?: string[]; categoria?: Categoria; cap: Cap }
  | { tipo: 'heroi_nivel_inicial'; nivel: number };

export interface PontoMK extends ComVerificar {
  id: string;
  nome: Nome;
  arvore: 'Primary' | 'Military' | 'Magic' | 'Support' | 'Heroes' | 'Powers';
  requisitos: string[];
  pontos_na_arvore: number | null;
  custo_mm: number | null;
  efeito: string; // texto oficial em português (arquivos do jogo)
  efeito_wiki: string;
  descricao_jogo?: string; // texto oficial em inglês
  ordem?: number; // posição na árvore do jogo
  efeitos_jogo?: Record<string, unknown>[]; // modificadores do jogo com os valores
  nota_verificar?: string;
  adicionado_em: string | null;
  simulador: EfeitoMK | EfeitoMK[] | null;
}

/* ---------- Chefões (data/chefoes.json, arquivos do jogo) ---------- */
export interface SoltoChefe {
  balao?: string; props?: string[]; // balão normal do site (red, ceramic...)
  lacaio?: string; vida?: number; moab?: boolean; // lacaio do chefe (alma do Lych, rocha do Dreadbloon...)
  qtd: number;
  vezes?: number; por_pct?: number; a_cada_s?: number; // uma vez / a cada 1% de vida perdida / de tempos em tempos
  origem: string;
}
export interface TierChefe {
  tier: number; vida: number; velocidade: number; velocidade_x_vermelho: number; raio: number;
  camo: boolean; fortificado: boolean; exige: Cap[]; propriedades: string[]; nao_estouram: string[];
  invulneravel_de_inicio: boolean; pausa_s: number; armadura: number; cura: { pct: number; a_cada_s: number } | null;
  soltos: SoltoChefe[]; incertos: string[];
  caveiras: { pct: number; textos: string[] }[];
  habilidades: { quando: string; textos: string[] }[];
  passivos: string[];
}
export interface Chefe {
  id: string; id_jogo: string; ordem: number; nome: Nome; titulo: Nome; descricao: Nome;
  normal: TierChefe[]; elite: TierChefe[];
  diferencas_elite: { tier: number; muda: unknown[] }[];
  lacaios: { id_jogo: string; vida: number; velocidade_x_vermelho: number }[];
}
export interface ArquivoChefes {
  versao_jogo: string; fonte: string;
  regras: { texto: { pt: string; en: string }; resumo: string; rodada_primeiro_tier: number; rodadas_entre_tiers: number; rodadas_pra_derrotar: number; vida_coop_por_jogador_pct: number; fonte_rodadas: string };
  chefoes: Chefe[];
}
