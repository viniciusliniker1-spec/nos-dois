// Gerador de roteiros do Encontro às Cegas Cruzado: busca por restrições (backtracking com poda), determinístico por semente.
// Sem relógio, sem rede, sem React. Dada a mesma entrada, devolve sempre os mesmos roteiros.
//
// Como funciona
//  1. As 4 cartas viram regras. As regras "todas" (nada de tela, a pé...) e o teto de orçamento filtram o banco de atividades.
//  2. Para cada um dos 3 roteiros, uma busca em profundidade monta a sequência de envelopes respeitando o horário
//     (cada atividade só serve em certos períodos do dia), a duração do encontro, o orçamento e as regras "pelo menos N".
//     A busca poda cedo (tempo estourado, orçamento estourado, regras que não cabem mais nos envelopes restantes).
//  3. Vários reinícios aleatórios dão candidatos; escolhe-se o que melhor combina com o "perfil" do roteiro e mais
//     se afasta dos roteiros anteriores (atividades, temas, ritmo, lugares). Os 3 roteiros usam atividades diferentes.
//  4. Sem solução? Primeiro aceita repetir 1 ou 2 atividades; depois relaxa a regra mais difícil (e avisa qual), e assim por diante.
import { ATIVIDADES } from './atividades'
import { carta, comida } from './cartas'
import { periodoDe } from './tipos'
import type { Atividade, Carta, Ctx, EnvelopeGerado, Energia, Periodo, Roteiro, ResultadoGeracao, Tema } from './tipos'

export function mulberry32(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const mix = (...n: number[]) => n.reduce((h, x) => Math.imul(h ^ (x | 0), 0x9e3779b1) ^ (h >>> 15), 0x811c9dc5) >>> 0

export interface GerarEntrada {
  seed: number
  /** Ids das 4 cartas (2 de cada um). */
  cartas: string[]
  /** Minuto do dia em que o encontro começa (ex.: 15h = 900). */
  inicioMin: number
  duracaoMin: number
}

export const MAX_GAP = 20
export const gapEntre = (p: Atividade | null, a: Atividade): number =>
  !p ? 0 : p.desloc === 'carro' || a.desloc === 'carro' ? 20 : p.local === 'casa' && a.local === 'casa' ? 5 : 10

// ------------------------------------------------------------------------------------------------ avaliação das regras
export interface Item { a: Atividade; c: Ctx }

/** Quanto falta para a carta ser cumprida (0 = cumprida). */
export function violacao(c: Carta, it: Item[]): number {
  const r = c.regra
  switch (r.k) {
    case 'todas': return it.filter((x) => !r.f(x.a, x.c)).length
    case 'alguma': return Math.max(0, r.n - it.filter((x) => r.f(x.a, x.c)).length)
    case 'max': return Math.max(0, it.filter((x) => r.f(x.a, x.c)).length - r.n)
    case 'soma': { const s = it.reduce((t, x) => t + x.a.custo, 0); return Math.max(0, s - (r.max ?? Infinity)) + Math.max(0, (r.min ?? 0) - s) }
    case 'tamanho': return Math.max(0, (r.min ?? 0) - it.length) + Math.max(0, it.length - (r.max ?? 99))
    case 'cobre': return Math.max(0, r.n - new Set(it.flatMap((x) => r.de(x.a))).size)
  }
}

/** Monta os itens (atividade + contexto de horário) de uma sequência de atividades. */
export function sequenciar(atvs: Atividade[], inicioMin: number): Item[] {
  let t = inicioMin
  return atvs.map((a, i) => {
    t += gapEntre(i ? atvs[i - 1] : null, a)
    const it: Item = { a, c: { per: periodoDe(t), min: t } }
    t += a.dur
    return it
  })
}
export const duracaoTotal = (atvs: Atividade[]): number => atvs.reduce((t, a, i) => t + a.dur + gapEntre(i ? atvs[i - 1] : null, a), 0)

// ------------------------------------------------------------------------------------------------ perfis
interface Perfil { id: string; nome: string; pesos: Partial<Record<Tema, number>>; ene: Record<Energia, number> }
export const PERFIS: Perfil[] = [
  { id: 'sossego', nome: 'sem pressa', pesos: { calma: 2, natureza: 1.2, memoria: 1, musica: 0.6, sabor: 0.3 }, ene: { calma: 1.2, media: 0, animada: -1.2 } },
  { id: 'aventura', nome: 'pé na estrada', pesos: { movimento: 2, descoberta: 1.6, natureza: 1.4, jogo: 0.8 }, ene: { calma: -1, media: 0.2, animada: 1.2 } },
  { id: 'sabores', nome: 'mesa posta', pesos: { sabor: 2.4, descoberta: 0.8, criar: 0.6 }, ene: { calma: 0.2, media: 0.4, animada: -0.4 } },
  { id: 'brincadeira', nome: 'vamos brincar', pesos: { jogo: 2, criar: 1.2, musica: 1.2, movimento: 0.8 }, ene: { calma: -0.6, media: 0.3, animada: 0.9 } },
  { id: 'afeto', nome: 'cultura e afeto', pesos: { cultura: 2, memoria: 1.6, criar: 1, calma: 0.6 }, ene: { calma: 0.6, media: 0.2, animada: -0.8 } },
  { id: 'ritmo', nome: 'no ritmo', pesos: { musica: 2, movimento: 1.2, descoberta: 0.6, jogo: 0.6 }, ene: { calma: -0.8, media: 0.2, animada: 0.9 } },
]
const ENE_N: Record<Energia, number> = { calma: 0, media: 1, animada: 2 }

// ------------------------------------------------------------------------------------------------ busca
interface Cfg {
  dom: Atividade[]
  regras: Carta[]
  ini: number; dur: number; fill: number
  n: number
  shareMax: number; usados: Set<string>
  perfil: Perfil; jitter: number
  rng: () => number
  budget: number
}
interface Resp { sol: Item[] | null; esgotou: boolean; nodes: number }

function dfs(cfg: Cfg): Resp {
  const { dom, regras, ini, dur, fill, n, shareMax, usados, perfil, jitter, rng } = cfg
  const alg = regras.filter((c) => c.regra.k === 'alguma') as (Carta & { regra: Extract<Carta['regra'], { k: 'alguma' }> })[]
  const mx = regras.filter((c) => c.regra.k === 'max') as (Carta & { regra: Extract<Carta['regra'], { k: 'max' }> })[]
  const cob = regras.filter((c) => c.regra.k === 'cobre') as (Carta & { regra: Extract<Carta['regra'], { k: 'cobre' }> })[]
  const soma = regras.find((c) => c.regra.k === 'soma')?.regra as { max?: number; min?: number } | undefined
  const minDur = Math.min(...dom.map((a) => a.dur)), maxCusto = Math.max(0, ...dom.map((a) => a.custo))
  const maxNew = cob.map((c) => Math.max(1, ...dom.map((a) => c.regra.de(a).length)))
  let nodes = 0
  let esgotou = false
  const path: Item[] = []
  const afin = (a: Atividade) => (perfil.pesos[a.tema] ?? 0) + perfil.ene[a.energia]

  const rec = (elapsed: number, custo: number, shared: number): boolean => {
    const k = path.length
    if (k === n) {
      if (elapsed < fill) return false
      return regras.every((c) => violacao(c, path) === 0)
    }
    if (++nodes > cfg.budget) { esgotou = true; return false }
    const r = n - k - 1 // envelopes que sobram depois do próximo
    const prev = k ? path[k - 1].a : null
    // necessidades ainda abertas
    const falta = alg.map((c) => c.regra.n - path.filter((x) => c.regra.f(x.a, x.c)).length)
    const sets = cob.map((c) => new Set(path.flatMap((x) => c.regra.de(x.a))))
    const cands: { it: Item; s: number; cu: number; sh: number; el: number }[] = []
    for (const a of dom) {
      if (usados.has(a.id) && shareMax === 0) continue
      if (path.some((x) => x.a.id === a.id)) continue
      const g = gapEntre(prev, a)
      const el = elapsed + g + a.dur
      if (el + r * (minDur + 5) > dur) continue
      if (r === 0 && el < fill) continue
      const start = ini + elapsed + g
      const per = periodoDe(start)
      if (!a.periodos.includes(per)) continue
      const sh = usados.has(a.id) ? 1 : 0
      if (shared + sh > shareMax) continue
      const cu = custo + a.custo
      if (soma?.max !== undefined && cu > soma.max) continue
      if (soma?.min !== undefined && cu + r * maxCusto < soma.min) continue
      const c: Ctx = { per, min: start }
      let ok = true
      for (const m of mx) if (m.regra.f(a, c) && path.filter((x) => m.regra.f(x.a, x.c)).length + 1 > m.regra.n) { ok = false; break }
      if (!ok) continue
      let ganho = 0
      for (let i = 0; i < alg.length; i++) {
        const hit = alg[i].regra.f(a, c)
        if (falta[i] - (hit ? 1 : 0) > r) { ok = false; break }
        if (hit && falta[i] > 0) ganho++
      }
      if (!ok) continue
      for (let i = 0; i < cob.length; i++) {
        const novos = cob[i].regra.de(a).filter((v) => !sets[i].has(v)).length
        if (cob[i].regra.n - sets[i].size - novos > r * maxNew[i]) { ok = false; break }
        if (novos) ganho += 0.6 * novos
      }
      if (!ok) continue
      let s = rng() * jitter + ganho * 3 + afin(a)
      const rep = path.filter((x) => x.a.tema === a.tema).length
      s -= rep * 1.6
      if (prev && prev.local === a.local && prev.energia === a.energia) s -= 0.4
      if (sh) s -= 3
      cands.push({ it: { a, c }, s, cu, sh, el })
    }
    cands.sort((x, y) => y.s - x.s)
    for (const cd of cands) {
      path.push(cd.it)
      if (rec(cd.el, cd.cu, shared + cd.sh)) return true
      path.pop()
      if (esgotou) return false
    }
    return false
  }
  const ok = rec(0, 0, 0)
  return { sol: ok ? path.slice() : null, esgotou, nodes }
}

// ------------------------------------------------------------------------------------------------ montagem
const cacheDificuldade = new Map<string, number>()
function dificuldadeEfetiva(c: Carta): number {
  let d = cacheDificuldade.get(c.id)
  if (d === undefined) {
    const r = c.regra
    let esc = 0
    const ctxs: Ctx[] = [{ per: 'M', min: 540 }, { per: 'T', min: 840 }, { per: 'E', min: 1080 }, { per: 'N', min: 1200 }]
    if (r.k === 'alguma') esc = 10 * (1 - ATIVIDADES.filter((a) => ctxs.some((x) => a.periodos.includes(x.per) && r.f(a, x))).length / ATIVIDADES.length)
    else if (r.k === 'todas') esc = 10 * (1 - ATIVIDADES.filter((a) => r.f(a, ctxs[1])).length / ATIVIDADES.length)
    else if (r.k === 'soma') esc = r.max !== undefined ? 10 * (1 - ATIVIDADES.filter((a) => a.custo <= r.max!).length / ATIVIDADES.length) : 5
    d = c.dificuldade * 10 + esc
    cacheDificuldade.set(c.id, d)
  }
  return d
}

function dominioDe(regras: Carta[]): Atividade[] {
  const c0: Ctx = { per: 'T', min: 840 }
  const todas = regras.filter((c) => c.regra.k === 'todas').map((c) => (c.regra as any).f as (a: Atividade, c: Ctx) => boolean)
  const teto = (regras.find((c) => c.regra.k === 'soma')?.regra as { max?: number } | undefined)?.max
  return ATIVIDADES.filter((a) => todas.every((f) => f(a, c0)) && (teto === undefined || a.custo <= teto))
}

function tamanhosPossiveis(regras: Carta[], dur: number): number[] {
  let lo = 3, hi = 5
  for (const c of regras) if (c.regra.k === 'tamanho') { lo = Math.max(lo, c.regra.min ?? 3); hi = Math.min(hi, c.regra.max ?? 5) }
  const out: number[] = []
  for (let n = lo; n <= hi; n++) if (n * 15 + (n - 1) * 5 <= dur) out.push(n)
  return out
}

interface Candidato { atvs: Atividade[]; itens: Item[]; n: number }

/** Contextos de horário que a janela do encontro permite (de meia em meia hora). */
function amostrasDaJanela(e: GerarEntrada): Ctx[] {
  const out: Ctx[] = []
  for (let m = e.inicioMin; m <= e.inicioMin + e.duracaoMin; m += 30) out.push({ per: periodoDe(m), min: m })
  return out
}
/** Cartas "pelo menos N" que a janela do encontro não permite cumprir (ex.: "algo de manhã" num encontro à noite). */
export function impossiveis(cartas: Carta[], e: GerarEntrada): string[] {
  const am = amostrasDaJanela(e)
  return cartas.filter((c) => c.regra.k === 'alguma' && ATIVIDADES.filter((a) => am.some((x) => a.periodos.includes(x.per) && (c.regra as any).f(a, x))).length < c.regra.n).map((c) => c.id)
}

function candidatos(entrada: GerarEntrada, regras: Carta[], usados: Set<string>, shareMax: number, perfil: Perfil, rng: () => number, nPrev: number[], fillFrac: number): { cands: Candidato[]; nodes: number } {
  const dom = dominioDe(regras)
  if (dom.length < 6) return { cands: [], nodes: 0 }
  // necessidades óbvias impossíveis: poda barata
  const amostras = amostrasDaJanela(entrada)
  for (const c of regras) if (c.regra.k === 'alguma') {
    const r = c.regra
    const disp = dom.filter((a) => amostras.some((x) => a.periodos.includes(x.per) && r.f(a, x)))
    const livres = shareMax === 0 ? disp.filter((a) => !usados.has(a.id)) : disp
    if (livres.length < r.n) return { cands: [], nodes: 0 }
  }
  const dur = entrada.duracaoMin
  const fill = Math.round(dur * fillFrac)
  const tams = tamanhosPossiveis(regras, dur)
  const medDur = dom.reduce((t, a) => t + a.dur, 0) / dom.length
  const ordemN = tams
    .map((n) => ({ n, s: -Math.abs((dur * 0.85 - 8 * (n - 1)) / n - medDur) / 20 + rng() * 1.2 - (nPrev.includes(n) ? 0.8 : 0) }))
    .sort((a, b) => b.s - a.s).map((x) => x.n)
  const out: Candidato[] = []
  const vistos = new Set<string>()
  let gasto = 0
  const TOTAL = 2600
  for (let r = 0; r < 8 && out.length < 6 && gasto < TOTAL; r++) {
    const n = ordemN[r % ordemN.length]
    if (n === undefined) break
    const budget = r === 0 ? 900 : 260
    const res = dfs({ dom, regras, ini: entrada.inicioMin, dur, fill, n, shareMax, usados, perfil, jitter: 1.5 + r * 0.5, rng, budget })
    gasto += res.nodes
    if (res.sol) {
      const sig = res.sol.map((x) => x.a.id).join(',')
      if (!vistos.has(sig)) { vistos.add(sig); out.push({ atvs: res.sol.map((x) => x.a), itens: res.sol, n }) }
    } else if (!res.esgotou && r < ordemN.length) {
      // busca completa sem solução para este tamanho: não adianta repetir
      ordemN.splice(r % ordemN.length, 1)
      r--
      if (!ordemN.length) break
    }
  }
  return { cands: out, nodes: gasto }
}

// ------------------------------------------------------------------------------------------------ pontuação / diferença entre roteiros
const hist = (atvs: Atividade[]) => { const h: Partial<Record<Tema, number>> = {}; for (const a of atvs) h[a.tema] = (h[a.tema] ?? 0) + 1 / atvs.length; return h }
export function distancia(a: Atividade[], b: Atividade[]): number {
  const A = new Set(a.map((x) => x.id)), B = new Set(b.map((x) => x.id))
  const inter = [...A].filter((x) => B.has(x)).length
  const dAct = 1 - inter / (A.size + B.size - inter)
  const ha = hist(a), hb = hist(b)
  let dTema = 0
  for (const t of new Set([...Object.keys(ha), ...Object.keys(hb)] as Tema[])) dTema += Math.abs((ha[t] ?? 0) - (hb[t] ?? 0))
  dTema /= 2
  const ene = (x: Atividade[]) => x.reduce((t, y) => t + ENE_N[y.energia], 0) / x.length
  const dEne = Math.abs(ene(a) - ene(b)) / 2
  const fora = (x: Atividade[]) => x.filter((y) => y.local !== 'casa').length / x.length
  const dLocal = Math.abs(fora(a) - fora(b))
  return dAct * 0.4 + dTema * 0.4 + dEne * 0.1 + dLocal * 0.1
}

function pontuar(c: Candidato, perfil: Perfil, previos: Atividade[][], nPrev: number[]): number {
  const afin = c.atvs.reduce((t, a) => t + (perfil.pesos[a.tema] ?? 0) + perfil.ene[a.energia], 0) / c.atvs.length
  const div = previos.length ? previos.reduce((t, p) => t + distancia(c.atvs, p), 0) / previos.length : 0.5
  const reps = new Set(c.atvs.map((a) => a.tema)).size / c.atvs.length // variedade interna
  return afin + 4 * div + reps - (nPrev.includes(c.n) ? 0.3 : 0)
}

// ------------------------------------------------------------------------------------------------ textos
const PER_TITULO: Record<Periodo, string> = { M: 'Manhã', T: 'Tarde', E: 'Fim de tarde', N: 'Noite' }
const FRASES: Record<Tema, string[]> = {
  sabor: ['de muitos sabores', 'com gosto de festa', 'para comer bem', 'de mesa farta'],
  natureza: ['de céu aberto', 'de pés no chão', 'ao ar livre', 'com cheiro de rua'],
  cultura: ['de histórias e descobertas', 'para se encantar', 'de olhos curiosos', 'com cara de passeio cultural'],
  jogo: ['de brincadeira', 'de jogo e risada', 'para competir de leve', 'de pequenos desafios'],
  criar: ['de mãos na massa', 'de criar juntos', 'com cara de ateliê', 'de coisa feita à mão'],
  movimento: ['de corpo em movimento', 'sem ficar parado', 'de pernas e fôlego', 'com energia de sobra'],
  calma: ['sem pressa', 'de colo e calma', 'de devagarinho', 'de respiro'],
  musica: ['com trilha sonora', 'de música no ar', 'de ouvido atento', 'no ritmo de vocês'],
  memoria: ['de memória e afeto', 'de volta no tempo', 'de saudade boa', 'de histórias antigas'],
  descoberta: ['de descobertas', 'de rota desconhecida', 'de curiosidade', 'de achados pelo caminho'],
}
const fmtDur = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h} h ${String(r).padStart(2, '0')} min` : `${h} h`) : `${r} min` }

function temaDominante(atvs: Atividade[]): Tema {
  const p: Partial<Record<Tema, number>> = {}
  for (const a of atvs) p[a.tema] = (p[a.tema] ?? 0) + a.dur
  return (Object.entries(p).sort((x, y) => y[1]! - x[1]!)[0][0]) as Tema
}

function resumoDe(atvs: Atividade[], dur: number, custo: number): string {
  const ene = atvs.reduce((t, a) => t + ENE_N[a.energia], 0) / atvs.length
  const vibe = ene < 0.6 ? 'ritmo calmo' : ene < 1.3 ? 'ritmo equilibrado' : 'ritmo animado'
  const casa = atvs.filter((a) => a.local === 'casa').length, ar = atvs.filter((a) => a.local === 'ar').length
  const onde = casa === atvs.length ? 'tudo em casa' : ar === atvs.length ? 'tudo ao ar livre' : casa && casa < atvs.length ? 'dentro e fora de casa' : ar * 2 >= atvs.length ? 'bastante ar livre' : 'na rua e em lugares fechados'
  const gasto = custo === 0 ? 'sem gastar nada' : custo <= 40 ? 'gasto leve' : custo <= 120 ? 'gasto médio' : 'gasto de capricho'
  return `${atvs.length} envelopes, cerca de ${fmtDur(dur)}. ${vibe[0].toUpperCase() + vibe.slice(1)}, ${onde}. ${gasto[0].toUpperCase() + gasto.slice(1)}.`
}

function compor(idx: number, perfil: Perfil, c: Candidato, regras: Carta[], relaxadas: string[], tituloAlt: number): Roteiro {
  const itens = c.itens
  const twists: string[][] = itens.map(() => [])
  for (const r of regras) {
    if (relaxadas.includes(r.id) || !r.twist || r.regra.k !== 'alguma') continue
    const f = r.regra.f
    const ok = itens.map((x, i) => ({ i, ok: f(x.a, x.c) })).filter((x) => x.ok)
    ok.sort((a, b) => twists[a.i].length - twists[b.i].length || a.i - b.i)
    for (const x of ok.slice(0, r.regra.n)) twists[x.i].push(r.twist)
  }
  const envelopes: EnvelopeGerado[] = itens.map((x, i) => ({
    idx: i, atividadeId: x.a.id, titulo: x.a.titulo, texto: x.a.missao, regras: twists[i], busca: x.a.busca,
    inicioMin: x.c.min, dur: x.a.dur, custo: x.a.custo,
  }))
  const durTotal = duracaoTotal(c.atvs)
  const custo = c.atvs.reduce((t, a) => t + a.custo, 0)
  const dom = temaDominante(c.atvs)
  const frases = FRASES[dom]
  const titulo = `${PER_TITULO[itens[0].c.per]} ${frases[(tituloAlt + idx) % frases.length]}`
  const r: Roteiro = { id: `r${idx + 1}`, titulo, resumo: resumoDe(c.atvs, durTotal, custo), perfil: perfil.id, envelopes, custo, durTotal, relaxadas }
  if (relaxadas.length) {
    const nomes = relaxadas.map((x) => `«${carta(x).titulo}»`).join(' e ')
    r.aviso = `Neste roteiro não deu para cumprir ${nomes}: ficou difícil de combinar com as outras regras. Chegamos o mais perto que deu.`
  }
  return r
}

// ------------------------------------------------------------------------------------------------ API
export function gerarRoteiros(entrada: GerarEntrada): ResultadoGeracao {
  const cartas = [...entrada.cartas].sort().map(carta)
  const rng = mulberry32(mix(entrada.seed, 17, entrada.duracaoMin, entrada.inicioMin))
  const ordemPerfis = [...PERFIS].map((p) => ({ p, s: rng() })).sort((a, b) => a.s - b.s).map((x) => x.p).slice(0, 3)
  const imp = new Set(impossiveis(cartas, entrada))
  const duras = [...cartas].sort((a, b) => (imp.has(b.id) ? 1000 : 0) + dificuldadeEfetiva(b) - ((imp.has(a.id) ? 1000 : 0) + dificuldadeEfetiva(a)))
  const roteiros: Roteiro[] = []
  const escolhidos: Candidato[] = []
  const usados = new Set<string>()
  const avisos: string[] = []

  for (let j = 0; j < 3; j++) {
    const perfil = ordemPerfis[j]
    const previos = escolhidos.map((c) => c.atvs)
    const nPrev = escolhidos.map((c) => c.n)
    let achou: { c: Candidato; relax: string[] } | null = null
    // degraus: (regras relaxadas, repetições permitidas, preenchimento mínimo do tempo)
    const base = impossiveis(cartas, entrada).length
    const degraus: { k: number; share: number; fill: number }[] = []
    for (let k = base; k <= cartas.length; k++) for (const share of k === base ? [0, 1, 2] : [0, 2]) degraus.push({ k, share, fill: 0.68 })
    degraus.push({ k: cartas.length, share: 3, fill: 0.45 }, { k: cartas.length, share: 6, fill: 0.3 }, { k: cartas.length, share: 20, fill: 0.15 })
    let nos = 0
    for (const dg of degraus) {
      if (nos > 12000 && dg.k < cartas.length) continue // sem tempo a perder: vai direto para as últimas opções
      const relax = duras.slice(0, dg.k).map((c) => c.id)
      const regras = cartas.filter((c) => !relax.includes(c.id))
      const res = candidatos(entrada, regras, usados, dg.share, perfil, rng, nPrev, dg.fill)
      nos += res.nodes
      const cands = res.cands
      if (!cands.length) continue
      cands.sort((a, b) => pontuar(b, perfil, previos, nPrev) - pontuar(a, perfil, previos, nPrev))
      achou = { c: cands[0], relax }
      break
    }
    if (!achou) throw new Error('Não foi possível montar um roteiro (banco de atividades insuficiente).')
    // dedupe de títulos: troca a frase se já existir
    let alt = 0
    let r = compor(j, perfil, achou.c, cartas, achou.relax, alt)
    while (roteiros.some((x) => x.titulo === r.titulo) && alt < 6) { alt++; r = compor(j, perfil, achou.c, cartas, achou.relax, alt) }
    roteiros.push(r)
    escolhidos.push(achou.c)
    achou.c.atvs.forEach((a) => usados.add(a.id))
    if (r.aviso) avisos.push(`Roteiro ${j + 1}: ${r.aviso}`)
  }
  return { roteiros, avisos }
}

/** Confere um roteiro contra as 4 cartas (as relaxadas não contam) e contra o tempo marcado. Devolve os problemas encontrados. */
export function conferirRoteiro(r: Roteiro, entrada: GerarEntrada, atividades: Atividade[] = ATIVIDADES): string[] {
  const problemas: string[] = []
  const por = new Map(atividades.map((a) => [a.id, a]))
  const atvs = r.envelopes.map((e) => por.get(e.atividadeId)!)
  if (atvs.some((a) => !a)) return ['atividade desconhecida']
  if (r.envelopes.length < 3 || r.envelopes.length > 5) problemas.push('quantidade de envelopes fora de 3 a 5')
  if (new Set(atvs.map((a) => a.id)).size !== atvs.length) problemas.push('atividade repetida no roteiro')
  const itens = sequenciar(atvs, entrada.inicioMin)
  const total = duracaoTotal(atvs)
  if (total > entrada.duracaoMin) problemas.push(`duração ${total} passa do tempo marcado ${entrada.duracaoMin}`)
  if (total !== r.durTotal) problemas.push('durTotal inconsistente')
  itens.forEach((it, i) => {
    if (!it.a.periodos.includes(it.c.per)) problemas.push(`envelope ${i + 1} fora do período`)
    if (it.c.min !== r.envelopes[i].inicioMin) problemas.push(`horário do envelope ${i + 1} inconsistente`)
  })
  for (const id of entrada.cartas) {
    if (r.relaxadas.includes(id)) continue
    const v = violacao(carta(id), itens)
    if (v > 0) problemas.push(`não cumpre ${id}`)
  }
  for (const id of r.relaxadas) if (!entrada.cartas.includes(id)) problemas.push('relaxada que não está na mão: ' + id)
  if (r.relaxadas.length && !r.aviso) problemas.push('relaxou sem avisar')
  return problemas
}

export { comida, fmtDur }
