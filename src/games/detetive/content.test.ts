import { describe, expect, it } from 'vitest'
import { ALTURAS, CORES, IDEIAS, PISTAS, REGRAS_SUTILEZA, sortearIdeia } from './content'

describe('conteúdo do Detetive', () => {
  it('tem pelo menos 40 ideias, todas diferentes', () => {
    expect(IDEIAS.length).toBeGreaterThanOrEqual(40)
    expect(new Set(IDEIAS).size).toBe(IDEIAS.length)
  })
  it('nenhuma ideia fere as regras de sutileza', () => {
    for (const i of IDEIAS) expect(i, i).not.toMatch(/gaveta|armário|remédio|chave\b|documento|trabalho|fogo|faca|tomada|quebr/i)
  })
  it('ideias são frases curtas e terminam com ponto', () => {
    for (const i of IDEIAS) { expect(i.length).toBeLessThan(100); expect(i.endsWith('.')).toBe(true) }
  })
  it('sorteio evita repetir a última e respeita o rng', () => {
    const a = sortearIdeia(() => 0)
    expect(sortearIdeia(() => 0, a)).not.toBe(a)
    expect(IDEIAS).toContain(sortearIdeia(() => 0.999999))
  })
  it('alturas, cores e pistas na ordem combinada', () => {
    expect(ALTURAS.map((a) => a.id)).toEqual(['chao', 'meio', 'alto'])
    expect(new Set(CORES.map((c) => c.id)).size).toBe(CORES.length)
    expect(PISTAS.map((p) => p.id)).toEqual(['comodo', 'altura', 'cor'])
    expect(REGRAS_SUTILEZA.join(' ')).toMatch(/trabalho/)
  })
})
