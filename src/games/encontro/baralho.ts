// Sorteio das cartas: 3 para cada um, de categorias diferentes, sem pares impossíveis, e conferido pelo gerador.
import { CARTAS, CATEGORIAS, carta, compat } from './cartas'
import { gerarRoteiros, mulberry32 } from './generator'
import type { Carta, Categoria } from './tipos'

export interface Maos { maos: [string[], string[]]; /** true se TODAS as 9 combinações possíveis geram 3 roteiros sem relaxar nenhuma regra. */ limpo: boolean }

/** Pares (2 de 3) de uma mão. */
export const pares = (m: string[]): string[][] => [[m[0], m[1]], [m[0], m[2]], [m[1], m[2]]]

/** As 9 combinações de 4 cartas (2 de cada) possíveis para duas mãos. */
export function combinacoes(m0: string[], m1: string[]): string[][] {
  const out: string[][] = []
  for (const a of pares(m0)) for (const b of pares(m1)) out.push([...a, ...b].sort())
  return out
}

export function sortearMaos(seed: number, inicioMin: number, duracaoMin: number, validar = true): Maos {
  const janela = { ini: inicioMin, fim: inicioMin + duracaoMin }
  const validas = CARTAS.filter((c) => !c.req || c.req(janela))
  const porCat = new Map<Categoria, Carta[]>()
  for (const c of validas) porCat.set(c.categoria, [...(porCat.get(c.categoria) ?? []), c])
  const cats = CATEGORIAS.filter((c) => porCat.has(c))
  let melhor: Maos | null = null
  let melhorRel = Infinity
  for (let t = 0; t < 60; t++) {
    const rng = mulberry32(((seed | 0) + Math.imul(t + 1, 7919)) | 0)
    // 6 cartas de 6 categorias diferentes, todas compatíveis duas a duas
    let esc: Carta[] | null = null
    for (let i = 0; i < 40 && !esc; i++) {
      const cs = [...cats].map((c) => ({ c, s: rng() })).sort((a, b) => a.s - b.s).slice(0, 6).map((x) => x.c)
      const pick = cs.map((c) => { const l = porCat.get(c)!; return l[Math.floor(rng() * l.length)] })
      let ok = pick.reduce((t, c) => t + c.dificuldade, 0) <= 9 && pick.filter((c) => c.dificuldade === 3).length <= 1
      for (let a = 0; a < 6 && ok; a++) for (let b = a + 1; b < 6 && ok; b++) if (!compat(pick[a].id, pick[b].id)) ok = false
      if (ok) esc = pick
    }
    if (!esc) continue
    const m: [string[], string[]] = [esc.slice(0, 3).map((c) => c.id), esc.slice(3).map((c) => c.id)]
    if (!validar) return { maos: m, limpo: false }
    let rel = 0
    for (const comb of combinacoes(m[0], m[1])) {
      const r = gerarRoteiros({ seed, cartas: comb, inicioMin, duracaoMin })
      rel += r.roteiros.filter((x) => x.relaxadas.length).length
      if (rel) break
    }
    if (rel === 0) return { maos: m, limpo: true }
    if (rel < melhorRel) { melhorRel = rel; melhor = { maos: m, limpo: false } }
  }
  return melhor ?? { maos: [CARTAS.slice(0, 3).map((c) => c.id), CARTAS.slice(6, 9).map((c) => c.id)], limpo: false }
}

export { carta }
