import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { Ic } from './ui'
import type { Photo } from '../../sync'

/** Carrega a URL da foto (assinada no Supabase, local no demo). Foto trancada mostra um cadeado. */
export function usePhotoUrl(photo: Photo | undefined): string | null | undefined {
  const { adapter } = useApp()
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (!photo) { setUrl(null); return }
    let dead = false
    const load = () => adapter.photoUrl(photo).then((u) => { if (!dead) setUrl(u) }).catch(() => { if (!dead) setUrl(null) })
    void load()
    // se estava trancada, tenta de novo quando algo mudar (ex.: o segredo foi revelado)
    const off = adapter.subscribePhotos(() => { void load() })
    return () => { dead = true; off() }
  }, [adapter, photo?.id, photo?.path])
  return url
}

export default function PhotoImg({ photo, className = '', alt = 'Foto', onClick }: { photo: Photo; className?: string; alt?: string; onClick?: () => void }) {
  const url = usePhotoUrl(photo)
  const inner = url
    ? <img src={url} alt={alt} loading="lazy" className="h-full w-full object-cover" />
    : url === undefined
      ? <span className="absolute inset-0 animate-pulse bg-white/[.05]" />
      : <span className="absolute inset-0 grid place-items-center bg-vinho-700/60 text-center text-[0.7rem] leading-tight text-creme-mute" data-testid="foto-trancada"><span><Ic name="lock" className="mx-auto mb-1 h-5 w-5" />Trancada até a revelação</span></span>
  const cls = `relative block overflow-hidden bg-vinho-800 ${className}`
  return onClick && url
    ? <button type="button" onClick={onClick} className={cls} aria-label={alt} data-testid="foto">{inner}</button>
    : <div className={cls} data-testid={url ? 'foto' : undefined}>{inner}</div>
}
