import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { adapter } from '../sync'
import { normalizeSettings } from '../sync'
import type { AlbumItem, CoupleSnapshot, Match, Member, Settings, SyncAdapter } from '../sync'

interface AppCtx {
  adapter: SyncAdapter
  ready: boolean
  snap: CoupleSnapshot
  me: Member | null
  partner: Member | null
  matches: Match[]
  album: AlbumItem[]
  wins: Record<string, number>
  /** Ajustes do casal (fuso, cômodos, cidade...). Sempre completos, mesmo antes de carregar. */
  settings: Settings
  saveSettings: (s: Partial<Omit<Settings, 'couple_id'>>) => Promise<void>
  /** Recarrega partidas e álbum (use depois de gravar um item do álbum ou uma partida). */
  reload: () => Promise<void>
}
const empty: CoupleSnapshot = { couple: null, members: [], txs: [], balances: {} }
const noSettings = normalizeSettings({ couple_id: '' })
const Ctx = createContext<AppCtx>(null as any)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [snap, setSnap] = useState<CoupleSnapshot>(empty)
  const [matches, setMatches] = useState<Match[]>([])
  const [album, setAlbum] = useState<AlbumItem[]>([])
  const [settings, setSettings] = useState<Settings>(noSettings)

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

  // ajustes: carrega e acompanha mudanças feitas no outro aparelho
  const coupleId = snap.couple?.id
  useEffect(() => {
    if (!coupleId) { setSettings(noSettings); return }
    return adapter.subscribeSettings(setSettings)
  }, [coupleId])
  const saveSettings = useCallback(async (s: Partial<Omit<Settings, 'couple_id'>>) => {
    setSettings((cur) => normalizeSettings({ ...cur, ...s })) // otimista
    await adapter.saveSettings(s)
  }, [])

  const value = useMemo<AppCtx>(() => {
    const me = snap.members.find((m) => m.id === adapter.me()?.id) ?? adapter.me()
    const partner = snap.members.find((m) => m.id !== me?.id) ?? null
    const wins: Record<string, number> = {}
    snap.members.forEach((m) => (wins[m.id] = 0))
    matches.forEach((m) => { if (m.winner_member_id) wins[m.winner_member_id] = (wins[m.winner_member_id] ?? 0) + 1 })
    return { adapter, ready, snap, me, partner, matches, album, wins, settings, saveSettings, reload }
  }, [ready, snap, matches, album, settings, saveSettings, reload])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
