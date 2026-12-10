import { useEffect, useRef, useState } from 'react'

/**
 * Contagem regressiva local (não depende do relógio do outro aparelho).
 * Reinicia quando `resetKey` muda; congela quando `paused`; chama onExpire uma vez por reinício.
 */
export function useCountdown(seconds: number, resetKey: string | number, paused: boolean, active: boolean, onExpire: () => void) {
  const [ms, setMs] = useState(seconds * 1000)
  const left = useRef(seconds * 1000)
  const fired = useRef(false)
  const cb = useRef(onExpire)
  cb.current = onExpire

  useEffect(() => { left.current = seconds * 1000; fired.current = false; setMs(seconds * 1000) }, [resetKey, seconds])

  useEffect(() => {
    if (paused || !active) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      left.current = Math.max(0, left.current - (now - last))
      last = now
      setMs(left.current)
      if (left.current <= 0 && !fired.current) { fired.current = true; cb.current() }
    }, 100)
    return () => clearInterval(id)
  }, [paused, active, resetKey])

  return { ms, expired: ms <= 0 }
}
