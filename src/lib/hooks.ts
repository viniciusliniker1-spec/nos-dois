// Hooks de dados para os jogos: estado compartilhado, segredos e fotos.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../platform/store'
import type { GameId, Photo, SecretsView } from '../sync'

/**
 * Estado compartilhado de um jogo (tabela game_state). `state` é undefined enquanto carrega, null se não existe.
 * `update` aceita patch (merge raso) ou função pura (prev) => next; devolver `prev` não grava nada.
 */
export function useGameState<T = any>(game: GameId, key: string) {
  const { adapter } = useApp()
  const [state, setState] = useState<T | null | undefined>(undefined)
  useEffect(() => { setState(undefined); return adapter.subscribeState<T>(game, key, setState) }, [adapter, game, key])
  const update = useCallback((patch: Partial<T> | ((prev: T | null) => T | null)) => adapter.updateState<T>(game, key, patch), [adapter, game, key])
  return { state, update }
}

/**
 * Segredo de verdade de `game/key`: `sent` (quem já enviou), `mine`, `revealed`, `all` (só depois de revelado).
 * Tenta revelar sozinho (se os dois enviaram ou se passou `revealAfter`) ao abrir, a cada envio e a cada 20 s.
 * `put(payload, { revealAfter })` grava o MEU segredo.
 */
export function useSecrets<T = any>(game: GameId, key: string, opts: { tryReveal?: boolean } = {}) {
  const { adapter } = useApp()
  const tryReveal = opts.tryReveal !== false
  const [view, setView] = useState<SecretsView<T>>({ sent: [], revealed: false, mine: null, all: {} })
  const rv = useRef(view); rv.current = view
  const reveal = useCallback(async () => {
    if (rv.current.revealed) return true
    try { return await adapter.revealSecrets(game, key) } catch { return false }
  }, [adapter, game, key])
  useEffect(() => {
    const off = adapter.subscribeSecrets<T>(game, key, (v) => { setView(v); if (!v.revealed && v.sent.length && tryReveal) void reveal() })
    const id = tryReveal ? setInterval(() => { void reveal() }, 20000) : undefined
    return () => { off(); if (id) clearInterval(id) }
  }, [adapter, game, key, tryReveal, reveal])
  const put = useCallback(async (payload: T, o?: { revealAfter?: Date }) => {
    await adapter.putSecret(game, key, payload, o)
    if (tryReveal) await reveal()
  }, [adapter, game, key, tryReveal, reveal])
  return { ...view, put, reveal }
}

/** Fotos de um jogo (e chave, opcional), mais novas primeiro. undefined enquanto carrega. */
export function usePhotos(game?: GameId, key?: string): Photo[] | undefined {
  const { adapter } = useApp()
  const [photos, setPhotos] = useState<Photo[] | undefined>(undefined)
  useEffect(() => {
    let dead = false
    const load = () => adapter.listPhotos(game, key).then((p) => { if (!dead) setPhotos(p) }).catch(() => {})
    const off = adapter.subscribePhotos(() => { void load() })
    void load()
    return () => { dead = true; off() }
  }, [adapter, game, key])
  return photos
}
