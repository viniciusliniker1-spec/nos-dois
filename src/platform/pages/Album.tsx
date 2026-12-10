import { useState } from 'react'
import { useApp } from '../store'
import { Sheet, TopBar, fmtDate } from '../components/ui'
import type { AlbumItem } from '../../sync'

export default function Album() {
  const { album } = useApp()
  const [open, setOpen] = useState<AlbumItem | null>(null)
  return (
    <main className="page">
      <TopBar title="Álbum" />
      {album.length === 0 ? (
        <div className="panel px-6 py-10 text-center">
          <p className="h-serif text-2xl">Ainda está em branco.</p>
          <p className="muted mt-2">Os contos das histórias que vocês terminarem ficam guardados aqui.</p>
        </div>
      ) : (
        <ul className="space-y-3" data-testid="lista-album">
          {album.map((a) => (
            <li key={a.id}>
              <button onClick={() => setOpen(a)} className="panel block w-full px-5 py-4 text-left transition active:scale-[.99]" data-testid="item-album">
                <p className="eyebrow">{a.kind === 'conto' ? 'Conto' : 'Foto'} · {fmtDate(a.created_at)}</p>
                <h2 className="h-serif mt-1.5 text-xl leading-snug">{a.title}</h2>
                <p className="mt-1 text-sm text-creme-mute">por {(a.payload?.authors ?? []).join(' e ')}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={!!open} onClose={() => setOpen(null)} label="Conto">
        {open && (
          <div className="max-h-[75vh] overflow-y-auto" data-testid="conto-aberto">
            <p className="eyebrow">Conto · {fmtDate(open.created_at)}</p>
            <h2 className="h-serif mt-1 text-2xl leading-snug">{open.title}</h2>
            <ContoText payload={open.payload} />
            <button className="btn btn-ghost mt-5" onClick={() => setOpen(null)}>Fechar</button>
          </div>
        )}
      </Sheet>
    </main>
  )
}

export function ContoText({ payload }: { payload: any }) {
  const ps: { author: string; text: string }[] = payload?.paragraphs ?? []
  return (
    <div className="mt-4 space-y-3 font-serif text-[1.1rem] leading-relaxed text-creme">
      {ps.map((p, i) => (<p key={i}>{p.text} <span className="whitespace-nowrap font-sans text-[0.7rem] uppercase tracking-wider text-creme-mute">{p.author}</span></p>))}
      {/* TODO(IA): conto ilustrado gerado por IA entra aqui numa fase futura. */}
    </div>
  )
}
