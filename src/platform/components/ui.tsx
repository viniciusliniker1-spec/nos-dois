import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { isDemo } from '../../sync'

export const Icon = {
  home: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z" />,
  trophy: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20h7" />,
  album: <path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2zM6 18a2 2 0 0 1 2-2h10M10 8h5" />,
  gear: <path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l1.6-1.1-1.5-2.6-1.9.5a6 6 0 0 0-1.5-.9L15.3 6h-3l-.4 1.9a6 6 0 0 0-1.5.9l-1.9-.5-1.5 2.6L8.6 12l-1.6 1.1 1.5 2.6 1.9-.5c.5.4 1 .7 1.5.9l.4 1.9h3l.4-1.9c.5-.2 1-.5 1.5-.9l1.9.5 1.5-2.6z" transform="translate(-0 0)" />,
  mic: <path d="M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3" />,
  back: <path d="m14 6-6 6 6 6" />,
  copy: <path d="M9 9h9v11H9zM6 15V5h9" />,
  eye: <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  share: <path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7" />,
}
export function Ic({ name, className = 'h-6 w-6' }: { name: keyof typeof Icon; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>{Icon[name]}</svg>
}

export function DemoBadge() {
  if (!isDemo) return null
  return <span data-testid="demo-badge" className="rounded-full bg-white/[.07] px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-creme-mute ring-1 ring-inset ring-white/10">modo demo</span>
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ background: color, width: size, height: size }} />
}

export function TopBar({ title, back, right }: { title?: ReactNode; back?: () => void; right?: ReactNode }) {
  return (
    <div className="mb-5 flex min-h-[3rem] items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-1">
        {back && <button onClick={back} aria-label="Voltar" className="-ml-2 grid h-12 w-12 place-items-center rounded-full text-creme-dim hover:bg-white/5"><Ic name="back" /></button>}
        {title && <h1 className="h-serif truncate text-2xl">{title}</h1>}
      </div>
      <div className="flex items-center gap-2">{right}</div>
    </div>
  )
}

export function BottomNav() {
  const items: { to: string; label: string; icon: keyof typeof Icon }[] = [
    { to: '/', label: 'Início', icon: 'home' },
    { to: '/placar', label: 'Placar', icon: 'trophy' },
    { to: '/album', label: 'Álbum', icon: 'album' },
    { to: '/ajustes', label: 'Ajustes', icon: 'gear' },
  ]
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 border-t border-white/[.07] bg-vinho-950/90 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mx-auto flex max-w-md">
        {items.map((i) => (
          <li key={i.to} className="flex-1">
            <NavLink to={i.to} end className={({ isActive }) => `flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 text-[0.7rem] font-medium transition-colors duration-150 ${isActive ? 'text-ambar' : 'text-creme-mute hover:text-creme-dim'}`}>
              <Ic name={i.icon} className="h-[1.4rem] w-[1.4rem]" />{i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose?: () => void; children: ReactNode; label: string }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/60" role="dialog" aria-modal aria-label={label} onClick={onClose}>
      <div className="rise mx-auto w-full max-w-md rounded-t-[2rem] bg-vinho-800 p-5 ring-1 ring-white/10" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)' }} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
}
