// Lógica pura do Dois Narradores: (estado, ação) -> novo estado. Sem React, sem rede, sem relógio.
// O tempo de cada turno é contado localmente por cada aparelho (veja lib/timer.ts); o motor só
// recebe as consequências (`pass` automático ao zerar, `force_timeout` se o falante sumiu).
import { ACCUSE_EVERY, CARINHOS, CLAIM_EVERY, DECOYS, MAX_SENTENCES } from './config'
import { GOALS, PREMISES } from './content'

export type PlayerId = string
export type Rng = () => number

export interface Sentence { n: number; author: PlayerId; text: string; kind: 'ok' | 'skipped' | 'missed' }
export type Reason = 'accusation' | 'goal' | 'limit'
export interface Result {
  winner: PlayerId | null
  reason: Reason
  carinhos: Record<PlayerId, number>
}
export interface NarrState {
  gameId: string
  seq: number                                   // cada ação aplicada incrementa
  phase: 'prep' | 'playing' | 'done'
  players: [PlayerId, PlayerId]
  names: Record<PlayerId, string>
  premise: string
  goals: Record<PlayerId, string>               // objetivo secreto de cada um
  options: Record<PlayerId, string[]>           // lista de acusação de cada um (4 opções, 1 é o objetivo do outro)
  ready: Record<PlayerId, boolean>
  turn: PlayerId                                // dono do turno (só ele avança)
  sentences: Sentence[]
  skips: Record<PlayerId, number>               // turnos a pular (acusação errada)
  lastAccuse: Record<PlayerId, number | null>   // nº de frases quando acusou pela última vez
  lastClaim: Record<PlayerId, number | null>
  pause: null | { kind: 'accuse' | 'claim'; by: PlayerId }
  result: Result | null
  saved: null | { by: PlayerId; done: boolean } // quem persiste partida/carinhos/álbum (uma vez só)
}

export type Action =
  | { type: 'ready'; by: PlayerId }
  | { type: 'pass'; by: PlayerId; text: string; auto?: boolean }
  | { type: 'force_timeout'; by: PlayerId }
  | { type: 'accuse_open'; by: PlayerId }
  | { type: 'accuse_cancel'; by: PlayerId }
  | { type: 'accuse_pick'; by: PlayerId; guess: string }
  | { type: 'claim'; by: PlayerId }
  | { type: 'confirm'; by: PlayerId; ok: boolean }
  | { type: 'claim_save'; by: PlayerId }
  | { type: 'mark_saved'; by: PlayerId }

export const other = (s: Pick<NarrState, 'players'>, id: PlayerId): PlayerId => (s.players[0] === id ? s.players[1] : s.players[0])

// ---------- util aleatório (injetável para testes)
export function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const pick = <T,>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]

// ---------- criação
export interface Content { premises: readonly string[]; goals: readonly string[] }
export function createGame(
  players: [PlayerId, PlayerId],
  names: Record<PlayerId, string>,
  rng: Rng = Math.random,
  gameId: string = 'g' + Date.now().toString(36) + Math.floor(rng() * 1e6).toString(36),
  content: Content = { premises: PREMISES, goals: GOALS },
): NarrState {
  const [a, b] = players
  const premise = pick(content.premises, rng)
  const pool = shuffle(content.goals, rng)
  const goals = { [a]: pool[0], [b]: pool[1] }
  const rest = pool.slice(2)
  // Lista de quem acusa: objetivo real do outro + iscas (nunca o objetivo do próprio acusador, que entregaria pista).
  const options = {
    [a]: shuffle([goals[b], ...rest.slice(0, DECOYS)], rng),
    [b]: shuffle([goals[a], ...rest.slice(DECOYS, DECOYS * 2)], rng),
  }
  return {
    gameId, seq: 0, phase: 'prep', players, names, premise, goals, options,
    ready: { [a]: false, [b]: false },
    turn: pick(players, rng), sentences: [],
    skips: { [a]: 0, [b]: 0 }, lastAccuse: { [a]: null, [b]: null }, lastClaim: { [a]: null, [b]: null },
    pause: null, result: null, saved: null,
  }
}

// ---------- Carinhos
export function computeCarinhos(players: [PlayerId, PlayerId], winner: PlayerId | null): Record<PlayerId, number> {
  const [a, b] = players
  if (winner === null) return { [a]: CARINHOS.empate, [b]: CARINHOS.empate }
  return { [a]: CARINHOS.participar + (winner === a ? CARINHOS.vencer : 0), [b]: CARINHOS.participar + (winner === b ? CARINHOS.vencer : 0) }
}

// ---------- regras auxiliares (exportadas para a UI e os testes)
export function canAccuse(s: NarrState, by: PlayerId): boolean {
  if (s.phase !== 'playing' || s.pause || s.turn === by) return false
  const last = s.lastAccuse[by]
  return last === null || s.sentences.length - last >= ACCUSE_EVERY
}
export function canClaim(s: NarrState, by: PlayerId): boolean {
  if (s.phase !== 'playing' || s.pause) return false
  const last = s.lastClaim[by]
  return last === null || s.sentences.length - last >= CLAIM_EVERY
}
export function accuseCooldown(s: NarrState, by: PlayerId): number {
  const last = s.lastAccuse[by]
  return last === null ? 0 : Math.max(0, ACCUSE_EVERY - (s.sentences.length - last))
}

// ---------- transições
function finish(s: NarrState, winner: PlayerId | null, reason: Reason): NarrState {
  return { ...s, phase: 'done', pause: null, result: { winner, reason, carinhos: computeCarinhos(s.players, winner) } }
}

/** Acrescenta uma frase, resolve turnos pulados e o limite de 16. */
function pushSentence(s: NarrState, author: PlayerId, text: string, kind: Sentence['kind']): NarrState {
  let st: NarrState = { ...s, sentences: [...s.sentences, { n: s.sentences.length + 1, author, text, kind }], skips: { ...s.skips } }
  if (st.sentences.length >= MAX_SENTENCES) return finish(st, null, 'limit')
  let next = other(st, author)
  // acusação errada = perde a frase: o turno dela é registrado como pulado e passa direto
  while (st.skips[next] > 0) {
    st.skips[next] -= 1
    st = { ...st, sentences: [...st.sentences, { n: st.sentences.length + 1, author: next, text: '', kind: 'skipped' }] }
    if (st.sentences.length >= MAX_SENTENCES) return finish(st, null, 'limit')
    next = other(st, next)
  }
  return { ...st, turn: next }
}

/** Aplica uma ação. Ação inválida devolve o MESMO objeto `s` (sem mudança). */
export function reduce(s: NarrState, a: Action): NarrState {
  const bump = (n: NarrState): NarrState => (n === s ? s : { ...n, seq: s.seq + 1 })
  if (!s.players.includes(a.by)) return s
  switch (a.type) {
    case 'ready': {
      if (s.phase !== 'prep' || s.ready[a.by]) return s
      const ready = { ...s.ready, [a.by]: true }
      const all = s.players.every((p) => ready[p])
      return bump({ ...s, ready, phase: all ? 'playing' : 'prep' })
    }
    case 'pass': {
      if (s.phase !== 'playing' || s.pause || s.turn !== a.by) return s
      const text = a.text.trim()
      if (!text && !a.auto) return s
      return bump(pushSentence(s, a.by, text || '…', text ? 'ok' : 'missed'))
    }
    case 'force_timeout': { // o falante sumiu: o outro aparelho encerra o turno dele
      if (s.phase !== 'playing' || s.pause || s.turn === a.by) return s
      return bump(pushSentence(s, s.turn, '…', 'missed'))
    }
    case 'accuse_open': {
      if (!canAccuse(s, a.by)) return s
      return bump({ ...s, pause: { kind: 'accuse', by: a.by } })
    }
    case 'accuse_cancel': {
      if (s.phase !== 'playing' || s.pause?.kind !== 'accuse' || s.pause.by !== a.by) return s
      return bump({ ...s, pause: null })
    }
    case 'accuse_pick': {
      if (s.phase !== 'playing' || s.pause?.kind !== 'accuse' || s.pause.by !== a.by) return s
      if (!s.options[a.by].includes(a.guess)) return s
      if (a.guess === s.goals[other(s, a.by)]) return bump(finish(s, a.by, 'accusation'))
      return bump({
        ...s, pause: null,
        skips: { ...s.skips, [a.by]: s.skips[a.by] + 1 },
        lastAccuse: { ...s.lastAccuse, [a.by]: s.sentences.length },
      })
    }
    case 'claim': {
      if (!canClaim(s, a.by)) return s
      return bump({ ...s, pause: { kind: 'claim', by: a.by } })
    }
    case 'confirm': {
      if (s.phase !== 'playing' || s.pause?.kind !== 'claim' || s.pause.by === a.by) return s
      const claimant = s.pause.by
      if (a.ok) return bump(finish(s, claimant, 'goal'))
      return bump({ ...s, pause: null, lastClaim: { ...s.lastClaim, [claimant]: s.sentences.length } })
    }
    case 'claim_save': {
      if (s.phase !== 'done' || s.saved) return s
      return bump({ ...s, saved: { by: a.by, done: false } })
    }
    case 'mark_saved': {
      if (s.phase !== 'done' || !s.saved || s.saved.by !== a.by || s.saved.done) return s
      return bump({ ...s, saved: { by: a.by, done: true } })
    }
  }
}

// ---------- conto (texto final)
export interface Conto { title: string; premise: string; paragraphs: { author: string; text: string }[]; authors: string[] }
export function buildConto(s: NarrState): Conto {
  return {
    title: s.premise,
    premise: s.premise,
    authors: s.players.map((p) => s.names[p]),
    paragraphs: s.sentences.filter((x) => x.kind !== 'skipped').map((x) => ({ author: s.names[x.author], text: x.text })),
  }
}
