import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { adapter } from '../sync'
import type { AlbumItem, CoupleSnapshot, Match, Member, SyncAdapter } from '../sync'

interface AppCtx {
  adapter: SyncAdapter
  ready: boolean
  snap: CoupleSnapshot
  me: Member | null
  partner: Member | null
  matches: Match[]
  album: AlbumItem[]
  wins: Record<string, number>
}
const empty: CoupleSnapshot = { couple: null, members: [], txs: [], balances: {} }
const Ctx = createContext<AppCtx>(null as any)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [snap, setSnap] = useState<CoupleSnapshot>(empty)
  const [matches, setMatches] = useState<Match[]>([])
  const [album, setAlbum] = useState<AlbumItem[]>([])

  const reload = useCallback(async () => {
    if (!adapter.me()) { setMatches([]); setAlbum([]); return }
    try {
      const [m, a] = await Promise.all([adapter.listMatches(), adapter.listAlbum()])
      setMatches(m); setAlbum(a)
    } catch { /* offline: mantém o que tem */ }
  }, [])

  useEffect(() => {
    let unsub = () => {}
    adapter.ready().catch(() => {}).finally(() => {
      setReady(true)
      unsub = adapter.subscribeCouple((s) => { setSnap(s); void reload() })
    })
    return () => unsub()
  }, [reload])

  const value = useMemo<AppCtx>(() => {
    const me = snap.members.find((m) => m.id === adapter.me()?.id) ?? adapter.me()
    const partner = snap.members.find((m) => m.id !== me?.id) ?? null
    const wins: Record<string, number> = {}
    snap.members.forEach((m) => (wins[m.id] = 0))
    matches.forEach((m) => { if (m.winner_member_id) wins[m.winner_member_id] = (wins[m.winner_member_id] ?? 0) + 1 })
    return { adapter, ready, snap, me, partner, matches, album, wins }
  }, [ready, snap, matches, album])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
