// Formulário dos lances secretos (um por tarefa, de 0 a 60 Carinhos).
import { useState } from 'react'
import { Ic } from '../../platform/components/ui'
import { ACENTO } from './content'
import { LANCE_MAX, faltamLances, numOcorrencias, rotuloFreq } from './engine'
import type { Lances, Tarefa } from './engine'
import { Chip, Esforcos } from './shared'

export default function LancesForm({ tarefas, inicio, tz, inicial, outro, onEnviar, onCancelar }: {
  tarefas: Tarefa[]; inicio: number; tz: string; inicial?: Lances | null; outro: string
  onEnviar: (v: Lances) => Promise<void>; onCancelar?: () => void
}) {
  const [v, setV] = useState<Partial<Record<string, number>>>(inicial ?? {})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const falta = faltamLances(tarefas, v)
  const set = (id: string, n: number) => setV((cur) => ({ ...cur, [id]: Math.max(0, Math.min(LANCE_MAX, Math.round(n))) }))
  const enviar = async () => {
    setBusy(true); setErr('')
    try { await onEnviar(v as Lances) } catch (e) { setErr(e instanceof Error ? e.message : 'Não consegui enviar. Tente de novo.') } finally { setBusy(false) }
  }
  return (
    <div data-testid="lances-form">
      <p className="muted mb-4 text-[0.95rem] leading-snug">
        Quanto você quer <strong className="text-creme">receber</strong> para fazer cada tarefa na semana? Menos pedir é mais chance de ficar com ela. {outro} não vê os seus lances até o leilão fechar.
      </p>
      <ul className="space-y-3">
        {tarefas.map((t) => {
          const n = v[t.id]
          const dado = typeof n === 'number'
          const x = numOcorrencias(t, inicio, tz)
          return (
            <li key={t.id} className="panel p-4" data-testid="lance-linha" data-tarefa={t.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium leading-snug">{t.nome}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Chip>{rotuloFreq(t)}</Chip>
                    <Esforcos e={t.esforco} />
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span className={`h-serif block text-[2rem] leading-none ${dado ? '' : 'text-creme-mute'}`} style={dado ? { color: ACENTO } : undefined} data-testid="lance-valor">{dado ? n : '?'}</span>
                  <span className="mt-1 block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-creme-mute">{dado && n === 0 ? 'de graça' : 'Carinhos'}</span>
                </div>
              </div>
              <input type="range" min={0} max={LANCE_MAX} step={1} value={dado ? n : 0} data-testid="lance-input" aria-label={`Lance para ${t.nome}`}
                onChange={(e) => set(t.id, Number(e.target.value))}
                className={`mt-3 block h-11 w-full cursor-pointer ${dado ? '' : 'opacity-50'}`} style={{ accentColor: ACENTO }} />
              <div className="mt-1 flex items-center gap-2">
                <button type="button" className="btn btn-ghost btn-sm !px-0 w-14" aria-label="Menos 5" data-testid="lance-menos" onClick={() => set(t.id, (n ?? 0) - 5)}>{'−'}5</button>
                <button type="button" className="btn btn-ghost btn-sm !px-0 w-14" aria-label="Mais 5" data-testid="lance-mais" onClick={() => set(t.id, (n ?? 0) + 5)}>+5</button>
                <button type="button" className={`btn btn-sm flex-1 ${dado && n === 0 ? 'btn-primary' : 'btn-ghost'}`} data-testid="lance-gratis" onClick={() => set(t.id, 0)}>Faço de graça</button>
              </div>
              {x > 1 && <p className="mt-2 text-xs text-creme-mute">O valor vale para a semana toda ({x} vezes). Cada vez feita paga uma parte.</p>}
            </li>
          )
        })}
      </ul>
      <div className="sticky bottom-3 z-10 mt-4">
        {err && <p role="alert" className="mb-2 rounded-xl bg-vinho-900/90 p-2 text-center text-sm text-coral">{err}</p>}
        <button className="btn btn-primary shadow-[0_8px_24px_-6px_rgba(0,0,0,.7)] disabled:bg-vinho-600 disabled:text-creme-dim disabled:opacity-100" disabled={falta > 0 || busy} onClick={enviar} data-testid="enviar-lances">
          <Ic name="lock" className="h-5 w-5" />{busy ? 'Enviando…' : falta > 0 ? (falta === 1 ? 'Falta 1 lance' : `Faltam ${falta} lances`) : 'Enviar lances em segredo'}
        </button>
        {onCancelar && <button className="mx-auto mt-1 block min-h-[3rem] px-4 text-sm text-creme-dim underline-offset-4 hover:underline" onClick={onCancelar}>Voltar sem mudar</button>}
      </div>
    </div>
  )
}
