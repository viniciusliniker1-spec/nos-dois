// Tipos do Encontro às Cegas Cruzado. Sem React, sem rede, sem relógio.

export type Periodo = 'M' | 'T' | 'E' | 'N' // manhã, tarde, entardecer, noite
export type Tema = 'sabor' | 'natureza' | 'cultura' | 'jogo' | 'criar' | 'movimento' | 'calma' | 'musica' | 'memoria' | 'descoberta'
export type Energia = 'calma' | 'media' | 'animada'
export type Sentido = 'visao' | 'audicao' | 'olfato' | 'paladar' | 'tato'
export type Cor = 'amarelo' | 'vermelho' | 'azul' | 'verde' | 'rosa' | 'laranja' | 'roxo' | 'branco'
export type Local = 'casa' | 'cob' | 'ar' // em casa, em lugar fechado fora de casa, ao ar livre

export interface Atividade {
  id: string
  titulo: string
  /** Texto do envelope, em tom de missão. */
  missao: string
  /** Custo estimado para o casal, em reais. */
  custo: number
  /** Duração em minutos. */
  dur: number
  /** 'pe' = dá para fazer a pé a partir de casa; 'carro' = precisa de carro, ônibus ou aplicativo. */
  desloc: 'pe' | 'carro'
  local: Local
  periodos: Periodo[]
  tema: Tema
  energia: Energia
  sentidos: Sentido[]
  cores: Cor[]
  tela: boolean
  novo: boolean
  nostalgia: boolean
  criativo: boolean
  conversa: boolean
  ceu: boolean
  silencio: boolean
  escrever: boolean
  refeicao: boolean
  doce: boolean
  lanche: boolean
  cozinha: boolean
  /** Tipo de lugar para o botão "Achar perto" (Google Maps). */
  busca?: string
}

export const PERIODO_NOME: Record<Periodo, string> = { M: 'manhã', T: 'tarde', E: 'fim de tarde', N: 'noite' }

/** Período do dia de um minuto-do-dia (valores >= 1440 contam como madrugada, ou seja, noite). */
export function periodoDe(min: number): Periodo {
  const m = ((min % 1440) + 1440) % 1440
  if (m >= 360 && m < 720) return 'M'
  if (m >= 720 && m < 1020) return 'T'
  if (m >= 1020 && m < 1140) return 'E'
  return 'N'
}

/** Contexto de um envelope dentro do roteiro: em que período do dia ele cai e a que horas começa. */
export interface Ctx { per: Periodo; min: number }
export type Pred = (a: Atividade, c: Ctx) => boolean

export type Regra =
  | { k: 'todas'; f: Pred }                                  // todo envelope cumpre (f não usa o contexto)
  | { k: 'alguma'; f: Pred; n: number }                      // pelo menos n envelopes cumprem
  | { k: 'max'; f: Pred; n: number }                         // no máximo n envelopes cumprem
  | { k: 'soma'; max?: number; min?: number }                // custo total do roteiro
  | { k: 'tamanho'; min?: number; max?: number }             // quantidade de envelopes
  | { k: 'cobre'; n: number; de: (a: Atividade) => string[] } // pelo menos n valores distintos no roteiro

export type Categoria =
  | 'orcamento' | 'sentidos' | 'cor' | 'tela' | 'novidade' | 'deslocamento' | 'ambiente'
  | 'comida' | 'criatividade' | 'nostalgia' | 'conversa' | 'ritmo' | 'horario'

export interface Carta {
  id: string
  categoria: Categoria
  titulo: string
  /** Explicação para quem escolhe. */
  texto: string
  /** 1 = fácil de cumprir, 3 = difícil. Ajuda a decidir qual restrição relaxar. */
  dificuldade: 1 | 2 | 3
  regra: Regra
  /** Linha que entra no envelope que cumpre a regra (só para regras do tipo "alguma"). */
  twist?: string
  /** Janela do encontro (minutos do dia): a carta só é sorteada se fizer sentido nela. */
  req?: (j: { ini: number; fim: number }) => boolean
}

export interface EnvelopeGerado {
  idx: number
  atividadeId: string
  titulo: string
  texto: string
  /** Linhas extras do envelope (regras que ele ajuda a cumprir). */
  regras: string[]
  busca?: string
  /** Minuto do dia previsto para começar. */
  inicioMin: number
  dur: number
  custo: number
}

export interface Roteiro {
  id: string
  titulo: string
  resumo: string
  perfil: string
  envelopes: EnvelopeGerado[]
  custo: number
  durTotal: number
  /** Ids das cartas que não deu para cumprir neste roteiro (vazio = cumpre as 4). */
  relaxadas: string[]
  aviso?: string
}

export interface ResultadoGeracao { roteiros: Roteiro[]; avisos: string[] }
