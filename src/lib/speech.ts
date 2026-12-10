// Web Speech API: reconhecimento (pt-BR) e narração (speechSynthesis). Sem suporte -> o app cai para texto digitado.
type SR = any
const Ctor = (): SR | null => (typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null)

export const recognitionSupported = () => !!Ctor()
export const synthesisSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export interface Recognizer { start(): void; stop(): void }
export function createRecognizer(opts: {
  onFinal: (text: string) => void
  onInterim: (text: string) => void
  onState: (listening: boolean) => void
  onError: (code: string) => void
}): Recognizer | null {
  const C = Ctor()
  if (!C) return null
  let rec: SR | null = null
  let want = false
  const build = () => {
    const r = new C()
    r.lang = 'pt-BR'; r.continuous = true; r.interimResults = true
    r.onresult = (e: any) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) opts.onFinal(res[0].transcript.trim()); else interim += res[0].transcript
      }
      opts.onInterim(interim)
    }
    r.onerror = (e: any) => { if (e.error !== 'no-speech' && e.error !== 'aborted') { want = false; opts.onError(e.error) } }
    r.onend = () => { opts.onInterim(''); if (want) { try { r.start() } catch { want = false; opts.onState(false) } } else opts.onState(false) }
    r.onstart = () => opts.onState(true)
    return r
  }
  return {
    start() { if (want) return; want = true; rec = build(); try { rec.start() } catch { want = false; opts.onError('start') } },
    stop() { want = false; try { rec?.stop() } catch { /* */ } },
  }
}

export function speak(text: string) {
  if (!synthesisSupported()) return
  try {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'pt-BR'; u.rate = 1
    window.speechSynthesis.speak(u)
  } catch { /* */ }
}
export function stopSpeaking() { if (synthesisSupported()) window.speechSynthesis.cancel() }
