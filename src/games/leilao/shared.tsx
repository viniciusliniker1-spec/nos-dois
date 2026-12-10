import type { ReactNode } from 'react'
import { dayDiff, fmtDay, fmtHour, zoned } from '../../lib/clock'
import { useApp } from '../../platform/store'
import { PESO, fimDaSemana } from './engine'
import type { Esforco } from './engine'

export function useNomes() {
  const { snap, me } = useApp()
  const by = (id: string) => snap.members.find((m) => m.id === id)
  return {
    nome: (id: string) => (id === me?.id ? 'Você' : by(id)?.nickname ?? 'O outro'),
    apelido: (id: string) => by(id)?.nickname ?? 'o outro',
    cor: (id: string) => by(id)?.color ?? '#9c8c86',
  }
}

export function Chip({ children, className = '', style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <span style={style} className={`inline-flex items-center gap-1.5 rounded-full bg-white/[.07] px-2.5 py-1 text-[0.72rem] font-medium leading-none text-creme-dim ring-1 ring-inset ring-white/10 ${className}`}>{children}</span>
}

/** Três pontinhos: esforço sem depender só de cor. */
export function Esforcos({ e, className = '' }: { e: Esforco; className?: string }) {
  const n = PESO[e]
  const label = e === 'leve' ? 'Leve' : e === 'medio' ? 'Médio' : 'Pesado'
  return (
    <Chip className={className}>
      <span className="flex gap-0.5" aria-hidden>{[1, 2, 3].map((i) => <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: i <= n ? '#e3c05a' : 'rgba(255,255,255,.18)' }} />)}</span>
      {label}
    </Chip>
  )
}

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h2 className={`eyebrow mb-2.5 ${className}`}>{children}</h2>
}

export const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const carinhos = (n: number) => (Math.abs(n) === 1 ? 'Carinho' : 'Carinhos')
export const menos = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n))

export function dataCurta(ms: number, tz: string): string {
  return new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: tz }).replace('.', '')
}
export function rotuloSemana(inicio: number, tz: string): string {
  const fim = fimDaSemana(inicio, tz)
  const mes = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { month: 'short', timeZone: tz }).replace('.', '')
  const dia = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', timeZone: tz })
  return mes(inicio) === mes(fim) ? `${dia(inicio)} a ${dia(fim)} de ${mes(fim)}` : `${dia(inicio)} de ${mes(inicio)} a ${dia(fim)} de ${mes(fim)}`
}
/** "hoje, 23:59", "amanhã", "qui., 24 de dez." */
export function prazoTexto(prazo: number, now: number, tz: string): string {
  const d = dayDiff(now, prazo, tz)
  if (d <= 0) return `hoje, ${fmtHour(prazo, tz)}`
  if (d === 1) return 'amanhã'
  return fmtDay(prazo, tz)
}
/** "segunda às 10h" (meia-noite em ponto vira só "segunda"). */
export function diaHora(ms: number, tz: string): string {
  const dia = new Date(ms).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: tz }).split('-')[0]
  const z = zoned(ms, tz)
  if (z.hour === 0 && z.minute === 0) return dia
  return `${dia} às ${z.hour}h${z.minute ? String(z.minute).padStart(2, '0') : ''}`
}
