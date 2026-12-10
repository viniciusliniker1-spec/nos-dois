import { useEffect, useState } from 'react'
import { CLOCK_EVENT, now } from './clock'
import { useApp } from '../platform/store'

/**
 * Hora atual (relógio único, com o deslocamento do demo) + fuso do casal.
 * Re-renderiza a cada `tickMs` (padrão 15 s) e quando o deslocamento do relógio muda.
 */
export function useClock(tickMs = 15000): { now: number; tz: string } {
  const { settings } = useApp()
  const [t, setT] = useState(now())
  useEffect(() => {
    const tick = () => setT(now())
    const id = setInterval(tick, tickMs)
    window.addEventListener(CLOCK_EVENT, tick)
    window.addEventListener('storage', tick)
    document.addEventListener('visibilitychange', tick)
    tick()
    return () => { clearInterval(id); window.removeEventListener(CLOCK_EVENT, tick); window.removeEventListener('storage', tick); document.removeEventListener('visibilitychange', tick) }
  }, [tickMs])
  return { now: t, tz: settings.timezone }
}
