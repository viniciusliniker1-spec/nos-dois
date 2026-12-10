// Gerador combinatório de enunciados do Dois Narradores: pontos de partida, objetivos e iscas da acusação.
// Sem relógio, sem rede, sem React. Determinístico dado o `rng` e os ids.
//
// Como funciona
//  - Cada molde é um texto com espaços marcados: {P} personagem, {S} situação, {L} lugar, {O} coisa...
//    (veja SLOT_BANK). Cada espaço tem um banco; sortear = escolher um molde e um índice em cada banco.
//  - Substantivos têm gênero. Modificadores: {P} (um/uma ...), {P:o} (o/a ...), {P:em} (num/numa ...),
//    {P:no} {P:do} {P:de} {P:a} {P:ao} {P:por} {P:pelo} {P:para} {P:ele} {P:bare}, e as versões só com o núcleo
//    do nome: {P:ho} {P:hdo} {P:hno}. Concordância: {P?o|a} escolhe pelo gênero do espaço P.
//  - O id de um enunciado é o molde + os índices (ex.: "p3:4k.1d.2f"), então é determinístico e repetível.
//  - Quantos enunciados existem = soma, sobre os moldes, do produto dos tamanhos dos bancos (countPremises/countGoals).
import { COMPS, CHARS_SRC, EVENTS_SRC, PLACES_SRC, SITS } from './bancos-premissa'
import {
  ANIMALS_SRC, ENDS, FALAS, FIXABLES_SRC, FOODS_SRC, MODES, MODES_PESSOA, NUMS, PLANTS_SRC, T_ACTION, T_STATE, THINGS_SRC,
  V_ANIMAL, V_FIX, V_FOOD, V_PERSON, V_PLANT, V_SPEAK, V_THING, V_TRANSFER,
} from './bancos-objetivo'
import { GOALS, PREMISES } from './content'

export type Rng = () => number
export type Gender = 'm' | 'f'
export interface NP { g: Gender; t: string; art: boolean }
export type Family = 'fim' | 'alguem' | 'personagem' | 'objeto' | 'fala' | 'cena'
export const FAMILIES: readonly Family[] = ['fim', 'alguem', 'personagem', 'objeto', 'fala', 'cena']

// ---------------------------------------------------------------- bancos
/** Expande a notação das entradas (ver bancos-premissa.ts) em substantivos com gênero. */
export function expand(src: readonly string[]): NP[] {
  const out: NP[] = []
  for (const e of src) {
    const fixed = /^(mn|fn|m|f):/.exec(e)
    if (fixed) {
      const k = fixed[1]
      out.push({ g: k[0] as Gender, t: e.slice(fixed[0].length), art: !k.endsWith('n') })
      continue
    }
    for (const [i, g] of (['m', 'f'] as const).entries()) {
      out.push({ g, t: e.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, a, b) => (i === 0 ? a : b)), art: true })
    }
  }
  return out
}
const np = (src: readonly string[]) => ({ kind: 'np' as const, items: expand(src) })
const tx = (items: readonly string[]) => ({ kind: 'text' as const, items })
type Bank = ReturnType<typeof np> | ReturnType<typeof tx>

const CHARS = expand(CHARS_SRC)
const THINGS = expand(THINGS_SRC), ANIMALS = expand(ANIMALS_SRC), FOODS = expand(FOODS_SRC), PLANTS = expand(PLANTS_SRC)

/** nome do espaço -> banco */
export const SLOT_BANK: Record<string, Bank> = {
  P: { kind: 'np', items: CHARS }, Q: { kind: 'np', items: CHARS }, R: { kind: 'np', items: CHARS },
  S: tx(SITS), C: tx(COMPS), L: np(PLACES_SRC), D: np(EVENTS_SRC),
  E: tx(ENDS), M: tx(MODES), MP: tx(MODES_PESSOA), Z: tx(FALAS), N: tx(NUMS), T: tx(T_ACTION), U: tx(T_STATE),
  O: { kind: 'np', items: THINGS }, A: { kind: 'np', items: ANIMALS }, F: { kind: 'np', items: FOODS }, G: { kind: 'np', items: PLANTS },
  X: np(FIXABLES_SRC), W: { kind: 'np', items: [...THINGS, ...ANIMALS, ...FOODS, ...PLANTS] },
  Vt: tx(V_TRANSFER), Va: tx(V_ANIMAL), Vg: tx(V_PLANT), Vf: tx(V_FOOD), Vx: tx(V_FIX), Vp: tx(V_PERSON), Vo: tx(V_THING), Vs: tx(V_SPEAK),
}
const bankSize = (name: string) => SLOT_BANK[name].items.length

// ---------------------------------------------------------------- moldes
export const PREMISE_TEMPLATES: readonly string[] = [
  '{P} descobre que {S}, bem no meio de {L}.',
  '{L:em}, {P} percebe que {S}.',
  '{P} acorda e percebe que {S}. Para piorar, {C}.',
  'Ninguém entende por que {S}. Só {P}, que está {L:em}, desconfia do motivo.',
  '{P} chega {L:a} justamente quando {S}.',
  'Tudo começa quando {S}, e {P} é {P?o primeiro|a primeira} a perceber.',
  '{P} jura que {S}. Ninguém acredita e, para piorar, {C}.',
  '{P} nunca acreditou em nada disso, mas hoje {S}.',
  '{P} e {Q} estão {L:em} quando {S}.',
  '{P} e {Q} têm uma única missão: descobrir por que {S}.',
  'É sábado de manhã e {P} está {L:em}. {S}, e ninguém parece se importar.',
  '{P} é chamad{P?o|a} às pressas {L:a}: {S}.',
  'O dia {P:de} começa mal: {S}.',
  '{P} decide ir até {L}, mesmo sabendo que {S}.',
  'Pela manhã, {P} recebe um bilhete anônimo: “{S}.” Ninguém sabe quem escreveu.',
  '{P} só queria um dia tranquilo {L:em}. Então {S}.',
  'A notícia corre: {S}. {P} é quem mais se assusta.',
  '{P} está há três dias tentando entender por que {S}.',
  '{P} planejou tudo com cuidado, mas {S}. Para piorar, {C}.',
  '{P} está {L:em}, onde, desde ontem, {S}.',
  '{S}. {P} é a única pessoa {L:em} que sabe o porquê, e ainda por cima {C}.',
  'Quando {S}, {P} acha que é pegadinha. Mas {C}.',
  '{D:em}, {P} e {Q} descobrem que {S}.',
  'Durante {D}, {P} percebe que {S}. Só que {C}.',
]

export const GOAL_TEMPLATES: readonly { fam: Family; t: string }[] = [
  // fim
  { fam: 'fim', t: 'Faça a história terminar {E}.' },
  { fam: 'fim', t: 'Faça a história acabar {E}.' },
  { fam: 'fim', t: 'Faça a história chegar ao fim {E}.' },
  { fam: 'fim', t: 'Faça a história terminar {E}, deixando {O} à vista.' },
  // alguém precisa fazer algo ("MP" = jeito da pessoa, vai entre vírgulas; "M" = circunstância, vai no fim)
  { fam: 'alguem', t: 'Faça alguém {Vt} {O} {Vt:prep} {R}.' },
  { fam: 'alguem', t: 'Faça alguém, {MP}, {Vt} {O} {Vt:prep} {R}.' },
  { fam: 'alguem', t: 'Faça alguém {Va} {A} {M}.' },
  { fam: 'alguem', t: 'Faça alguém, {MP}, {Va} {A}.' },
  { fam: 'alguem', t: 'Faça alguém {Vf} {F} {M}.' },
  { fam: 'alguem', t: 'Faça alguém {Vg} {G} {M}.' },
  { fam: 'alguem', t: 'Faça alguém {Vx} {X} {M}.' },
  { fam: 'alguem', t: 'Faça alguém {Vp} {R}.' },
  { fam: 'alguem', t: 'Faça alguém, {MP}, {Vp} {R}.' },
  // um personagem
  { fam: 'personagem', t: 'Faça um personagem {U}.' },
  { fam: 'personagem', t: 'Faça um personagem {T}.' },
  { fam: 'personagem', t: 'Faça um personagem {T} {M}.' },
  { fam: 'personagem', t: 'Faça um personagem, {MP}, {T}.' },
  // um objeto ou bicho na trama
  { fam: 'objeto', t: 'Faça a história incluir {W}.' },
  { fam: 'objeto', t: 'Faça alguém {Vo} {O} {M}.' },
  { fam: 'objeto', t: 'Faça {O:o} mudar de mãos três vezes.' },
  { fam: 'objeto', t: 'Faça {O:o} ser perdid{O?o|a} e depois achad{O?o|a}.' },
  // uma fala
  { fam: 'fala', t: 'Faça alguém dizer {Z}.' },
  { fam: 'fala', t: 'Faça um personagem repetir {Z} {N} vezes.' },
  { fam: 'fala', t: 'Faça alguém {Vs} {Z} {M}.' },
  { fam: 'fala', t: 'Faça alguém, {MP}, {Vs} {Z}.' },
  { fam: 'fala', t: 'Faça a última frase da história ser {Z}.' },
  { fam: 'fala', t: 'Faça alguém responder {Z} quando perguntarem as horas.' },
  // uma cena
  { fam: 'cena', t: 'Faça a história passar por {L}.' },
  { fam: 'cena', t: 'Faça a história acontecer, em parte, {L:em}.' },
  { fam: 'cena', t: 'Faça alguém chegar atrasado {D:a}.' },
  { fam: 'cena', t: 'Faça dois personagens se encontrarem {L:em}.' },
  { fam: 'cena', t: 'Faça alguém ficar preso {L:em}.' },
  { fam: 'cena', t: 'Faça alguém se perder {L:em}.' },
  { fam: 'cena', t: 'Faça alguém {Vo} {O} {L:em}.' },
  { fam: 'cena', t: 'Faça alguém improvisar um discurso {D:em}.' },
]

// ---------------------------------------------------------------- análise dos moldes
const TOKEN = /\{([A-Za-z]+)(?::([a-z]+))?(?:\?([^{}|]*)\|([^{}|]*))?\}/g
interface Tpl { text: string; slots: string[]; fam?: Family; distinct: [string, string] | null }
function analyse(text: string, fam?: Family): Tpl {
  const slots: string[] = []
  for (const m of text.matchAll(TOKEN)) if (!slots.includes(m[1])) slots.push(m[1])
  for (const s of slots) if (!SLOT_BANK[s]) throw new Error(`molde "${text}": espaço desconhecido {${s}}`)
  return { text, slots, fam, distinct: slots.includes('P') && slots.includes('Q') ? ['P', 'Q'] : null }
}
const PT: Tpl[] = PREMISE_TEMPLATES.map((t) => analyse(t))
const GT: Tpl[] = GOAL_TEMPLATES.map((t) => analyse(t.t, t.fam))

function tplCount(t: Tpl): number {
  let n = 1
  for (const s of t.slots) n *= bankSize(s)
  if (t.distinct) n = (n / bankSize('Q')) * (bankSize('Q') - 1)
  return n
}
/** Quantos pontos de partida distintos o gerador consegue montar (sem contar os curados). */
export const countPremises = () => PT.reduce((a, t) => a + tplCount(t), 0)
/** Quantos objetivos distintos o gerador consegue montar (sem contar os curados). */
export const countGoals = () => GT.reduce((a, t) => a + tplCount(t), 0)
export const countGoalsByFamily = (): Record<Family, number> => {
  const r = Object.fromEntries(FAMILIES.map((f) => [f, 0])) as Record<Family, number>
  GT.forEach((t) => { r[t.fam!] += tplCount(t) })
  return r
}
export const premiseTemplateCount = () => PT.length
export const goalTemplateCount = () => GT.length
export const BANK_SIZES: Record<string, number> = Object.fromEntries(Object.keys(SLOT_BANK).map((k) => [k, bankSize(k)]))
/** Total de verbos/predicados nos bancos de ação (para conferir "≥ 100 verbos"). */
export const VERB_COUNT = [V_TRANSFER, V_ANIMAL, V_PLANT, V_FOOD, V_FIX, V_PERSON, V_THING, V_SPEAK].reduce((a, b) => a + b.length, 0)

// ---------------------------------------------------------------- renderização
const ART = {
  um: { m: 'um', f: 'uma' }, o: { m: 'o', f: 'a' }, em_um: { m: 'num', f: 'numa' }, em_o: { m: 'no', f: 'na' },
  de_o: { m: 'do', f: 'da' }, de_um: { m: 'de um', f: 'de uma' }, a_o: { m: 'ao', f: 'à' }, a_um: { m: 'a um', f: 'a uma' },
  por_o: { m: 'pelo', f: 'pela' }, por_um: { m: 'por um', f: 'por uma' }, para_um: { m: 'para um', f: 'para uma' },
}
const headOf = (n: NP) => (n.art ? n.t.split(' ')[0] : n.t.split(',')[0])

export function renderNP(n: NP, mod = ''): string {
  const g = n.g
  const head = mod.startsWith('h') && mod !== 'h' ? headOf(n) : n.t
  const m = mod.startsWith('h') ? mod.slice(1) : mod
  const s = head
  if (m === 'bare') return s
  if (m === 'ele') return g === 'm' ? 'ele' : 'ela'
  if (m === 'dele') return g === 'm' ? 'dele' : 'dela'
  if (!n.art) { // nome próprio: sem artigo
    const pre: Record<string, string> = { em: 'em ', no: 'em ', do: 'de ', de: 'de ', a: 'a ', ao: 'a ', por: 'por ', pelo: 'por ', para: 'para ' }
    return (pre[m] ?? '') + s
  }
  switch (m) {
    case '': return `${ART.um[g]} ${s}`
    case 'o': return `${ART.o[g]} ${s}`
    case 'em': return `${ART.em_um[g]} ${s}`
    case 'no': return `${ART.em_o[g]} ${s}`
    case 'do': return `${ART.de_o[g]} ${s}`
    case 'de': return `${ART.de_um[g]} ${s}`
    case 'a': return `${ART.a_um[g]} ${s}`
    case 'ao': return `${ART.a_o[g]} ${s}`
    case 'por': return `${ART.por_um[g]} ${s}`
    case 'pelo': return `${ART.por_o[g]} ${s}`
    case 'para': return `${ART.para_um[g]} ${s}`
  }
  throw new Error('modificador desconhecido: ' + mod)
}

type Pick = Record<string, number>
function fill(text: string, pick: Pick, depth = 0): string {
  if (depth > 3) throw new Error('recursão demais em ' + text)
  return text.replace(TOKEN, (_all, name: string, mod: string | undefined, a: string | undefined, b: string | undefined) => {
    const bank = SLOT_BANK[name]
    const i = pick[name]
    if (bank.kind === 'np') {
      const n = bank.items[i] as NP
      if (a !== undefined) return n.g === 'm' ? a : b!
      return renderNP(n, mod ?? '')
    }
    const raw = bank.items[i] as string
    const [main, aux] = raw.split('>')
    const t = mod === 'prep' ? (aux ?? '') : main
    return fill(t, pick, depth + 1)
  })
}
/** Primeira letra maiúscula no começo, depois de ". ", "! ", "? " e de ': “'. */
export function capitalize(s: string): string {
  const up = (c: string) => c.toLocaleUpperCase('pt-BR')
  return s.replace(/(^|[.!?]\s+|:\s+“)(\p{L})/gu, (_m, pre: string, c: string) => pre + up(c))
}
function renderTpl(t: Tpl, pick: Pick): string {
  return capitalize(fill(t.text, pick).replace(/\s+/g, ' ').replace(/\s+([,.!?:])/g, '$1').trim())
}

// ---------------------------------------------------------------- ids
const b36 = (n: number) => n.toString(36)
function makeId(kind: 'p' | 'g', ti: number, t: Tpl, pick: Pick): string {
  return `${kind}${ti}:${t.slots.map((s) => b36(pick[s])).join('.')}`
}
function parseId(id: string): { kind: 'p' | 'g'; ti: number; pick: Pick } | null {
  const m = /^([pg])(\d+):([0-9a-z.]+)$/.exec(id)
  if (!m) return null
  const kind = m[1] as 'p' | 'g', ti = +m[2]
  const t = (kind === 'p' ? PT : GT)[ti]
  if (!t) return null
  const parts = m[3].split('.')
  if (parts.length !== t.slots.length) return null
  const pick: Pick = {}
  for (let k = 0; k < t.slots.length; k++) {
    const n = parseInt(parts[k], 36)
    if (!Number.isInteger(n) || n < 0 || n >= bankSize(t.slots[k])) return null
    pick[t.slots[k]] = n
  }
  if (t.distinct && pick.P === pick.Q) return null
  return { kind, ti, pick }
}

export interface Drawn {
  id: string
  text: string
  /** Entidades usadas (para a memória de repetição entre histórias seguidas). */
  ents: string[]
  family?: Family
  curated: boolean
}

/** Remonta o enunciado a partir do id. null se o id não for deste gerador. */
export function renderId(id: string): Drawn | null {
  const p = parseId(id)
  if (!p) return null
  const t = (p.kind === 'p' ? PT : GT)[p.ti]
  return { id, text: renderTpl(t, p.pick), ents: entsOf(t, p.pick), family: t.fam, curated: false }
}
function entsOf(t: Tpl, pick: Pick): string[] {
  const out: string[] = []
  for (const s of t.slots) {
    if (s === 'P' || s === 'Q') out.push('P:' + pick[s])
    else if (s === 'L' || s === 'D') out.push(s + ':' + pick[s])
  }
  return out
}

function pickIndexes(t: Tpl, rng: Rng): Pick {
  const pick: Pick = {}
  for (const s of t.slots) pick[s] = Math.floor(rng() * bankSize(s))
  if (t.distinct) while (pick.Q === pick.P) pick.Q = Math.floor(rng() * bankSize('Q'))
  return pick
}

// ---------------------------------------------------------------- curados (escritos à mão)
function hash(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(36)
}
export const curatedId = (kind: 'p' | 'g', text: string) => `c${kind}:${hash(text)}`

export function curatedFamily(text: string): Family {
  if (/^Faça a história (terminar|acabar)/.test(text)) return 'fim'
  if (/^Faça a história (passar por|acontecer)/.test(text)) return 'cena'
  if (/^Faça (a história|aparecer|a lua|a chuva)/.test(text)) return 'objeto'
  if (/^Faça (um personagem|alguém) (dizer|repetir)/.test(text) || /“/.test(text)) return 'fala'
  if (/^Faça alguém/.test(text)) return 'alguem'
  if (/^Faça um (personagem|vizinho|papagaio)/.test(text)) return 'personagem'
  return 'objeto'
}
const CURATED_P: Drawn[] = PREMISES.map((text) => ({ id: curatedId('p', text), text, ents: [], curated: true }))
const CURATED_G: Drawn[] = GOALS.map((text) => ({ id: curatedId('g', text), text, ents: [], family: curatedFamily(text), curated: true }))
export const curatedPremises = (): readonly Drawn[] => CURATED_P
export const curatedGoals = (): readonly Drawn[] => CURATED_G

// ---------------------------------------------------------------- sorteio
/** Quantos curados (por sorteio) entram misturados: ~25% das vezes, enquanto houver curados não usados. */
export const CURATED_SHARE = 0.25
/** Quantas das últimas histórias o gerador lembra (personagem/lugar) para não repetir em seguida. */
export const RECENT_MEMORY = 20
export interface Recent { ents: string[] }
export const emptyRecent = (): Recent => ({ ents: [] })
/** Acrescenta as entidades de um sorteio, mantendo só as últimas RECENT_MEMORY histórias (≈ 3 entidades cada). */
export function pushRecent(r: Recent | undefined, ents: string[]): Recent {
  return { ents: [...(r?.ents ?? []), ...ents].slice(-RECENT_MEMORY * 3) }
}

export interface DrawOpts { used?: ReadonlySet<string>; recent?: Recent; curatedShare?: number }

const pickOne = <T,>(a: readonly T[], rng: Rng): T => a[Math.floor(rng() * a.length)]

/** Sorteia um ponto de partida nunca usado, evitando personagem/lugar das últimas histórias. */
export function drawPremise(rng: Rng, o: DrawOpts = {}): Drawn {
  const used = o.used ?? new Set<string>()
  const share = o.curatedShare ?? CURATED_SHARE
  const free = CURATED_P.filter((c) => !used.has(c.id))
  if (free.length && rng() < share) return pickOne(free, rng)
  const recent = new Set(o.recent?.ents ?? [])
  for (let attempt = 0; attempt < 400; attempt++) {
    const ti = Math.floor(rng() * PT.length)
    const t = PT[ti]
    const pick = pickIndexes(t, rng)
    const id = makeId('p', ti, t, pick)
    if (used.has(id)) continue
    const ents = entsOf(t, pick)
    if (attempt < 300 && ents.some((e) => recent.has(e))) continue // nas últimas tentativas aceita repetir entidade (nunca o enunciado)
    return { id, text: renderTpl(t, pick), ents, curated: false }
  }
  throw new Error('não consegui sortear um ponto de partida inédito')
}

const GT_BY_FAMILY: Record<Family, number[]> = Object.fromEntries(FAMILIES.map((f) => [f, GT.map((t, i) => (t.fam === f ? i : -1)).filter((i) => i >= 0)])) as Record<Family, number[]>

/** Um objetivo gerado de uma família. */
export function drawGoalOfFamily(rng: Rng, fam: Family, avoid: ReadonlySet<string> = new Set(), avoidText: ReadonlySet<string> = new Set()): Drawn {
  for (let attempt = 0; attempt < 400; attempt++) {
    const ti = pickOne(GT_BY_FAMILY[fam], rng)
    const t = GT[ti]
    const pick = pickIndexes(t, rng)
    const id = makeId('g', ti, t, pick)
    if (avoid.has(id)) continue
    const text = renderTpl(t, pick)
    if (avoidText.has(text)) continue
    return { id, text, ents: [], family: fam, curated: false }
  }
  throw new Error('não consegui sortear um objetivo inédito')
}

/** Dois objetivos de famílias diferentes, nunca usados, ~25% curados. */
export function drawGoalPair(rng: Rng, o: DrawOpts = {}): [Drawn, Drawn] {
  const used = o.used ?? new Set<string>()
  const share = o.curatedShare ?? CURATED_SHARE
  const one = (fam: Family, taken: ReadonlySet<string>): Drawn => {
    const all = CURATED_G.filter((c) => c.family === fam)
    const free = all.filter((c) => !used.has(c.id) && !taken.has(c.id))
    // só mistura curado se a família tem curados suficientes para as iscas também serem curadas (iscas sempre do mesmo estilo)
    if (all.length >= 6 && free.length && rng() < share) return pickOne(free, rng)
    return drawGoalOfFamily(rng, fam, new Set([...used, ...taken]))
  }
  const f1 = pickOne(FAMILIES, rng)
  const f2 = pickOne(FAMILIES.filter((f) => f !== f1), rng)
  const g1 = one(f1, new Set())
  const g2 = one(f2, new Set([g1.id]))
  return [g1, g2]
}

/**
 * Iscas da acusação: `n` objetivos da MESMA família do real e do mesmo estilo (se o real é curado, as iscas
 * são curadas sempre que houver; senão, geradas), todos diferentes entre si e de `exclude` (os dois objetivos reais).
 */
export function drawDecoys(rng: Rng, real: Drawn, n: number, exclude: ReadonlySet<string>, used: ReadonlySet<string> = new Set()): Drawn[] {
  const fam = real.family ?? curatedFamily(real.text)
  const taken = new Set<string>([...exclude, real.id])
  const texts = new Set<string>([real.text])
  const out: Drawn[] = []
  if (real.curated) {
    const cs = CURATED_G.filter((c) => c.family === fam && !taken.has(c.id))
    const fresh = cs.filter((c) => !used.has(c.id))
    const pool = shuffleInPlace(fresh.length >= n ? fresh : cs, rng)
    for (const c of pool) { if (out.length >= n) break; out.push(c); taken.add(c.id); texts.add(c.text) }
  }
  while (out.length < n) {
    const d = drawGoalOfFamily(rng, fam, new Set([...taken, ...used]), texts)
    out.push(d); taken.add(d.id); texts.add(d.text)
  }
  return out
}
function shuffleInPlace<T>(a: T[], rng: Rng): T[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}

/** Todos os ids do espaço de um molde, em ordem (para provar contagem/unicidade em testes). */
export function* enumerate(kind: 'p' | 'g', ti: number): Generator<Drawn> {
  const t = (kind === 'p' ? PT : GT)[ti]
  const sizes = t.slots.map(bankSize)
  const idx = t.slots.map(() => 0)
  for (;;) {
    const pick: Pick = {}
    t.slots.forEach((s, k) => (pick[s] = idx[k]))
    if (!t.distinct || pick.P !== pick.Q) yield { id: makeId(kind, ti, t, pick), text: renderTpl(t, pick), ents: entsOf(t, pick), family: t.fam, curated: false }
    let k = idx.length - 1
    while (k >= 0 && ++idx[k] >= sizes[k]) idx[k--] = 0
    if (k < 0) return
  }
}
