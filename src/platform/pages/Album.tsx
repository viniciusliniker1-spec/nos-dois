import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../store'
import { Sheet, TopBar, fmtDate } from '../components/ui'
import Lightbox from '../components/Lightbox'
import { GAME_META } from '../../games/meta'
import type { AlbumItem, GameId, Photo } from '../../sync'

/**
 * Álbum: contos (kind 'conto') e fotos. Dois jeitos de um jogo pôr fotos aqui:
 *  - foto solta: adapter.uploadPhoto(...) (aparece na grade, se não for secreta ou já estiver liberada);
 *  - "momento": adapter.addAlbumItem({ kind: 'foto', title, payload: { game, caption, photo_ids: [...] } }) (várias fotos + texto).
 */
export default function Album() {
  const { adapter, album, reload } = useApp()
  const [open, setOpen] = useState<AlbumItem | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [urls, setUrls] = useState<Record<string, string | null>>({})
  const [filter, setFilter] = useState<'todos' | GameId>('todos')
  const [box, setBox] = useState<{ list: Photo[]; index: number; caption?: string } | null>(null)

  useEffect(() => {
    void reload()
    let dead = false
    const load = async () => {
      try {
        const ps = await adapter.listPhotos()
        const entries = await Promise.all(ps.map(async (p) => [p.id, await adapter.photoUrl(p).catch(() => null)] as const))
        if (!dead) { setPhotos(ps); setUrls(Object.fromEntries(entries)) }
      } catch { /* offline */ }
    }
    const off = adapter.subscribePhotos(() => { void load(); void reload() })
    return () => { dead = true; off() }
  }, [adapter, reload])

  const gameOf = (a: AlbumItem): GameId => (a.payload?.game as GameId) ?? 'narradores'
  const visible = (p: Photo) => !!urls[p.id]
  const byId = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos])

  const contos = album.filter((a) => a.kind === 'conto')
  const momentos = album.filter((a) => a.kind === 'foto')
    .map((a) => ({ a, ps: ((a.payload?.photo_ids ?? []) as string[]).map((id) => byId.get(id)).filter((p): p is Photo => !!p && visible(p)) }))
    .filter((m) => m.ps.length > 0)
  const inMoment = new Set(album.filter((a) => a.kind === 'foto').flatMap((a) => (a.payload?.photo_ids ?? []) as string[]))
  const soltas = photos.filter((p) => !inMoment.has(p.id) && visible(p))

  const games = (['narradores', 'detetive', 'leilao', 'bolao', 'cozinha', 'encontro'] as GameId[])
    .filter((g) => contos.some((a) => gameOf(a) === g) || momentos.some((m) => gameOf(m.a) === g) || soltas.some((p) => p.game === g))
  const f = filter !== 'todos' && !games.includes(filter) ? 'todos' : filter
  const showC = contos.filter((a) => f === 'todos' || gameOf(a) === f)
  const showM = momentos.filter((m) => f === 'todos' || gameOf(m.a) === f)
  const showS = soltas.filter((p) => f === 'todos' || p.game === f)
  const empty = contos.length === 0 && momentos.length === 0 && soltas.length === 0

  return (
    <main className="page">
      <TopBar title="Álbum" />
      {empty ? (
        <div className="panel px-6 py-10 text-center">
          <p className="h-serif text-2xl">Ainda está em branco.</p>
          <p className="muted mt-2">Os contos das histórias e as fotos dos jogos de vocês ficam guardados aqui.</p>
        </div>
      ) : (
        <>
          {games.length > 1 && (
            <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist" aria-label="Filtrar por jogo" data-testid="filtros-album">
              {(['todos', ...games] as ('todos' | GameId)[]).map((g) => (
                <button key={g} role="tab" aria-selected={f === g} data-testid={`filtro-${g}`} onClick={() => setFilter(g)}
                  className={`min-h-[2.75rem] shrink-0 rounded-full px-4 text-[0.9rem] font-medium ring-1 ring-inset transition ${f === g ? 'bg-ambar text-vinho-950 ring-ambar' : 'bg-white/[.06] text-creme-dim ring-white/10'}`}>
                  {g === 'todos' ? 'Tudo' : GAME_META[g].name}
                </button>
              ))}
            </div>
          )}

          {(showM.length > 0 || showS.length > 0) && (
            <section aria-label="Fotos" className="mb-8">
              <h2 className="eyebrow mb-2">Fotos</h2>
              {showM.length > 0 && (
                <ul className="space-y-3" data-testid="lista-momentos">
                  {showM.map(({ a, ps }) => (
                    <li key={a.id}>
                      <button className="panel block w-full overflow-hidden text-left transition active:scale-[.99]" data-testid="momento-album" onClick={() => setBox({ list: ps, index: 0, caption: a.payload?.caption ?? a.title })}>
                        <div className={`grid gap-0.5 ${ps.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                          {ps.slice(0, 2).map((p) => <img key={p.id} src={urls[p.id]!} alt="" className={`w-full object-cover ${ps.length === 1 ? 'h-52' : 'h-36'}`} />)}
                        </div>
                        <div className="px-4 py-3">
                          <p className="eyebrow" style={{ color: GAME_META[gameOf(a)].accent }}>{GAME_META[gameOf(a)].name} · {fmtDate(a.created_at)}</p>
                          <h3 className="h-serif mt-1 text-lg leading-snug">{a.title}</h3>
                          {a.payload?.caption && <p className="mt-0.5 line-clamp-2 text-sm text-creme-mute">{a.payload.caption}</p>}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {showS.length > 0 && (
                <div className={`grid grid-cols-3 gap-1.5 ${showM.length ? 'mt-3' : ''}`} data-testid="grade-fotos">
                  {showS.map((p, i) => (
                    <button key={p.id} className="relative aspect-square overflow-hidden rounded-xl bg-vinho-800" data-testid="foto-album" aria-label={`Foto de ${GAME_META[p.game].name}`} onClick={() => setBox({ list: showS, index: i })}>
                      <img src={urls[p.id]!} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {showC.length > 0 && (
            <section aria-label="Contos">
              <h2 className="eyebrow mb-2">Contos</h2>
              <ul className="space-y-3" data-testid="lista-album">
                {showC.map((a) => (
                  <li key={a.id}>
                    <button onClick={() => setOpen(a)} className="panel block w-full px-5 py-4 text-left transition active:scale-[.99]" data-testid="item-album">
                      <p className="eyebrow" style={{ color: GAME_META[gameOf(a)].accent }}>Conto · {fmtDate(a.created_at)}</p>
                      <h3 className="h-serif mt-1.5 text-xl leading-snug">{a.title}</h3>
                      <p className="mt-1 text-sm text-creme-mute">por {(a.payload?.authors ?? []).join(' e ')}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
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
      {box && <Lightbox photos={box.list} index={box.index} caption={box.caption} onIndex={(i) => setBox({ ...box, index: i })} onClose={() => setBox(null)} />}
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
