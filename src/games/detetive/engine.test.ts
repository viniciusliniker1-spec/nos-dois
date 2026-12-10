import { describe, expect, it } from 'vitest'
import { zonedToMs } from '../../lib/clock'
import {
  aceitar, armar, discordar, fase, julgar, linhaDeStatus, novoDia, palpitar, papeisDoDia, pedirPista, pontosDoAcerto,
  prazosDoDia, rejulgar, resolver, revelado, temporada,
} from './engine'
import type { DiaState } from './engine'
import { JANELA_CONTESTAR_MS } from './config'

const TZ = 'America/Sao_Paulo'
const A = 'ana', B = 'beto'
const DIA = '2026-12-10'
const h = (hh: number, mm = 0, d = 10, m = 12) => zonedToMs(2026, m, d, hh, mm, TZ)
const ids = { antesId: 'f1', depoisId: 'f2' }
/** Dia com A culpada e B detetive, armado às 18h. */
const armado = (): DiaState => armar(novoDia(DIA, A, B), h(18), ids, TZ)

describe('quem é o Culpado', () => {
  const criado = h(9, 0, 1)            // 1º de dezembro
  it('alterna todo dia: dia 0 é o primeiro membro', () => {
    expect(papeisDoDia(criado, h(10, 0, 1), [A, B], TZ)).toEqual({ culpado: A, detetive: B })
    expect(papeisDoDia(criado, h(10, 0, 2), [A, B], TZ)).toEqual({ culpado: B, detetive: A })
    expect(papeisDoDia(criado, h(10, 0, 3), [A, B], TZ)).toEqual({ culpado: A, detetive: B })
    expect(papeisDoDia(criado, h(10, 0, 10), [A, B], TZ)?.culpado).toBe(B) // 9 dias depois: ímpar
  })
  it('conta dias de calendário no fuso, não blocos de 24 h', () => {
    // criado às 23h30 do dia 1: 00h10 do dia 2 já é outro dia
    expect(papeisDoDia(h(23, 30, 1), h(0, 10, 2), [A, B], TZ)?.culpado).toBe(B)
    // 23h59 do dia 1 ainda é o dia 0
    expect(papeisDoDia(h(8, 0, 1), h(23, 59, 1), [A, B], TZ)?.culpado).toBe(A)
  })
  it('vira de mês e de ano sem quebrar a alternância', () => {
    const c = zonedToMs(2026, 12, 30, 10, 0, TZ)
    expect(papeisDoDia(c, zonedToMs(2026, 12, 31, 10, 0, TZ), [A, B], TZ)?.culpado).toBe(B)
    expect(papeisDoDia(c, zonedToMs(2027, 1, 1, 10, 0, TZ), [A, B], TZ)?.culpado).toBe(A)
  })
  it('relógio antes da criação não quebra (paridade positiva)', () => {
    expect(papeisDoDia(criado, h(10, 0, 30, 11), [A, B], TZ)).not.toBeNull()
  })
  it('sem os dois membros não há papéis', () => { expect(papeisDoDia(criado, h(10), [A], TZ)).toBeNull() })
})

describe('horários', () => {
  it('prazos de 20h, 22h e fim do dia no fuso do casal', () => {
    const p = prazosDoDia(DIA, TZ)
    expect(p.armarAte).toBe(h(20)); expect(p.palpiteAte).toBe(h(22)); expect(p.fimDoDia).toBe(h(0, 0, 11))
  })
  it('outro fuso muda o instante, não a hora de parede', () => {
    expect(prazosDoDia(DIA, 'America/Manaus').armarAte).toBe(zonedToMs(2026, 12, 10, 20, 0, 'America/Manaus'))
  })
  it('fase "arme" até 19h59 e armar vale', () => {
    const d = novoDia(DIA, A, B)
    expect(fase(d, h(7), TZ)).toBe('arme')
    expect(fase(d, h(19, 59), TZ)).toBe('arme')
    expect(armar(d, h(19, 59), ids, TZ).armado).toBeTruthy()
  })
  it('às 20h em ponto não dá mais para armar: dia de folga', () => {
    const d = novoDia(DIA, A, B)
    expect(armar(d, h(20), ids, TZ)).toBe(d)
    expect(fase(d, h(20), TZ)).toBe('folga')
    expect(resolver(d, h(20), TZ)).toEqual({ tipo: 'folga', pontos: {}, pistas: 0 })
  })
  it('armar duas vezes não muda nada', () => {
    const d = armado(); expect(armar(d, h(19), ids, TZ)).toBe(d)
  })
  it('armado: caça até 21h59; às 22h em ponto não dá mais para palpitar', () => {
    const d = armado()
    expect(fase(d, h(21, 59), TZ)).toBe('caca')
    expect(palpitar(d, h(21, 59), TZ).palpitou).toBeTruthy()
    expect(palpitar(d, h(22), TZ)).toBe(d)
    expect(pedirPista(d, h(22), TZ)).toBe(d)
  })
  it('revelação: no palpite ou às 22h, o que vier primeiro', () => {
    const d = armado()
    expect(revelado(d, h(21), TZ)).toBe(false)
    expect(revelado(palpitar(d, h(21), TZ), h(21), TZ)).toBe(true)
    expect(revelado(d, h(22), TZ)).toBe(true)
    expect(revelado(novoDia(DIA, A, B), h(23), TZ)).toBe(false) // sem mistério não há o que revelar
  })
})

describe('pistas', () => {
  it('pedidas na ordem, no máximo 3, só durante a caça', () => {
    let d = armado()
    expect(d.pistas).toBe(0)
    for (let i = 1; i <= 3; i++) { d = pedirPista(d, h(19, i), TZ); expect(d.pistas).toBe(i) }
    expect(pedirPista(d, h(20), TZ)).toBe(d)
  })
  it('sem mistério armado não há pista', () => {
    const d = novoDia(DIA, A, B); expect(pedirPista(d, h(10), TZ)).toBe(d)
  })
  it('depois do palpite não dá mais para pedir pista', () => {
    const d = palpitar(pedirPista(armado(), h(19), TZ), h(20), TZ)
    expect(pedirPista(d, h(20, 5), TZ)).toBe(d)
    expect(d.palpitou?.pistas).toBe(1)
  })
})

describe('pontuação', () => {
  it('acertou sem pista 3, com 1 pista 2, com 2 ou 3 pistas 1', () => {
    expect([0, 1, 2, 3].map(pontosDoAcerto)).toEqual([3, 2, 1, 1])
  })
  const jogo = (pistas: number, acertou: boolean) => {
    let d = armado()
    for (let i = 0; i < pistas; i++) d = pedirPista(d, h(19, i), TZ)
    d = palpitar(d, h(20, 30), TZ)
    return julgar(d, acertou, h(20, 40), TZ)
  }
  for (const [pistas, pts] of [[0, 3], [1, 2], [2, 1], [3, 1]] as const) {
    it(`acertou com ${pistas} pista(s): Detetive leva ${pts}`, () => {
      const r = resolver(jogo(pistas, true), h(20, 41), TZ)!
      expect(r).toEqual({ tipo: 'acertou', pontos: { [B]: pts }, pistas })
    })
  }
  it('errou: o Culpado leva 2, mesmo com pistas', () => {
    let d = jogo(2, false)
    d = aceitar(d, h(20, 45), TZ)
    expect(resolver(d, h(20, 46), TZ)).toEqual({ tipo: 'errou', pontos: { [A]: 2 }, pistas: 2 })
  })
  it('sem palpite às 22h: o Culpado leva 2', () => {
    const d = pedirPista(armado(), h(19), TZ)
    expect(resolver(d, h(21, 59), TZ)).toBeNull()
    expect(resolver(d, h(22), TZ)).toEqual({ tipo: 'sem-palpite', pontos: { [A]: 2 }, pistas: 1 })
  })
  it('Culpado não armou até as 20h: ninguém pontua (folga)', () => {
    const r = resolver(novoDia(DIA, A, B), h(23), TZ)!
    expect(r.tipo).toBe('folga'); expect(Object.keys(r.pontos)).toHaveLength(0)
  })
})

describe('julgamento', () => {
  const base = () => palpitar(armado(), h(20, 30), TZ)
  it('só o Culpado julga e só depois do palpite', () => {
    const sem = armado()
    expect(julgar(sem, true, h(20), TZ)).toBe(sem)
    expect(fase(base(), h(20, 31), TZ)).toBe('julgar')
    expect(fase(julgar(base(), false, h(20, 40), TZ), h(20, 41), TZ)).toBe('contestar')
  })
  it('"Acertou" encerra na hora e não dá para contestar', () => {
    const d = julgar(base(), true, h(20, 40), TZ)
    expect(fase(d, h(20, 41), TZ)).toBe('fim')
    expect(discordar(d, h(20, 42), TZ)).toBe(d)
    expect(julgar(d, false, h(20, 42), TZ)).toBe(d) // não dá para julgar de novo
  })
  it('"Não acertou" + Concordo encerra na hora', () => {
    const d = aceitar(julgar(base(), false, h(20, 40), TZ), h(20, 41), TZ)
    expect(resolver(d, h(20, 41), TZ)?.tipo).toBe('errou')
  })
  it('"Não acertou" sem resposta fica aberto durante a janela e depois vale', () => {
    const d = julgar(base(), false, h(20, 40), TZ)
    expect(resolver(d, h(20, 40) + JANELA_CONTESTAR_MS - 1, TZ)).toBeNull()
    expect(resolver(d, h(20, 40) + JANELA_CONTESTAR_MS, TZ)?.tipo).toBe('errou')
  })
  it('Discordo leva à revisão; a segunda decisão é final (revisão para "acertou")', () => {
    let d = julgar(base(), false, h(20, 40), TZ)
    d = discordar(d, h(20, 41), TZ)
    expect(fase(d, h(20, 42), TZ)).toBe('revisar')
    expect(resolver(d, h(20, 40) + JANELA_CONTESTAR_MS + 1, TZ)).toBeNull() // aberto até o Culpado decidir
    d = rejulgar(d, true, h(20, 50), TZ)
    expect(resolver(d, h(20, 51), TZ)).toEqual({ tipo: 'acertou', pontos: { [B]: 3 }, pistas: 0 })
  })
  it('Discordo e o Culpado mantém o "não": errou, Culpado leva 2', () => {
    let d = discordar(julgar(base(), false, h(20, 40), TZ), h(20, 41), TZ)
    d = rejulgar(d, false, h(20, 50), TZ)
    expect(resolver(d, h(20, 51), TZ)).toEqual({ tipo: 'errou', pontos: { [A]: 2 }, pistas: 0 })
  })
  it('Discordo só uma vez e rejulgar só uma vez', () => {
    let d = discordar(julgar(base(), false, h(20, 40), TZ), h(20, 41), TZ)
    expect(discordar(d, h(20, 42), TZ)).toBe(d)
    d = rejulgar(d, false, h(20, 50), TZ)
    expect(rejulgar(d, true, h(20, 51), TZ)).toBe(d)
    expect(aceitar(d, h(20, 52), TZ)).toBe(d)
  })
  it('depois de concordar não dá mais para discordar', () => {
    const d = aceitar(julgar(base(), false, h(20, 40), TZ), h(20, 41), TZ)
    expect(discordar(d, h(20, 42), TZ)).toBe(d)
  })
  it('depois da janela o Detetive não discorda mais', () => {
    const d = julgar(base(), false, h(20, 40), TZ)
    expect(discordar(d, h(20, 40) + JANELA_CONTESTAR_MS + 1, TZ)).toBe(d)
  })
})

describe('temporada mensal', () => {
  const fim = (dia: string, culpado: string, detetive: string, acertou: boolean, pistas = 0): DiaState => ({
    ...novoDia(dia, culpado, detetive), armado: { at: 1, ...ids }, pistas, palpitou: { at: 2, pistas }, veredito: { acertou, at: 3 },
  })
  const docs: DiaState[] = [
    fim('2026-12-01', A, B, true),          // B +3
    fim('2026-12-02', B, A, true, 1),       // A +2
    fim('2026-12-03', A, B, false),         // A +2
    { ...novoDia('2026-12-04', B, A), armado: { at: 1, ...ids }, pistas: 0 }, // sem palpite: B +2
    novoDia('2026-12-05', A, B),            // folga
    fim('2026-11-30', A, B, true),          // outro mês: não conta
  ]
  const agora = h(10, 0, 20)
  it('soma só o mês pedido, ignora folga e dias abertos', () => {
    const p = temporada(docs, '2026-12', [A, B], agora, TZ)
    expect(p.pontos).toEqual({ [A]: 4, [B]: 5 })
    expect(p.dias).toBe(4); expect(p.acertos).toBe(2)
    expect(p.lider).toBe(B); expect(p.perdedor).toBe(A); expect(p.empate).toBe(false)
  })
  it('dia ainda sem desfecho não conta', () => {
    const aberto = [...docs, { ...novoDia('2026-12-06', A, B), armado: { at: 1, ...ids }, pistas: 0 }]
    expect(temporada(aberto, '2026-12', [A, B], h(12, 0, 6), TZ).dias).toBe(4)
  })
  it('empate: ninguém perde sozinho', () => {
    const p = temporada([fim('2026-12-01', A, B, true), fim('2026-12-02', B, A, true)], '2026-12', [A, B], agora, TZ)
    expect(p.empate).toBe(true); expect(p.perdedor).toBeNull(); expect(p.lider).toBeNull()
  })
  it('mês vazio é empate em zero', () => {
    const p = temporada([], '2026-12', [A, B], agora, TZ)
    expect(p.empate).toBe(true); expect(p.pontos).toEqual({ [A]: 0, [B]: 0 })
  })
  it('banner só no último dia do mês (inclui fevereiro bissexto)', () => {
    expect(temporada([], '2026-12', [A, B], h(10, 0, 30), TZ).ultimoDia).toBe(false)
    expect(temporada([], '2026-12', [A, B], h(10, 0, 31), TZ).ultimoDia).toBe(true)
    expect(temporada([], '2028-02', [A, B], zonedToMs(2028, 2, 29, 10, 0, TZ), TZ).ultimoDia).toBe(true)
    expect(temporada([], '2027-02', [A, B], zonedToMs(2027, 2, 28, 10, 0, TZ), TZ).ultimoDia).toBe(true)
  })
  it('o dia 1 de janeiro é de outra temporada', () => {
    const jan = [fim('2027-01-01', A, B, true)]
    expect(temporada(jan, '2026-12', [A, B], zonedToMs(2027, 1, 2, 10, 0, TZ), TZ).dias).toBe(0)
  })
})

describe('linha de status do Início', () => {
  const nome = 'Beto'
  it('de manhã diz o papel do dia', () => {
    const d = novoDia(DIA, A, B)
    expect(linhaDeStatus(d, A, nome, h(8), TZ)).toEqual({ text: 'Hoje você é o Culpado. Arme o mistério até as 20h', action: true })
    expect(linhaDeStatus(d, B, 'Ana', h(8), TZ)).toEqual({ text: 'Hoje você é o Detetive. Ana está preparando algo' })
  })
  it('armado: o Detetive é chamado, o Culpado espera', () => {
    const d = armado()
    expect(linhaDeStatus(d, B, 'Ana', h(19), TZ).action).toBe(true)
    expect(linhaDeStatus(d, B, 'Ana', h(19), TZ).text).toMatch(/algo diferente/)
    expect(linhaDeStatus(d, A, nome, h(19), TZ).action).toBeFalsy()
  })
  it('palpite enviado chama o Culpado para julgar', () => {
    const d = palpitar(armado(), h(20, 30), TZ)
    expect(linhaDeStatus(d, A, nome, h(20, 31), TZ)).toEqual({ text: 'Beto deu o palpite. Diga se acertou', action: true })
  })
  it('folga, contestação, revisão e pontos', () => {
    expect(linhaDeStatus(novoDia(DIA, A, B), A, nome, h(21), TZ).text).toMatch(/folga/)
    const j = julgar(palpitar(armado(), h(20, 30), TZ), false, h(20, 40), TZ)
    expect(linhaDeStatus(j, B, 'Ana', h(20, 41), TZ).action).toBe(true)
    const r = discordar(j, h(20, 42), TZ)
    expect(linhaDeStatus(r, A, nome, h(20, 43), TZ).action).toBe(true)
    const ok = julgar(palpitar(armado(), h(20, 30), TZ), true, h(20, 40), TZ)
    expect(linhaDeStatus(ok, B, 'Ana', h(21), TZ).text).toBe('Você achou e ganhou 3 pontos')
    const um = julgar(palpitar(pedirPista(pedirPista(armado(), h(19), TZ), h(19, 5), TZ), h(20, 30), TZ), true, h(20, 40), TZ)
    expect(linhaDeStatus(um, A, 'Beto', h(21), TZ).text).toBe('Beto achou e ganhou 1 ponto')
    const sem = armado()
    expect(linhaDeStatus(sem, A, nome, h(23), TZ).text).toBe('Beto não deu palpite. Você ganhou 2 pontos')
  })
})
