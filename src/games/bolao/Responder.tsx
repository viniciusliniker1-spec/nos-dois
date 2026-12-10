import { useEffect, useState } from 'react'
import { Ic } from '../../platform/components/ui'
import CertezaSlider, { ACC } from './Certeza'
import { isCompleteAnswers } from './engine'
import type { Answer, Answers, Pred } from './engine'

interface Draft { yes?: boolean; p: number }
const lsGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem armazenamento */ } }

/** Responder as 6 previsões, uma de cada vez, e revisar antes de enviar em segredo. */
export default function Responder({ preds, meId, names, partnerName, initial, week, onSend }: {
  preds: Pred[]; meId: string; names: Record<string, string>; partnerName: string; initial: Answers | null; week: string; onSend: (a: Answers) => Promise<void>
}) {
  const lsKey = `nd:bolao:rascunho:${week}:${meId}`
  const [draft, setDraft] = useState<Record<string, Draft>>(() => {
    if (initial) return Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, { yes: v.yes, p: v.p }]))
    try { return JSON.parse(lsGet(lsKey) ?? '{}') } catch { return {} }
  })
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { lsSet(lsKey, JSON.stringify(draft)) }, [lsKey, draft])

  const review = step >= preds.length
  const get = (id: string): Draft => draft[id] ?? { p: 70 }
  const set = (id: string, patch: Partial<Draft>) => setDraft((d) => ({ ...d, [id]: { ...get(id), ...patch } }))
  const done = preds.filter((p) => draft[p.id]?.yes !== undefined).length
  const complete = (): Answers => Object.fromEntries(preds.filter((p) => draft[p.id]?.yes !== undefined).map((p) => [p.id, { yes: draft[p.id].yes!, p: draft[p.id].p } as Answer]))

  const send = async () => {
    setBusy(true); setErr('')
    try { await onSend(complete()); try { localStorage.removeItem(lsKey) } catch { /* ok */ } } catch { setErr('Não consegui enviar. Confira a conexão e tente de novo.') }
    setBusy(false)
  }

  const dots = (
    <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Previsões">
      {preds.map((p, i) => (
        <button key={p.id} role="tab" aria-selected={step === i} aria-label={`Previsão ${i + 1}${draft[p.id]?.yes !== undefined ? ', respondida' : ''}`} data-testid={`passo-${i}`} onClick={() => setStep(i)} className="grid h-11 w-9 place-items-center">
          <span className={`block h-3 rounded-full transition-all ${step === i ? 'w-7' : 'w-3'}`} style={{ background: draft[p.id]?.yes !== undefined || step === i ? ACC : 'rgba(255,255,255,.18)', opacity: step === i || draft[p.id]?.yes !== undefined ? 1 : 0.9 }} />
        </button>
      ))}
      <button role="tab" aria-selected={review} data-testid="passo-revisar" aria-label="Revisar" onClick={() => setStep(preds.length)} className="grid h-11 w-9 place-items-center text-creme-dim"><Ic name="check" className="h-5 w-5" /></button>
    </div>
  )

  if (review) {
    return (
      <div data-testid="revisao">
        {dots}
        <h3 className="h-serif mt-3 text-2xl">Revise e envie</h3>
        <p className="muted mt-1 text-[0.95rem]">Suas respostas ficam em segredo até {partnerName} terminar também.</p>
        <ul className="mt-4 space-y-2">
          {preds.map((p, i) => {
            const d = draft[p.id]
            return (
              <li key={p.id}>
                <button onClick={() => setStep(i)} className="flex w-full items-start gap-3 rounded-2xl bg-white/[.05] p-3.5 text-left ring-1 ring-inset ring-white/[.07]">
                  <span className="h-serif mt-0.5 text-lg" style={{ color: ACC }}>{i + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[0.95rem] leading-snug">{p.text}</span>
                    <span className="mt-1 block text-[0.85rem] text-creme-dim">{d?.yes === undefined ? 'Falta responder' : `${d.yes ? 'Vai acontecer' : 'Não vai acontecer'} · ${d.p}%`}</span></span>
                </button>
              </li>
            )
          })}
        </ul>
        {err && <p role="alert" className="mt-3 text-[0.9rem] text-coral">{err}</p>}
        <button className="btn btn-primary mt-5" data-testid="enviar-respostas" disabled={busy || !isCompleteAnswers(complete(), preds)} onClick={send}>{busy ? 'Enviando...' : 'Enviar em segredo'}</button>
        {done < preds.length && <p className="mt-2 text-center text-[0.85rem] text-creme-mute">Faltam {preds.length - done} para poder enviar.</p>}
      </div>
    )
  }

  const p = preds[step], d = get(p.id)
  return (
    <div data-testid="responder">
      {dots}
      <p className="eyebrow text-center">Previsão {step + 1} de {preds.length} · {p.author === meId ? 'sua' : `de ${names[p.author] ?? 'o outro'}`}</p>
      <p className="h-serif mt-2 text-center text-[1.3rem] leading-snug" data-testid="responder-texto">{p.text}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {([true, false] as const).map((v) => (
          <button key={String(v)} data-testid={v ? 'lado-sim' : 'lado-nao'} aria-pressed={d.yes === v} onClick={() => set(p.id, { yes: v })}
            className={`flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl px-3 text-[0.95rem] leading-tight font-semibold ring-1 ring-inset transition active:scale-[.98] ${d.yes === v ? 'bg-creme text-vinho-950 ring-creme' : 'bg-white/[.06] text-creme ring-white/10'}`}>
            {d.yes === v && <Ic name="check" className="h-5 w-5" />}{v ? 'Vai acontecer' : 'Não vai'}
          </button>
        ))}
      </div>
      <div className={`mt-3 rounded-xl3 bg-white/[.04] p-3.5 ring-1 ring-inset ring-white/[.07] transition ${d.yes === undefined ? 'opacity-60' : ''}`}>
        <CertezaSlider value={d.p} yes={d.yes} onChange={(q) => set(p.id, { p: q })} />
      </div>
      <div className="mt-3 flex gap-2">
        {step > 0 && <button className="btn btn-ghost btn-sm flex-1" data-testid="anterior" onClick={() => setStep(step - 1)}>Anterior</button>}
        <button className="btn btn-primary btn-sm flex-1" data-testid="proxima" disabled={d.yes === undefined} onClick={() => setStep(step + 1)}>{step === preds.length - 1 ? 'Revisar' : 'Próxima'}</button>
      </div>
      {d.yes === undefined && <p className="mt-2 text-center text-[0.85rem] text-creme-mute">Escolha se vai ou não acontecer.</p>}
    </div>
  )
}
