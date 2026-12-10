// Liquidação preguiçosa e idempotente: quem abrir o app primeiro depois do fim da semana fecha a conta.
// Ids de transação e de partida são determinísticos, e o estado só ganha `settled` uma vez (compare-and-swap).
import type { SyncAdapter } from '../../sync'
import { needsSettle, settleWeek, settlementMatch, settlementTxs } from './engine'
import type { Answers, WeekState } from './engine'

export const GAME = 'bolao' as const
export interface AnswersPayload { answers: Answers }

const running = new Set<string>()

export async function settleOne(adapter: SyncAdapter, state: WeekState, now: number): Promise<void> {
  try { await adapter.revealSecrets(GAME, state.week) } catch { /* ainda não dá */ }
  const revealed = await adapter.getRevealed<AnswersPayload>(GAME, state.week)
  const answers = Object.fromEntries(state.members.map((m) => [m, revealed[m]?.answers ?? null]))
  const settled = settleWeek(state, answers, now)
  for (const tx of settlementTxs(state, settled)) await adapter.addTx(tx)
  const match = settlementMatch(state, settled)
  if (match) await adapter.saveMatch(match)
  await adapter.updateState<WeekState>(GAME, state.week, (prev) => (!prev || prev.settled ? prev : { ...prev, settled }))
}

/** Liquida toda semana já encerrada e ainda aberta. Devolve quantas liquidou (neste aparelho). */
export async function settlePastWeeks(adapter: SyncAdapter, now: number, tz: string): Promise<number> {
  const all = await adapter.listStates<WeekState>(GAME, '')
  let n = 0
  for (const { state } of all) {
    if (!needsSettle(state, now, tz) || running.has(state.week)) continue
    running.add(state.week)
    try { await settleOne(adapter, state, now); n++ } catch { /* tenta de novo na próxima abertura */ } finally { running.delete(state.week) }
  }
  return n
}
