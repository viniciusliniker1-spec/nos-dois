import { describe, expect, it } from 'vitest'
import { CATEGORIAS, INGREDIENTES, POR_ID, BASICO_CASA } from './catalogo'
import { RECEITAS } from './receitas'
import { REGRAS, DESAFIOS, REGRA_POR_ID, AVISO_POR_PERIGO } from './regras'
import { CARTAS } from './cartas'
import { GRUPOS_EMOJI } from './emojis'
import { candidatas } from './engine'

describe('catálogo de ingredientes', () => {
  it('tem pelo menos 90 itens, ids únicos e categorias válidas', () => {
    expect(INGREDIENTES.length).toBeGreaterThanOrEqual(90)
    expect(new Set(INGREDIENTES.map((i) => i.id)).size).toBe(INGREDIENTES.length)
    const cats = new Set(CATEGORIAS.map((c) => c.id))
    for (const i of INGREDIENTES) { expect(cats.has(i.cat)).toBe(true); expect(i.nome.length).toBeGreaterThan(1); expect(i.id).toMatch(/^[a-z0-9-]+$/) }
    for (const c of CATEGORIAS) expect(INGREDIENTES.some((i) => i.cat === c.id)).toBe(true)
  })
  it('o atalho "básico de casa" só usa ids do catálogo', () => {
    for (const id of BASICO_CASA) expect(POR_ID[id], id).toBeTruthy()
  })
})

describe('receitas', () => {
  it('tem pelo menos 45 receitas, nos 3 níveis, com ids únicos', () => {
    expect(RECEITAS.length).toBeGreaterThanOrEqual(45)
    expect(new Set(RECEITAS.map((r) => r.id)).size).toBe(RECEITAS.length)
    for (const n of ['facil', 'medio', 'ousado'] as const) expect(RECEITAS.filter((r) => r.nivel === n).length).toBeGreaterThanOrEqual(10)
  })
  it('todo ingrediente de receita existe no catálogo, sem repetir na mesma receita', () => {
    for (const r of RECEITAS) {
      const ids = r.ingredientes.map((i) => i.id)
      expect(new Set(ids).size, r.id).toBe(ids.length)
      for (const i of r.ingredientes) { expect(POR_ID[i.id], `${r.id}: ${i.id}`).toBeTruthy(); expect(i.qtd.length).toBeGreaterThan(0) }
      expect(r.ingredientes.filter((i) => !i.opcional).length, r.id).toBeGreaterThanOrEqual(2)
    }
  })
  it('toda receita tem de 5 a 10 etapas, rendimento e tempo coerente', () => {
    for (const r of RECEITAS) {
      expect(r.etapas.length, r.id).toBeGreaterThanOrEqual(5)
      expect(r.etapas.length, r.id).toBeLessThanOrEqual(10)
      expect(r.rendimento.length, r.id).toBeGreaterThan(2)
      expect(r.minutos, r.id).toBe(r.etapas.reduce((t, e) => t + e.min, 0))
      for (const e of r.etapas) { expect(e.texto.length).toBeGreaterThan(10); expect(e.min).toBeGreaterThanOrEqual(1) }
    }
  })
  it('toda etapa com faca, fogo, óleo quente, forno ou vapor está marcada com perigo', () => {
    const re = /\b(corte|cortar|pique|picar|fatie|fatiar|rale|ralar|descasque|faca|forno|asse|micro-ondas|frite|fritar|fogo|ferva|fervente|aqueça|refogue|doure|grelhe|banho-maria|pressão)\b/i
    const falhas: string[] = []
    for (const r of RECEITAS) r.etapas.forEach((e, i) => { if (re.test(e.texto.replace(/desligue o fogo/gi, '')) && !e.perigo) falhas.push(`${r.id} etapa ${i + 1}`) })
    expect(falhas).toEqual([])
  })
  it('todo perigo usa um código conhecido e as receitas variam', () => {
    const ok = new Set(Object.keys(AVISO_POR_PERIGO))
    for (const r of RECEITAS) for (const e of r.etapas) if (e.perigo) expect(ok.has(e.perigo)).toBe(true)
    expect(RECEITAS.some((r) => r.etapas.some((e) => !e.perigo))).toBe(true)
  })
  it('segurança: carne moída e frango dizem que têm de ficar sem rosa; peixe e camarão, opacos ou firmes', () => {
    for (const r of RECEITAS) {
      const ids = new Set(r.ingredientes.map((i) => i.id))
      const t = r.etapas.map((e) => e.texto).join(' ').toLowerCase()
      if (ids.has('carne-moida') || ids.has('frango-peito') || ids.has('frango-sobrecoxa')) expect(t, r.id).toMatch(/rosa|cozido/)
      if (ids.has('file-tilapia')) expect(t, r.id).toMatch(/opaco/)
      if (ids.has('camarao')) expect(t, r.id).toMatch(/rosados|firmes/)
      if (r.etapas.some((e) => /panela de pressão/i.test(e.texto))) expect(t, r.id).toMatch(/pressão sair|pino|tampa/)
      if (/óleo/.test(t) && /frit/.test(t)) expect(t, r.id).toMatch(/nunca|jamais|não saia|cuidado|espirra|respingo/)
    }
  })
  it('com a geladeira completa, toda receita é sorteável sem faltar nada', () => {
    const tudo = INGREDIENTES.map((i) => i.id)
    const c = candidatas(RECEITAS, tudo)
    expect(c.length).toBe(RECEITAS.length)
    expect(c.every((x) => x.faltando.length === 0)).toBe(true)
  })
})

describe('regras de comunicação', () => {
  it('há pelo menos 35 regras, ids únicos, e boa parte é leve', () => {
    expect(REGRAS.length).toBeGreaterThanOrEqual(35)
    expect(new Set(REGRAS.map((r) => r.id)).size).toBe(REGRAS.length)
    expect(REGRAS.filter((r) => r.leve).length).toBeGreaterThanOrEqual(12)
    expect(REGRAS.filter((r) => !r.leve).length).toBeGreaterThanOrEqual(12)
    for (const r of REGRAS) { expect(r.chef.length).toBeGreaterThan(10); expect(r.cook.length).toBeGreaterThan(10) }
  })
  it('as pedidas pelo plano existem', () => {
    for (const id of ['sim-nao', 'so-emojis', 'sem-nomes', 'mimica-60', 'rimando', 'sussurro', 'uma-palavra', 'sotaque']) expect(REGRA_POR_ID[id], id).toBeTruthy()
    expect(REGRA_POR_ID['mimica-60'].duracao).toBe(60)
    expect(REGRA_POR_ID['so-emojis'].teclado).toBe(true)
  })
  it('regra que exige olhar, mão, voz alterada ou atenção extra nunca é leve; nenhuma manda vendar', () => {
    for (const id of ['so-emojis', 'mimica-60', 'desenho', 'sussurro', 'uma-palavra', 'camera-lenta', 'cantando', 'rimando']) expect(REGRA_POR_ID[id].leve, id).toBe(false)
    for (const r of REGRAS) expect(`${r.chef} ${r.cook}`.toLowerCase()).not.toMatch(/venda|vendad|olhos fechados(?!\.)|feche os olhos/)
  })
  it('as variantes cabem nos textos e os desafios do MasterChef não pedem nada perigoso', () => {
    for (const r of REGRAS) if (r.variantes) { expect(r.variantes.length).toBeGreaterThanOrEqual(5); expect(r.chef + r.cook).toContain('{v}') }
    expect(DESAFIOS.length).toBeGreaterThanOrEqual(10)
    for (const d of DESAFIOS) expect(d.texto.toLowerCase()).not.toMatch(/olhos|venda|corra |rápido|apress/)
  })
})

describe('cartas de evento e emojis', () => {
  it('há pelo menos 20 cartas, ids únicos, incluindo "troquem de papel" e as do plano', () => {
    expect(CARTAS.length).toBeGreaterThanOrEqual(20)
    expect(new Set(CARTAS.map((c) => c.id)).size).toBe(CARTAS.length)
    expect(CARTAS.some((c) => c.id === 'troquem-de-papel' && c.efeito === 'trocar')).toBe(true)
    expect(CARTAS.some((c) => c.efeito === 'dica')).toBe(true)
    expect(CARTAS.some((c) => c.efeito === 'silencio' && c.segundos === 30)).toBe(true)
    expect(CARTAS.some((c) => c.efeito === 'escolher' && c.quem === 'cook')).toBe(true)
    expect(CARTAS.filter((c) => c.leve).length).toBeGreaterThanOrEqual(12)
  })
  it('o teclado de emojis tem de tudo um pouco', () => {
    const todos = GRUPOS_EMOJI.flatMap((g) => g.itens)
    expect(todos.length).toBeGreaterThanOrEqual(50)
    expect(new Set(todos).size).toBe(todos.length)
  })
})
