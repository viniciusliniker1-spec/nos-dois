// Lógica pura da Cozinha às Cegas: (estado, ação, agora) -> novo estado. Sem React, sem rede, sem relógio:
// quem chama passa `now` (ms) e, se quiser, um `rng` (para os testes).
import { CARTAS, CARTA_POR_ID } from './cartas'
import type { Carta, EfeitoCarta } from './cartas'
import { POR_ID } from './catalogo'
import { REGRAS, REGRA_POR_ID } from './regras'
import type { Regra, RegraSorteada } from './regras'
import type { Etapa, Nivel, Perigo, Receita } from './tipos'
import { EMOJIS_MAX } from './emojis'

export type PlayerId = string
export type Rng = () => number

// ------------------------------------------------------------------ constantes (fáceis de ajustar)
export const FOLGA_S = 60            // folga somada ao tempo de cada etapa
export const CHANCE_CARTA = 0.4      // chance de uma carta entre duas etapas
export const MAX_FALTANDO = 2        // o sorteio só aceita receitas a que faltem até 2 ingredientes
export const TROCAS_MAX = 4          // quantas vezes o Chef pode sortear outra receita antes de começar
export const NOTA_MIN = 1
export const NOTA_MAX = 5
export const BONUS_MASTER = 10
export const PARTICIPAR_MASTER = 5

const pick = <T,>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]
export function embaralhar<T>(arr: readonly T[], rng: Rng): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// ------------------------------------------------------------------ geladeira e sorteio de receita
/** Ingredientes obrigatórios (do catálogo) que não estão na geladeira. Itens fora do catálogo (receitas da família) nunca contam como faltando. */
export function faltandoDe(r: Receita, geladeira: readonly string[]): string[] {
  const tem = new Set(geladeira)
  return r.ingredientes.filter((i) => !i.opcional && POR_ID[i.id] && !tem.has(i.id)).map((i) => i.id)
}
export interface Candidata { receita: Receita; faltando: string[] }
export interface FiltroReceita { nivel?: Nivel | 'qualquer' | 'familia'; excluir?: readonly string[] }
/** Receitas compatíveis com a geladeira (faltando no máximo MAX_FALTANDO). */
export function candidatas(receitas: readonly Receita[], geladeira: readonly string[], filtro: FiltroReceita = {}): Candidata[] {
  const ex = new Set(filtro.excluir ?? [])
  return receitas
    .filter((r) => !ex.has(r.id))
    .filter((r) => !filtro.nivel || filtro.nivel === 'qualquer' || (filtro.nivel === 'familia' ? !!r.familia : r.nivel === filtro.nivel))
    .map((receita) => ({ receita, faltando: faltandoDe(receita, geladeira) }))
    .filter((c) => c.faltando.length <= MAX_FALTANDO)
}
/**
 * Sorteia uma receita compatível. Evita as `recentes` enquanto houver alternativa e prefere as que não faltam nada
 * (peso 3 para as completas, 1 para as que faltam 1 ou 2 itens).
 */
export function sortearReceita(receitas: readonly Receita[], geladeira: readonly string[], rng: Rng, filtro: FiltroReceita & { recentes?: readonly string[] } = {}): Candidata | null {
  let pool = candidatas(receitas, geladeira, filtro)
  if (!pool.length) return null
  const rec = new Set(filtro.recentes ?? [])
  const frescas = pool.filter((c) => !rec.has(c.receita.id))
  if (frescas.length) pool = frescas
  const pesos = pool.map((c) => (c.faltando.length === 0 ? 3 : 1))
  let t = rng() * pesos.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) { t -= pesos[i]; if (t < 0) return pool[i] }
  return pool[pool.length - 1]
}

// ------------------------------------------------------------------ regras
/** Em etapa com perigo, só regras leves. */
export function regrasPermitidas(perigo?: Perigo): Regra[] { return REGRAS.filter((r) => !perigo || r.leve) }
const CONFLITOS = new Set(['sim-nao|so-perguntas', 'sim-nao|sem-sim-nao', 'estilo-tv|sotaque', 'sem-nomes|sem-apontar', 'cinco-palavras|cinco-lentos', 'elogio|cinco-palavras', 'resumo-final|cinco-palavras', 'repete|resumo-final'])
export function compativeis(a: string, b: string): boolean {
  return a !== b && !CONFLITOS.has(`${a}|${b}`) && !CONFLITOS.has(`${b}|${a}`)
}
function sortearRegraDe(pool: Regra[], usadas: readonly string[], rng: Rng): RegraSorteada {
  const fresh = pool.filter((r) => !usadas.includes(r.id))
  const r = pick(fresh.length ? fresh : pool, rng)
  return r.variantes ? { id: r.id, v: pick(r.variantes, rng) } : { id: r.id }
}
export function sortearRegra(perigo: Perigo | undefined, usadas: readonly string[], rng: Rng, excluir: readonly string[] = []): RegraSorteada {
  return sortearRegraDe(regrasPermitidas(perigo).filter((r) => !excluir.includes(r.id)), usadas, rng)
}
/** Segunda regra para a carta "regra dupla": leve, sem teclado e compatível com a primeira. */
export function sortearRegraDupla(primeira: RegraSorteada, usadas: readonly string[], rng: Rng): RegraSorteada {
  const base = REGRAS.filter((r) => r.leve && !r.teclado && compativeis(primeira.id, r.id))
  return sortearRegraDe(base, usadas, rng)
}
/** Para a carta "regra dupla" a primeira regra também não pode ser a do teclado nem a de duração limitada. */
function primeiraDeDupla(perigo: Perigo | undefined, usadas: readonly string[], rng: Rng): RegraSorteada {
  return sortearRegraDe(regrasPermitidas(perigo).filter((r) => !r.teclado && !r.duracao), usadas, rng)
}

// ------------------------------------------------------------------ cartas
export function cartasPermitidas(perigoProxima?: Perigo): Carta[] { return CARTAS.filter((c) => !perigoProxima || c.leve) }
export function sortearCarta(perigoProxima: Perigo | undefined, usadas: readonly string[], rng: Rng): Carta {
  const pool = cartasPermitidas(perigoProxima)
  const fresh = pool.filter((c) => !usadas.includes(c.id))
  return pick(fresh.length ? fresh : pool, rng)
}

// ------------------------------------------------------------------ estado da sessão (Chef + Cozinheiro)
export type Fase = 'ocioso' | 'preparo' | 'cozinhando' | 'foto' | 'notas' | 'fim'
export interface Notas { sabor: number; aparencia: number; risadas: number }

export interface Sessao {
  id: string
  seq: number
  fase: Fase
  players: [PlayerId, PlayerId]
  names: Record<PlayerId, string>
  chef: PlayerId
  cozinheiro: PlayerId
  receita: Receita | null
  faltando: string[]
  etapa: number
  /** instante em que a contagem da etapa começou; null enquanto há carta ou escolha pendente */
  inicio: number | null
  /** segundos somados (ou tirados) ao tempo da etapa por carta */
  extra: number
  regra: RegraSorteada | null
  regra2: RegraSorteada | null
  regraParada: boolean
  /** segundos de silêncio total no começo da etapa */
  silencio: number
  carta: string | null
  escolha: { quem: PlayerId; opcoes: RegraSorteada[] } | null
  cartasUsadas: string[]
  regrasUsadas: string[]
  /** índice da última etapa que teve carta */
  ultimaCarta: number
  trocas: number
  rerolls: number
  emojis: string[]
  fotos: string[]
  notas: Record<PlayerId, Notas>
  carinhos: number | null
  /** receitas feitas há pouco (para não repetir) */
  recentes: string[]
  /** filtro de nível usado no sorteio (vale também para "sortear outra") */
  filtro: Nivel | 'qualquer' | 'familia'
  criadoEm: number
}

export type Acao =
  | { type: 'comecar'; by: PlayerId }
  | { type: 'trocar_receita'; by: PlayerId; receita: Receita; faltando: string[] }
  | { type: 'avancar'; by: PlayerId }
  | { type: 'carta_ok'; by: PlayerId }
  | { type: 'escolher'; by: PlayerId; regra: string }
  | { type: 'parar_regra'; by: PlayerId }
  | { type: 'emoji'; by: PlayerId; emoji: string }
  | { type: 'emoji_voltar'; by: PlayerId }
  | { type: 'emoji_limpar'; by: PlayerId }
  | { type: 'foto'; by: PlayerId; id: string }
  | { type: 'fotos_ok'; by: PlayerId }
  | { type: 'nota'; by: PlayerId; notas: Notas }
  | { type: 'encerrar'; by: PlayerId }

export const outro = (s: Pick<Sessao, 'players'>, id: PlayerId): PlayerId => (s.players[0] === id ? s.players[1] : s.players[0])
export const etapaAtual = (s: Sessao): Etapa | null => s.receita?.etapas[s.etapa] ?? null
export const totalEtapas = (s: Sessao): number => s.receita?.etapas.length ?? 0

/** Cria a sessão na fase `preparo`. O Chef vê a receita; o Cozinheiro não. */
export function novaSessao(p: {
  id: string; players: [PlayerId, PlayerId]; names: Record<PlayerId, string>; chef: PlayerId
  receita: Receita; faltando: string[]; recentes?: string[]; filtro?: Sessao['filtro']; now: number
}): Sessao {
  return {
    id: p.id, seq: 0, fase: 'preparo', players: p.players, names: p.names,
    chef: p.chef, cozinheiro: p.players[0] === p.chef ? p.players[1] : p.players[0],
    receita: p.receita, faltando: p.faltando, etapa: 0, inicio: null, extra: 0,
    regra: null, regra2: null, regraParada: false, silencio: 0, carta: null, escolha: null,
    cartasUsadas: [], regrasUsadas: [], ultimaCarta: -9, trocas: 0, rerolls: 0, emojis: [], fotos: [], notas: {},
    carinhos: null, recentes: p.recentes ?? [], filtro: p.filtro ?? 'qualquer', criadoEm: p.now,
  }
}
/** Sorteia quem é o Chef. */
export function sortearChef(players: [PlayerId, PlayerId], rng: Rng): PlayerId { return players[rng() < 0.5 ? 0 : 1] }

const bump = (s: Sessao): Sessao => ({ ...s, seq: s.seq + 1 })
const nota = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= NOTA_MIN && n <= NOTA_MAX

/** Começa a contagem de uma etapa (depois de carta, escolha ou direto). Sorteia a(s) regra(s) respeitando o perigo da etapa. */
function comecarEtapa(s: Sessao, now: number, rng: Rng, efeito: EfeitoCarta | null, carta: Carta | null): Sessao {
  const perigo = etapaAtual(s)?.perigo
  const base: Sessao = { ...s, carta: null, escolha: null, regra: null, regra2: null, regraParada: false, silencio: 0, extra: 0, inicio: now }
  switch (efeito) {
    case 'dica': case 'sem-regra':
      return base
    case 'tempo':
      return withUsada({ ...base, extra: carta?.segundos ?? 0 }, sortearRegra(perigo, s.regrasUsadas, rng))
    case 'silencio':
      return withUsada({ ...base, silencio: carta?.segundos ?? 30 }, sortearRegra(perigo, s.regrasUsadas, rng))
    case 'dupla': {
      const a = primeiraDeDupla(perigo, s.regrasUsadas, rng)
      const b = sortearRegraDupla(a, s.regrasUsadas, rng)
      return { ...base, regra: a, regra2: b, regrasUsadas: [...s.regrasUsadas, a.id, b.id] }
    }
    case 'escolher': {
      const ids: string[] = []
      const opcoes: RegraSorteada[] = []
      for (let i = 0; i < 3; i++) { const r = sortearRegra(perigo, s.regrasUsadas, rng, ids); ids.push(r.id); opcoes.push(r) }
      return { ...base, inicio: null, escolha: { quem: carta?.quem === 'chef' ? s.chef : s.cozinheiro, opcoes } }
    }
    default:
      return withUsada(base, sortearRegra(perigo, s.regrasUsadas, rng))
  }
}
const withUsada = (s: Sessao, r: RegraSorteada): Sessao => ({ ...s, regra: r, regrasUsadas: [...s.regrasUsadas, r.id] })

/** Aplica uma ação. Ação inválida para o estado atual (ou de quem não pode) devolve o próprio `s`. */
export function reduzir(s: Sessao, a: Acao, now: number, rng: Rng = Math.random): Sessao {
  const souChef = a.by === s.chef
  switch (a.type) {
    case 'trocar_receita': {
      if (s.fase !== 'preparo' || !souChef || s.rerolls >= TROCAS_MAX) return s
      return bump({ ...s, receita: a.receita, faltando: a.faltando, rerolls: s.rerolls + 1 })
    }
    case 'comecar': {
      if (s.fase !== 'preparo' || !souChef || !s.receita) return s
      return bump(comecarEtapa({ ...s, fase: 'cozinhando', etapa: 0, ultimaCarta: -9, recentes: lembrar(s.recentes, s.receita.id) }, now, rng, null, null))
    }
    case 'avancar': {
      if (s.fase !== 'cozinhando' || !souChef || s.carta || s.escolha || !s.receita) return s
      const prox = s.etapa + 1
      if (prox >= s.receita.etapas.length) {
        return bump({ ...s, fase: 'foto', etapa: s.receita.etapas.length - 1, inicio: null, regra: null, regra2: null, silencio: 0, emojis: [] })
      }
      const proxima = s.receita.etapas[prox]
      const limpo: Sessao = { ...s, etapa: prox, emojis: [], regra: null, regra2: null, silencio: 0, extra: 0, regraParada: false }
      if (prox - s.ultimaCarta >= 2 && rng() < CHANCE_CARTA) {
        const c = sortearCarta(proxima.perigo, s.cartasUsadas, rng)
        return bump({ ...limpo, carta: c.id, inicio: null, ultimaCarta: prox, cartasUsadas: [...s.cartasUsadas, c.id] })
      }
      return bump(comecarEtapa(limpo, now, rng, null, null))
    }
    case 'carta_ok': {
      if (s.fase !== 'cozinhando' || !s.carta) return s
      const c = CARTA_POR_ID[s.carta]
      if (!c) return bump({ ...s, carta: null, inicio: now })
      let base: Sessao = s
      if (c.efeito === 'trocar') base = { ...s, chef: s.cozinheiro, cozinheiro: s.chef, trocas: s.trocas + 1, emojis: [] }
      return bump(comecarEtapa(base, now, rng, c.efeito === 'trocar' || c.efeito === 'nenhum' || c.efeito === 'nova-regra' ? null : c.efeito, c))
    }
    case 'escolher': {
      if (s.fase !== 'cozinhando' || !s.escolha || a.by !== s.escolha.quem) return s
      const r = s.escolha.opcoes.find((o) => o.id === a.regra)
      if (!r) return s
      return bump({ ...withUsada({ ...s, escolha: null, inicio: now }, r) })
    }
    case 'parar_regra': {
      if (s.fase !== 'cozinhando') return s
      return bump({ ...s, regra: null, regra2: null, regraParada: true, silencio: 0 })
    }
    case 'emoji': {
      if (s.fase !== 'cozinhando' || !souChef || !a.emoji) return s
      return bump({ ...s, emojis: [...s.emojis, a.emoji].slice(-EMOJIS_MAX) })
    }
    case 'emoji_voltar': {
      if (s.fase !== 'cozinhando' || !souChef || !s.emojis.length) return s
      return bump({ ...s, emojis: s.emojis.slice(0, -1) })
    }
    case 'emoji_limpar': {
      if (s.fase !== 'cozinhando' || !souChef || !s.emojis.length) return s
      return bump({ ...s, emojis: [] })
    }
    case 'foto': {
      if (s.fase !== 'foto' || s.fotos.includes(a.id)) return s
      return bump({ ...s, fotos: [...s.fotos, a.id] })
    }
    case 'fotos_ok': {
      if (s.fase !== 'foto') return s
      return bump({ ...s, fase: 'notas' })
    }
    case 'nota': {
      if (s.fase !== 'notas' || !s.players.includes(a.by) || s.notas[a.by]) return s
      const n = a.notas
      if (!n || !nota(n.sabor) || !nota(n.aparencia) || !nota(n.risadas)) return s
      const notas = { ...s.notas, [a.by]: { sabor: n.sabor, aparencia: n.aparencia, risadas: n.risadas } }
      if (!s.players.every((p) => notas[p])) return bump({ ...s, notas })
      return bump({ ...s, notas, fase: 'fim', carinhos: somaNotas(notas) })
    }
    case 'encerrar': {
      return bump({ ...s, fase: 'ocioso', receita: null, faltando: [], carta: null, escolha: null, regra: null, regra2: null, inicio: null, emojis: [], recentes: s.recentes })
    }
  }
}

/** Carinhos do jogo: soma das 6 notas (3 de cada um), igual para os dois. */
export function somaNotas(notas: Record<PlayerId, Notas>): number {
  return Object.values(notas).reduce((t, n) => t + n.sabor + n.aparencia + n.risadas, 0)
}
export function resumoNotas(notas: Record<PlayerId, Notas>): { sabor: number; aparencia: number; risadas: number } {
  const v = Object.values(notas)
  return { sabor: v.reduce((t, n) => t + n.sabor, 0), aparencia: v.reduce((t, n) => t + n.aparencia, 0), risadas: v.reduce((t, n) => t + n.risadas, 0) }
}

/** Atualiza a lista de receitas recentes ao terminar uma sessão (máx. 12). */
export function lembrar(recentes: readonly string[], id: string): string[] {
  return [...recentes.filter((r) => r !== id), id].slice(-12)
}

// ------------------------------------------------------------------ tempo
/** Tempo da etapa em ms: minutos da etapa + folga + extras de carta (nunca menos de 30 s). */
export function duracaoMs(s: Sessao): number {
  const e = etapaAtual(s)
  if (!e) return 0
  return Math.max(30, e.min * 60 + FOLGA_S + s.extra) * 1000
}
/** ms que faltam para acabar a etapa (negativo = passou do tempo); null se ela ainda não começou. */
export function restanteMs(s: Sessao, now: number): number | null {
  return s.inicio == null ? null : s.inicio + duracaoMs(s) - now
}
/** ms que faltam do silêncio total da carta; 0 se não há. */
export function silencioRestanteMs(s: Sessao, now: number): number {
  if (s.inicio == null || !s.silencio) return 0
  return Math.max(0, s.inicio + s.silencio * 1000 - now)
}
/** Para regras com `duracao` (ex.: mímica por 60 s): ms que ainda valem; null se a regra não tem prazo. */
export function regraRestanteMs(s: Sessao, now: number, r: RegraSorteada | null): number | null {
  if (!r || s.inicio == null) return null
  const d = REGRA_POR_ID[r.id]?.duracao
  if (!d) return null
  return Math.max(0, s.inicio + d * 1000 - now)
}
export function fmtMinSeg(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60
  const p = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`
}

/** Teclado de emojis visível para o Chef quando alguma regra ativa pede. */
export function regraPedeTeclado(s: Sessao): boolean {
  return [s.regra, s.regra2].some((r) => r && REGRA_POR_ID[r.id]?.teclado) && !s.regraParada
}
