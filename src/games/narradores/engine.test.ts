import { describe, expect, it } from 'vitest'
import { ACCUSE_EVERY, CARINHOS, MAX_SENTENCES } from './config'
import { GOALS, PREMISES } from './content'
import {
  accuseCooldown, buildConto, canAccuse, computeCarinhos, createGame, other, reduce,
} from './engine'
import type { Action, NarrState } from './engine'

const A = 'ana', B = 'bia'
// rng determinístico
function seeded(seed = 7) { let x = seed; return () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296) }
function fresh(): NarrState {
  const s = createGame([A, B], { [A]: 'Ana', [B]: 'Bia' }, seeded(), 'teste')
  let st = reduce(s, { type: 'ready', by: A })
  st = reduce(st, { type: 'ready', by: B })
  return { ...st, turn: A } // força Ana a começar
}
const run = (s: NarrState, ...acts: Action[]) => acts.reduce(reduce, s)
const say = (s: NarrState, text = 'frase') => reduce(s, { type: 'pass', by: s.turn, text })
const sayN = (s: NarrState, n: number) => { for (let i = 0; i < n; i++) s = say(s, 'f' + i); return s }

describe('conteúdo', () => {
  it('tem pelo menos 40 pontos de partida e 60 objetivos, sem repetição', () => {
    expect(PREMISES.length).toBeGreaterThanOrEqual(40)
    expect(GOALS.length).toBeGreaterThanOrEqual(60)
    expect(new Set(PREMISES).size).toBe(PREMISES.length)
    expect(new Set(GOALS).size).toBe(GOALS.length)
  })
  it('inclui os exemplos do doc', () => {
    expect(PREMISES).toContain('Um padeiro acorda e o forno sumiu.')
    expect(GOALS).toContain('Faça a história terminar em Paris.')
    expect(GOALS).toContain('Faça alguém adotar um bode.')
  })
})

describe('preparação', () => {
  it('sorteia objetivos diferentes e 4 opções com o objetivo real do outro', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = createGame([A, B], { [A]: 'Ana', [B]: 'Bia' }, seeded(seed))
      expect(s.goals[A]).not.toBe(s.goals[B])
      expect(s.options[A]).toHaveLength(4)
      expect(s.options[A]).toContain(s.goals[B])
      expect(s.options[A]).not.toContain(s.goals[A])
      expect(new Set(s.options[A]).size).toBe(4)
      expect(s.options[B]).toContain(s.goals[A])
      expect(s.options[B]).not.toContain(s.goals[B])
    }
  })
  it('só começa quando os dois tocam Pronto', () => {
    const s = createGame([A, B], { [A]: 'Ana', [B]: 'Bia' }, seeded())
    const um = reduce(s, { type: 'ready', by: A })
    expect(um.phase).toBe('prep')
    expect(reduce(um, { type: 'ready', by: B }).phase).toBe('playing')
  })
  it('ignora ação de quem não joga', () => {
    const s = fresh()
    expect(reduce(s, { type: 'pass', by: 'intruso', text: 'oi' })).toBe(s)
  })
})

describe('turnos', () => {
  it('alterna o turno a cada frase', () => {
    let s = fresh()
    expect(s.turn).toBe(A)
    s = say(s); expect(s.turn).toBe(B)
    s = say(s); expect(s.turn).toBe(A)
    expect(s.sentences.map((x) => x.author)).toEqual([A, B])
  })
  it('só o dono do turno pode passar a vez; frase vazia manual é recusada', () => {
    const s = fresh()
    expect(reduce(s, { type: 'pass', by: B, text: 'oi' })).toBe(s)
    expect(reduce(s, { type: 'pass', by: A, text: '   ' })).toBe(s)
  })
  it('tempo esgotado aceita o que foi transcrito, ou registra frase perdida se vazio', () => {
    let s = reduce(fresh(), { type: 'pass', by: A, text: 'metade da fra', auto: true })
    expect(s.sentences[0]).toMatchObject({ text: 'metade da fra', kind: 'ok' })
    s = reduce(s, { type: 'pass', by: B, text: '', auto: true })
    expect(s.sentences[1].kind).toBe('missed')
    expect(s.turn).toBe(A)
  })
  it('force_timeout: o outro aparelho encerra o turno de quem sumiu', () => {
    const s = fresh()
    expect(reduce(s, { type: 'force_timeout', by: A })).toBe(s) // o próprio falante não usa isso
    const n = reduce(s, { type: 'force_timeout', by: B })
    expect(n.sentences[0]).toMatchObject({ author: A, kind: 'missed' })
    expect(n.turn).toBe(B)
  })
  it('cada ação aplicada incrementa seq; ação inválida não', () => {
    const s = fresh()
    const n = say(s)
    expect(n.seq).toBe(s.seq + 1)
    expect(reduce(n, { type: 'pass', by: A, text: 'x' }).seq).toBe(n.seq)
  })
})

describe('acusação', () => {
  it('só quem não está falando pode acusar', () => {
    const s = fresh()
    expect(canAccuse(s, A)).toBe(false)
    expect(canAccuse(s, B)).toBe(true)
  })
  it('acerto: quem acusou vence e a partida acaba', () => {
    const s = fresh()
    const r = run(s, { type: 'accuse_open', by: B }, { type: 'accuse_pick', by: B, guess: s.goals[A] })
    expect(r.phase).toBe('done')
    expect(r.result).toMatchObject({ winner: B, reason: 'accusation' })
  })
  it('abrir a lista pausa o turno (ninguém passa a vez) e cancelar volta', () => {
    const s = run(fresh(), { type: 'accuse_open', by: B })
    expect(s.pause).toEqual({ kind: 'accuse', by: B })
    expect(reduce(s, { type: 'pass', by: A, text: 'x' })).toBe(s)
    expect(run(s, { type: 'accuse_cancel', by: B }).pause).toBeNull()
  })
  it('erro: perde 1 frase (o próximo turno dela é pulado) e a história segue', () => {
    const s0 = fresh()
    const wrong = s0.options[B].find((o) => o !== s0.goals[A])!
    let s = run(s0, { type: 'accuse_open', by: B }, { type: 'accuse_pick', by: B, guess: wrong })
    expect(s.phase).toBe('playing')
    expect(s.skips[B]).toBe(1)
    s = say(s, 'Ana fala')           // vez de Ana -> normalmente Bia, mas é pulada
    expect(s.sentences.map((x) => [x.author, x.kind])).toEqual([[A, 'ok'], [B, 'skipped']])
    expect(s.turn).toBe(A)           // Ana fala de novo
    expect(s.skips[B]).toBe(0)
    s = say(s, 'Ana de novo')
    expect(s.turn).toBe(B)
  })
  it('limite: no máximo 1 acusação a cada 4 frases', () => {
    const s0 = fresh()
    const wrong = s0.options[B].find((o) => o !== s0.goals[A])!
    let s = run(s0, { type: 'accuse_open', by: B }, { type: 'accuse_pick', by: B, guess: wrong })
    // sentences.length = 0 na hora da acusação; precisa chegar a 4 frases
    expect(accuseCooldown(s, B)).toBe(ACCUSE_EVERY)
    s = say(s) // Ana + pulo de Bia -> 2
    // turno é de Ana, Bia pode acusar só se já passaram 4 frases
    expect(s.sentences).toHaveLength(2)
    expect(canAccuse(s, B)).toBe(false)
    expect(reduce(s, { type: 'accuse_open', by: B })).toBe(s)
    s = say(s) // Ana -> 3, turno de Bia
    s = say(s) // Bia -> 4, turno de Ana
    expect(s.sentences).toHaveLength(4)
    expect(accuseCooldown(s, B)).toBe(0)
    expect(canAccuse(s, B)).toBe(true)
  })
})

describe('"cumpri meu objetivo"', () => {
  it('o outro confirma "sim": quem cumpriu vence', () => {
    const s = run(fresh(), { type: 'claim', by: A }, { type: 'confirm', by: B, ok: true })
    expect(s.result).toMatchObject({ winner: A, reason: 'goal' })
  })
  it('quem reivindica não confirma a si mesmo', () => {
    const s = run(fresh(), { type: 'claim', by: A })
    expect(reduce(s, { type: 'confirm', by: A, ok: true })).toBe(s)
  })
  it('"não": a história segue e a mesma pessoa só tenta de novo depois de 4 frases', () => {
    let s = run(fresh(), { type: 'claim', by: A }, { type: 'confirm', by: B, ok: false })
    expect(s.phase).toBe('playing')
    expect(s.pause).toBeNull()
    expect(reduce(s, { type: 'claim', by: A })).toBe(s)
    expect(reduce(s, { type: 'claim', by: B }).pause).not.toBeNull() // o outro pode
    s = sayN(s, 4)
    expect(reduce(s, { type: 'claim', by: A }).pause).toEqual({ kind: 'claim', by: A })
  })
})

describe('fim em 16 frases', () => {
  it('termina empatado na 16ª frase', () => {
    let s = fresh()
    s = sayN(s, MAX_SENTENCES - 1)
    expect(s.phase).toBe('playing')
    s = say(s)
    expect(s.phase).toBe('done')
    expect(s.sentences).toHaveLength(MAX_SENTENCES)
    expect(s.result).toMatchObject({ winner: null, reason: 'limit' })
    expect(s.result!.carinhos).toEqual({ [A]: CARINHOS.empate, [B]: CARINHOS.empate })
  })
  it('turnos pulados contam para as 16', () => {
    const s0 = fresh()
    const wrong = s0.options[B].find((o) => o !== s0.goals[A])!
    let s = run(s0, { type: 'accuse_open', by: B }, { type: 'accuse_pick', by: B, guess: wrong })
    s = sayN(s, 14) // 14 ditas + 1 pulada = 15 ... mais 1 = 16
    expect(s.sentences.length).toBe(15)
    s = say(s)
    expect(s.phase).toBe('done')
    expect(s.sentences).toHaveLength(MAX_SENTENCES)
  })
  it('depois de acabar, nada mais muda', () => {
    const s = sayN(fresh(), MAX_SENTENCES)
    expect(reduce(s, { type: 'pass', by: s.turn, text: 'x' })).toBe(s)
    expect(reduce(s, { type: 'accuse_open', by: A })).toBe(s)
  })
})

describe('Carinhos', () => {
  it('vencedor: participar + vencer; perdedor: participar', () => {
    expect(computeCarinhos([A, B], A)).toEqual({ [A]: CARINHOS.participar + CARINHOS.vencer, [B]: CARINHOS.participar })
    expect(computeCarinhos([A, B], B)).toEqual({ [A]: CARINHOS.participar, [B]: CARINHOS.participar + CARINHOS.vencer })
  })
  it('empate: 8 para cada', () => {
    expect(computeCarinhos([A, B], null)).toEqual({ [A]: 8, [B]: 8 })
  })
  it('valores padrão: 5 / 10 / 8', () => {
    expect(CARINHOS).toEqual({ participar: 5, vencer: 10, empate: 8 })
  })
})

describe('salvar resultado uma única vez', () => {
  it('só o primeiro que pede vira responsável por salvar', () => {
    const s = run(fresh(), { type: 'claim', by: A }, { type: 'confirm', by: B, ok: true })
    const a = reduce(s, { type: 'claim_save', by: B })
    expect(a.saved).toEqual({ by: B, done: false })
    expect(reduce(a, { type: 'claim_save', by: A })).toBe(a)
    expect(reduce(a, { type: 'mark_saved', by: A })).toBe(a)
    expect(reduce(a, { type: 'mark_saved', by: B }).saved?.done).toBe(true)
  })
})

describe('conto', () => {
  it('monta o texto sem os turnos pulados', () => {
    const s0 = fresh()
    const wrong = s0.options[B].find((o) => o !== s0.goals[A])!
    let s = run(s0, { type: 'accuse_open', by: B }, { type: 'accuse_pick', by: B, guess: wrong })
    s = say(s, 'Era uma vez.')
    const c = buildConto(s)
    expect(c.paragraphs).toEqual([{ author: 'Ana', text: 'Era uma vez.' }])
    expect(c.authors).toEqual(['Ana', 'Bia'])
    expect(other(s, A)).toBe(B)
  })
})
