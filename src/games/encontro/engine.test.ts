import { describe, expect, it } from 'vitest'
import { zonedToMs } from '../../lib/clock'
import { sortearMaos } from './baralho'
import {
  abrirEnvelope, apurar, concluir, criarEncontro, envelopeAtual, escolhaValida, gerar, lancamentos, marcarFeito, momento, palpiteValido, quando, remarcar, resolverVetos,
  roteiroEscolhido,
} from './engine'
import type { Encontro } from './engine'

const TZ = 'America/Sao_Paulo'
const agora = zonedToMs(2026, 12, 10, 12, 0, TZ)
const inicio = zonedToMs(2026, 12, 12, 15, 0, TZ)
const A = 'a-ana', B = 'b-bia'

function novo(): Encontro {
  const s = sortearMaos(77, 15 * 60, 180)
  return criarEncontro({ id: 'e1', now: agora, criadoPor: A, seed: 77, inicio, duracaoMin: 180, cidade: 'Recife', tz: TZ, membros: [B, A], maos: s.maos })
}
const escolhas = (e: Encontro) => ({ [A]: e.maos[A].slice(0, 2), [B]: e.maos[B].slice(1, 3) })

describe('engine do Encontro', () => {
  it('cria o encontro com 3 cartas para cada um e valida datas e duração', () => {
    const e = novo()
    expect(e.membros).toEqual([A, B]); expect(e.maos[A]).toHaveLength(3); expect(e.maos[B]).toHaveLength(3); expect(e.fase).toBe('cartas')
    expect(() => criarEncontro({ ...{} as any, id: 'x', now: agora, criadoPor: A, seed: 1, inicio: agora - 1, duracaoMin: 180, cidade: '', tz: TZ, membros: [A, B], maos: [e.maos[A], e.maos[B]] })).toThrow()
    expect(() => criarEncontro({ id: 'x', now: agora, criadoPor: A, seed: 1, inicio, duracaoMin: 90, cidade: '', tz: TZ, membros: [A, B], maos: [e.maos[A], e.maos[B]] })).toThrow()
  })
  it('só aceita escolher 2 das 3 cartas da própria mão', () => {
    const e = novo()
    expect(escolhaValida(e, A, e.maos[A].slice(0, 2))).toBe(true)
    expect(escolhaValida(e, A, [e.maos[A][0]])).toBe(false)
    expect(escolhaValida(e, A, [e.maos[A][0], e.maos[A][0]])).toBe(false)
    expect(escolhaValida(e, A, e.maos[B].slice(0, 2))).toBe(false)
    expect(() => gerar(e, { [A]: e.maos[A].slice(0, 2), [B]: e.maos[A].slice(0, 2) })).toThrow()
  })
  it('gera 3 roteiros, de forma idempotente', () => {
    const e = gerar(novo(), escolhas(novo()))
    expect(e.fase).toBe('roteiros'); expect(e.roteiros).toHaveLength(3)
    expect(gerar(e, escolhas(e))).toBe(e)
  })
  it('vetos diferentes deixam o terceiro roteiro; vetos iguais sorteiam entre os 2 restantes, sempre o mesmo', () => {
    const e = gerar(novo(), escolhas(novo()))
    const d = resolverVetos(e, { [A]: 0, [B]: 2 })
    expect(d.escolhido).toBe(1); expect(d.sorteado).toBe(false); expect(d.fase).toBe('pronto')
    for (const v of [0, 1, 2]) {
      const i = resolverVetos(e, { [A]: v, [B]: v })
      expect(i.sorteado).toBe(true); expect(i.escolhido).not.toBe(v)
      expect(resolverVetos(e, { [A]: v, [B]: v }).escolhido).toBe(i.escolhido)
    }
    expect(() => resolverVetos(e, { [A]: 5, [B]: 0 })).toThrow()
    expect(resolverVetos(d, { [A]: 1, [B]: 1 })).toBe(d)
  })
  it('remarcar só antes do encontro, e só para o futuro', () => {
    const e = novo()
    expect(remarcar(e, inicio + 86400000, agora).inicio).toBe(inicio + 86400000)
    expect(() => remarcar(e, agora - 5, agora)).toThrow()
    expect(remarcar(e, inicio + 1, inicio + 5)).toBe(e)
  })
  it('envelopes fechados antes da hora, abertos um por vez só com o Feito dos dois', () => {
    let e = resolverVetos(gerar(novo(), escolhas(novo())), { [A]: 0, [B]: 1 })
    expect(momento(e, inicio - 1)).toBe('espera'); expect(momento(e, inicio)).toBe('dia')
    expect(abrirEnvelope(e, 0, A, inicio - 1000)).toBe(e)
    expect(marcarFeito(e, 0, A, inicio + 1000)).toBe(e) // não abriu ainda
    const n = roteiroEscolhido(e)!.envelopes.length
    for (let i = 0; i < n; i++) {
      expect(envelopeAtual(e)).toBe(i)
      expect(abrirEnvelope(e, i + 1, A, inicio + 1)).toBe(e) // não pode pular
      e = abrirEnvelope(e, i, A, inicio + 1); e = abrirEnvelope(e, i, B, inicio + 1)
      e = marcarFeito(e, i, A, inicio + 2)
      expect(envelopeAtual(e)).toBe(i) // falta o outro
      expect(marcarFeito(e, i, A, inicio + 3)).toBe(e)
      e = marcarFeito(e, i, B, inicio + 4)
    }
    expect(e.fase).toBe('adivinha'); expect(envelopeAtual(e)).toBe(n)
  })
  it('adivinhação: +5 Carinhos por acerto, ids de lançamento fixos, empate sem vencedor', () => {
    const e0 = resolverVetos(gerar(novo(), escolhas(novo())), { [A]: 0, [B]: 1 })
    const esc = escolhas(e0)
    const bom = e0.maos[B].slice(1, 3), meio = [e0.maos[B][1], e0.maos[B][0]], ruim = [e0.maos[B][0], e0.maos[B][1]].filter((c) => !esc[B].includes(c))
    expect(palpiteValido(e0, A, bom)).toBe(true); expect(palpiteValido(e0, A, e0.maos[A].slice(0, 2))).toBe(false)
    const r = apurar(e0, esc, { [A]: bom, [B]: e0.maos[A].slice(0, 2) })
    expect(r.acertos).toEqual({ [A]: 2, [B]: 2 }); expect(r.carinhos[A]).toBe(10); expect(r.vencedor).toBeNull()
    const r2 = apurar(e0, esc, { [A]: meio, [B]: e0.maos[A].slice(1, 3) })
    expect(r2.acertos[A]).toBe(1); expect(r2.acertos[B]).toBe(1); expect(ruim.length).toBe(1)
    const r3 = apurar(e0, esc, { [A]: bom, [B]: [e0.maos[A][2], e0.maos[A][0]] })
    expect(r3.vencedor).toBe(A)
    const fim = concluir({ ...e0, fase: 'adivinha' }, esc, { [A]: bom, [B]: [e0.maos[A][2], e0.maos[A][0]] })
    expect(fim.fase).toBe('fim')
    const l = lancamentos(fim)
    expect(l.map((x) => x.id)).toEqual([`encontro:e1:palpite:${A}`, `encontro:e1:palpite:${B}`])
    expect(l.map((x) => x.amount)).toEqual([10, 5])
    expect(lancamentos(fim)).toEqual(l)
  })
  it('textos de contagem', () => {
    const e = novo()
    expect(quando(e, agora)).toBe('Encontro sábado às 15h: faltam 2 dias')
    expect(quando(e, zonedToMs(2026, 12, 11, 20, 0, TZ))).toBe('Encontro amanhã às 15h')
    expect(quando(e, zonedToMs(2026, 12, 12, 9, 0, TZ))).toBe('Encontro hoje às 15h: faltam 6 h 00 min')
  })
})
