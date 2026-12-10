// Dados e "motor preguiçoso" do Leilão: abre, fecha e liquida sozinho quando qualquer um dos dois abre o app.
// Tudo é idempotente (updateState com compare-and-swap; transações com ids determinísticos).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, now as clockNow, weekKey } from '../../lib/clock'
import { useGameState, useSecrets } from '../../lib/hooks'
import { useClock } from '../../lib/useClock'
import { useApp } from '../../platform/store'
import {
  cargaFeita, chaveEstado, chaveLances, fechar, fimDaSemana, faseDaSemana, lancesCompletos, marcarFeita, naJanela, novoLeilao,
  semanaAlvo, transacoes,
} from './engine'
import type { Lances, Leilao, Tarefa } from './engine'

export interface TarefasState { itens: Tarefa[] }
const GAME = 'leilao' as const

export function useLeilao() {
  const { adapter, snap, me, partner } = useApp()
  const { now, tz } = useClock(15000)
  const tarefasSt = useGameState<TarefasState>(GAME, 'tarefas')
  const tarefas = useMemo(() => tarefasSt.state?.itens ?? [], [tarefasSt.state])
  const alvo = useMemo(() => semanaAlvo(now, tz), [now, tz])
  const [leiloes, setLeiloes] = useState<Leilao[] | undefined>(undefined)
  const ids = useMemo(() => snap.members.map((m) => m.id).sort(), [snap.members])
  const prontoCasal = !!me && !!partner && ids.length === 2

  // ---- leilões (um estado por semana) ----
  const recarregar = useCallback(async () => {
    try {
      const l = await adapter.listStates<Leilao>(GAME, 'semana-')
      setLeiloes(l.map((x) => x.state).sort((a, b) => a.inicio - b.inicio))
    } catch { /* offline: mantém o que tem */ }
  }, [adapter])
  const atualKey = useMemo(() => weekKey(now, tz), [now, tz]) // semana corrente (para assinar também)
  useEffect(() => {
    void recarregar()
    const id = setInterval(() => { void recarregar() }, 20000)
    const offs = [alvo.key, atualKey].map((k) => adapter.subscribeState(GAME, chaveEstado(k), () => { void recarregar() }))
    return () => { clearInterval(id); offs.forEach((f) => f()) }
  }, [adapter, alvo.key, atualKey, recarregar])

  const alvoLeilao = leiloes?.find((l) => l.semana === alvo.key) ?? null
  const corrente = useMemo(() => (leiloes ?? []).find((l) => l.status === 'fechado' && now >= l.inicio && now <= fimDaSemana(l.inicio, tz)) ?? null, [leiloes, now, tz])
  const lances = useSecrets<Lances>(GAME, chaveLances(alvo.key), { tryReveal: alvoLeilao?.status === 'aberto' })

  // ---- motor: abrir, fechar, liquidar ----
  const rodando = useRef(false)
  const [bump, setBump] = useState(0)
  const jaLancou = useRef(new Set<string>())
  const txIds = useMemo(() => new Set(snap.txs.map((t) => t.id)), [snap.txs])
  useEffect(() => {
    if (!leiloes || !prontoCasal || tarefasSt.state === undefined || rodando.current) return
    rodando.current = true
    const t0 = clockNow()
    let mudou = false
    ;(async () => {
      try {
        // 1) abre sozinho dentro da janela (domingo 18h até segunda 10h)
        if (!alvoLeilao && tarefas.length && naJanela(alvo, t0)) {
          await adapter.updateState<Leilao>(GAME, chaveEstado(alvo.key), (prev) => prev ?? novoLeilao(alvo, tarefas, t0, tz))
          await recarregar(); mudou = true
          return
        }
        // 2) fecha o que já pode fechar
        for (const l of leiloes) {
          if (l.status !== 'aberto') continue
          const k = chaveLances(l.semana)
          const venceu = t0 >= l.fechaEm
          const dois = l.semana === alvo.key ? lances.sent.length >= 2 : false
          if (!venceu && !dois) continue
          const aberto = await adapter.revealSecrets(GAME, k)
          const bids = aberto ? await adapter.getRevealed<Lances>(GAME, k) : {}
          if (!venceu && !aberto) continue
          const anterior = leiloes.find((x) => x.inicio === addDays(l.inicio, -7, tz))
          const carga = cargaFeita(anterior)
          await adapter.updateState<Leilao>(GAME, chaveEstado(l.semana), (prev) => (prev && prev.status === 'aberto' ? fechar(prev, bids, ids as [string, string], carga, t0, venceu ? 'prazo' : 'todos') : prev))
          await recarregar(); mudou = true
          return
        }
        // 3) lança em Carinhos o que falta (ids determinísticos: repetir não duplica)
        for (const l of leiloes) {
          for (const tx of transacoes(l, t0, tz)) {
            if (txIds.has(tx.id) || jaLancou.current.has(tx.id)) continue
            await adapter.addTx({ id: tx.id, member_id: tx.member_id, amount: tx.amount, reason: tx.reason, game: GAME })
            jaLancou.current.add(tx.id); mudou = true
          }
        }
      } catch { /* tenta de novo no próximo ciclo */ } finally { rodando.current = false; if (mudou) setBump((b) => b + 1) }
    })()
  }, [leiloes, now, alvo, alvoLeilao, tarefas, tarefasSt.state, prontoCasal, adapter, tz, ids, lances.sent.length, txIds, recarregar, bump])

  // ---- ações ----
  const salvarTarefas = useCallback((fn: (itens: Tarefa[]) => Tarefa[]) =>
    tarefasSt.update((prev) => ({ itens: fn(prev?.itens ?? []) })), [tarefasSt])

  const abrirAgora = useCallback(async () => {
    const t0 = clockNow()
    const a = semanaAlvo(t0, tz)
    await adapter.updateState<Leilao>(GAME, chaveEstado(a.key), (prev) => prev ?? novoLeilao(a, tarefas, t0, tz))
    await recarregar()
  }, [adapter, tarefas, tz, recarregar])

  const enviarLances = useCallback(async (v: Lances) => {
    if (!alvoLeilao || !lancesCompletos(alvoLeilao.tarefas, v)) throw new Error('Faltam lances.')
    await lances.put(v, { revealAfter: new Date(alvoLeilao.fechaEm) })
  }, [alvoLeilao, lances])

  const feita = useCallback(async (l: Leilao, occId: string, fotos: string[] = []) => {
    if (!me) return
    await adapter.updateState<Leilao>(GAME, chaveEstado(l.semana), (prev) => (prev ? marcarFeita(prev, occId, me.id, clockNow(), tz, fotos) : prev))
    await recarregar()
  }, [adapter, me, tz, recarregar])

  return {
    now, tz, alvo, tarefas, tarefasCarregadas: tarefasSt.state !== undefined, leiloes, carregando: leiloes === undefined || tarefasSt.state === undefined,
    alvoLeilao, corrente, lances, me, partner, ids, prontoCasal, fase: faseDaSemana(alvo.inicio, tz),
    salvarTarefas, abrirAgora, enviarLances, feita, recarregar,
  }
}
export type LeilaoCtx = ReturnType<typeof useLeilao>
