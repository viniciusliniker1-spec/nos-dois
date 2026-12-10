import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApp } from '../../platform/store'
import { useClock } from '../../lib/useClock'
import { now as clockNow } from '../../lib/clock'
import { uuid } from '../../sync'
import { useGameState, useSecrets } from '../../lib/hooks'
import { addPred, canMark, currentWeek, isCompleteAnswers, markPred, phaseOf, removePred } from './engine'
import type { Answers, WeekState } from './engine'
import { GAME, settlePastWeeks } from './settle'
import type { AnswersPayload } from './settle'

/** Liquida semanas encerradas ao abrir. `tick` muda quando algo foi liquidado. */
export function useSettle(): number {
  const { adapter, snap } = useApp()
  const { now, tz } = useClock()
  const [tick, setTick] = useState(0)
  const week = currentWeek(now, tz).key
  const ready = snap.members.length === 2
  useEffect(() => {
    if (!ready) return
    let dead = false
    void settlePastWeeks(adapter, now, tz).then((n) => { if (n && !dead) setTick((t) => t + 1) }).catch(() => {})
    return () => { dead = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, ready, week, tz])
  return tick
}

/** Todas as semanas do jogo (para diário, mês e calibração). */
export function useHistory(refresh: unknown[]): WeekState[] {
  const { adapter } = useApp()
  const [weeks, setWeeks] = useState<WeekState[]>([])
  useEffect(() => {
    let dead = false
    const load = () => adapter.listStates<WeekState>(GAME, '').then((l) => { if (!dead) setWeeks(l.map((x) => x.state).filter((s) => s && s.v === 1)) }).catch(() => {})
    void load()
    const id = setInterval(load, 20000)
    return () => { dead = true; clearInterval(id) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, ...refresh])
  return weeks
}

/** A semana atual: estado compartilhado + respostas secretas + ações. */
export function useWeek() {
  const { adapter, snap, me, partner } = useApp()
  const { now, tz } = useClock()
  const cur = useMemo(() => currentWeek(now, tz), [now, tz])
  const { state, update } = useGameState<WeekState>(GAME, cur.key)
  const sec = useSecrets<AnswersPayload>(GAME, cur.key)
  const members = useMemo(() => snap.members.map((m) => m.id), [snap.members])
  const st = state ?? null
  const answered = sec.sent
  const phase = phaseOf(st, { now, tz, answered, start: cur.start })

  const propor = useCallback(async (text: string) => {
    if (!me) return
    const id = uuid(), t = clockNow()
    await update((prev) => addPred(prev, { week: cur.key, start: cur.start, members }, me.id, text, id, t, tz))
  }, [me, update, cur.key, cur.start, members, tz])
  const apagar = useCallback(async (predId: string) => {
    if (!me) return
    const t = clockNow()
    await update((prev) => removePred(prev, me.id, predId, t, tz))
  }, [me, update, tz])
  const marcar = useCallback(async (predId: string, happened: boolean) => {
    if (!me) return
    const t = clockNow()
    await update((prev) => markPred(prev, me.id, predId, happened, t, tz))
  }, [me, update, tz])
  const enviar = useCallback(async (answers: Answers) => {
    if (!st || !isCompleteAnswers(answers, st.preds)) throw new Error('incompleto')
    await sec.put({ answers }, { revealAfter: new Date(cur.times.answerEnd) })
  }, [st, sec, cur.times.answerEnd])

  return { adapter, now, tz, me, partner, members, cur, state: st, loading: state === undefined, sec, answered, phase, propor, apagar, marcar, enviar, canMark: canMark(st, now, tz) }
}
