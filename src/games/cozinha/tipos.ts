// Tipos do jogo Cozinha às Cegas.
export type Nivel = 'facil' | 'medio' | 'ousado'
/** O que torna a etapa perigosa: faca/ralador/lâmina, fogo ou panela quente, óleo quente, forno/micro-ondas, vapor e pressão. */
export type Perigo = 'faca' | 'fogo' | 'oleo' | 'forno' | 'vapor'

export interface IngredienteReceita { id: string; qtd: string; opcional?: boolean; /** nome livre (receitas da família com item fora do catálogo) */ nome?: string }
export interface Etapa { texto: string; /** minutos previstos para a etapa */ min: number; perigo?: Perigo }
export interface Receita {
  id: string; nome: string; nivel: Nivel
  rendimento: string
  /** soma dos minutos das etapas */
  minutos: number
  ingredientes: IngredienteReceita[]
  etapas: Etapa[]
  /** só nas receitas da família */
  autoria?: string
  familia?: boolean
}

export const NIVEL_NOME: Record<Nivel, string> = { facil: 'Fácil', medio: 'Médio', ousado: 'Ousado' }
export const PERIGO_NOME: Record<Perigo, string> = {
  faca: 'Faca ou lâmina', fogo: 'Fogo e panela quente', oleo: 'Óleo quente', forno: 'Forno ou micro-ondas', vapor: 'Vapor e água fervente',
}
