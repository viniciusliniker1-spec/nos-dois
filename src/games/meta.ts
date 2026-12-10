import type { GameId } from '../sync'

/** Linha de status do cartão do Início. `action: true` = pede algo de você (o cartão sobe para o topo, com destaque). */
export interface HomeStatus { text: string; action?: boolean }

export interface GameMeta {
  id: GameId; name: string; tagline: string
  /** Cor de destaque do jogo (detalhe e ícone), sobre a base vinho/âmbar/creme. */
  accent: string
  path: string
}

// Ordem = ordem no Início quando nada pede ação.
export const GAME_META: Record<GameId, GameMeta> = {
  narradores: { id: 'narradores', name: 'Dois Narradores', tagline: 'Uma história a dois, cada um com um objetivo secreto.', accent: '#f2a65a', path: '/jogo/narradores' },
  detetive: { id: 'detetive', name: 'Detetive da Casa', tagline: 'Um muda um detalhe da casa, o outro tem até as 22h.', accent: '#8fbfae', path: '/jogo/detetive' },
  leilao: { id: 'leilao', name: 'Leilão de Tarefas', tagline: 'As tarefas da semana vão a leilão em Carinhos.', accent: '#e3c05a', path: '/jogo/leilao' },
  bolao: { id: 'bolao', name: 'Bolão da Vida', tagline: 'Previsões da semana, com grau de certeza.', accent: '#e58ca3', path: '/jogo/bolao' },
  cozinha: { id: 'cozinha', name: 'Cozinha às Cegas', tagline: 'Um tem a receita, o outro tem as mãos.', accent: '#ea8a62', path: '/jogo/cozinha' },
  encontro: { id: 'encontro', name: 'Encontro às Cegas Cruzado', tagline: 'Cada um escolhe metade do roteiro do encontro.', accent: '#8db6d8', path: '/jogo/encontro' },
}
