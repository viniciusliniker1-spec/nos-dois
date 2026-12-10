import type { ReactNode } from 'react'
import { fmtRemaining } from '../../lib/clock'
import { Ic } from '../../platform/components/ui'
import { ACCENT } from './config'

/** Botão de escolha (cômodo, altura...). Alvo de 48 px; seleção não depende só de cor (marca de check). */
export function Chip({ ativo, onClick, children, testid, className = '' }: { ativo: boolean; onClick: () => void; children: ReactNode; testid?: string; className?: string }) {
  return (
    <button type="button" role="radio" aria-checked={ativo} data-testid={testid} onClick={onClick}
      className={`inline-flex min-h-[3rem] items-center justify-center gap-1.5 rounded-full px-4 text-[0.95rem] font-medium ring-1 ring-inset transition active:scale-[.97] ${className}`}
      style={ativo ? { background: ACCENT, color: '#190c15', ['--tw-ring-color' as string]: ACCENT } : undefined}>
      {ativo && <Ic name="check" className="h-4 w-4" />}
      <span className={ativo ? '' : 'text-creme-dim'}>{children}</span>
    </button>
  )
}

/** Bloco numerado do passo a passo. */
export function Passo({ n, titulo, children, feito = false }: { n: number; titulo: string; children: ReactNode; feito?: boolean }) {
  return (
    <section className="panel p-5" aria-label={titulo}>
      <h3 className="flex items-center gap-3 text-[1.02rem] font-semibold">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold text-vinho-950" style={{ background: feito ? ACCENT : '#f7ecdc33', color: feito ? '#190c15' : '#f7ecdc' }}>
          {feito ? <Ic name="check" className="h-4 w-4" /> : n}
        </span>
        {titulo}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function Contagem({ ate, now, antes, depois = 'Acabou o tempo' }: { ate: number; now: number; antes: string; depois?: string }) {
  const falta = ate - now
  return (
    <p className="text-[0.92rem] leading-snug text-creme-dim" data-testid="contagem">
      <span className="mr-2 inline-block h-2 w-2 rounded-full align-middle" style={{ background: ACCENT }} aria-hidden />
      {falta > 0 ? <>{antes} <strong className="whitespace-nowrap font-semibold text-creme">{fmtRemaining(falta)}</strong></> : depois}
    </p>
  )
}

export const pontosTxt = (n: number) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`
export const hora = (ms: number, tz: string) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: tz })

export function Aviso({ children, tom = 'neutro', testid }: { children: ReactNode; tom?: 'neutro' | 'destaque'; testid?: string }) {
  return (
    <div role="status" data-testid={testid} className={`rounded-2xl px-4 py-3 text-[0.95rem] leading-snug ${tom === 'destaque' ? 'text-creme' : 'bg-white/[.05] text-creme-dim ring-1 ring-inset ring-white/10'}`}
      style={tom === 'destaque' ? { background: ACCENT + '1f', boxShadow: `inset 0 0 0 1px ${ACCENT}66` } : undefined}>
      {children}
    </div>
  )
}
