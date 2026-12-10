// Regras do Encontro às Cegas Cruzado: estado + ação -> novo estado. Sem React, sem rede, sem relógio:
// quem chama passa `now` (ms). Tudo é determinístico (a semente mora no estado).
import { dayDiff, fmtRemaining, minutesOfDay, zoned } from '../../lib/clock'
import { carta } from './cartas'
import { gerarRoteiros, mulberry32 } from './generator'
import type { Roteiro } from './tipos'

export const GAME = 'encontro' as const
export const DURACOES = [120, 150, 180, 210, 240] as const
export const PONTOS_POR_ACERTO = 5
export const ESCOLHAS_POR_PESSOA = 2

export type Fase = 'cartas' | 'roteiros' | 'pronto' | 'adivinha' | 'fim'

export interface Resultado {
  /** Acertos de cada um (quantas das 2 cartas do outro adivinhou). */
  acertos: Record<string, number>
  carinhos: Record<string, number>
  /** Quem acertou mais (null = empate). */
  vencedor: string | null
}

export interface Encontro {
  v: 1
  id: string
  criadoPor: string
  criadoEm: number
  seed: number
  /** Instante do início (ms). */
  inicio: number
  duracaoMin: number
  cidade: string
  tz: string
  /** Os dois membros, em ordem alfabética de id. */
  membros: [string, string]
  /** As 3 cartas sorteadas para cada um. Qual das 3 cada um escolheu é segredo (ver useSecrets). */
  maos: Record<string, string[]>
  fase: Fase
  roteiros?: Roteiro[]
  avisos?: string[]
  /** Índice do roteiro escolhido depois dos vetos. */
  escolhido?: number
  /** true se os dois vetaram o mesmo e o app sorteou entre os 2 restantes. */
  sorteado?: boolean
  /** Envelope (índice) -> quem já tocou Feito. */
  feitos: Record<string, string[]>
  /** Envelope (índice) -> quem já abriu. */
  lidos: Record<string, string[]>
  palpites?: Record<string, string[]>
  resultado?: Resultado
}

/** Chaves de segredos e fotos do encontro. */
export const kCartas = (id: string) => `${id}-cartas`
export const kVeto = (id: string) => `${id}-veto`
export const kPalpite = (id: string) => `${id}-palpite`
export const kFoto = (id: string, idx: number) => `${id}-${idx}`
export const PONTEIRO = 'atual'

export interface Ponteiro { id: string }

export function novoId(now: number): string { return 'e' + now.toString(36) }

export interface NovoEncontro {
  id: string; now: number; criadoPor: string; seed: number
  inicio: number; duracaoMin: number; cidade: string; tz: string
  membros: [string, string]
  /** As duas mãos (3 cartas cada), na ordem de `membros` ordenados. */
  maos: [string[], string[]]
}

export function criarEncontro(p: NovoEncontro): Encontro {
  const membros = [...p.membros].sort() as [string, string]
  if (membros[0] === membros[1]) throw new Error('São necessárias duas pessoas')
  if (!(DURACOES as readonly number[]).includes(p.duracaoMin)) throw new Error('Duração inválida')
  if (p.inicio <= p.now) throw new Error('O encontro precisa ser no futuro')
  return {
    v: 1, id: p.id, criadoPor: p.criadoPor, criadoEm: p.now, seed: p.seed, inicio: p.inicio, duracaoMin: p.duracaoMin,
    cidade: p.cidade.trim(), tz: p.tz, membros, maos: { [membros[0]]: p.maos[0], [membros[1]]: p.maos[1] },
    fase: 'cartas', feitos: {}, lidos: {},
  }
}

export const inicioMin = (e: Encontro) => minutesOfDay(e.inicio, e.tz)
export const outro = (e: Encontro, me: string) => (e.membros[0] === me ? e.membros[1] : e.membros[0])

/** Muda o dia (e a hora) do encontro enquanto ele ainda não começou. */
export function remarcar(e: Encontro, inicio: number, now: number): Encontro {
  if (e.fase === 'fim' || e.fase === 'adivinha' || now >= e.inicio) return e
  if (inicio <= now) throw new Error('O encontro precisa ser no futuro')
  return inicio === e.inicio ? e : { ...e, inicio }
}

// ------------------------------------------------------------------------------------------------ cartas
export function escolhaValida(e: Encontro, me: string, ids: string[]): boolean {
  const mao = e.maos[me]
  return !!mao && ids.length === ESCOLHAS_POR_PESSOA && new Set(ids).size === ids.length && ids.every((i) => mao.includes(i))
}

/** As 4 cartas do roteiro (as 2 escolhidas por cada um), em ordem alfabética. */
export function quatroCartas(e: Encontro, escolhas: Record<string, string[]>): string[] {
  return e.membros.flatMap((m) => escolhas[m] ?? []).sort()
}

/** Com as escolhas dos dois, gera os 3 roteiros. Idempotente: se já tem roteiros, não muda nada. */
export function gerar(e: Encontro, escolhas: Record<string, string[]>): Encontro {
  if (e.roteiros || e.fase !== 'cartas') return e
  for (const m of e.membros) if (!escolhaValida(e, m, escolhas[m] ?? [])) throw new Error('Escolha inválida')
  const r = gerarRoteiros({ seed: e.seed, cartas: quatroCartas(e, escolhas), inicioMin: inicioMin(e), duracaoMin: e.duracaoMin })
  return { ...e, roteiros: r.roteiros, avisos: r.avisos, fase: 'roteiros' }
}

// ------------------------------------------------------------------------------------------------ vetos
/** Resultado dos vetos: com vetos diferentes sobra 1 roteiro; com o mesmo veto, sorteia entre os 2 que sobraram. */
export function resolverVetos(e: Encontro, vetos: Record<string, number>): Encontro {
  if (e.fase !== 'roteiros' || !e.roteiros) return e
  const [a, b] = e.membros.map((m) => vetos[m])
  if (![a, b].every((v) => Number.isInteger(v) && v >= 0 && v < e.roteiros!.length)) throw new Error('Veto inválido')
  let escolhido: number, sorteado = false
  if (a !== b) escolhido = [0, 1, 2].find((i) => i !== a && i !== b)!
  else {
    const sobra = [0, 1, 2].filter((i) => i !== a)
    escolhido = sobra[Math.floor(mulberry32(e.seed ^ 0x5eed)() * sobra.length)]
    sorteado = true
  }
  return { ...e, escolhido, sorteado, fase: 'pronto' }
}

export const roteiroEscolhido = (e: Encontro): Roteiro | null => (e.roteiros && e.escolhido !== undefined ? e.roteiros[e.escolhido] : null)

// ------------------------------------------------------------------------------------------------ o dia
export type Momento = 'cartas' | 'roteiros' | 'espera' | 'dia' | 'adivinha' | 'fim'
/** Em que ponto o encontro está, considerando o horário. */
export function momento(e: Encontro, now: number): Momento {
  if (e.fase === 'pronto') return now >= e.inicio ? 'dia' : 'espera'
  return e.fase
}

const feitoPor = (e: Encontro, idx: number) => e.feitos[idx] ?? []
const lidoPor = (e: Encontro, idx: number) => e.lidos[idx] ?? []
export const feitoPelosDois = (e: Encontro, idx: number) => e.membros.every((m) => feitoPor(e, idx).includes(m))

/** Índice do envelope em andamento (o primeiro que ainda não tem o "Feito" dos dois). */
export function envelopeAtual(e: Encontro): number {
  const n = roteiroEscolhido(e)?.envelopes.length ?? 0
  for (let i = 0; i < n; i++) if (!feitoPelosDois(e, i)) return i
  return n
}
export const jaAbri = (e: Encontro, idx: number, me: string) => lidoPor(e, idx).includes(me)
export const jaFiz = (e: Encontro, idx: number, me: string) => feitoPor(e, idx).includes(me)

export function abrirEnvelope(e: Encontro, idx: number, me: string, now: number): Encontro {
  if (momento(e, now) !== 'dia' || idx !== envelopeAtual(e) || jaAbri(e, idx, me)) return e
  return { ...e, lidos: { ...e.lidos, [idx]: [...lidoPor(e, idx), me] } }
}

/** "Feito": só vale para o envelope atual, depois de aberto. Quando os dois tocam, o próximo pode abrir. */
export function marcarFeito(e: Encontro, idx: number, me: string, now: number): Encontro {
  if (momento(e, now) !== 'dia' || idx !== envelopeAtual(e) || !jaAbri(e, idx, me) || jaFiz(e, idx, me)) return e
  const next: Encontro = { ...e, feitos: { ...e.feitos, [idx]: [...feitoPor(e, idx), me] } }
  if (envelopeAtual(next) >= (roteiroEscolhido(next)?.envelopes.length ?? 0)) next.fase = 'adivinha'
  return next
}

// ------------------------------------------------------------------------------------------------ adivinhação e pontos
export function palpiteValido(e: Encontro, me: string, ids: string[]): boolean {
  const mao = e.maos[outro(e, me)]
  return ids.length === ESCOLHAS_POR_PESSOA && new Set(ids).size === ids.length && ids.every((i) => mao.includes(i))
}

/** Acertos de cada um: quantas das 2 cartas escolhidas pelo outro estavam no palpite. */
export function apurar(e: Encontro, escolhas: Record<string, string[]>, palpites: Record<string, string[]>): Resultado {
  const acertos: Record<string, number> = {}
  const carinhos: Record<string, number> = {}
  for (const m of e.membros) {
    const alvo = escolhas[outro(e, m)] ?? []
    acertos[m] = (palpites[m] ?? []).filter((c) => alvo.includes(c)).length
    carinhos[m] = acertos[m] * PONTOS_POR_ACERTO
  }
  const [a, b] = e.membros
  return { acertos, carinhos, vencedor: acertos[a] === acertos[b] ? null : acertos[a] > acertos[b] ? a : b }
}

export function concluir(e: Encontro, escolhas: Record<string, string[]>, palpites: Record<string, string[]>): Encontro {
  if (e.fase === 'fim') return e
  if (e.fase !== 'adivinha') return e
  return { ...e, palpites, resultado: apurar(e, escolhas, palpites), fase: 'fim' }
}

/** Lançamentos de Carinhos do fim do encontro, com ids determinísticos (rodar duas vezes não duplica). */
export function lancamentos(e: Encontro): { id: string; member_id: string; amount: number; reason: string; game: 'encontro' }[] {
  if (!e.resultado) return []
  return e.membros.filter((m) => e.resultado!.carinhos[m] > 0).map((m) => ({
    id: `encontro:${e.id}:palpite:${m}`, member_id: m, amount: e.resultado!.carinhos[m], game: GAME,
    reason: `Encontro às Cegas: ${e.resultado!.acertos[m]} ${e.resultado!.acertos[m] === 1 ? 'acerto' : 'acertos'}`,
  }))
}

// ------------------------------------------------------------------------------------------------ textos de horário
export function horaCurta(ms: number, tz: string): string {
  const z = zoned(ms, tz)
  return z.minute ? `${z.hour}h${String(z.minute).padStart(2, '0')}` : `${z.hour}h`
}
export function diaSemana(ms: number, tz: string): string {
  return new Date(ms).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: tz })
}
export function dataLonga(ms: number, tz: string): string {
  return new Date(ms).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz })
}
/** "Encontro sábado às 15h: faltam 2 dias". */
export function quando(e: Encontro, now: number): string {
  const dd = dayDiff(now, e.inicio, e.tz)
  const h = horaCurta(e.inicio, e.tz)
  if (now >= e.inicio) return `Encontro de hoje, a partir das ${h}`
  if (dd >= 2) return `Encontro ${diaSemana(e.inicio, e.tz)} às ${h}: faltam ${dd} dias`
  if (dd === 1) return `Encontro amanhã às ${h}`
  return `Encontro hoje às ${h}: faltam ${fmtRemaining(Math.max(60_000, Math.ceil((e.inicio - now) / 60_000) * 60_000))}`
}

export { carta }

/** Link de busca do Google Maps: "<tipo de lugar> em <cidade>". */
export function mapsUrl(busca: string, cidade: string): string {
  const q = cidade.trim() ? `${busca} em ${cidade.trim()}` : busca
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}
