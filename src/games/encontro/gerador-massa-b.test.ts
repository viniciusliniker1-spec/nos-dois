import { describe, expect, it } from 'vitest'
import { combinacoes, sortearMaos } from './baralho'
import { entradaAleatoria, gerarRoteiros, mulberry32, verificar } from './geradorUtil'

describe('gerador em massa (mãos sorteadas pelo jogo)', () => {
  it('40 mãos sorteadas x as 9 combinações de escolha = 360 roteiros triplos, nenhum relaxado', () => {
    const duracoes = [120, 150, 180, 210, 240]
    let n = 0
    for (let i = 0; i < 40; i++) {
      const ini = 7 * 60 + ((i * 97) % 870), dur = duracoes[(i * 3) % 5]
      const seed = 555000 + i
      const s = sortearMaos(seed, ini, dur)
      for (const cartas of combinacoes(s.maos[0], s.maos[1])) {
        const e = { seed, cartas, inicioMin: ini, duracaoMin: dur }
        const r = gerarRoteiros(e)
        verificar(e, r)
        expect(r.roteiros.every((x) => x.relaxadas.length === 0), JSON.stringify(e)).toBe(true)
        n++
      }
    }
    expect(n).toBe(360)
  }, 600_000)

  it('é determinístico por semente e muda com outra semente', () => {
    const rng = mulberry32(7)
    const e = entradaAleatoria(rng, 31)
    expect(gerarRoteiros(e)).toEqual(gerarRoteiros({ ...e }))
    const outra = gerarRoteiros({ ...e, seed: 32 })
    expect(JSON.stringify(outra.roteiros.map((r) => r.envelopes.map((x) => x.atividadeId)))).not.toBe(JSON.stringify(gerarRoteiros(e).roteiros.map((r) => r.envelopes.map((x) => x.atividadeId))))
  })
})

describe('relaxamento', () => {
  it('quando a janela do encontro não permite a carta, o roteiro relaxa essa carta e avisa qual', () => {
    // "algo logo cedo" num encontro que começa às 20h é impossível
    const e = { seed: 1, cartas: ['hor-manha', 'orc-100', 'tela-zero', 'cor-azul'], inicioMin: 20 * 60, duracaoMin: 120 }
    const r = gerarRoteiros(e)
    verificar(e, r)
    for (const ro of r.roteiros) {
      expect(ro.relaxadas).toEqual(['hor-manha'])
      expect(ro.aviso).toContain('Algo logo cedo')
    }
    expect(r.avisos).toHaveLength(3)
  })
  it('regras que se contradizem (tudo em casa x tudo ao ar livre) nunca derrubam o gerador', () => {
    const e = { seed: 9, cartas: ['des-casa', 'amb-ar-tudo', 'orc-zero', 'tela-zero'], inicioMin: 15 * 60, duracaoMin: 180 }
    const r = gerarRoteiros(e)
    verificar(e, r)
    expect(r.roteiros.every((x) => x.relaxadas.length > 0)).toBe(true)
  })
  it('todas as 4 cartas difíceis ao mesmo tempo ainda produzem 3 roteiros', () => {
    const e = { seed: 3, cartas: ['orc-zero', 'sen-cinco', 'nov-tres', 'amb-ar-tudo'], inicioMin: 8 * 60, duracaoMin: 120 }
    verificar(e, gerarRoteiros(e))
  })
})
