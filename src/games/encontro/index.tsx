import { useGameState, useSecrets } from '../../lib/hooks'
import { useClock } from '../../lib/useClock'
import { useApp } from '../../platform/store'
import Encontro from './Encontro'
import { GAME, PONTEIRO, envelopeAtual, jaFiz, kCartas, kPalpite, kVeto, momento, quando, roteiroEscolhido } from './engine'
import type { Encontro as Enc, Ponteiro } from './engine'
import { dayDiff } from '../../lib/clock'
import type { HomeStatus } from '../meta'

export default Encontro

/** Linha de status do Início: o que falta fazer ou quanto falta para o encontro. */
export function useHomeStatus(): HomeStatus | null {
  const { me, partner } = useApp()
  const { now } = useClock()
  const ponteiro = useGameState<Ponteiro>(GAME, PONTEIRO)
  const id = ponteiro.state?.id && ponteiro.state.id !== '_' ? ponteiro.state.id : '_'
  const enc = useGameState<Enc>(GAME, id)
  const cartas = useSecrets(GAME, kCartas(id), { tryReveal: false })
  const vetos = useSecrets(GAME, kVeto(id), { tryReveal: false })
  const palpites = useSecrets(GAME, kPalpite(id), { tryReveal: false })
  if (!me || !partner || ponteiro.state === undefined) return null
  const e = enc.state
  if (!e) return { text: 'Marquem um encontro às cegas' }
  const pn = partner.nickname
  const m = momento(e, now)
  if (m === 'cartas') {
    if (cartas.sent.length >= 2) return { text: 'Cartas escolhidas: abram para ver os 3 roteiros', action: true }
    return cartas.sent.includes(me.id) ? { text: `Esperando ${pn} escolher as cartas` } : { text: 'Escolha 2 das suas 3 cartas, em segredo', action: true }
  }
  if (m === 'roteiros') {
    if (vetos.sent.length >= 2) return { text: 'Vetos feitos: abram para ver o roteiro', action: true }
    return vetos.sent.includes(me.id) ? { text: `Esperando ${pn} vetar um roteiro` } : { text: 'Vete 1 dos 3 roteiros, em segredo', action: true }
  }
  if (m === 'espera') return { text: quando(e, now), action: dayDiff(now, e.inicio, e.tz) === 0 }
  if (m === 'dia') {
    const idx = envelopeAtual(e), n = roteiroEscolhido(e)?.envelopes.length ?? 0
    if (idx >= n) return { text: 'Todos os envelopes foram abertos', action: true }
    return jaFiz(e, idx, me.id) ? { text: `Esperando ${pn} no envelope ${idx + 1}` } : { text: `O envelope ${idx + 1} de ${n} espera vocês`, action: true }
  }
  if (m === 'adivinha') return palpites.sent.includes(me.id) ? { text: `Esperando o palpite de ${pn}` } : { text: `Adivinhe as 2 regras de ${pn}`, action: true }
  return null
}
