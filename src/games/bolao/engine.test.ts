import { describe, expect, it } from 'vitest'
import { zonedToMs } from '../../lib/clock'
import * as E from './engine'

const TZ = 'America/Sao_Paulo'
// 2026-12-14 é segunda-feira (semana 2026-W51).
const at = (d: number, h = 12, m = 0) => zonedToMs(2026, 12, d, h, m, TZ)
const MON = at(14, 0), WEEK = '2026-W51'
const A = 'ana', B = 'beto', M = [A, B]
const init = { week: WEEK, start: MON, members: M }

function cheia(): E.WeekState {
  let s: E.WeekState | null = null
  const ids = ['a1', 'a2', 'a3', 'b1', 'b2', 'b3']
  ids.forEach((id, i) => { s = E.addPred(s, init, i < 3 ? A : B, `Previsão número ${i} da semana`, id, at(14, 10 + i), TZ) })
  return s!
}
const ans = (v: Record<string, [boolean, number]>): E.Answers => Object.fromEntries(Object.entries(v).map(([k, [yes, p]]) => [k, { yes, p }]))
const todas = (yes: boolean, p: number) => ans({ a1: [yes, p], a2: [yes, p], a3: [yes, p], b1: [yes, p], b2: [yes, p], b3: [yes, p] })

describe('fórmula de pontos', () => {
  it('50% vale 0 de qualquer jeito', () => { expect(E.pointsFor(50, true)).toBe(0); expect(E.pointsFor(50, false)).toBe(0) })
  it('60% certo = 3,6; 99% certo ~ 10; 99% errado ~ -29', () => {
    expect(E.pointsFor(60, true)).toBe(3.6)
    expect(E.pointsFor(99, true)).toBe(10)
    expect(E.pointsFor(99, false)).toBe(-29.2)
    expect(E.pointsFor(90, true)).toBe(9.6)
    expect(E.pointsFor(70, false)).toBe(-9.6)
  })
  it('responder "não" com 80% e não acontecer vale o mesmo que "sim" 80% acontecendo', () => {
    expect(E.answerPoints({ yes: false, p: 80 }, false)).toBe(E.answerPoints({ yes: true, p: 80 }, true))
    expect(E.answerPoints({ yes: false, p: 80 }, true)).toBe(E.pointsFor(80, false))
  })
  it('certeza sempre entre 50 e 99', () => { expect(E.clampP(10)).toBe(50); expect(E.clampP(150)).toBe(99); expect(E.clampP(72.4)).toBe(72) })
})

describe('semana e prazos', () => {
  it('prazos: quarta 23h59, sábado 18h, domingo 23h59', () => {
    const t = E.weekTimes(MON, TZ)
    expect(t.answerEnd).toBe(at(17, 0)) // quinta 00:00
    expect(t.resolveStart).toBe(at(19, 18))
    expect(t.end).toBe(at(21, 0)) // segunda 00:00
  })
  it('fases ao longo da semana', () => {
    const base = { tz: TZ, answered: [] as string[], start: MON }
    expect(E.phaseOf(null, { ...base, now: at(14, 9) })).toBe('propor')
    expect(E.phaseOf(null, { ...base, now: at(16, 23, 59) })).toBe('propor')
    expect(E.phaseOf(null, { ...base, now: at(17, 0) })).toBe('vazia')
    const s = cheia()
    expect(E.phaseOf(s, { ...base, now: at(15) })).toBe('responder')
    expect(E.phaseOf(s, { ...base, now: at(15), answered: [A] })).toBe('responder')
    expect(E.phaseOf(s, { ...base, now: at(15), answered: [A, B] })).toBe('espera')
    expect(E.phaseOf(s, { ...base, now: at(17, 1) })).toBe('espera')
    expect(E.phaseOf(s, { ...base, now: at(19, 17, 59) })).toBe('espera')
    expect(E.phaseOf(s, { ...base, now: at(19, 18) })).toBe('resolver')
    expect(E.phaseOf(s, { ...base, now: at(20, 23, 59) })).toBe('resolver')
    expect(E.phaseOf(s, { ...base, now: at(21, 0) })).toBe('fim')
    expect(E.phaseOf({ ...s, preds: s.preds.slice(0, 4) }, { ...base, now: at(18) })).toBe('vazia')
  })
  it('semana pertence ao mês da quinta-feira', () => {
    expect(E.monthOfWeek(zonedToMs(2026, 11, 30, 0, 0, TZ), TZ)).toBe('2026-12') // quinta 3/12
    expect(E.monthOfWeek(zonedToMs(2026, 12, 28, 0, 0, TZ), TZ)).toBe('2026-12') // quinta 31/12
    expect(E.monthOfWeek(zonedToMs(2027, 1, 4, 0, 0, TZ), TZ)).toBe('2027-01')
  })
})

describe('propor: 3 previsões por pessoa', () => {
  it('cada um propõe no máximo 3; no total 6', () => {
    let s: E.WeekState | null = null
    for (let i = 0; i < 3; i++) s = E.addPred(s, init, A, `Previsão da Ana ${i} bem escrita`, 'a' + i, at(14, 9 + i), TZ)
    expect(s!.preds).toHaveLength(3)
    expect(E.whyCannotPropose(s, A, 'Mais uma previsão da Ana', at(14, 12), TZ, MON)).toMatch(/já propôs/)
    expect(E.addPred(s, init, A, 'Mais uma previsão da Ana', 'x', at(14, 12), TZ)).toBe(s)
    expect(E.whyCannotPropose(s, B, 'Previsão do Beto', at(14, 12), TZ, MON)).toBeNull()
  })
  it('recusa texto curto, longo, repetido e fora do prazo', () => {
    const s = E.addPred(null, init, A, 'Vamos pedir pizza no sábado', 'a1', at(14), TZ)!
    expect(E.whyCannotPropose(s, B, 'curto', at(14), TZ, MON)).toMatch(/mais/)
    expect(E.whyCannotPropose(s, B, 'x'.repeat(200), at(14), TZ, MON)).toMatch(/Máximo/)
    expect(E.whyCannotPropose(s, B, '  vamos PEDIR pizza  no sábado ', at(14), TZ, MON)).toMatch(/igual/)
    expect(E.whyCannotPropose(s, B, 'Outra coisa qualquer', at(17, 0), TZ, MON)).toMatch(/prazo/)
  })
  it('sexta previsão fecha o conjunto; só remove a própria enquanto faltam', () => {
    const s = cheia()
    expect(s.preds).toHaveLength(6)
    expect(E.whyCannotPropose(s, A, 'Uma sétima previsão', at(15), TZ, MON)).toMatch(/6 previsões/)
    expect(E.removePred(s, A, 'a1', at(15), TZ)).toBe(s)
    const parcial = { ...s, preds: s.preds.slice(0, 5) }
    expect(E.removePred(parcial, B, 'a1', at(15), TZ)).toBe(parcial) // não é dele
    expect(E.removePred(parcial, A, 'a1', at(15), TZ)!.preds).toHaveLength(4)
  })
  it('respostas completas exigem as 6, com sim/não e certeza de 50 a 99', () => {
    const s = cheia()
    expect(E.isCompleteAnswers(todas(true, 70), s.preds)).toBe(true)
    const faltando = todas(true, 70); delete faltando.b3
    expect(E.isCompleteAnswers(faltando, s.preds)).toBe(false)
    expect(E.isCompleteAnswers(todas(true, 100), s.preds)).toBe(false)
    expect(E.isCompleteAnswers(todas(true, 49), s.preds)).toBe(false)
    expect(E.isCompleteAnswers(null, s.preds)).toBe(false)
    expect(E.canAnswer(s, at(16, 23, 59), TZ)).toBe(true)
    expect(E.canAnswer(s, at(17, 0), TZ)).toBe(false)
  })
})

describe('marcar o que aconteceu: confirmação dupla e polêmica', () => {
  const marcar = (s: E.WeekState, m: string, id: string, v: boolean, now = at(19, 19)) => E.markPred(s, m, id, v, now, TZ)!
  it('só entre sábado 18h e domingo 23h59', () => {
    const s = cheia()
    expect(E.markPred(s, A, 'a1', true, at(19, 17, 59), TZ)).toBe(s)
    expect(E.markPred(s, A, 'a1', true, at(21, 0), TZ)).toBe(s)
    expect(E.markPred(s, A, 'a1', true, at(19, 18), TZ)).not.toBe(s)
  })
  it('os dois concordam: resultado confirmado', () => {
    let s = cheia()
    s = marcar(s, A, 'a1', true); expect(E.outcomeOf(s, 'a1')).toBe('sem')
    s = marcar(s, B, 'a1', true); expect(E.outcomeOf(s, 'a1')).toBe('sim')
    s = marcar(s, A, 'a2', false); s = marcar(s, B, 'a2', false); expect(E.outcomeOf(s, 'a2')).toBe('nao')
  })
  it('discordam: previsão anulada (polêmica)', () => {
    let s = cheia()
    s = marcar(s, A, 'a1', true); s = marcar(s, B, 'a1', false)
    expect(E.outcomeOf(s, 'a1')).toBe('polemica')
  })
  it('depois que os dois marcaram, não muda mais; antes, quem marcou pode trocar', () => {
    let s = cheia()
    s = marcar(s, A, 'a1', true); s = marcar(s, A, 'a1', false)
    expect(s.marks.a1[A]).toBe(false)
    s = marcar(s, B, 'a1', false)
    expect(E.markPred(s, A, 'a1', true, at(19, 20), TZ)).toBe(s)
  })
  it('pendências por pessoa', () => {
    let s = cheia(); s = marcar(s, A, 'a1', true)
    expect(E.pendingMarks(s, A)).toHaveLength(5)
    expect(E.pendingMarks(s, B)).toHaveLength(6)
  })
})

describe('liquidação: pontos, Carinhos, Profeta', () => {
  function jogo(): E.WeekState {
    let s = cheia()
    // a1 sim, a2 não, a3 polêmica, b1 sim, b2 e b3 sem resultado
    for (const [id, v] of [['a1', true], ['a2', false], ['b1', true]] as const) { s = E.markPred(s, A, id, v, at(19, 19), TZ)!; s = E.markPred(s, B, id, v, at(19, 19), TZ)! }
    s = E.markPred(s, A, 'a3', true, at(19, 19), TZ)!; s = E.markPred(s, B, 'a3', false, at(19, 19), TZ)!
    return s
  }
  const respostas = {
    [A]: ans({ a1: [true, 90], a2: [false, 80], a3: [true, 99], b1: [true, 60], b2: [true, 70], b3: [false, 70] }),
    [B]: ans({ a1: [false, 99], a2: [false, 50], a3: [false, 99], b1: [true, 70], b2: [true, 70], b3: [true, 70] }),
  }
  it('soma só o que teve resultado; polêmica e sem resultado não contam', () => {
    const st = E.settleWeek(jogo(), respostas, at(21, 8))
    expect(st.outcomes).toEqual({ a1: 'sim', a2: 'nao', a3: 'polemica', b1: 'sim', b2: 'sem', b3: 'sem' })
    expect(st.points[A]).toBe(E.sum1(9.6 + E.pointsFor(80, true) + 3.6)) // 9.6 + 8.4 + 3.6 = 21.6
    expect(st.points[A]).toBe(21.6)
    expect(st.points[B]).toBe(E.sum1(-29.2 + 0 + E.pointsFor(70, true))) // -29.2 + 0 + 6.4
    expect(st.winner).toBe(A)
    expect(st.carinhos).toEqual({ [A]: 13, [B]: 3 })
  })
  it('Carinhos: +10 vencedor, +3 participação, ids determinísticos e nunca negativos', () => {
    const w = jogo(), st = E.settleWeek(w, respostas, at(21, 8))
    const txs = E.settlementTxs(w, st)
    expect(txs.map((t) => t.id).sort()).toEqual([`bolao:${WEEK}:ana:participacao`, `bolao:${WEEK}:ana:vencedor`, `bolao:${WEEK}:beto:participacao`])
    expect(txs.every((t) => t.amount > 0)).toBe(true)
    expect(txs.reduce((s, t) => s + t.amount, 0)).toBe(16)
    expect(E.settlementTxs(w, E.settleWeek(w, respostas, at(21, 9))).map((t) => t.id)).toEqual(txs.map((t) => t.id)) // idempotente
    const m = E.settlementMatch(w, st)!
    expect(m).toMatchObject({ id: `bolao:${WEEK}`, game: 'bolao', winner_member_id: A })
  })
  it('perdedor com pontos muito negativos continua levando os +3 (nunca negativo)', () => {
    const st = E.settleWeek(jogo(), respostas, at(21, 8))
    expect(st.points[B]).toBeLessThan(0)
    expect(st.carinhos[B]).toBe(3)
  })
  it('empate de pontos: sem vencedor, os dois levam +3', () => {
    const w = jogo(), igual = { [A]: respostas[A], [B]: respostas[A] }
    const st = E.settleWeek(w, igual, at(21, 8))
    expect(st.winner).toBeNull()
    expect(st.carinhos).toEqual({ [A]: 3, [B]: 3 })
    expect(E.settlementMatch(w, st)!.winner_member_id).toBeNull()
  })
  it('quem não respondeu tudo não participa nem vence', () => {
    const w = jogo(), st = E.settleWeek(w, { [A]: respostas[A], [B]: { a1: { yes: true, p: 50 } } }, at(21, 8))
    expect(st.participated).toEqual({ [A]: true, [B]: false })
    expect(st.winner).toBeNull()
    expect(st.carinhos).toEqual({ [A]: 3, [B]: 0 })
    expect(st.points[B]).toBe(0)
  })
  it('semana sem ninguém: sem transações nem partida', () => {
    const w = E.newWeek(WEEK, MON, M), st = E.settleWeek(w, {}, at(21, 8))
    expect(E.settlementTxs(w, st)).toEqual([])
    expect(E.settlementMatch(w, st)).toBeNull()
  })
  it('só liquida depois do fim da semana, uma vez', () => {
    const w = jogo()
    expect(E.needsSettle(w, at(20, 23, 59), TZ)).toBe(false)
    expect(E.needsSettle(w, at(21, 0), TZ)).toBe(true)
    expect(E.needsSettle({ ...w, settled: E.settleWeek(w, respostas, at(21, 8)) }, at(22), TZ)).toBe(false)
  })
})

describe('Profeta do Mês e calibração', () => {
  function semana(startDay: number, weekKey: string, ptsA: number, ptsB: number): E.WeekState {
    const base = cheia()
    const w: E.WeekState = { ...base, week: weekKey, start: zonedToMs(2026, 12, startDay, 0, 0, TZ) }
    const s = E.settleWeek(w, {}, 0)
    return { ...w, settled: { ...s, participated: { [A]: true, [B]: true }, points: { [A]: ptsA, [B]: ptsB }, winner: ptsA === ptsB ? null : ptsA > ptsB ? A : B } }
  }
  it('soma o mês e escolhe o Profeta; empate = sem Profeta', () => {
    const ws = [semana(7, '2026-W50', 10, 5), semana(14, '2026-W51', -4, 3), semana(21, '2026-W52', 12.5, 1)]
    const s = E.monthSummary(ws, '2026-12', M, TZ)
    expect(s.totals).toEqual({ [A]: 18.5, [B]: 9 })
    expect(s.prophet).toBe(A); expect(s.wins).toEqual({ [A]: 2, [B]: 1 }); expect(s.weeks).toBe(3)
    expect(E.monthSummary([semana(7, 'x', 5, 5)], '2026-12', M, TZ)).toMatchObject({ prophet: null, tie: true })
    expect(E.monthSummary([], '2026-12', M, TZ)).toMatchObject({ prophet: null, tie: false, weeks: 0 })
  })
  it('mês fecha quando a semana atual é de um mês posterior; lista meses jogados', () => {
    expect(E.monthClosed('2026-11', at(14), TZ)).toBe(true)
    expect(E.monthClosed('2026-12', at(14), TZ)).toBe(false)
    expect(E.monthsPlayed([semana(7, 'a', 1, 0)], TZ)).toEqual(['2026-12'])
  })
  it('faixas de calibração por membro', () => {
    const base = cheia()
    const outcomes = { a1: 'sim', a2: 'nao', a3: 'sim', b1: 'sim', b2: 'polemica', b3: 'sem' } as const
    const settled: E.Settled = {
      at: 0, outcomes: { ...outcomes }, points: {}, participated: { [A]: true, [B]: true }, winner: null, carinhos: {},
      answers: { [A]: ans({ a1: [true, 95], a2: [true, 92], a3: [true, 65], b1: [false, 55], b2: [true, 99], b3: [true, 99] }), [B]: todas(true, 70) },
    }
    const bins = E.calibration([{ ...base, settled }], A)
    expect(bins.map((b) => [b.lo, b.hi])).toEqual([[50, 59], [60, 69], [70, 79], [80, 89], [90, 99]])
    expect(bins[4]).toMatchObject({ n: 2, hits: 1, rate: 50 }) // 95 acertou; 92 errou
    expect(bins[1]).toMatchObject({ n: 1, hits: 1, rate: 100 })
    expect(bins[0]).toMatchObject({ n: 1, hits: 0, rate: 0 })
    expect(bins[2].rate).toBeNull() // polêmica e sem resultado ficam de fora
    expect(E.calibrationVerdict(bins)).toBe('poucos')
    expect(E.calibrationVerdict(E.calibration([{ ...base, settled: { ...settled, answers: { [A]: todas(true, 95), [B]: todas(true, 95) }, outcomes: { a1: 'nao', a2: 'nao', a3: 'nao', b1: 'sim', b2: 'nao', b3: 'sim' } } }], A))).toBe('confiante')
  })
})

describe('diário', () => {
  it('lista previsões liquidadas e filtra por resultado, autor e texto', () => {
    const base = cheia()
    const settled: E.Settled = {
      at: 0, outcomes: { a1: 'sim', a2: 'nao', a3: 'polemica', b1: 'sem', b2: 'sim', b3: 'nao' }, points: {}, participated: { [A]: true, [B]: true }, winner: null, carinhos: {},
      answers: { [A]: todas(true, 80), [B]: todas(false, 60) },
    }
    const list = E.diaryEntries([{ ...base, settled }])
    expect(list).toHaveLength(6)
    expect(E.filterDiary(list, { outcome: 'polemica' }).map((e) => e.predId)).toEqual(['a3'])
    expect(E.filterDiary(list, { author: B }).map((e) => e.predId).sort()).toEqual(['b1', 'b2', 'b3'])
    expect(E.filterDiary(list, { q: 'número 4' })).toHaveLength(1)
    expect(E.filterDiary(list, { outcome: 'todas', author: 'todos' })).toHaveLength(6)
    expect(list.find((e) => e.predId === 'a1')!.points[A]).toBe(E.pointsFor(80, true))
    expect(E.diaryEntries([base])).toEqual([]) // semana aberta não entra
  })
})
