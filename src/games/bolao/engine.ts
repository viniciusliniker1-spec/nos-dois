// Bolão da Vida: lógica pura (sem React, sem rede, sem Date.now). Tudo que depende de horário recebe `now` e `tz`.
import { addDays, atLocalTime, monthKey, weekKey, weekStart } from '../../lib/clock'

export const PER_PERSON = 3
export const TOTAL = PER_PERSON * 2
export const MIN_P = 50
export const MAX_P = 99
export const CARINHOS_VENCEDOR = 10
export const CARINHOS_PARTICIPACAO = 3
export const MIN_TEXT = 8
export const MAX_TEXT = 140
/** Faixas de calibração (certeza dada, 50 a 99). */
export const BINS: readonly [number, number][] = [[50, 59], [60, 69], [70, 79], [80, 89], [90, 99]]

export interface Pred { id: string; author: string; text: string; at: number }
export interface Answer { yes: boolean; p: number }
export type Answers = Record<string, Answer>
/** Resultado de uma previsão: aconteceu, não aconteceu, anulada por discordância (polêmica) ou sem resultado (ninguém/um só marcou). */
export type Outcome = 'sim' | 'nao' | 'polemica' | 'sem'

export interface Settled {
  at: number
  answers: Record<string, Answers>
  outcomes: Record<string, Outcome>
  points: Record<string, number>
  participated: Record<string, boolean>
  winner: string | null
  carinhos: Record<string, number>
}
export interface WeekState {
  v: 1
  week: string
  /** Segunda-feira 00:00 (ms). */
  start: number
  members: string[]
  preds: Pred[]
  /** predId -> memberId -> "aconteceu?" */
  marks: Record<string, Record<string, boolean>>
  settled?: Settled
}

// ------------------------------------------------------------------ pontos
/** Brier escalado: 50% vale 0; certeza alta e certa chega perto de 10; certeza alta e errada custa muito. */
export function pointsFor(p: number, correct: boolean): number {
  const q = correct ? p / 100 : 1 - p / 100
  const v = Math.round(10 * (1 - 4 * (1 - q) ** 2) * 10) / 10
  return v === 0 ? 0 : v
}
/** Pontos de uma resposta dado o que aconteceu. */
export function answerPoints(a: Answer, happened: boolean): number { return pointsFor(a.p, a.yes === happened) }
export const sum1 = (n: number) => Math.round(n * 10) / 10

export function clampP(p: number): number { return Math.max(MIN_P, Math.min(MAX_P, Math.round(p))) }
/** Frase curta para a certeza escolhida. */
export function certezaLabel(p: number): string {
  if (p < 55) return 'Cara ou coroa'
  if (p < 65) return 'Um palpite'
  if (p < 75) return 'Acho que sim'
  if (p < 85) return 'Bem provável'
  if (p < 95) return 'Tenho certeza'
  return 'Apostaria a casa'
}

// ------------------------------------------------------------------ semana e prazos
export interface WeekTimes {
  start: number
  /** Fim (exclusivo) de propor e responder: quinta 00:00, ou seja, quarta 23h59. */
  answerEnd: number
  /** Sábado 18:00. */
  resolveStart: number
  /** Segunda 00:00 seguinte: domingo 23h59 já passou. */
  end: number
}
export function weekTimes(start: number, tz: string): WeekTimes {
  return { start, answerEnd: addDays(start, 3, tz), resolveStart: atLocalTime(addDays(start, 5, tz), '18:00', tz), end: addDays(start, 7, tz) }
}
export function currentWeek(now: number, tz: string): { key: string; start: number; times: WeekTimes } {
  const start = weekStart(now, tz)
  return { key: weekKey(now, tz), start, times: weekTimes(start, tz) }
}
/** Mês a que a semana pertence: o da quinta-feira (mesmo critério da semana ISO). */
export function monthOfWeek(start: number, tz: string): string { return monthKey(addDays(start, 3, tz), tz) }

export type Phase = 'propor' | 'responder' | 'espera' | 'resolver' | 'vazia' | 'fim'
/** `answered` = quem já enviou as 6 respostas. */
export function phaseOf(state: WeekState | null, o: { now: number; tz: string; answered: string[]; start?: number }): Phase {
  const start = state?.start ?? o.start ?? weekStart(o.now, o.tz)
  const t = weekTimes(start, o.tz)
  if (o.now >= t.end) return 'fim'
  const n = state?.preds.length ?? 0
  if (o.now < t.answerEnd) {
    if (n < TOTAL) return 'propor'
    return o.answered.length >= 2 ? 'espera' : 'responder'
  }
  if (n < TOTAL) return 'vazia'
  return o.now >= t.resolveStart ? 'resolver' : 'espera'
}

// ------------------------------------------------------------------ criar e propor
export function newWeek(week: string, start: number, members: string[]): WeekState {
  return { v: 1, week, start, members, preds: [], marks: {} }
}
export const normText = (s: string) => s.replace(/\s+/g, ' ').trim()
const key = (s: string) => normText(s).toLowerCase()

/** Motivo de não poder propor agora (ou null se pode). */
export function whyCannotPropose(state: WeekState | null, author: string, text: string, now: number, tz: string, start = weekStart(now, tz)): string | null {
  const t = weekTimes(start, tz)
  if (now >= t.answerEnd) return 'O prazo de propor previsões acabou (quarta 23h59).'
  const preds = state?.preds ?? []
  if (preds.length >= TOTAL) return 'As 6 previsões já existem.'
  if (preds.filter((p) => p.author === author).length >= PER_PERSON) return `Você já propôs as suas ${PER_PERSON}.`
  const x = normText(text)
  if (x.length < MIN_TEXT) return 'Escreva um pouco mais, para dar para conferir depois.'
  if (x.length > MAX_TEXT) return `Máximo de ${MAX_TEXT} letras.`
  if (preds.some((p) => key(p.text) === key(x))) return 'Já existe uma previsão igual a essa.'
  return null
}
/** Reducer: devolve `prev` se a ação for recusada. `id` precisa ser único (quem chama gera). */
export function addPred(prev: WeekState | null, init: { week: string; start: number; members: string[] }, author: string, text: string, id: string, now: number, tz: string): WeekState | null {
  if (whyCannotPropose(prev, author, text, now, tz, init.start)) return prev
  const base = prev ?? newWeek(init.week, init.start, init.members)
  return { ...base, preds: [...base.preds, { id, author, text: normText(text), at: now }] }
}
/** Só dá para apagar a própria previsão enquanto ainda faltam previsões para chegar a 6. */
export function removePred(prev: WeekState | null, author: string, predId: string, now: number, tz: string): WeekState | null {
  if (!prev || prev.preds.length >= TOTAL || now >= weekTimes(prev.start, tz).answerEnd) return prev
  const p = prev.preds.find((x) => x.id === predId)
  if (!p || p.author !== author) return prev
  return { ...prev, preds: prev.preds.filter((x) => x.id !== predId) }
}

// ------------------------------------------------------------------ respostas
export function isCompleteAnswers(a: Answers | null | undefined, preds: Pred[]): boolean {
  if (!a || preds.length < TOTAL) return false
  return preds.every((p) => { const x = a[p.id]; return !!x && typeof x.yes === 'boolean' && x.p >= MIN_P && x.p <= MAX_P })
}
export function canAnswer(state: WeekState | null, now: number, tz: string): boolean {
  return !!state && state.preds.length >= TOTAL && now < weekTimes(state.start, tz).answerEnd && !state.settled
}

// ------------------------------------------------------------------ marcar o que aconteceu
export function canMark(state: WeekState | null, now: number, tz: string): boolean {
  if (!state || state.preds.length < TOTAL || state.settled) return false
  const t = weekTimes(state.start, tz)
  return now >= t.resolveStart && now < t.end
}
/** `happened`: aconteceu? Só vale no sábado 18h até domingo 23h59. Quem marcou primeiro pode mudar enquanto o outro não marcou. */
export function markPred(prev: WeekState | null, member: string, predId: string, happened: boolean, now: number, tz: string): WeekState | null {
  if (!prev || !canMark(prev, now, tz) || !prev.members.includes(member) || !prev.preds.some((p) => p.id === predId)) return prev
  const cur = prev.marks[predId] ?? {}
  const others = Object.keys(cur).filter((m) => m !== member)
  if (others.length && member in cur) return prev // os dois já marcaram: fechado
  if (cur[member] === happened) return prev
  return { ...prev, marks: { ...prev.marks, [predId]: { ...cur, [member]: happened } } }
}
export function outcomeOf(state: Pick<WeekState, 'marks' | 'members'>, predId: string): Outcome {
  const m = state.marks[predId] ?? {}
  const vals = state.members.filter((id) => id in m).map((id) => m[id])
  if (vals.length < 2) return 'sem'
  return vals[0] === vals[1] ? (vals[0] ? 'sim' : 'nao') : 'polemica'
}
/** Previsões em que `member` ainda não marcou. */
export function pendingMarks(state: WeekState, member: string): Pred[] {
  return state.preds.filter((p) => !(member in (state.marks[p.id] ?? {})))
}

// ------------------------------------------------------------------ liquidação
export function settleWeek(state: WeekState, answers: Record<string, Answers | null | undefined>, now: number): Settled {
  const outcomes: Record<string, Outcome> = {}
  for (const p of state.preds) outcomes[p.id] = outcomeOf(state, p.id)
  const points: Record<string, number> = {}
  const participated: Record<string, boolean> = {}
  const kept: Record<string, Answers> = {}
  for (const m of state.members) {
    const a = answers[m] ?? {}
    participated[m] = isCompleteAnswers(a, state.preds)
    if (participated[m]) kept[m] = a
    let total = 0
    if (participated[m]) for (const p of state.preds) { const o = outcomes[p.id]; if (o === 'sim' || o === 'nao') total += answerPoints(a[p.id], o === 'sim') }
    points[m] = sum1(total)
  }
  const [a, b] = state.members
  const resolved = Object.values(outcomes).some((o) => o === 'sim' || o === 'nao')
  let winner: string | null = null
  if (participated[a] && participated[b] && resolved && points[a] !== points[b]) winner = points[a] > points[b] ? a : b
  const carinhos: Record<string, number> = {}
  for (const m of state.members) carinhos[m] = (participated[m] ? CARINHOS_PARTICIPACAO : 0) + (winner === m ? CARINHOS_VENCEDOR : 0)
  return { at: now, answers: kept, outcomes, points, participated, winner, carinhos }
}
/** Transações com ids determinísticos: gravar duas vezes não duplica. Nunca negativas. */
export function settlementTxs(state: WeekState, s: Settled) {
  const out: { id: string; member_id: string; amount: number; reason: string; game: 'bolao' }[] = []
  for (const m of state.members) {
    if (s.participated[m]) out.push({ id: `bolao:${state.week}:${m}:participacao`, member_id: m, amount: CARINHOS_PARTICIPACAO, reason: 'Bolão da Vida: participou da semana', game: 'bolao' })
    if (s.winner === m) out.push({ id: `bolao:${state.week}:${m}:vencedor`, member_id: m, amount: CARINHOS_VENCEDOR, reason: 'Bolão da Vida: melhor profeta da semana', game: 'bolao' })
  }
  return out
}
/** Partida do Placar (null se ninguém jogou). */
export function settlementMatch(state: WeekState, s: Settled) {
  if (!state.members.some((m) => s.participated[m])) return null
  return { id: `bolao:${state.week}`, game: 'bolao' as const, winner_member_id: s.winner, data: { week: state.week, points: s.points } }
}
/** A semana já pode ser liquidada? (acabou e ainda não foi) */
export function needsSettle(state: WeekState | null | undefined, now: number, tz: string): boolean {
  return !!state && state.v === 1 && !state.settled && now >= weekTimes(state.start, tz).end
}

// ------------------------------------------------------------------ mês e Profeta
export interface MonthSummary {
  month: string
  weeks: number
  totals: Record<string, number>
  wins: Record<string, number>
  /** Profeta do Mês (null em empate ou sem jogo). */
  prophet: string | null
  tie: boolean
}
const played = (w: WeekState) => !!w.settled && w.members.some((m) => w.settled!.participated[m])
export function monthSummary(weeks: WeekState[], month: string, members: string[], tz: string): MonthSummary {
  const totals: Record<string, number> = {}, wins: Record<string, number> = {}
  for (const m of members) { totals[m] = 0; wins[m] = 0 }
  let n = 0
  for (const w of weeks) {
    if (!played(w) || monthOfWeek(w.start, tz) !== month) continue
    n++
    for (const m of members) totals[m] = sum1((totals[m] ?? 0) + (w.settled!.points[m] ?? 0))
    if (w.settled!.winner) wins[w.settled!.winner] = (wins[w.settled!.winner] ?? 0) + 1
  }
  const [a, b] = members
  const tie = n > 0 && totals[a] === totals[b]
  const prophet = n === 0 || tie ? null : totals[a] > totals[b] ? a : b
  return { month, weeks: n, totals, wins, prophet, tie }
}
/** Meses com semanas jogadas, do mais recente para o mais antigo. */
export function monthsPlayed(weeks: WeekState[], tz: string): string[] {
  return [...new Set(weeks.filter(played).map((w) => monthOfWeek(w.start, tz)))].sort().reverse()
}
/** O mês terminou? (a semana atual já pertence a um mês posterior) */
export function monthClosed(month: string, now: number, tz: string): boolean {
  return monthOfWeek(weekStart(now, tz), tz) > month
}

// ------------------------------------------------------------------ calibração
export interface CalBin { lo: number; hi: number; n: number; hits: number; rate: number | null; meanP: number | null }
export function binIndex(p: number): number { return BINS.findIndex(([lo, hi]) => p >= lo && p <= hi) }
/** Para cada faixa de certeza: em quantas o membro acertou. Só conta previsões com resultado (sim/não) das semanas liquidadas. */
export function calibration(weeks: WeekState[], member: string, filter?: (w: WeekState) => boolean): CalBin[] {
  const acc = BINS.map(([lo, hi]) => ({ lo, hi, n: 0, hits: 0, sumP: 0 }))
  for (const w of weeks) {
    if (!w.settled || (filter && !filter(w))) continue
    const ans = w.settled.answers[member]
    if (!ans) continue
    for (const p of w.preds) {
      const o = w.settled.outcomes[p.id], a = ans[p.id]
      if (!a || (o !== 'sim' && o !== 'nao')) continue
      const i = binIndex(a.p)
      if (i < 0) continue
      acc[i].n++; acc[i].sumP += a.p
      if (a.yes === (o === 'sim')) acc[i].hits++
    }
  }
  return acc.map((x) => ({ lo: x.lo, hi: x.hi, n: x.n, hits: x.hits, rate: x.n ? (x.hits / x.n) * 100 : null, meanP: x.n ? x.sumP / x.n : null }))
}
/** Leitura em uma frase: confiante demais, modesto demais ou bem calibrado (precisa de pelo menos 5 respostas). */
export function calibrationVerdict(bins: CalBin[]): 'poucos' | 'confiante' | 'modesto' | 'calibrado' {
  const n = bins.reduce((s, b) => s + b.n, 0)
  if (n < 5) return 'poucos'
  const meanP = bins.reduce((s, b) => s + (b.meanP ?? 0) * b.n, 0) / n
  const rate = (bins.reduce((s, b) => s + b.hits, 0) / n) * 100
  const gap = meanP - rate
  return gap > 8 ? 'confiante' : gap < -8 ? 'modesto' : 'calibrado'
}

// ------------------------------------------------------------------ diário
export interface DiaryEntry {
  week: string; start: number; predId: string; text: string; author: string
  outcome: Outcome; answers: Record<string, Answer>; points: Record<string, number>
}
export function diaryEntries(weeks: WeekState[]): DiaryEntry[] {
  const out: DiaryEntry[] = []
  for (const w of [...weeks].sort((a, b) => b.start - a.start)) {
    if (!w.settled || !played(w)) continue
    for (const p of [...w.preds].reverse()) {
      const o = w.settled.outcomes[p.id] ?? 'sem'
      const answers: Record<string, Answer> = {}, points: Record<string, number> = {}
      for (const m of w.members) {
        const a = w.settled.answers[m]?.[p.id]
        if (a) { answers[m] = a; if (o === 'sim' || o === 'nao') points[m] = answerPoints(a, o === 'sim') }
      }
      out.push({ week: w.week, start: w.start, predId: p.id, text: p.text, author: p.author, outcome: o, answers, points })
    }
  }
  return out
}
export interface DiaryFilter { outcome?: Outcome | 'todas'; author?: string | 'todos'; q?: string }
export function filterDiary(list: DiaryEntry[], f: DiaryFilter): DiaryEntry[] {
  const q = (f.q ?? '').trim().toLowerCase()
  return list.filter((e) =>
    (!f.outcome || f.outcome === 'todas' || e.outcome === f.outcome) &&
    (!f.author || f.author === 'todos' || e.author === f.author) &&
    (!q || e.text.toLowerCase().includes(q)))
}

export const fmtPts = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1).replace('.', ',')
