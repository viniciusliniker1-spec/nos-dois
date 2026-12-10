import { describe, expect, it } from 'vitest'
import { CARTAS, CARTA_POR_ID } from './cartas'
import { INGREDIENTES } from './catalogo'
import {
  candidatas, CHANCE_CARTA, duracaoMs, etapaAtual, faltandoDe, FOLGA_S, lembrar, MAX_FALTANDO, novaSessao, reduzir, regraPedeTeclado,
  regraRestanteMs, restanteMs, silencioRestanteMs, somaNotas, sortearCarta, sortearChef, sortearReceita, sortearRegra, sortearRegraDupla, TROCAS_MAX,
} from './engine'
import type { Acao, Sessao } from './engine'
import { REGRA_POR_ID } from './regras'
import { RECEITAS, RECEITA_POR_ID } from './receitas'

function mulberry(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const A = 'ana', B = 'beto'
const T0 = Date.parse('2026-12-10T19:00:00-03:00')
const TUDO = INGREDIENTES.map((i) => i.id)
const mk = (receitaId = 'omelete-queijo-tomate', chef = A): Sessao =>
  novaSessao({ id: 'cz1', players: [A, B], names: { [A]: 'Ana', [B]: 'Beto' }, chef, receita: RECEITA_POR_ID[receitaId], faltando: [], now: T0 })
const go = (s: Sessao, a: Acao, now = T0, rng = mulberry(7)) => reduzir(s, a, now, rng)

describe('papéis', () => {
  it('o Chef é um dos dois e o Cozinheiro é o outro', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const chef = sortearChef([A, B], mulberry(seed))
      const s = mk('omelete-queijo-tomate', chef)
      expect([A, B]).toContain(s.chef)
      expect(s.cozinheiro).not.toBe(s.chef)
      expect(s.fase).toBe('preparo')
    }
    const vistos = new Set(Array.from({ length: 40 }, (_, i) => sortearChef([A, B], mulberry(i * 13 + 1))))
    expect(vistos.size).toBe(2)
  })
  it('só o Chef começa, e a primeira etapa sempre tem regra e contagem', () => {
    const s = mk()
    expect(go(s, { type: 'comecar', by: B })).toBe(s)
    const c = go(s, { type: 'comecar', by: A })
    expect(c.fase).toBe('cozinhando')
    expect(c.etapa).toBe(0)
    expect(c.regra).toBeTruthy()
    expect(c.inicio).toBe(T0)
    expect(c.carta).toBeNull()
  })
  it('só o Chef avança e manda emojis', () => {
    const c = go(mk(), { type: 'comecar', by: A })
    expect(go(c, { type: 'avancar', by: B })).toBe(c)
    expect(go(c, { type: 'emoji', by: B, emoji: '🍳' })).toBe(c)
    const e = go(c, { type: 'emoji', by: A, emoji: '🍳' })
    expect(e.emojis).toEqual(['🍳'])
    expect(go(e, { type: 'emoji_voltar', by: A }).emojis).toEqual([])
    const muitos = Array.from({ length: 20 }).reduce<Sessao>((acc, _, i) => go(acc, { type: 'emoji', by: A, emoji: i % 2 ? '🥚' : '🔥' }), c)
    expect(muitos.emojis.length).toBe(14)
    expect(go(muitos, { type: 'emoji_limpar', by: A }).emojis).toEqual([])
  })
})

describe('geladeira e sorteio', () => {
  it('faltando = obrigatórios do catálogo fora da geladeira; opcionais e itens livres não contam', () => {
    const r = RECEITA_POR_ID['omelete-queijo-tomate']
    expect(faltandoDe(r, TUDO)).toEqual([])
    expect(faltandoDe(r, []).sort()).toEqual(['manteiga', 'ovo', 'queijo-mussarela', 'sal', 'tomate'])
    expect(faltandoDe(r, TUDO.filter((x) => x !== 'oregano'))).toEqual([])
    const livre = { ...r, ingredientes: [...r.ingredientes, { id: 'x:jabuticaba', qtd: '1', nome: 'Jabuticaba' }] }
    expect(faltandoDe(livre, TUDO)).toEqual([])
  })
  it('só sorteia receitas a que faltem até 2 ingredientes e devolve a lista de compras', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = mulberry(seed)
      const fridge = TUDO.filter(() => rng() < 0.8)
      const c = sortearReceita(RECEITAS, fridge, rng)
      if (!c) continue
      expect(c.faltando.length).toBeLessThanOrEqual(MAX_FALTANDO)
      expect(c.faltando).toEqual(faltandoDe(c.receita, fridge))
      for (const id of c.faltando) expect(fridge.includes(id)).toBe(false)
    }
  })
  it('geladeira vazia ou quase vazia só deixa passar receitas de até 2 itens obrigatórios', () => {
    const vazia = candidatas(RECEITAS, [])
    expect(vazia.length).toBeLessThan(6)
    for (const c of vazia) expect(c.faltando.length).toBeLessThanOrEqual(MAX_FALTANDO)
    expect(candidatas(RECEITAS, ['sal', 'ovo']).every((c) => c.faltando.length <= 2)).toBe(true)
    expect(candidatas(RECEITAS, ['sal', 'ovo']).length).toBeLessThan(8)
  })
  it('geladeira completa dá todas; filtro de nível e exclusão funcionam', () => {
    expect(candidatas(RECEITAS, TUDO).length).toBe(RECEITAS.length)
    expect(candidatas(RECEITAS, TUDO, { nivel: 'ousado' }).every((c) => c.receita.nivel === 'ousado')).toBe(true)
    expect(candidatas(RECEITAS, TUDO, { excluir: ['arroz-branco'] }).some((c) => c.receita.id === 'arroz-branco')).toBe(false)
    expect(candidatas(RECEITAS, TUDO, { nivel: 'familia' }).length).toBe(0)
  })
  it('evita as receitas recentes enquanto houver alternativa, e cobre bem o catálogo', () => {
    const rec = RECEITAS.slice(0, 40).map((r) => r.id)
    for (let i = 0; i < 50; i++) expect(rec.includes(sortearReceita(RECEITAS, TUDO, mulberry(i + 1), { recentes: rec })!.receita.id)).toBe(false)
    const vistos = new Set<string>()
    for (let i = 0; i < 1500; i++) vistos.add(sortearReceita(RECEITAS, TUDO, mulberry(i + 99))!.receita.id)
    expect(vistos.size).toBe(RECEITAS.length)
  })
  it('receitas completas pesam mais que as que pedem compras', () => {
    const fridge = TUDO.filter((x) => x !== 'ovo')
    let completas = 0, total = 0
    for (let i = 0; i < 600; i++) { const c = sortearReceita(RECEITAS, fridge, mulberry(i + 5))!; total++; if (!c.faltando.length) completas++ }
    expect(completas / total).toBeGreaterThan(0.6)
  })
  it('trocar a receita só no preparo, só o Chef, e no máximo TROCAS_MAX vezes', () => {
    let s = mk()
    const nova = RECEITA_POR_ID['arroz-branco']
    expect(go(s, { type: 'trocar_receita', by: B, receita: nova, faltando: [] })).toBe(s)
    for (let i = 0; i < TROCAS_MAX; i++) s = go(s, { type: 'trocar_receita', by: A, receita: nova, faltando: ['sal'] })
    expect(s.receita?.id).toBe('arroz-branco')
    expect(s.rerolls).toBe(TROCAS_MAX)
    const parou = go(s, { type: 'trocar_receita', by: A, receita: RECEITA_POR_ID['crepioca'], faltando: [] })
    expect(parou.receita?.id).toBe('arroz-branco')
    expect(go(go(s, { type: 'comecar', by: A }), { type: 'trocar_receita', by: A, receita: nova, faltando: [] }).rerolls).toBe(TROCAS_MAX)
  })
})

describe('regras e segurança', () => {
  it('em etapa com perigo só saem regras leves (todas as receitas, muitos sorteios)', () => {
    for (const r of RECEITAS) for (const e of r.etapas) {
      if (!e.perigo) continue
      for (let seed = 1; seed <= 60; seed++) {
        const x = sortearRegra(e.perigo, [], mulberry(seed * 31))
        expect(REGRA_POR_ID[x.id].leve, `${r.id}/${e.perigo}/${x.id}`).toBe(true)
      }
    }
  })
  it('percorrendo todas as receitas (muitas sementes) nenhuma etapa perigosa recebe regra, carta ou escolha pesada', () => {
    let cartas = 0
    for (const r of RECEITAS) {
      for (let seed = 1; seed <= 25; seed++) {
        const rng = mulberry(seed * 977 + r.id.length)
        let s = novaSessao({ id: 'x', players: [A, B], names: {}, chef: A, receita: r, faltando: [], now: T0 })
        s = reduzir(s, { type: 'comecar', by: A }, T0, rng)
        for (let i = 0; i < r.etapas.length + 2 && s.fase === 'cozinhando'; i++) {
          const perigo = etapaAtual(s)!.perigo
          if (s.carta) {
            cartas++
            if (perigo) expect(CARTA_POR_ID[s.carta].leve, `${r.id}: carta ${s.carta}`).toBe(true)
            s = reduzir(s, { type: 'carta_ok', by: B }, T0, rng)
          }
          if (s.escolha) {
            if (perigo) for (const o of s.escolha.opcoes) expect(REGRA_POR_ID[o.id].leve).toBe(true)
            s = reduzir(s, { type: 'escolher', by: s.escolha.quem, regra: s.escolha.opcoes[0].id }, T0, rng)
          }
          if (perigo) for (const x of [s.regra, s.regra2]) if (x) expect(REGRA_POR_ID[x.id].leve, `${r.id}: etapa ${s.etapa} regra ${x.id}`).toBe(true)
          if (perigo && regraPedeTeclado(s)) throw new Error('teclado de emojis em etapa perigosa')
          s = reduzir(s, { type: 'avancar', by: s.chef }, T0 + 1000, rng)
        }
        expect(s.fase).toBe('foto')
      }
    }
    expect(cartas).toBeGreaterThan(100)
  })
  it('regra dupla sempre combina regras leves e compatíveis, sem teclado', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rng = mulberry(seed)
      const a = sortearRegra('faca', [], rng)
      const b = sortearRegraDupla(a, [], rng)
      expect(b.id).not.toBe(a.id)
      expect(REGRA_POR_ID[b.id].leve).toBe(true)
      expect(REGRA_POR_ID[b.id].teclado).toBeFalsy()
    }
  })
  it('regras com variante (sotaque, personagem) guardam a variante sorteada', () => {
    const x = Array.from({ length: 200 }, (_, i) => sortearRegra(undefined, [], mulberry(i + 1))).filter((r) => REGRA_POR_ID[r.id].variantes)
    expect(x.length).toBeGreaterThan(5)
    for (const r of x) expect(REGRA_POR_ID[r.id].variantes).toContain(r.v)
  })
  it('não repete regra na mesma partida enquanto há outras', () => {
    const usadas: string[] = []
    for (let i = 0; i < 20; i++) { const r = sortearRegra(undefined, usadas, mulberry(i + 3)); expect(usadas.includes(r.id)).toBe(false); usadas.push(r.id) }
  })
  it('parar a regra (segurança) limpa regras e teclado e vale para qualquer um', () => {
    let s = go(mk(), { type: 'comecar', by: A })
    s = { ...s, regra: { id: 'so-emojis' } }
    expect(regraPedeTeclado(s)).toBe(true)
    const p = go(s, { type: 'parar_regra', by: B })
    expect(p.regra).toBeNull()
    expect(p.regraParada).toBe(true)
    expect(regraPedeTeclado(p)).toBe(false)
  })
})

describe('cartas de evento', () => {
  it('troquem de papel: Chef e Cozinheiro trocam, o teclado é limpo e a etapa começa com regra', () => {
    let s = go(mk(), { type: 'comecar', by: A })
    s = { ...s, carta: 'troquem-de-papel', inicio: null, emojis: ['🔥'] }
    const t = go(s, { type: 'carta_ok', by: A }, T0 + 5000)
    expect(t.chef).toBe(B)
    expect(t.cozinheiro).toBe(A)
    expect(t.trocas).toBe(1)
    expect(t.carta).toBeNull()
    expect(t.emojis).toEqual([])
    expect(t.inicio).toBe(T0 + 5000)
    expect(t.regra).toBeTruthy()
    // agora quem avança é o novo Chef
    expect(go(t, { type: 'avancar', by: A })).toBe(t)
    expect(go(t, { type: 'avancar', by: B }).etapa).toBe(1)
  })
  it('dica livre e respiro tiram a regra; silêncio total conta 30 s e tem regra depois', () => {
    const base = go(mk(), { type: 'comecar', by: A })
    const dica = go({ ...base, carta: 'dica-livre', inicio: null }, { type: 'carta_ok', by: B }, T0 + 1000)
    expect(dica.regra).toBeNull()
    expect(dica.inicio).toBe(T0 + 1000)
    const si = go({ ...base, carta: 'silencio-30', inicio: null }, { type: 'carta_ok', by: B }, T0)
    expect(si.silencio).toBe(30)
    expect(silencioRestanteMs(si, T0 + 10_000)).toBe(20_000)
    expect(silencioRestanteMs(si, T0 + 31_000)).toBe(0)
    expect(si.regra).toBeTruthy()
  })
  it('o Cozinheiro escolhe a regra entre 3 diferentes; só ele pode escolher; a contagem começa depois', () => {
    const base = go(mk(), { type: 'comecar', by: A })
    const c = go({ ...base, carta: 'cozinheiro-escolhe', inicio: null }, { type: 'carta_ok', by: A }, T0 + 2000)
    expect(c.escolha?.quem).toBe(B)
    expect(c.escolha?.opcoes.length).toBe(3)
    expect(new Set(c.escolha!.opcoes.map((o) => o.id)).size).toBe(3)
    expect(c.inicio).toBeNull()
    expect(go(c, { type: 'avancar', by: A })).toBe(c)
    expect(go(c, { type: 'escolher', by: A, regra: c.escolha!.opcoes[0].id })).toBe(c)
    const e = go(c, { type: 'escolher', by: B, regra: c.escolha!.opcoes[1].id }, T0 + 9000)
    expect(e.regra?.id).toBe(c.escolha!.opcoes[1].id)
    expect(e.escolha).toBeNull()
    expect(e.inicio).toBe(T0 + 9000)
    const outra = go({ ...base, carta: 'chef-escolhe', inicio: null }, { type: 'carta_ok', by: A })
    expect(outra.escolha?.quem).toBe(A)
  })
  it('tempo de bônus soma, contra o relógio tira, e o mínimo é 30 s', () => {
    const base = go(mk(), { type: 'comecar', by: A })
    const mais = go({ ...base, carta: 'tempo-extra', inicio: null }, { type: 'carta_ok', by: A })
    expect(duracaoMs(mais)).toBe(duracaoMs(base) + 60_000)
    const menos = go({ ...base, carta: 'contra-o-relogio', inicio: null }, { type: 'carta_ok', by: A })
    expect(duracaoMs(menos)).toBe(duracaoMs(base) - 30_000)
    expect(duracaoMs({ ...base, extra: -99999 })).toBe(30_000)
  })
  it('regra dupla traz duas regras diferentes', () => {
    const base = go(mk(), { type: 'comecar', by: A })
    const d = go({ ...base, carta: 'regra-dupla', inicio: null }, { type: 'carta_ok', by: A })
    expect(d.regra).toBeTruthy(); expect(d.regra2).toBeTruthy()
    expect(d.regra!.id).not.toBe(d.regra2!.id)
  })
  it('cartas só entre etapas, nunca duas seguidas, nunca na primeira, com chance razoável', () => {
    let comCarta = 0, total = 0
    for (let seed = 1; seed <= 300; seed++) {
      const rng = mulberry(seed)
      let s = go(mk('lasanha-presunto-queijo'), { type: 'comecar', by: A }, T0, rng)
      expect(s.carta).toBeNull()
      let anterior = false
      for (let i = 1; i < s.receita!.etapas.length; i++) {
        s = reduzir(s, { type: 'avancar', by: s.chef }, T0, rng)
        total++
        if (s.carta) { comCarta++; expect(anterior).toBe(false); anterior = true; s = reduzir(s, { type: 'carta_ok', by: A }, T0, rng) } else anterior = false
      }
    }
    expect(comCarta / total).toBeGreaterThan(0.15)
    expect(comCarta / total).toBeLessThan(CHANCE_CARTA + 0.02)
  })
  it('carta pendente trava o "Próxima etapa" até alguém confirmar', () => {
    const base = go(mk(), { type: 'comecar', by: A })
    const c = { ...base, carta: 'brinde', inicio: null }
    expect(go(c, { type: 'avancar', by: A })).toBe(c)
    expect(go(c, { type: 'carta_ok', by: B }).carta).toBeNull()
  })
  it('sortearCarta respeita leve em perigo, evita as já usadas e todas existem', () => {
    for (let i = 0; i < 200; i++) expect(sortearCarta('forno', [], mulberry(i + 1)).leve).toBe(true)
    const usadas = CARTAS.slice(0, CARTAS.length - 1).map((c) => c.id)
    expect(sortearCarta(undefined, usadas, mulberry(1)).id).toBe(CARTAS[CARTAS.length - 1].id)
  })
})

describe('timer por etapa', () => {
  it('tempo = minutos da etapa + folga; restante vira negativo depois', () => {
    const s = go(mk(), { type: 'comecar', by: A })
    const e = etapaAtual(s)!
    expect(duracaoMs(s)).toBe((e.min * 60 + FOLGA_S) * 1000)
    expect(restanteMs(s, T0)).toBe(duracaoMs(s))
    expect(restanteMs(s, T0 + 30_000)).toBe(duracaoMs(s) - 30_000)
    expect(restanteMs(s, T0 + duracaoMs(s) + 5000)).toBe(-5000)
    expect(restanteMs({ ...s, inicio: null }, T0)).toBeNull()
  })
  it('cada avanço reinicia a contagem no novo instante', () => {
    let s = go(mk(), { type: 'comecar', by: A }, T0, () => 0.99)
    s = go(s, { type: 'avancar', by: A }, T0 + 120_000, () => 0.99)
    expect(s.etapa).toBe(1)
    expect(s.inicio).toBe(T0 + 120_000)
    expect(restanteMs(s, T0 + 120_000)).toBe(duracaoMs(s))
  })
  it('regra com prazo (mímica 60 s) vale só no começo da etapa', () => {
    const s = { ...go(mk(), { type: 'comecar', by: A }), regra: { id: 'mimica-60' } }
    expect(regraRestanteMs(s, T0 + 20_000, s.regra)).toBe(40_000)
    expect(regraRestanteMs(s, T0 + 90_000, s.regra)).toBe(0)
    expect(regraRestanteMs(s, T0, { id: 'sim-nao' })).toBeNull()
  })
  it('a última etapa leva ao prato final e limpa regras', () => {
    let s = go(mk(), { type: 'comecar', by: A }, T0, () => 0.99)
    const n = s.receita!.etapas.length
    for (let i = 0; i < n; i++) s = go(s, { type: 'avancar', by: A }, T0, () => 0.99)
    expect(s.fase).toBe('foto')
    expect(s.regra).toBeNull()
    expect(s.inicio).toBeNull()
  })
})

describe('foto, notas e Carinhos', () => {
  const naFoto = (): Sessao => {
    let s = go(mk(), { type: 'comecar', by: A }, T0, () => 0.99)
    for (let i = 0; i < s.receita!.etapas.length; i++) s = go(s, { type: 'avancar', by: A }, T0, () => 0.99)
    return s
  }
  it('fotos entram sem duplicar e seguem para as notas', () => {
    let s = naFoto()
    s = go(s, { type: 'foto', by: B, id: 'f1' })
    expect(go(s, { type: 'foto', by: A, id: 'f1' }).fotos).toEqual(['f1'])
    const n = go(s, { type: 'fotos_ok', by: A })
    expect(n.fase).toBe('notas')
    expect(go(mk(), { type: 'fotos_ok', by: A }).fase).toBe('preparo')
  })
  it('cada um dá 3 notas de 1 a 5; Carinhos = soma das 6, igual para os dois', () => {
    let s = go(naFoto(), { type: 'fotos_ok', by: A })
    expect(go(s, { type: 'nota', by: A, notas: { sabor: 0, aparencia: 3, risadas: 3 } })).toBe(s)
    expect(go(s, { type: 'nota', by: A, notas: { sabor: 6, aparencia: 3, risadas: 3 } })).toBe(s)
    expect(go(s, { type: 'nota', by: A, notas: { sabor: 2.5, aparencia: 3, risadas: 3 } })).toBe(s)
    expect(go(s, { type: 'nota', by: 'intruso', notas: { sabor: 3, aparencia: 3, risadas: 3 } })).toBe(s)
    s = go(s, { type: 'nota', by: A, notas: { sabor: 5, aparencia: 4, risadas: 5 } })
    expect(s.fase).toBe('notas')
    expect(go(s, { type: 'nota', by: A, notas: { sabor: 1, aparencia: 1, risadas: 1 } })).toBe(s)
    s = go(s, { type: 'nota', by: B, notas: { sabor: 4, aparencia: 3, risadas: 5 } })
    expect(s.fase).toBe('fim')
    expect(s.carinhos).toBe(26)
    expect(somaNotas(s.notas)).toBe(26)
  })
  it('o mínimo é 6 e o máximo é 30', () => {
    expect(somaNotas({ a: { sabor: 1, aparencia: 1, risadas: 1 }, b: { sabor: 1, aparencia: 1, risadas: 1 } })).toBe(6)
    expect(somaNotas({ a: { sabor: 5, aparencia: 5, risadas: 5 }, b: { sabor: 5, aparencia: 5, risadas: 5 } })).toBe(30)
  })
  it('encerrar volta ao ocioso mantendo as receitas recentes; lembrar limita a 12', () => {
    const s = { ...mk(), recentes: ['a'] }
    const e = go(s, { type: 'encerrar', by: B })
    expect(e.fase).toBe('ocioso')
    expect(e.recentes).toEqual(['a'])
    const muitos = Array.from({ length: 30 }, (_, i) => 'r' + i).reduce<string[]>((acc, id) => lembrar(acc, id), [])
    expect(muitos.length).toBe(12)
    expect(lembrar(['a', 'b'], 'a')).toEqual(['b', 'a'])
  })
})
