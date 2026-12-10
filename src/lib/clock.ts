// Relógio único do app. TODA regra de horário ("até as 22h", "domingo à noite", "segunda-feira")
// deve usar este arquivo, nunca `Date.now()` direto, e sempre no fuso do casal (settings.timezone).
//
// - `now()` devolve milissegundos desde 1970 (número, fácil de guardar em JSON e passar aos engines).
// - No MODO DEMO aceita um deslocamento (`localStorage.__clock_offset_ms`) para o E2E simular horários e dias.
//   Em produção (Supabase) o deslocamento é ignorado.
// - Fuso padrão: America/Sao_Paulo.

export const DEFAULT_TZ = 'America/Sao_Paulo'
export const OFFSET_KEY = '__clock_offset_ms'
export const CLOCK_EVENT = 'nd:clock'

/** Modo demo = sem as duas variáveis do Supabase (mesma regra de src/sync/index.ts). */
const demo = !((import.meta as any).env?.VITE_SUPABASE_URL && (import.meta as any).env?.VITE_SUPABASE_ANON_KEY)
export const clockSimulable = () => demo

const ls = (): Storage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

export function getClockOffset(): number {
  if (!demo) return 0
  const n = Number(ls()?.getItem(OFFSET_KEY) ?? 0)
  return Number.isFinite(n) ? n : 0
}
/** Só no demo. Avisa o app inteiro (useClock) e as outras abas (evento `storage`). */
export function setClockOffset(ms: number): void {
  if (!demo) return
  ls()?.setItem(OFFSET_KEY, String(Math.round(ms)))
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CLOCK_EVENT))
}

export const now = (): number => Date.now() + getClockOffset()
export const nowDate = (): Date => new Date(now())
export const nowISO = (): string => new Date(now()).toISOString()

// ---------------------------------------------------------------- fuso horário
export interface Zoned { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number }

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function fmt(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' })
    fmtCache.set(tz, f)
  }
  return f
}
const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

/** Relógio de parede (ano, mês 1-12, dia, hora...) de um instante no fuso `tz`. weekday: 0 = domingo. */
export function zoned(ms: number, tz: string = DEFAULT_TZ): Zoned {
  const parts: Record<string, string> = {}
  for (const p of fmt(tz).formatToParts(new Date(ms))) parts[p.type] = p.value
  return {
    year: +parts.year, month: +parts.month, day: +parts.day,
    hour: +parts.hour % 24, minute: +parts.minute, second: +parts.second, weekday: WEEKDAY[parts.weekday] ?? 0,
  }
}
/** Diferença (ms) entre a parede de `tz` e o UTC naquele instante. */
function tzOffset(ms: number, tz: string): number {
  const z = zoned(ms, tz)
  return Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, z.second) - Math.floor(ms / 1000) * 1000
}
/** Instante em que a parede de `tz` marca y-m-d h:min (mês 1-12; dias/horas fora da faixa transbordam). */
export function zonedToMs(y: number, m: number, d: number, h = 0, min = 0, tz: string = DEFAULT_TZ): number {
  const guess = Date.UTC(y, m - 1, d, h, min)
  let ms = guess - tzOffset(guess, tz)
  ms = guess - tzOffset(ms, tz) // 2ª passada acerta a borda do horário de verão
  return ms
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** 'YYYY-MM-DD' no fuso. */
export function ymd(ms: number, tz: string = DEFAULT_TZ): string { const z = zoned(ms, tz); return `${z.year}-${p2(z.month)}-${p2(z.day)}` }
/** 'YYYY-MM' no fuso (temporada mensal). */
export function monthKey(ms: number, tz: string = DEFAULT_TZ): string { const z = zoned(ms, tz); return `${z.year}-${p2(z.month)}` }
/** Minutos desde 00:00 no fuso. */
export function minutesOfDay(ms: number, tz: string = DEFAULT_TZ): number { const z = zoned(ms, tz); return z.hour * 60 + z.minute }

/** Instante de HH:MM do mesmo dia (no fuso) de `ms`. */
export function atLocalTime(ms: number, hhmm: string, tz: string = DEFAULT_TZ): number {
  const [h, m] = hhmm.split(':').map(Number)
  const z = zoned(ms, tz)
  return zonedToMs(z.year, z.month, z.day, h, m || 0, tz)
}
/** Meia-noite (início do dia) no fuso. */
export function startOfDay(ms: number, tz: string = DEFAULT_TZ): number { return atLocalTime(ms, '00:00', tz) }
/** Soma `n` dias de calendário mantendo a hora de parede (seguro com horário de verão). */
export function addDays(ms: number, n: number, tz: string = DEFAULT_TZ): number {
  const z = zoned(ms, tz)
  return zonedToMs(z.year, z.month, z.day + n, z.hour, z.minute, tz) + (ms - Math.floor(ms / 60000) * 60000)
}
/** Dias de calendário entre dois instantes (b - a), no fuso. */
export function dayDiff(a: number, b: number, tz: string = DEFAULT_TZ): number {
  const za = zoned(a, tz), zb = zoned(b, tz)
  return Math.round((Date.UTC(zb.year, zb.month - 1, zb.day) - Date.UTC(za.year, za.month - 1, za.day)) / 86400000)
}

/** Segunda-feira 00:00 da semana (segunda a domingo) que contém `ms`. */
export function weekStart(ms: number, tz: string = DEFAULT_TZ): number {
  const z = zoned(ms, tz)
  const back = (z.weekday + 6) % 7
  return zonedToMs(z.year, z.month, z.day - back, 0, 0, tz)
}
/** Semana ISO ('2026-W51'): segunda a domingo, a semana 1 é a que tem a primeira quinta-feira do ano. */
export function weekKey(ms: number, tz: string = DEFAULT_TZ): string {
  const z = zoned(ms, tz)
  const back = (z.weekday + 6) % 7
  const thu = new Date(Date.UTC(z.year, z.month - 1, z.day - back + 3)) // quinta da mesma semana
  const year = thu.getUTCFullYear()
  const jan1 = Date.UTC(year, 0, 1)
  const week = 1 + Math.floor((thu.getTime() - jan1) / 86400000 / 7)
  return `${year}-W${p2(week)}`
}
/** Último dia do mês? (no fuso) */
export function isLastDayOfMonth(ms: number, tz: string = DEFAULT_TZ): boolean {
  return monthKey(addDays(ms, 1, tz), tz) !== monthKey(ms, tz)
}

/** "dezembro de 2026" a partir de 'YYYY-MM'. */
export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}
/** "seg., 14 de dez." para exibir um instante no fuso. */
export function fmtDay(ms: number, tz: string = DEFAULT_TZ): string {
  return new Date(ms).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: tz })
}
/** "21:30" no fuso. */
export function fmtHour(ms: number, tz: string = DEFAULT_TZ): string {
  const z = zoned(ms, tz)
  return `${p2(z.hour)}:${p2(z.minute)}`
}
/** "2 h 05 min", "12 min", "40 s" para contagens regressivas. */
export function fmtRemaining(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ${p2(m % 60)} min`
  const d = Math.floor(h / 24)
  return `${d} ${d === 1 ? 'dia' : 'dias'} e ${h % 24} h`
}
