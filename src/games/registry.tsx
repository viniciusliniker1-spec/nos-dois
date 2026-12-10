// Registro dos 6 jogos. Cada pasta `src/games/<id>/index.tsx` exporta:
//   export default function Pagina()          -> a página inteira do jogo (rota /jogo/<id>)
//   export function useHomeStatus()           -> HomeStatus | null (linha de status do cartão no Início)
// Nada aqui precisa mudar para um jogo novo ficar pronto: basta trocar o conteúdo do index.tsx da pasta.
import type { ComponentType } from 'react'
import type { GameId } from '../sync'
import { GAME_META } from './meta'
import type { GameMeta, HomeStatus } from './meta'
import NarradoresPage, { useHomeStatus as statusNarradores } from './narradores'
import DetetivePage, { useHomeStatus as statusDetetive } from './detetive'
import LeilaoPage, { useHomeStatus as statusLeilao } from './leilao'
import BolaoPage, { useHomeStatus as statusBolao } from './bolao'
import CozinhaPage, { useHomeStatus as statusCozinha } from './cozinha'
import EncontroPage, { useHomeStatus as statusEncontro } from './encontro'

export type { GameMeta, HomeStatus }
export interface GameInfo extends GameMeta {
  Page: ComponentType
  /** Hook (roda em todo render do Início): devolve a linha de status, ou null. */
  useHomeStatus: () => HomeStatus | null
}

export const GAMES: GameInfo[] = [
  { ...GAME_META.narradores, Page: NarradoresPage, useHomeStatus: statusNarradores },
  { ...GAME_META.detetive, Page: DetetivePage, useHomeStatus: statusDetetive },
  { ...GAME_META.leilao, Page: LeilaoPage, useHomeStatus: statusLeilao },
  { ...GAME_META.bolao, Page: BolaoPage, useHomeStatus: statusBolao },
  { ...GAME_META.cozinha, Page: CozinhaPage, useHomeStatus: statusCozinha },
  { ...GAME_META.encontro, Page: EncontroPage, useHomeStatus: statusEncontro },
]

/** Status de todos os jogos. A lista é constante, então a ordem dos hooks nunca muda. */
export function useGameStatuses(): Record<GameId, HomeStatus | null> {
  const out = {} as Record<GameId, HomeStatus | null>
  for (const g of GAMES) out[g.id] = g.useHomeStatus() // eslint-disable-line react-hooks/rules-of-hooks
  return out
}
