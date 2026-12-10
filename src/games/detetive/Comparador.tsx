import { useState } from 'react'
import { Ic } from '../../platform/components/ui'
import { usePhotoUrl } from '../../platform/components/PhotoImg'
import Lightbox from '../../platform/components/Lightbox'
import type { Photo } from '../../sync'
import { ACCENT } from './config'

/** Antes e depois lado a lado, com um controle deslizante (e teclado: setas) para comparar. */
export default function Comparador({ antes, depois }: { antes: Photo | undefined; depois: Photo | undefined }) {
  const [pos, setPos] = useState(50)
  const [aberto, setAberto] = useState<number | null>(null)
  const ua = usePhotoUrl(antes), ud = usePhotoUrl(depois)
  const lista = [antes, depois].filter((p): p is Photo => !!p)
  const pronto = !!ua && !!ud
  return (
    <div data-testid="comparador">
      <div className="relative aspect-[4/3] w-full select-none overflow-hidden rounded-2xl bg-vinho-800 ring-1 ring-inset ring-white/10">
        {pronto ? (
          <>
            <img src={ud!} alt="Foto de depois" className="absolute inset-0 h-full w-full object-cover" draggable={false} data-testid="foto-depois" />
            <img src={ua!} alt="Foto de antes" className="absolute inset-0 h-full w-full object-cover" draggable={false} data-testid="foto-antes" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
            <div className="pointer-events-none absolute inset-y-0" style={{ left: `${pos}%`, width: 2, marginLeft: -1, background: '#f7ecdc' }} />
            <div className="pointer-events-none absolute top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-vinho-950 shadow-suave" style={{ left: `${pos}%`, background: ACCENT }}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg>
            </div>
            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-creme">Antes</span>
            <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-creme">Depois</span>
            <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Comparar antes e depois: arraste" data-testid="comparador-range"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
          </>
        ) : (
          <div className="absolute inset-0 grid place-items-center text-center text-sm text-creme-mute"><span><Ic name="lock" className="mx-auto mb-1 h-6 w-6" />Carregando as fotos…</span></div>
        )}
      </div>
      {pronto && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[0.82rem] text-creme-mute">Arraste para comparar</p>
          <div className="flex gap-1.5">
            <button className="btn btn-ghost btn-sm !min-h-[3rem] !px-4 text-[0.88rem]" onClick={() => setPos(100)} data-testid="ver-antes">Antes</button>
            <button className="btn btn-ghost btn-sm !min-h-[3rem] !px-4 text-[0.88rem]" onClick={() => setPos(0)} data-testid="ver-depois">Depois</button>
            <button className="btn btn-ghost btn-sm !min-h-[3rem] !px-4 text-[0.88rem]" onClick={() => setAberto(pos >= 50 ? 0 : 1)} data-testid="tela-cheia" aria-label="Ver em tela cheia"><Ic name="image" className="h-5 w-5" /></button>
          </div>
        </div>
      )}
      {aberto !== null && <Lightbox photos={lista} index={Math.min(aberto, lista.length - 1)} onIndex={setAberto} onClose={() => setAberto(null)} caption={aberto === 0 ? 'Antes' : 'Depois'} />}
    </div>
  )
}
