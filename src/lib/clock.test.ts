import { describe, expect, it } from 'vitest'
import { addDays, atLocalTime, dayDiff, isLastDayOfMonth, monthKey, weekKey, weekStart, ymd, zoned, zonedToMs } from './clock'

const sp = (y: number, m: number, d: number, h = 12, min = 0) => zonedToMs(y, m, d, h, min, 'America/Sao_Paulo')

describe('clock', () => {
  it('converte para o fuso de São Paulo (UTC-3)', () => {
    const z = zoned(Date.UTC(2026, 11, 10, 2, 30), 'America/Sao_Paulo')
    expect([z.year, z.month, z.day, z.hour, z.minute]).toEqual([2026, 12, 9, 23, 30])
  })
  it('ida e volta zonedToMs/zoned', () => {
    const ms = sp(2026, 7, 4, 21, 15)
    const z = zoned(ms)
    expect([z.year, z.month, z.day, z.hour, z.minute]).toEqual([2026, 7, 4, 21, 15])
  })
  it('ymd e monthKey usam o fuso, não o UTC', () => {
    const ms = Date.UTC(2026, 0, 1, 1, 0) // 31/12 22h em SP
    expect(ymd(ms)).toBe('2025-12-31')
    expect(monthKey(ms)).toBe('2025-12')
    expect(monthKey(ms, 'UTC')).toBe('2026-01')
  })
  it('weekKey segue a semana ISO', () => {
    expect(weekKey(sp(2026, 1, 1))).toBe('2026-W01')
    expect(weekKey(sp(2024, 12, 30))).toBe('2025-W01')
    expect(weekKey(sp(2021, 1, 3))).toBe('2020-W53')
    expect(weekKey(sp(2026, 12, 10))).toBe('2026-W50')
  })
  it('weekStart cai na segunda-feira à meia-noite local', () => {
    const w = weekStart(sp(2026, 12, 10, 15)) // quinta
    expect(ymd(w)).toBe('2026-12-07')
    expect(zoned(w).hour).toBe(0)
  })
  it('addDays e dayDiff', () => {
    const a = sp(2026, 2, 27, 20)
    expect(ymd(addDays(a, 2))).toBe('2026-03-01')
    expect(dayDiff(a, addDays(a, 5))).toBe(5)
  })
  it('atLocalTime e isLastDayOfMonth', () => {
    const t = atLocalTime(sp(2026, 2, 28, 3), '22:00')
    expect(zoned(t).hour).toBe(22)
    expect(isLastDayOfMonth(sp(2026, 2, 28))).toBe(true)
    expect(isLastDayOfMonth(sp(2024, 2, 28))).toBe(false)
    expect(isLastDayOfMonth(sp(2024, 2, 29))).toBe(true)
  })
})
