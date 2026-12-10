import { describe, expect, it } from 'vitest'
import { ATIVIDADES, A } from './atividades'
import { CARTAS, CATEGORIAS, carta, compat, compativeis } from './cartas'
import { combinacoes, pares, sortearMaos } from './baralho'
import { mapsUrl } from './engine'

const n = (f: (a: (typeof ATIVIDADES)[number]) => boolean) => ATIVIDADES.filter(f).length

describe('banco de atividades', () => {
  it('tem pelo menos 150 atividades com ids únicos e textos de verdade', () => {
    expect(ATIVIDADES.length).toBeGreaterThanOrEqual(150)
    expect(new Set(ATIVIDADES.map((a) => a.id)).size).toBe(ATIVIDADES.length)
    expect(new Set(ATIVIDADES.map((a) => a.titulo)).size).toBe(ATIVIDADES.length)
    for (const a of ATIVIDADES) {
      expect(a.missao.length, a.id).toBeGreaterThan(60)
      expect(a.missao.length, a.id).toBeLessThan(330)
      expect(a.dur, a.id).toBeGreaterThanOrEqual(15)
      expect(a.dur, a.id).toBeLessThanOrEqual(150)
      expect(a.custo, a.id).toBeGreaterThanOrEqual(0)
      expect(a.periodos.length, a.id).toBeGreaterThan(0)
      expect(a.sentidos.length, a.id).toBeGreaterThan(0)
      expect(a.missao, a.id).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u) // sem emoji
    }
  })
  it('o parser recusa atributo desconhecido e atividade incompleta', () => {
    expect(() => A('x', 'x', 'x', '$1 10m casa p:T s:v foo')).toThrow()
    expect(() => A('x', 'x', 'x', '$1 10m casa p:T')).toThrow()
  })
  it('cobre variedade: custo, lugar, período, ritmo, deslocamento', () => {
    expect(n((a) => a.custo === 0)).toBeGreaterThanOrEqual(30)
    expect(n((a) => a.custo >= 100)).toBeGreaterThanOrEqual(8)
    expect(n((a) => a.local === 'casa')).toBeGreaterThanOrEqual(40)
    expect(n((a) => a.local === 'ar')).toBeGreaterThanOrEqual(30)
    expect(n((a) => a.local === 'cob')).toBeGreaterThanOrEqual(25)
    expect(n((a) => a.desloc === 'pe')).toBeGreaterThanOrEqual(100)
    expect(n((a) => a.desloc === 'carro')).toBeGreaterThanOrEqual(12)
    for (const p of ['M', 'T', 'E', 'N'] as const) expect(n((a) => a.periodos.includes(p))).toBeGreaterThanOrEqual(40)
    for (const e of ['calma', 'media', 'animada'] as const) expect(n((a) => a.energia === e)).toBeGreaterThanOrEqual(20)
    for (const t of ['sabor', 'natureza', 'cultura', 'jogo', 'criar', 'movimento', 'calma', 'musica', 'memoria', 'descoberta'] as const) expect(n((a) => a.tema === t)).toBeGreaterThanOrEqual(10)
  })
  it('cobre cores, sentidos e atributos das cartas', () => {
    for (const c of ['amarelo', 'vermelho', 'azul', 'verde', 'rosa', 'laranja', 'roxo', 'branco'] as const) expect(n((a) => a.cores.includes(c)), c).toBeGreaterThanOrEqual(10)
    for (const s of ['visao', 'audicao', 'olfato', 'paladar', 'tato'] as const) expect(n((a) => a.sentidos.includes(s)), s).toBeGreaterThanOrEqual(25)
    expect(n((a) => a.tela)).toBeGreaterThanOrEqual(8)
    expect(n((a) => a.novo)).toBeGreaterThanOrEqual(30)
    expect(n((a) => a.nostalgia)).toBeGreaterThanOrEqual(15)
    expect(n((a) => a.criativo)).toBeGreaterThanOrEqual(25)
    expect(n((a) => a.conversa)).toBeGreaterThanOrEqual(15)
    expect(n((a) => a.ceu)).toBeGreaterThanOrEqual(10)
    expect(n((a) => a.silencio)).toBeGreaterThanOrEqual(8)
    expect(n((a) => a.refeicao)).toBeGreaterThanOrEqual(15)
    expect(n((a) => a.doce)).toBeGreaterThanOrEqual(12)
    expect(n((a) => a.cozinha)).toBeGreaterThanOrEqual(15)
  })
  it('só tem busca no Maps quando é lugar fora de casa, e nunca em casa', () => {
    for (const a of ATIVIDADES) if (a.busca) { expect(a.local, a.id).not.toBe('casa'); expect(a.busca).toMatch(/^[\p{L} çãõáéíóúâêôà-]+$/u) }
    expect(n((a) => !!a.busca)).toBeGreaterThanOrEqual(40)
  })
  it('link do Google Maps no formato pedido', () => {
    expect(mapsUrl('sorveteria', 'Recife')).toBe('https://www.google.com/maps/search/?api=1&query=sorveteria%20em%20Recife')
    expect(mapsUrl('café brunch', ' São Paulo ')).toBe('https://www.google.com/maps/search/?api=1&query=caf%C3%A9%20brunch%20em%20S%C3%A3o%20Paulo')
    expect(mapsUrl('praça', '')).toBe('https://www.google.com/maps/search/?api=1&query=pra%C3%A7a')
  })
})

describe('cartas de restrição', () => {
  it('tem pelo menos 50 cartas em 10 ou mais categorias, com ids únicos e textos', () => {
    expect(CARTAS.length).toBeGreaterThanOrEqual(50)
    expect(new Set(CARTAS.map((c) => c.id)).size).toBe(CARTAS.length)
    expect(new Set(CARTAS.map((c) => c.categoria)).size).toBeGreaterThanOrEqual(10)
    for (const c of CARTAS) {
      expect(c.titulo.length, c.id).toBeGreaterThan(3)
      expect(c.texto.length, c.id).toBeGreaterThan(30)
      expect(CATEGORIAS).toContain(c.categoria)
      if (c.regra.k === 'alguma') expect(c.twist, c.id).toBeTruthy()
    }
  })
  it('inclui os exemplos do doc', () => {
    for (const id of ['orc-100', 'sen-paladar', 'sen-olfato', 'sen-tato', 'sen-audicao', 'cor-amarelo', 'tela-zero', 'nov-uma', 'des-pe']) expect(carta(id)).toBeTruthy()
    expect(carta('cor-amarelo').titulo).toMatch(/amarelo/i)
    expect(carta('tela-zero').titulo).toMatch(/tela/i)
    expect(carta('des-pe').titulo).toMatch(/a pé/i)
  })
  it('compatibilidade: mesma categoria nunca combina, e pares impossíveis são barrados', () => {
    expect(compat('orc-zero', 'orc-30')).toBe(false)
    expect(compat('cor-azul', 'cor-verde')).toBe(false)
    expect(compat('des-casa', 'amb-ar-tudo')).toBe(false) // tudo em casa x tudo ao ar livre
    expect(compat('des-casa', 'amb-ceu')).toBe(false) // tudo em casa x céu à vista (nenhuma atividade de casa com céu e 3 vagas)
    expect(compat('tela-zero', 'cor-amarelo')).toBe(true)
    expect(compat('orc-100', 'des-pe')).toBe(true)
    let ok = 0, total = 0
    for (const a of CARTAS) for (const b of CARTAS) if (a.categoria !== b.categoria) { total++; if (compativeis(a, b)) ok++ }
    expect(ok / total).toBeGreaterThan(0.85) // quase tudo combina, só o impossível cai fora
    expect(ok).toBeLessThan(total)
  })
})

describe('sorteio das mãos', () => {
  it('cada um recebe 3 cartas de 6 categorias diferentes, compatíveis entre si, e todas as 9 combinações geram roteiros sem relaxar regra', () => {
    const duracoes = [120, 150, 180, 210, 240]
    for (let i = 0; i < 24; i++) {
      const ini = 8 * 60 + ((i * 53) % 780)
      const dur = duracoes[i % 5]
      const s = sortearMaos(9000 + i, ini, dur)
      const todas = [...s.maos[0], ...s.maos[1]]
      expect(s.maos[0]).toHaveLength(3); expect(s.maos[1]).toHaveLength(3)
      expect(new Set(todas).size).toBe(6)
      expect(new Set(todas.map((id) => carta(id).categoria)).size).toBe(6)
      for (const a of todas) for (const b of todas) if (a !== b) expect(compat(a, b)).toBe(true)
      for (const id of todas) { const c = carta(id); if (c.req) expect(c.req({ ini, fim: ini + dur }), `${id} @${ini}+${dur}`).toBe(true) }
      expect(s.limpo, `deal ${i}`).toBe(true)
      expect(pares(s.maos[0])).toHaveLength(3)
      expect(combinacoes(s.maos[0], s.maos[1])).toHaveLength(9)
    }
  }, 240_000)
  it('é determinístico por semente', () => {
    expect(sortearMaos(42, 900, 180, false)).toEqual(sortearMaos(42, 900, 180, false))
    expect(sortearMaos(42, 900, 180, false)).not.toEqual(sortearMaos(43, 900, 180, false))
  })
})
