import { describe, expect, it } from 'vitest'
import { entradaAleatoria, gerarRoteiros, mulberry32, verificar } from './geradorUtil'
import type { Estat } from './geradorUtil'

describe('gerador em massa (combinações aleatórias de 4 cartas compatíveis, qualquer horário e duração)', () => {
  it('1100 combinações: sempre 3 roteiros que cumprem as regras (ou declaram a relaxada), orçamento e tempo respeitados', () => {
    const rng = mulberry32(2026)
    const st: Estat = { total: 0, relaxados: 0, roteirosRelaxados: 0, sobreposicao: 0 }
    for (let i = 0; i < 1100; i++) {
      const e = entradaAleatoria(rng, 100000 + i)
      verificar(e, gerarRoteiros(e), st)
    }
    expect(st.total).toBe(1100)
    // relaxar é exceção (horários impossíveis para a carta, por exemplo), não regra
    expect(st.roteirosRelaxados / (st.total * 3)).toBeLessThan(0.3)
    // os roteiros são bem diferentes: em média menos de 0,3 atividade em comum por par
    expect(st.sobreposicao / (st.total * 3)).toBeLessThan(0.3)
    console.log(`gerador: ${st.total} combinações, ${st.relaxados} com algum roteiro relaxado (${st.roteirosRelaxados} de ${st.total * 3} roteiros)`)
  }, 600_000)
})
