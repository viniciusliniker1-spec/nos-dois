import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../platform/store'
import { useGameState } from '../../lib/hooks'
import { useClock } from '../../lib/useClock'
import { ymd } from '../../lib/clock'
import { concluirDia } from './acoes'
import { GAME } from './config'
import { fase, linhaDeStatus, novoDia, papeisDoDia, resolver } from './engine'
import type { DiaState } from './engine'
import type { HomeStatus } from '../meta'

export type Atualizar = (fn: (prev: DiaState | null) => DiaState | null) => Promise<unknown>

/** Todos os dias gravados (game_state), atualizados ao abrir, a cada 20 s e quando o dia de hoje muda. */
function useTodosOsDias(hojeState: DiaState | null | undefined, hoje: string) {
  const { adapter, snap } = useApp()
  const [docs, setDocs] = useState<DiaState[]>([])
  const coupleId = snap.couple?.id
  const carregar = useCallback(() => {
    adapter.listStates<DiaState>(GAME, '').then((l) => setDocs(l.map((x) => x.state).filter((d) => d && d.v === 1))).catch(() => {})
  }, [adapter])
  useEffect(() => {
    if (!coupleId) return
    carregar()
    const id = setInterval(carregar, 20000)
    return () => clearInterval(id)
  }, [carregar, coupleId])
  useEffect(() => { if (hojeState) carregar() }, [hojeState, carregar])
  // o doc "ao vivo" de hoje vale mais do que a lista (que pode estar 20 s atrasada)
  return useMemo(() => {
    const outros = docs.filter((d) => d.dia !== hoje)
    return (hojeState ? [...outros, hojeState] : outros).sort((a, b) => a.dia.localeCompare(b.dia))
  }, [docs, hojeState, hoje])
}

/** Tudo que o jogo e o cartão do Início precisam: dia de hoje, papéis, todos os dias, e o fechamento preguiçoso. */
export function useDetetive() {
  const { adapter, me, partner, snap } = useApp()
  const { now, tz } = useClock()
  const hoje = ymd(now, tz)
  const { state, update } = useGameState<DiaState>(GAME, hoje)

  const membros = useMemo(() => [...snap.members].sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.id.localeCompare(b.id)), [snap.members])
  const criado = snap.couple ? Date.parse(snap.couple.created_at) : NaN
  const papeis = useMemo(() => (Number.isFinite(criado) ? papeisDoDia(criado, now, membros.map((m) => m.id), tz) : null), [criado, now, membros, tz])

  // quem abrir primeiro cria o dia (atômico: se já existe, não mexe)
  const papeisKey = papeis ? papeis.culpado + papeis.detetive : ''
  useEffect(() => {
    if (state !== null || !papeis) return
    void update((prev) => prev ?? novoDia(hoje, papeis.culpado, papeis.detetive))
  }, [state, papeisKey, hoje]) // eslint-disable-line react-hooks/exhaustive-deps

  // enquanto o estado carrega (undefined) não inventa um dia: evita um "Hoje você é o Detetive" que depois muda
  const carregando = state === undefined
  const dia: DiaState | null = carregando ? null : state ?? (papeis ? novoDia(hoje, papeis.culpado, papeis.detetive) : null)
  const atualizar: Atualizar = useCallback((fn) => update((prev) => fn(prev ?? (papeis ? novoDia(hoje, papeis.culpado, papeis.detetive) : null))), [update, papeis, hoje]) // eslint-disable-line react-hooks/exhaustive-deps

  const docs = useTodosOsDias(state, hoje)
  const nomes = useMemo(() => Object.fromEntries(snap.members.map((m) => [m.id, m.nickname])), [snap.members])

  // fechamento preguiçoso e idempotente de qualquer dia (hoje ou antigo) que já tenha desfecho
  const fazendo = useRef(new Set<string>())
  useEffect(() => {
    for (const d of docs) {
      const r = resolver(d, now, tz)
      if (!r || r.tipo === 'folga' || d.fechado || fazendo.current.has(d.dia)) continue
      fazendo.current.add(d.dia)
      const up: Atualizar = (fn) => adapter.updateState<DiaState>(GAME, d.dia, fn)
      void concluirDia(adapter, d, tz, nomes, up).catch(() => {}).finally(() => { fazendo.current.delete(d.dia) })
    }
  }, [docs, now, tz, adapter, nomes])

  // dias antigos esperando uma ação MINHA (julgar, decidir de novo, aceitar ou discordar)
  const pendencias = useMemo(() => {
    if (!me) return [] as { dia: string; texto: string }[]
    const out: { dia: string; texto: string }[] = []
    for (const d of docs) {
      if (d.dia === hoje) continue
      const f = fase(d, now, tz)
      const outro = nomes[d.culpado === me.id ? d.detetive : d.culpado] ?? 'o outro'
      if (f === 'julgar' && d.culpado === me.id) out.push({ dia: d.dia, texto: `${outro} deu o palpite de um dia passado. Falta você julgar` })
      if (f === 'revisar' && d.culpado === me.id) out.push({ dia: d.dia, texto: `${outro} discordou de um dia passado. Decida de novo` })
      if (f === 'contestar' && d.detetive === me.id) out.push({ dia: d.dia, texto: `${outro} disse que você não acertou num dia passado. Aceitar ou discordar?` })
    }
    return out
  }, [docs, hoje, me, now, tz, nomes])

  return { adapter, me, partner, now, tz, hoje, dia, atualizar, docs, nomes, membros, papeis, pendencias, carregando, pronto: !!(me && partner && dia) }
}

/** Linha do cartão no Início. */
export function useHomeStatusDetetive(): HomeStatus | null {
  const { me, partner, dia, now, tz, pendencias } = useDetetive()
  if (!me || !partner || !dia) return null
  const hoje = linhaDeStatus(dia, me.id, partner.nickname, now, tz)
  if (!hoje.action && pendencias.length) return { text: pendencias[0].texto, action: true }
  return hoje
}

