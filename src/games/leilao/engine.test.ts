import { describe, expect, it } from 'vitest'
import { weekKey, zonedToMs } from '../../lib/clock'
import {
  LANCE_MAX, PESO, alvoDe, cargaFeita, chaveEstado, descobertas, faltamLances, fechar, garantia, janelasDe, lancesCompletos,
  marcarFeita, naJanela, novoLeilao, ocorrencias, partes, semanaAlvo, situacao, tarefaNaSemana, termometro, transacoes,
} from './engine'
import type { Leilao, Tarefa } from './engine'

const tz = 'America/Sao_Paulo'
const at = (y: number, m: number, d: number, h = 0, min = 0) => zonedToMs(y, m, d, h, min, tz)
const A = 'aaa', B = 'bbb'
const T = (id: string, extra: Partial<Tarefa> = {}): Tarefa => ({ id, nome: id, freq: 'semanal', esforco: 'medio', fase: 0, ...extra })
// 2026-12-14 é segunda-feira (W51 vai de 14 a 20); W52 começa em 21/12.
const W52 = alvoDe(at(2026, 12, 21), tz)

describe('semana e janela do leilão', () => {
  it('abre domingo 18h e fecha segunda 10h', () => {
    expect(W52.key).toBe('2026-W52')
    expect(W52.abreEm).toBe(at(2026, 12, 20, 18))
    expect(W52.fechaEm).toBe(at(2026, 12, 21, 10))
  })
  it('semanaAlvo: até segunda 10h é a semana corrente; depois, a próxima', () => {
    expect(semanaAlvo(at(2026, 12, 16, 12), tz).key).toBe('2026-W52') // quarta: o alvo é a próxima semana
    expect(semanaAlvo(at(2026, 12, 20, 18, 0), tz).key).toBe('2026-W52')
    expect(semanaAlvo(at(2026, 12, 21, 9, 59), tz).key).toBe('2026-W52') // segunda antes das 10h: ainda é o leilão desta semana
    expect(semanaAlvo(at(2026, 12, 21, 10, 0), tz).key).toBe('2026-W53')
    expect(semanaAlvo(at(2026, 12, 23, 12), tz).key).toBe('2026-W53')
  })
  it('janela natural', () => {
    const a = semanaAlvo(at(2026, 12, 20, 19), tz)
    expect(naJanela(a, at(2026, 12, 20, 17, 59))).toBe(false)
    expect(naJanela(a, at(2026, 12, 20, 18))).toBe(true)
    expect(naJanela(a, at(2026, 12, 21, 9, 59))).toBe(true)
    expect(naJanela(a, at(2026, 12, 21, 10))).toBe(false)
  })
})

describe('ocorrências por frequência', () => {
  const ini = W52.inicio
  it('diária: 7 ocorrências, prazo no fim de cada dia', () => {
    const j = janelasDe(T('x', { freq: 'diaria' }), ini, tz)
    expect(j).toHaveLength(7)
    expect(j[0].abre).toBe(at(2026, 12, 21))
    expect(j[0].prazo).toBe(at(2026, 12, 22) - 1)
    expect(j[6].prazo).toBe(at(2026, 12, 28) - 1)
  })
  it('semanal e quinzenal: 1 ocorrência, prazo domingo 23h59', () => {
    const j = janelasDe(T('x'), ini, tz)
    expect(j).toHaveLength(1)
    expect(j[0].prazo).toBe(at(2026, 12, 28) - 1)
    expect(new Date(j[0].prazo).toISOString()).toBe('2026-12-28T02:59:59.999Z')
  })
  it('N vezes por semana: prazos espalhados, janelas sem sobreposição, último no domingo', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const j = janelasDe(T('x', { freq: 'vezes', vezes: n }), ini, tz)
      expect(j).toHaveLength(n)
      expect(j[n - 1].prazo).toBe(at(2026, 12, 28) - 1)
      for (let k = 1; k < n; k++) { expect(j[k].abre).toBe(j[k - 1].prazo + 1); expect(j[k].abre).toBeLessThan(j[k].prazo) }
    }
    const tres = janelasDe(T('x', { freq: 'vezes', vezes: 3 }), ini, tz)
    expect(tres.map((x) => new Date(x.prazo + 1).toISOString().slice(5, 10))).toEqual(['12-24', '12-26', '12-28'])
  })
  it('quinzenal cai em semanas alternadas', () => {
    const t = T('q', { freq: 'quinzenal', fase: 0 })
    const semanas = [0, 1, 2, 3].map((k) => at(2026, 12, 21 + 7 * k))
    const caem = semanas.map((s) => tarefaNaSemana(t, s, tz))
    expect(caem[0]).not.toBe(caem[1]); expect(caem[0]).toBe(caem[2]); expect(caem[1]).toBe(caem[3])
    expect(tarefaNaSemana({ ...t, fase: 1 }, semanas[0], tz)).toBe(!caem[0])
    expect(tarefaNaSemana(T('s'), semanas[1], tz)).toBe(true)
  })
  it('partes somam o valor', () => {
    expect(partes(10, 3)).toEqual([4, 3, 3])
    expect(partes(2, 7)).toEqual([1, 1, 0, 0, 0, 0, 0])
    expect(partes(0, 4)).toEqual([0, 0, 0, 0])
  })
})

describe('abertura e fechamento', () => {
  const tarefas = [T('louca', { freq: 'diaria', esforco: 'leve' }), T('banheiro', { esforco: 'pesado' }), T('mercado', { freq: 'quinzenal' })]
  it('abre com a cópia das tarefas da semana (quinzenal só na fase certa)', () => {
    const l = novoLeilao(W52, tarefas, at(2026, 12, 20, 18), tz)
    expect(l.status).toBe('aberto'); expect(l.semana).toBe('2026-W52'); expect(l.fechaEm).toBe(at(2026, 12, 21, 10))
    const ids = l.tarefas.map((t) => t.id)
    expect(ids).toContain('louca'); expect(ids).toContain('banheiro')
    const outra = novoLeilao(alvoDe(at(2026, 12, 28), tz), tarefas, 0, tz)
    expect(outra.tarefas.some((t) => t.id === 'mercado')).not.toBe(l.tarefas.some((t) => t.id === 'mercado'))
    expect(chaveEstado(l.semana)).toBe('semana-2026-W52')
  })
  it('sem tarefas na semana: nasce fechado e vazio', () => {
    const l = novoLeilao(W52, [], 5, tz)
    expect(l.status).toBe('fechado'); expect(l.motivo).toBe('vazio'); expect(l.resultado).toEqual([])
  })
  it('lances completos: todas as tarefas, inteiros de 0 a 60', () => {
    const ts = [T('a'), T('b')]
    expect(lancesCompletos(ts, { a: 0, b: 60 })).toBe(true)
    expect(lancesCompletos(ts, { a: 0 })).toBe(false)
    expect(lancesCompletos(ts, { a: 0, b: 61 })).toBe(false)
    expect(lancesCompletos(ts, { a: 0, b: 2.5 })).toBe(false)
    expect(lancesCompletos(ts, { a: -1, b: 3 })).toBe(false)
    expect(lancesCompletos(ts, null)).toBe(false)
    expect(faltamLances(ts, { a: 4 })).toBe(1)
    expect(LANCE_MAX).toBe(60)
  })
  const base = () => novoLeilao(W52, [T('a'), T('b'), T('c')], 0, tz)
  it('menor lance vence e recebe o lance do outro', () => {
    const l = fechar(base(), { [A]: { a: 5, b: 30, c: 10 }, [B]: { a: 20, b: 10, c: 10 } }, [A, B], {}, 1, 'todos')
    expect(l.status).toBe('fechado'); expect(l.motivo).toBe('todos')
    const r = Object.fromEntries(l.resultado.map((x) => [x.tarefaId, x]))
    expect(r.a).toMatchObject({ vencedor: A, perdedor: B, valor: 20 })
    expect(r.b).toMatchObject({ vencedor: B, perdedor: A, valor: 30 })
    expect(r.a.desempate).toBeUndefined()
    expect(r.a.lances).toEqual({ [A]: 5, [B]: 20 })
  })
  it('lance 0 vence ("faço de graça") e ainda recebe o lance do outro', () => {
    const l = fechar(base(), { [A]: { a: 0, b: 1, c: 1 }, [B]: { a: 12, b: 1, c: 1 } }, [A, B], { [A]: 1, [B]: 0 }, 1, 'todos')
    expect(l.resultado.find((x) => x.tarefaId === 'a')).toMatchObject({ vencedor: A, valor: 12 })
  })
  it('empate: menos carga feita na semana anterior ganha', () => {
    const l = fechar(base(), { [A]: { a: 7, b: 7, c: 7 }, [B]: { a: 7, b: 7, c: 7 } }, [A, B], { [A]: 6, [B]: 2 }, 1, 'todos')
    for (const r of l.resultado) { expect(r.vencedor).toBe(B); expect(r.desempate).toBe('carga'); expect(r.valor).toBe(7) }
  })
  it('empate de novo: sorteio determinístico (mesma resposta em qualquer aparelho e ordem)', () => {
    const lances = { [A]: { a: 3, b: 3, c: 3 }, [B]: { a: 3, b: 3, c: 3 } }
    const x = fechar(base(), lances, [A, B], {}, 1, 'todos')
    const y = fechar(base(), lances, [B, A], { [A]: 0 }, 99, 'prazo')
    expect(x.resultado).toEqual(y.resultado)
    for (const r of x.resultado) expect(r.desempate).toBe('sorteio')
    const donos = new Set(x.resultado.map((r) => r.vencedor))
    // com várias tarefas o sorteio não dá tudo para o mesmo sempre
    const muitas = fechar(novoLeilao(W52, Array.from({ length: 12 }, (_, i) => T('t' + i)), 0, tz),
      { [A]: Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['t' + i, 5])), [B]: Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['t' + i, 5])) }, [A, B], {}, 1, 'todos')
    expect(new Set(muitas.resultado.map((r) => r.vencedor)).size).toBe(2)
    expect(donos.size).toBeGreaterThanOrEqual(1)
  })
  it('fechar é idempotente: o que já fechou não muda', () => {
    const l = fechar(base(), { [A]: { a: 1, b: 2, c: 3 }, [B]: { a: 3, b: 2, c: 1 } }, [A, B], {}, 1, 'todos')
    const l2 = fechar(l, { [A]: { a: 60, b: 60, c: 60 }, [B]: { a: 0, b: 0, c: 0 } }, [A, B], {}, 500, 'prazo')
    expect(l2).toBe(l)
  })
  it('quem não deu lance em tudo cancela a semana, sem cobrar nada', () => {
    const l = fechar(base(), { [A]: { a: 1, b: 2, c: 3 } }, [A, B], {}, 10, 'prazo')
    expect(l.status).toBe('cancelado'); expect(l.semLances).toEqual([B]); expect(l.resultado).toEqual([])
    expect(transacoes(l, 99999999999999, tz)).toEqual([])
    const nenhum = fechar(base(), {}, [A, B], {}, 10, 'prazo')
    expect(nenhum.semLances).toEqual([A, B].sort())
    const parcial = fechar(base(), { [A]: { a: 1, b: 2, c: 3 }, [B]: { a: 1, b: 2 } }, [A, B], {}, 10, 'prazo')
    expect(parcial.status).toBe('cancelado')
  })
})

describe('garantia, tarefa feita e prazo vencido', () => {
  // A ganha "semanal" (valor 20), B ganha "diaria" (valor 10 em 7 partes)
  const l0 = fechar(
    novoLeilao(W52, [T('lavar', { freq: 'diaria', esforco: 'leve' }), T('banheiro', { esforco: 'pesado' })], 0, tz),
    { [A]: { lavar: 40, banheiro: 5 }, [B]: { lavar: 10, banheiro: 20 } }, [A, B], {}, 1, 'todos')
  const sem = (d: number, h = 12) => at(2026, 12, 21 + d, h)
  it('resultado esperado', () => {
    expect(l0.resultado.find((r) => r.tarefaId === 'banheiro')).toMatchObject({ vencedor: A, valor: 20 })
    expect(l0.resultado.find((r) => r.tarefaId === 'lavar')).toMatchObject({ vencedor: B, valor: 40 })
  })
  it('no fechamento o valor sai de quem perdeu (garantia) e ninguém recebe ainda', () => {
    const tx = transacoes(l0, sem(-3), tz)
    expect(tx).toHaveLength(2)
    expect(tx.find((t) => t.id === 'leilao:2026-W52:banheiro:reserva')).toMatchObject({ member_id: B, amount: -20 })
    expect(tx.find((t) => t.id === 'leilao:2026-W52:lavar:reserva')).toMatchObject({ member_id: A, amount: -40 })
    expect(tx.reduce((s, t) => s + t.amount, 0)).toBe(-60)
  })
  it('tarefa feita paga o vencedor; fora da janela ou por outra pessoa não vale', () => {
    const occ = ocorrencias(l0, tz).find((o) => o.id === 'banheiro_0')!
    expect(situacao(l0, occ, sem(-1))).toBe('futura')
    expect(situacao(l0, occ, sem(2))).toBe('pendente')
    expect(marcarFeita(l0, 'banheiro_0', B, sem(2), tz)).toBe(l0) // não é do B
    expect(marcarFeita(l0, 'banheiro_0', A, sem(-1), tz)).toBe(l0) // antes de abrir
    expect(marcarFeita(l0, 'banheiro_0', A, at(2026, 12, 28, 23, 59) + 1000, tz)).toBe(l0) // depois do prazo
    expect(marcarFeita(l0, 'nada_0', A, sem(2), tz)).toBe(l0)
    const l1 = marcarFeita(l0, 'banheiro_0', A, sem(2), tz, ['foto1'])
    expect(l1.feitas.banheiro_0).toEqual({ por: A, em: sem(2), fotos: ['foto1'] })
    expect(marcarFeita(l1, 'banheiro_0', A, sem(3), tz)).toBe(l1) // não duplica
    const pg = transacoes(l1, sem(2), tz).find((t) => t.id === 'leilao:2026-W52:banheiro_0:pagamento')!
    expect(pg).toMatchObject({ member_id: A, amount: 20 })
    // a reserva de B (-20) e o pagamento de A (+20) fecham a conta
    const soma = transacoes(l1, sem(2), tz).filter((t) => t.id.includes('banheiro')).reduce((s, t) => s + t.amount, 0)
    expect(soma).toBe(0)
  })
  it('diária: cada dia só abre no seu dia', () => {
    expect(marcarFeita(l0, 'lavar_3', B, sem(1), tz)).toBe(l0)
    expect(marcarFeita(l0, 'lavar_1', B, sem(1), tz).feitas.lavar_1).toBeTruthy()
    expect(marcarFeita(l0, 'lavar_1', B, sem(2), tz)).toBe(l0) // dia passou
  })
  it('prazo vencido devolve em dobro a quem perdeu (reserva + valor tirado do vencedor)', () => {
    const depois = at(2026, 12, 29, 9)
    const tx = transacoes(l0, depois, tz).filter((t) => t.id.includes(':banheiro_0:'))
    expect(tx.map((t) => t.id.split(':').pop()).sort()).toEqual(['devolucao', 'multa-paga', 'multa-recebida'])
    expect(tx.find((t) => t.id.endsWith('multa-paga'))).toMatchObject({ member_id: A, amount: -20 })
    const recebido = tx.filter((t) => t.member_id === B).reduce((s, t) => s + t.amount, 0)
    expect(recebido).toBe(40) // 2 x 20
    // saldo final de B na tarefa: reservou 20 e voltou 40 = +20; A: -20
    const todos = transacoes(l0, depois, tz).filter((t) => t.id.includes('banheiro'))
    expect(todos.filter((t) => t.member_id === B).reduce((s, t) => s + t.amount, 0)).toBe(20)
    expect(todos.filter((t) => t.member_id === A).reduce((s, t) => s + t.amount, 0)).toBe(-20)
  })
  it('um prazo só vence depois do último milissegundo do dia', () => {
    const occ = ocorrencias(l0, tz).find((o) => o.id === 'banheiro_0')!
    expect(situacao(l0, occ, occ.prazo)).toBe('pendente')
    expect(situacao(l0, occ, occ.prazo + 1)).toBe('vencida')
  })
  it('liquidação idempotente: mesmas transações, mesmos ids, em qualquer ordem e a qualquer hora depois', () => {
    let l = marcarFeita(l0, 'banheiro_0', A, sem(2), tz)
    for (let i = 0; i < 7; i++) l = marcarFeita(l, 'lavar_' + i, B, at(2026, 12, 21 + i, 20), tz)
    const t1 = transacoes(l, at(2026, 12, 30), tz), t2 = transacoes(l, at(2027, 3, 1), tz)
    expect(t1).toEqual(t2)
    const ids = t1.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(t1.every((t) => t.id.startsWith('leilao:2026-W52:'))).toBe(true)
  })
  it('valor 0 não gera transação', () => {
    const l = fechar(novoLeilao(W52, [T('x')], 0, tz), { [A]: { x: 0 }, [B]: { x: 0 } }, [A, B], { [A]: 0, [B]: 5 }, 1, 'todos')
    expect(transacoes(l, at(2027, 1, 5), tz)).toEqual([])
  })
  it('saldo negativo só aqui: a garantia pode deixar o saldo no vermelho', () => {
    const saldo = transacoes(l0, sem(-3), tz).filter((t) => t.member_id === A).reduce((s, t) => s + t.amount, 0)
    expect(saldo).toBeLessThan(0)
  })
  it('garantia: reservado e a receber só das ocorrências ainda abertas', () => {
    expect(garantia(l0, A, sem(-1), tz)).toEqual({ reservado: 40, aReceber: 20 })
    expect(garantia(l0, B, sem(-1), tz)).toEqual({ reservado: 20, aReceber: 40 })
    const l1 = marcarFeita(l0, 'banheiro_0', A, sem(2), tz)
    expect(garantia(l1, A, sem(2), tz).aReceber).toBe(0)
    expect(garantia(l1, B, at(2026, 12, 29), tz).reservado).toBe(0)
  })
  it('carga feita (desempate da semana seguinte)', () => {
    let l = marcarFeita(l0, 'banheiro_0', A, sem(2), tz)
    l = marcarFeita(l, 'lavar_0', B, sem(0), tz); l = marcarFeita(l, 'lavar_1', B, sem(1), tz)
    expect(cargaFeita(l)).toEqual({ [A]: PESO.pesado, [B]: 2 * PESO.leve })
    expect(cargaFeita(null)).toEqual({})
  })
})

describe('termômetro de carga', () => {
  const mk = (res: Record<string, [number, number]>, tarefas: Tarefa[]) =>
    fechar(novoLeilao(W52, tarefas, 0, tz), { [A]: Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v[0]])), [B]: Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v[1]])) }, [A, B], {}, 1, 'todos')
  it('pondera por esforço e número de ocorrências, não pela contagem de tarefas', () => {
    // A leva 3 tarefas leves semanais (3), B leva 1 pesada semanal (3): 50/50 apesar de 3 x 1 tarefas
    const l = mk({ l1: [1, 9], l2: [1, 9], l3: [1, 9], p: [9, 1] }, [T('l1', { esforco: 'leve' }), T('l2', { esforco: 'leve' }), T('l3', { esforco: 'leve' }), T('p', { esforco: 'pesado' })])
    const t = termometro(l, [A, B], tz)
    expect(t.carga).toEqual({ [A]: 3, [B]: 3 }); expect(t.total).toBe(6); expect(t.pct[A]).toBe(0.5); expect(t.alerta).toBeNull()
  })
  it('ocorrências contam: tarefa diária pesa 7 vezes', () => {
    const l = mk({ d: [1, 9], s: [9, 1] }, [T('d', { freq: 'diaria', esforco: 'leve' }), T('s', { esforco: 'leve' })])
    const t = termometro(l, [A, B], tz)
    expect(t.carga[A]).toBe(7); expect(t.carga[B]).toBe(1)
  })
  it('alerta passa de 65% (exatamente 65% não alerta)', () => {
    const ts = (a: number) => [T('a', { freq: 'vezes', vezes: 6, esforco: 'medio' }) /* 12 */, T('b', { esforco: 'leve' }) /* 1 */, T('c', { freq: 'vezes', vezes: a, esforco: 'leve' }), T('d', { esforco: 'leve' })]
    const limite = mk({ a: [1, 9], b: [1, 9], c: [9, 1], d: [9, 1] }, ts(6)) // A 13, B 7: 65%
    const t = termometro(limite, [A, B], tz)
    expect(t.pct[A]).toBeCloseTo(0.65); expect(t.alerta).toBeNull()
    const passou = mk({ a: [1, 9], b: [1, 9], c: [9, 1], d: [9, 1] }, ts(5)) // A 13, B 6: 68%
    expect(termometro(passou, [A, B], tz).alerta).toBe(A)
  })
  it('semana sem resultado: tudo zero, sem alerta', () => {
    const t = termometro(novoLeilao(W52, [T('a')], 0, tz), [A, B], tz)
    expect(t.total).toBe(0); expect(t.alerta).toBeNull(); expect(t.pct[A]).toBe(0)
  })
})

describe('o que a casa descobriu', () => {
  const sem = (n: number, lances: Record<string, [number, number]>, tarefas: Tarefa[]): Leilao => {
    const al = alvoDe(at(2026, 12, 21 + 7 * n), tz)
    return fechar(novoLeilao(al, tarefas, 0, tz), { [A]: Object.fromEntries(Object.entries(lances).map(([k, v]) => [k, v[0]])), [B]: Object.fromEntries(Object.entries(lances).map(([k, v]) => [k, v[1]])) }, [A, B], {}, 1, 'todos')
  }
  const ts = [T('banheiro'), T('louca'), T('lixo')]
  it('só aparece depois de 3 leilões fechados', () => {
    const d = descobertas([sem(0, { banheiro: [50, 5], louca: [5, 30], lixo: [20, 20] }, ts), sem(1, { banheiro: [40, 5], louca: [5, 30], lixo: [20, 20] }, ts)], [A, B])
    expect(d.pronto).toBe(false); expect(d.faltam).toBe(1); expect(d.semanas).toBe(2)
  })
  it('leilão cancelado não conta', () => {
    const canc = fechar(novoLeilao(W52, ts, 0, tz), {}, [A, B], {}, 1, 'prazo')
    expect(descobertas([canc, canc, canc], [A, B]).semanas).toBe(0)
  })
  it('médias, o que cada um mais odeia, complementares e ninguém quer', () => {
    const ls = [
      sem(0, { banheiro: [50, 5], louca: [5, 30], lixo: [40, 45] }, ts),
      sem(1, { banheiro: [40, 5], louca: [5, 30], lixo: [40, 45] }, ts),
      sem(2, { banheiro: [60, 8], louca: [5, 24], lixo: [40, 45] }, ts),
    ]
    const d = descobertas(ls, [A, B])
    expect(d.pronto).toBe(true); expect(d.semanas).toBe(3)
    expect(d.odeia[A][0]).toMatchObject({ tarefaId: 'banheiro' }); expect(d.odeia[A][0].media[A]).toBe(50)
    expect(d.odeia[B][0].tarefaId).toBe('lixo')
    expect(d.complementares[0]).toMatchObject({ tarefaId: 'banheiro', quemFaz: B, quemEvita: A })
    expect(d.ninguemQuer.map((x) => x.tarefaId)).toEqual(['lixo'])
  })
})

describe('chaves de semana coerentes com o relógio', () => {
  it('weekKey do início do alvo bate com a chave do estado', () => {
    expect(weekKey(W52.inicio, tz)).toBe(W52.key)
  })
})
