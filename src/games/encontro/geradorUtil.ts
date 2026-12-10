// Apoio dos testes em massa do gerador (não entra no app).
import { CARTAS, compat } from './cartas'
import { conferirRoteiro, duracaoTotal, gerarRoteiros, mulberry32 } from './generator'
import type { GerarEntrada } from './generator'
import { ATIVIDADES } from './atividades'
import { carta } from './cartas'
import type { ResultadoGeracao } from './tipos'
import { expect } from 'vitest'

/** 4 cartas de categorias diferentes e compatíveis, sorteadas. */
export function quatroAleatorias(rng: () => number, janela?: { ini: number; fim: number }): string[] {
  for (let t = 0; t < 200; t++) {
    const pick: string[] = []
    for (const c of [...CARTAS].sort(() => rng() - 0.5)) if (pick.length < 4 && (!janela || !c.req || c.req(janela)) && pick.every((p) => compat(p, c.id))) pick.push(c.id)
    if (pick.length === 4) return pick
  }
  throw new Error('não achei 4 cartas compatíveis')
}

export function entradaAleatoria(rng: () => number, seed: number): GerarEntrada {
  const inicioMin = 7 * 60 + Math.floor(rng() * 29) * 30, duracaoMin = 120 + 30 * Math.floor(rng() * 5)
  // metade das combinações respeita a janela (como o sorteio do jogo); a outra metade pode ter cartas impossíveis, para testar o relaxamento
  const janela = rng() < 0.5 ? { ini: inicioMin, fim: inicioMin + duracaoMin } : undefined
  return { seed, cartas: quatroAleatorias(rng, janela), inicioMin, duracaoMin }
}

export interface Estat { total: number; relaxados: number; roteirosRelaxados: number; sobreposicao: number }

/** As garantias do plano: sempre 3 roteiros, cada um cumpre as regras (ou declara a relaxada), orçamento e duração respeitados. */
export function verificar(e: GerarEntrada, r: ResultadoGeracao, st?: Estat): void {
  const tag = JSON.stringify(e)
  expect(r.roteiros, tag).toHaveLength(3)
  expect(new Set(r.roteiros.map((x) => x.titulo)).size, 'títulos distintos ' + tag).toBe(3)
  expect(new Set(r.roteiros.map((x) => x.id)).size).toBe(3)
  let relax = false
  for (const ro of r.roteiros) {
    expect(conferirRoteiro(ro, e), tag + ' ' + ro.id).toEqual([])
    expect(ro.envelopes.length, tag).toBeGreaterThanOrEqual(3)
    expect(ro.envelopes.length, tag).toBeLessThanOrEqual(5)
    const atvs = ro.envelopes.map((x) => ATIVIDADES.find((a) => a.id === x.atividadeId)!)
    expect(duracaoTotal(atvs), 'cabe no tempo ' + tag).toBeLessThanOrEqual(e.duracaoMin)
    const custo = atvs.reduce((t, a) => t + a.custo, 0)
    expect(custo).toBe(ro.custo)
    for (const id of e.cartas) {
      const c = carta(id)
      if (c.regra.k === 'soma' && !ro.relaxadas.includes(id)) {
        if (c.regra.max !== undefined) expect(custo, `orçamento ${id} ${tag}`).toBeLessThanOrEqual(c.regra.max)
        if (c.regra.min !== undefined) expect(custo, `orçamento ${id} ${tag}`).toBeGreaterThanOrEqual(c.regra.min)
      }
    }
    for (const rl of ro.relaxadas) { expect(e.cartas).toContain(rl); expect(ro.aviso, 'avisa a relaxada').toContain(carta(rl).titulo) }
    if (ro.relaxadas.length) { relax = true; expect(r.avisos.length).toBeGreaterThan(0) }
    for (const env of ro.envelopes) { expect(env.texto.length).toBeGreaterThan(40); expect(env.inicioMin).toBeGreaterThanOrEqual(e.inicioMin) }
  }
  // bem diferentes: poucas atividades em comum entre os roteiros
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    const A = new Set(r.roteiros[i].envelopes.map((x) => x.atividadeId))
    const comum = r.roteiros[j].envelopes.filter((x) => A.has(x.atividadeId)).length
    if (!r.roteiros[i].relaxadas.length && !r.roteiros[j].relaxadas.length) expect(comum, 'sobreposição ' + tag).toBeLessThanOrEqual(2)
    if (st) st.sobreposicao += comum
  }
  if (st) { st.total++; if (relax) st.relaxados++; st.roteirosRelaxados += r.roteiros.filter((x) => x.relaxadas.length).length }
}

export { gerarRoteiros, mulberry32 }
