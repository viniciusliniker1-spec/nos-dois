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
  camera: <path d="M4 8h3l1.5-2h7L17 8h3v11H4zM12 10.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5z" />,
  lock: <path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6zM12 14.5V17" />,
  tag: <path d="M3.5 12.5 12 4h7.5v7.5L11 20zM15.5 8.5h.01" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  image: <path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5h.01" />,
  chevR: <path d="m10 6 6 6-6 6" />,
  // ícones dos vales (nome = campo `icon` do vale; nunca emoji)
  film: <path d="M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M16 10h4M4 14h4M16 14h4" />,
  cup: <path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h2a2 2 0 0 1 0 4h-2M8.500 3.500c0 1.200 1 1.200 1 2.400s-1 1.200-1 2.400M12.500 3.500c0 1.200 1 1.200 1 2.400" />,
  hands: <path d="M8 12.500V6.500a1.200 1.200 0 0 1 2.400 0V11M10.400 11V5a1.200 1.200 0 0 1 2.400 0v6M12.800 11V6a1.200 1.200 0 0 1 2.400 0v5.500M15.200 11.500V8.500a1.200 1.200 0 0 1 2.400 0V15c0 3-2.200 5-5 5-2.600 0-4.200-1.400-5.200-3.200L5 13.200a1.300 1.300 0 0 1 2.200-1.400L8 13" />,
  sun: <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400" />,
  dish: <path d="M4 15a8 8 0 0 0 16 0zM3 15h18M9 8c0-1.200 1-1.200 1-2.400M13 8c0-1.200 1-1.200 1-2.400" />,
  fork: <path d="M6 4v5a2.500 2.500 0 0 0 5 0V4M8.500 4v16M17 20V4c-2.200 1.600-3 4.200-3 7.500h3" />,
  gift: <path d="M4 9h16v4H4zM5 13h14v7H5zM12 9v11M12 9C9.500 9 8 8 8 6.800S9.500 4.500 12 9zM12 9c2.500 0 4-1 4-2.200S14.500 4.500 12 9z" />,
  heart: <path d="M12 19.500S4 14.500 4 9.200a4.200 4.200 0 0 1 8-1.800 4.200 4.200 0 0 1 8 1.800c0 5.300-8 10.300-8 10.300z" />,
  star: <path d="m12 4 2.400 5 5.400.7-4 3.700 1 5.400-4.800-2.700-4.800 2.700 1-5.400-4-3.700 5.400-.7z" />,
  moon: <path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z" />,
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
    { to: '/loja', label: 'Loja', icon: 'tag' },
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

/** Ícone de vale pelo nome guardado no vale; desconhecido vira presente. */
export function VoucherIcon({ name, className = 'h-6 w-6' }: { name: string; className?: string }) {
  return <Ic name={(name in Icon ? name : 'gift') as keyof typeof Icon} className={className} />
}

export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
}
