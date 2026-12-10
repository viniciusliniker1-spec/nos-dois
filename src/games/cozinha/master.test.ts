import { describe, expect, it } from 'vitest'
import { INGREDIENTES } from './catalogo'
import { RECEITAS, RECEITA_POR_ID } from './receitas'
import { DESAFIOS } from './regras'
import { novoMaster, reduzirMaster, resultadoMaster, sortearMaster, restanteLadoMs } from './master'
import type { Master } from './master'
import { etapasSemMarca, montarReceita, sugerirPerigo, validarRascunho, VAZIA, idLivre } from './vovo'
import { candidatas, faltandoDe, sortearReceita } from './engine'

function mulberry(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const A = 'ana', B = 'beto'
const T0 = Date.parse('2026-12-10T19:00:00-03:00')
const TUDO = INGREDIENTES.map((i) => i.id)
const mk = (): Master => novoMaster({ id: 'm1', players: [A, B], names: { [A]: 'Ana', [B]: 'Beto' }, receitas: [RECEITA_POR_ID['crepioca'], RECEITA_POR_ID['arroz-branco']], desafios: ['narrador', 'elogia'], geladeira: TUDO })

describe('MasterChef de Casal', () => {
  it('sorteia duas receitas fáceis diferentes e dois desafios diferentes e seguros', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const x = sortearMaster(RECEITAS, TUDO, mulberry(seed))!
      expect(x.receitas[0].nivel).toBe('facil'); expect(x.receitas[1].nivel).toBe('facil')
      expect(x.receitas[0].id).not.toBe(x.receitas[1].id)
      expect(x.desafios[0]).not.toBe(x.desafios[1])
      for (const d of x.desafios) expect(DESAFIOS.some((e) => e.id === d)).toBe(true)
    }
  })
  it('só sorteia com ingredientes na geladeira (até 2 faltando) e devolve null se não der', () => {
    expect(sortearMaster(RECEITAS, [], mulberry(1))).toBeNull()
    const f = ['ovo', 'goma-tapioca', 'queijo-minas', 'sal', 'arroz', 'alho', 'oleo']
    const x = sortearMaster(RECEITAS, f, mulberry(2))!
    for (const r of x.receitas) expect(faltandoDe(r, f).length).toBeLessThanOrEqual(2)
  })
  it('os dois ficam prontos, cozinham cada um no seu ritmo e vão às notas quando ambos terminam', () => {
    let m = mk()
    expect(m.lados[A].receita.id).toBe('crepioca')
    expect(m.lados[B].receita.id).toBe('arroz-branco')
    m = reduzirMaster(m, { type: 'pronto', by: A }, T0)
    expect(m.fase).toBe('preparo')
    expect(reduzirMaster(m, { type: 'avancar', by: A }, T0)).toBe(m)
    m = reduzirMaster(m, { type: 'pronto', by: B }, T0)
    expect(m.fase).toBe('cozinhando')
    expect(m.lados[A].inicio).toBe(T0)
    for (let i = 0; i < m.lados[A].receita.etapas.length; i++) m = reduzirMaster(m, { type: 'avancar', by: A }, T0 + 1000 * i)
    expect(m.lados[A].pronto).toBe(true)
    expect(m.fase).toBe('cozinhando')
    expect(reduzirMaster(m, { type: 'avancar', by: A }, T0)).toBe(m)
    for (let i = 0; i < m.lados[B].receita.etapas.length; i++) m = reduzirMaster(m, { type: 'avancar', by: B }, T0)
    expect(m.fase).toBe('notas')
  })
  it('timer do lado usa o tempo da etapa mais a folga', () => {
    let m = reduzirMaster(reduzirMaster(mk(), { type: 'pronto', by: A }, T0), { type: 'pronto', by: B }, T0)
    expect(restanteLadoMs(m.lados[A], T0)).toBe((m.lados[A].receita.etapas[0].min * 60 + 60) * 1000)
    m = reduzirMaster(m, { type: 'avancar', by: A }, T0 + 5000)
    expect(m.lados[A].etapa).toBe(1)
    expect(restanteLadoMs(m.lados[A], T0 + 5000)).toBe((m.lados[A].receita.etapas[1].min * 60 + 60) * 1000)
  })
  const emNotas = (): Master => {
    let m = reduzirMaster(reduzirMaster(mk(), { type: 'pronto', by: A }, T0), { type: 'pronto', by: B }, T0)
    for (const p of [A, B]) for (let i = 0; i < 12; i++) m = reduzirMaster(m, { type: 'avancar', by: p }, T0)
    return m
  }
  it('cada um dá nota ao prato do outro; maior nota leva +10 e os dois +5', () => {
    let m = emNotas()
    expect(m.fase).toBe('notas')
    expect(reduzirMaster(m, { type: 'nota', by: A, notas: { sabor: 9, aparencia: 3, capricho: 3 } }, T0)).toBe(m)
    m = reduzirMaster(m, { type: 'nota', by: A, notas: { sabor: 5, aparencia: 4, capricho: 5 } }, T0)   // Ana deu 14 ao prato do Beto
    m = reduzirMaster(m, { type: 'nota', by: B, notas: { sabor: 3, aparencia: 3, capricho: 4 } }, T0)   // Beto deu 10 ao prato da Ana
    expect(m.fase).toBe('fim')
    expect(m.resultado!.totais).toEqual({ [A]: 10, [B]: 14 })
    expect(m.resultado!.vencedor).toBe(B)
    expect(m.resultado!.carinhos).toEqual({ [A]: 5, [B]: 15 })
  })
  it('empate não tem vencedor e cada um leva só o +5', () => {
    const r = resultadoMaster([A, B], { [A]: { sabor: 4, aparencia: 4, capricho: 4 }, [B]: { sabor: 4, aparencia: 4, capricho: 4 } })
    expect(r.vencedor).toBeNull()
    expect(r.carinhos).toEqual({ [A]: 5, [B]: 5 })
  })
  it('foto do prato de cada um e encerrar', () => {
    let m = emNotas()
    m = reduzirMaster(m, { type: 'foto', by: A, id: 'f1' }, T0)
    expect(m.lados[A].fotoId).toBe('f1')
    expect(m.lados[B].fotoId).toBeNull()
    expect(reduzirMaster(m, { type: 'encerrar', by: A }, T0).fase).toBe('ocioso')
  })
})

describe('Receita da Vovó', () => {
  const ok = {
    ...VAZIA, nome: 'Bolo de laranja da vovó Lourdes', autoria: 'Vovó Lourdes', nivel: 'medio' as const, rendimento: '10 fatias',
    ingredientes: [{ id: 'laranja', qtd: '2' }, { id: 'ovo', qtd: '3' }, { id: 'x:erva-doce', qtd: '1 colher', nome: 'Erva-doce' }],
    etapas: [{ texto: 'Bata tudo no liquidificador.', min: 5 }, { texto: 'Asse por 40 minutos em forno médio.', min: 40, perigo: 'forno' as const }, { texto: 'Espere esfriar e sirva.', min: 20 }],
  }
  it('valida nome, ingredientes e etapas', () => {
    expect(validarRascunho(ok)).toEqual([])
    expect(validarRascunho(VAZIA).length).toBeGreaterThanOrEqual(3)
    expect(validarRascunho({ ...ok, etapas: ok.etapas.slice(0, 2) })).toContain('Escreva pelo menos 3 etapas.')
    expect(validarRascunho({ ...ok, etapas: [...ok.etapas, { texto: '', min: 1 }] }).join()).toContain('em branco')
  })
  it('sugere perigo pelo texto e avisa de etapas sem marca', () => {
    expect(sugerirPerigo('Asse no forno por 40 minutos')).toBe('forno')
    expect(sugerirPerigo('Pique a cebola bem fininha')).toBe('faca')
    expect(sugerirPerigo('Frite até dourar')).toBe('oleo')
    expect(sugerirPerigo('Misture com a colher')).toBeUndefined()
    expect(etapasSemMarca(ok)).toEqual([0].filter(() => false))
    expect(etapasSemMarca({ ...ok, etapas: [{ texto: 'Pique a cebola', min: 3 }, ...ok.etapas] })).toEqual([0])
  })
  it('monta a receita da família e ela entra no sorteio (filtro "da família")', () => {
    const r = montarReceita(ok, 'vovo-1')
    expect(r.familia).toBe(true)
    expect(r.minutos).toBe(65)
    expect(r.ingredientes.find((i) => i.id === 'x:erva-doce')?.nome).toBe('Erva-doce')
    const todas = [...RECEITAS, r]
    expect(candidatas(todas, TUDO, { nivel: 'familia' }).map((c) => c.receita.id)).toEqual(['vovo-1'])
    expect(sortearReceita(todas, TUDO, mulberry(1), { nivel: 'familia' })!.receita.id).toBe('vovo-1')
    // item livre nunca vira "faltando"
    expect(faltandoDe(r, ['laranja', 'ovo'])).toEqual([])
    expect(faltandoDe(r, ['laranja'])).toEqual(['ovo'])
    expect(idLivre('Erva-doce')).toBe('x:erva-doce')
  })
})
