import type { ReactNode } from 'react'
import { Ic } from '../../platform/components/ui'
import { ACC } from './Certeza'
import type { Answer, Outcome } from './engine'
import { fmtPts } from './engine'

export const OUTCOME_LABEL: Record<Outcome, string> = { sim: 'Aconteceu', nao: 'Não aconteceu', polemica: 'Polêmica', sem: 'Sem resultado' }
const TONE: Record<Outcome, string> = { sim: '#8fbfae', nao: '#ee7b6a', polemica: '#f2c14e', sem: '#9c8c86' }

export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  const c = TONE[outcome]
  return (
    <span data-testid={`resultado-${outcome}`} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.78rem] font-semibold" style={{ background: c + '22', color: c, boxShadow: `inset 0 0 0 1px ${c}55` }}>
      <Ic name={outcome === 'sim' ? 'check' : outcome === 'nao' ? 'close' : outcome === 'polemica' ? 'star' : 'moon'} className="h-3.5 w-3.5" />
      {OUTCOME_LABEL[outcome]}
    </span>
  )
}

/** "Você: vai · 80%" */
export function RespostaChip({ nome, a, pts }: { nome: string; a?: Answer; pts?: number }) {
  if (!a) return <span className="rounded-full bg-white/[.04] px-2.5 py-1 text-[0.78rem] text-creme-mute ring-1 ring-inset ring-white/[.06]">{nome}: sem resposta</span>
  return (
    <span className="rounded-full bg-white/[.06] px-2.5 py-1 text-[0.78rem] text-creme-dim ring-1 ring-inset ring-white/10">
      <b className="font-semibold text-creme">{nome}</b>: {a.yes ? 'vai' : 'não vai'} · {a.p}%{pts !== undefined && <> · <b className={pts < 0 ? 'text-coral' : 'text-creme'}>{fmtPts(pts)}</b></>}
    </span>
  )
}

export function Etapas({ atual }: { atual: number }) {
  const itens = ['Propor', 'Responder', 'Esperar', 'Resolver']
  return (
    <ol className="flex items-center gap-1.5" aria-label="Etapas da semana" data-testid="etapas">
      {itens.map((t, i) => (
        <li key={t} aria-current={i === atual ? 'step' : undefined} className="flex flex-1 flex-col gap-1.5">
          <span className="h-1.5 rounded-full" style={{ background: i <= atual ? ACC : 'rgba(255,255,255,.12)', opacity: i < atual ? 0.55 : 1 }} />
          <span className={`text-[0.72rem] font-semibold uppercase tracking-wider ${i === atual ? 'text-creme' : 'text-creme-mute'}`}>{t}</span>
        </li>
      ))}
    </ol>
  )
}

export function Card({ children, className = '', testid }: { children: ReactNode; className?: string; testid?: string }) {
  return <section data-testid={testid} className={`panel p-5 ${className}`}>{children}</section>
}
