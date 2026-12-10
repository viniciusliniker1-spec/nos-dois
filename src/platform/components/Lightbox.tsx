import { useEffect, useRef } from 'react'
import { Ic } from './ui'
import { usePhotoUrl } from './PhotoImg'
import type { Photo } from '../../sync'

/** Foto em tela cheia, com setas, teclado (←, →, Esc) e arrastar para o lado. */
export default function Lightbox({ photos, index, onIndex, onClose, caption }: {
  photos: Photo[]; index: number; onIndex: (i: number) => void; onClose: () => void; caption?: string
}) {
  const photo = photos[index]
  const url = usePhotoUrl(photo)
  const x0 = useRef<number | null>(null)
  const go = (d: number) => { const n = index + d; if (n >= 0 && n < photos.length) onIndex(n) }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  if (!photo) return null
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black/95" role="dialog" aria-modal aria-label="Foto em tela cheia" data-testid="lightbox"
      onTouchStart={(e) => { x0.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { if (x0.current !== null) { const dx = e.changedTouches[0].clientX - x0.current; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1) } x0.current = null }}>
      <div className="flex items-center justify-between px-3" style={{ paddingTop: 'calc(env(safe-area-inset-top) + .5rem)' }}>
        <span className="text-sm text-creme-dim">{index + 1} de {photos.length}</span>
        <button onClick={onClose} aria-label="Fechar" data-testid="lightbox-fechar" className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-creme"><Ic name="close" /></button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-2">
        {url ? <img src={url} alt={caption ?? 'Foto'} className="max-h-full max-w-full object-contain" /> : <Ic name="lock" className="h-10 w-10 text-creme-mute" />}
        {index > 0 && <button onClick={() => go(-1)} aria-label="Foto anterior" className="absolute left-1 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-creme"><Ic name="back" /></button>}
        {index < photos.length - 1 && <button onClick={() => go(1)} aria-label="Próxima foto" className="absolute right-1 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-creme"><Ic name="chevR" /></button>}
      </div>
      {caption && <p className="px-5 text-center text-[0.95rem] text-creme-dim" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}>{caption}</p>}
    </div>
  )
}
