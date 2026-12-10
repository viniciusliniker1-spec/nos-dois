import { describe, expect, it } from 'vitest'
import {
  BANK_SIZES, VERB_COUNT, countGoals, countGoalsByFamily, countPremises, drawDecoys, drawGoalPair, drawPremise, emptyRecent,
  enumerate, FAMILIES, goalTemplateCount, premiseTemplateCount, pushRecent, renderId,
} from './generator'
import { createGame, reduce } from './engine'
import { REROLLS_MAX, TURN_SECONDS } from './config'

function seeded(seed = 7) { let x = seed; return () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296) }

describe('gerador: tamanho do espaço', () => {
  it('passa de 1 milhão de pontos de partida e de objetivos distintos', () => {
    expect(countPremises()).toBeGreaterThan(1_000_000)
    expect(countGoals()).toBeGreaterThan(1_000_000)
  })
  it('bancos e moldes têm o tamanho mínimo', () => {
    expect(BANK_SIZES.P).toBeGreaterThanOrEqual(150)
    expect(BANK_SIZES.S).toBeGreaterThanOrEqual(150 - 20) // situações (a lista bruta é maior que a expandida)
    expect(BANK_SIZES.L).toBeGreaterThanOrEqual(100)
    expect(BANK_SIZES.C).toBeGreaterThanOrEqual(100)
    expect(premiseTemplateCount()).toBeGreaterThanOrEqual(20)
    expect(goalTemplateCount()).toBeGreaterThanOrEqual(15)
    expect(VERB_COUNT).toBeGreaterThanOrEqual(100)
    expect(BANK_SIZES.O).toBeGreaterThanOrEqual(100)
    expect(BANK_SIZES.E).toBeGreaterThanOrEqual(90)
    expect(BANK_SIZES.M).toBeGreaterThanOrEqual(60)
  })
  it('cada família de objetivo tem ao menos milhares de combinações', () => {
    const by = countGoalsByFamily()
    for (const f of FAMILIES) expect(by[f]).toBeGreaterThan(5_000)
  })
})

describe('gerador: unicidade', () => {
  it('enumera 1 milhão de ids de um molde, todos distintos (e textos distintos)', () => {
    let n = 0
    const ids = new Set<string>(), texts = new Set<string>()
    for (const d of enumerate('p', 0)) {
      ids.add(d.id); texts.add(d.text)
      if (++n >= 1_000_000) break
    }
    expect(n).toBe(1_000_000)
    expect(ids.size).toBe(n)
    expect(texts.size).toBe(n)
  }, 120_000)
  it('5.000 sorteios seguidos com a memória de usados nunca repetem', () => {
    const rng = seeded(11)
    const used = new Set<string>(); let recent = emptyRecent()
    const texts = new Set<string>()
    for (let i = 0; i < 5000; i++) {
      const p = drawPremise(rng, { used, recent })
      expect(used.has(p.id)).toBe(false)
      used.add(p.id); recent = pushRecent(recent, p.ents)
      expect(texts.has(p.text)).toBe(false)
      texts.add(p.text)
      const [g1, g2] = drawGoalPair(rng, { used })
      for (const g of [g1, g2]) { expect(used.has(g.id)).toBe(false); used.add(g.id) }
    }
  })
  it('o id gerado se remonta ao mesmo texto', () => {
    const rng = seeded(3)
    for (let i = 0; i < 300; i++) {
      const p = drawPremise(rng, { curatedShare: 0 })
      expect(renderId(p.id)?.text).toBe(p.text)
      const [g] = drawGoalPair(rng, { curatedShare: 0 })
      expect(renderId(g.id)?.text).toBe(g.text)
    }
  })
})

describe('gerador: qualidade do texto', () => {
  const rng = seeded(99)
  const premises = Array.from({ length: 2000 }, () => drawPremise(rng, { curatedShare: 0 }).text)
  const goals = Array.from({ length: 2000 }, () => drawGoalPair(rng, { curatedShare: 0 })[0].text)
  const proibidos: [string, RegExp][] = [
    ['marcador solto', /[{}|]/],
    ['"de de"', /\bde de\b/i],
    ['"de ele/ela"', /\bde (ele|ela)\b/i],
    ['"em o/a"', /\bem (o|a|os|as) /],
    ['"de o/a"', /\bde (o|a|os|as) /],
    ['"a o"', /(^|[\s,])a o /],
    ['"por o/a"', /\bpor (o|a) /],
    ['espaço duplo', /  /],
    ['vírgula dupla', /,,/],
    ['espaço antes de pontuação', / [,.:;!?]/],
    ['indefinido', /undefined|null|NaN/],
  ]
  for (const [nome, re] of proibidos) {
    it(`nenhum enunciado tem ${nome}`, () => {
      expect(premises.filter((t) => re.test(t))).toEqual([])
      expect(goals.filter((t) => re.test(t))).toEqual([])
    })
  }
  it('começam com maiúscula e terminam com ponto', () => {
    for (const t of [...premises, ...goals]) { expect(t[0]).toBe(t[0].toUpperCase()); expect(/[.”]$|[.?!”]\.?$/.test(t)).toBe(true) }
  })
})

describe('objetivos e iscas', () => {
  it('os dois objetivos são de famílias diferentes', () => {
    const rng = seeded(5)
    for (let i = 0; i < 500; i++) { const [a, b] = drawGoalPair(rng); expect(a.family).not.toBe(b.family) }
  })
  it('as iscas são da mesma família e do mesmo estilo (curado ou gerado) do objetivo real', () => {
    const rng = seeded(8)
    for (let i = 0; i < 300; i++) {
      const [a, b] = drawGoalPair(rng)
      const dec = drawDecoys(rng, a, 3, new Set([a.id, b.id]))
      expect(dec).toHaveLength(3)
      expect(new Set(dec.map((d) => d.text)).size).toBe(3)
      for (const d of dec) { expect(d.family).toBe(a.family); expect(d.curated).toBe(a.curated); expect(d.text).not.toBe(a.text) }
    }
  })
})

describe('motor com o gerador', () => {
  const A = 'a', B = 'b'
  it('o turno dura 40 segundos', () => expect(TURN_SECONDS).toBe(40))
  it('cria partida com ids e quatro opções por jogador', () => {
    const s = createGame([A, B], { [A]: 'Ana', [B]: 'Bia' }, seeded(2))
    expect(s.premiseId).toBeTruthy()
    expect(s.options[A]).toHaveLength(4)
    expect(s.options[A]).toContain(s.goals[B])
    expect(s.options[A]).not.toContain(s.goals[A])
    expect(s.rerolls).toBe(0)
  })
  it('a troca de ponto de partida vale 2 vezes, zera os "prontos" e não aceita id repetido', () => {
    const rng = seeded(4)
    let s = createGame([A, B], { [A]: 'Ana', [B]: 'Bia' }, rng)
    s = reduce(s, { type: 'ready', by: A })
    expect(s.ready[A]).toBe(true)
    for (let i = 0; i < REROLLS_MAX; i++) {
      const d = drawPremise(rng, { used: new Set(s.usedIds), recent: s.recent })
      const before = s.premise
      s = reduce(s, { type: 'reroll', by: A, from: s.premiseId!, premise: { id: d.id, text: d.text, ents: d.ents } })
      expect(s.premise).not.toBe(before)
      expect(s.ready[A]).toBe(false)
    }
    expect(s.rerolls).toBe(REROLLS_MAX)
    const d = drawPremise(rng, { used: new Set(s.usedIds) })
    expect(reduce(s, { type: 'reroll', by: B, from: s.premiseId!, premise: { id: d.id, text: d.text, ents: d.ents } })).toBe(s)
  })
  it('troca com `from` desatualizado é ignorada (dois toques ao mesmo tempo)', () => {
    const rng = seeded(6)
    const s = createGame([A, B], { [A]: 'Ana', [B]: 'Bia' }, rng)
    const d = drawPremise(rng, { used: new Set(s.usedIds) })
    expect(reduce(s, { type: 'reroll', by: A, from: 'outro', premise: { id: d.id, text: d.text, ents: d.ents } })).toBe(s)
  })
  it('não troca depois que a partida começou', () => {
    const rng = seeded(9)
    let s = createGame([A, B], { [A]: 'Ana', [B]: 'Bia' }, rng)
    s = reduce(reduce(s, { type: 'ready', by: A }), { type: 'ready', by: B })
    const d = drawPremise(rng, { used: new Set(s.usedIds) })
    expect(reduce(s, { type: 'reroll', by: A, from: s.premiseId!, premise: { id: d.id, text: d.text, ents: d.ents } })).toBe(s)
  })
})
