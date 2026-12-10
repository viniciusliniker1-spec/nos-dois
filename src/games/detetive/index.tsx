import Detetive from './Detetive'
import { useHomeStatusDetetive } from './hooks'
import type { HomeStatus } from '../meta'

export default Detetive

/** Linha de status do Início: papel de hoje e o que falta para você (ver `linhaDeStatus` no engine). */
export function useHomeStatus(): HomeStatus | null { return useHomeStatusDetetive() }
