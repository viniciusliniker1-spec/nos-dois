// Página provisória ("em construção"). A Etapa B troca este arquivo pelo jogo de verdade:
// mantenha o export default (a página) e o export nomeado useHomeStatus (linha de status do Início).
import EmConstrucao from '../../platform/components/EmConstrucao'
import type { HomeStatus } from '../meta'

export default function Pagina() { return <EmConstrucao id="detetive" /> }

export function useHomeStatus(): HomeStatus | null { return null }
