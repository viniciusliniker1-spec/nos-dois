import { useEffect, useState } from 'react'
import { useApp } from '../../platform/store'
import Narradores from './Narradores'
import type { NarrState } from './engine'
import type { HomeStatus } from '../meta'

export default Narradores

/** Linha de status do Início: de quem é a vez, ou o que falta para começar. */
export function useHomeStatus(): HomeStatus | null {
  const { adapter, me, partner } = useApp()
  const [st, setSt] = useState<NarrState | null>(null)
  useEffect(() => adapter.subscribeSession<NarrState>('narradores', setSt), [adapter])
  if (!st || !me || !partner || st.phase === 'done') return null
  const pn = st.names[partner.id] ?? partner.nickname
  if (st.phase === 'prep') {
    return st.ready[me.id] ? { text: `Esperando ${pn} ficar pronto` } : { text: 'Uma história espera o seu "Pronto"', action: true }
  }
  if (st.pause?.kind === 'accuse') return st.pause.by === me.id ? { text: 'Você está acusando', action: true } : { text: `${pn} está acusando`, action: true }
  if (st.pause?.kind === 'claim') return st.pause.by === me.id ? { text: `Esperando ${pn} confirmar` } : { text: `${pn} diz que cumpriu o objetivo`, action: true }
  return st.turn === me.id ? { text: 'Sua vez de narrar', action: true } : { text: `Vez de ${pn}` }
}
