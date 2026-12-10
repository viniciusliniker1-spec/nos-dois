// Leilão de Tarefas: lógica pura (sem React, sem rede, sem Date.now). Tudo recebe `now` (ms) e o fuso `tz`.
//
// Resumo das regras (PLANO-2, B2):
// - semana = segunda a domingo; o leilão abre no domingo 18h da semana anterior e fecha quando os dois deram lance
//   em tudo ou na segunda 10h;
// - lance = quanto a pessoa quer RECEBER para fazer a tarefa na semana (0 a 60 Carinhos). Menor lance ganha a tarefa e
//   recebe o valor do lance do OUTRO. Empate: menos carga feita na semana anterior; depois, sorteio;
// - garantia: no fechamento o valor sai de quem perdeu; cada ocorrência feita paga o vencedor; ocorrência vencida
//   devolve o valor em dobro a quem perdeu (reserva + o mesmo valor tirado do vencedor);
// - o saldo pode ficar negativo só aqui.
import { addDays, atLocalTime, weekKey, weekStart, zoned, zonedToMs } from '../../lib/clock'

export type Esforco = 'leve' | 'medio' | 'pesado'
export type Freq = 'diaria' | 'vezes' | 'semanal' | 'quinzenal'

export const PESO: Record<Esforco, number> = { leve: 1, medio: 2, pesado: 3 }
export const LANCE_MIN = 0
export const LANCE_MAX = 60
/** Passou disto (estritamente) na carga ponderada da semana: alerta gentil. */
export const LIMITE_CARGA = 0.65
/** Quantos leilões fechados antes de "O que a casa descobriu". */
export const SEMANAS_PARA_DESCOBRIR = 3
export const ABRE_HORA = '18:00' // do domingo anterior
export const FECHA_HORA = '10:00' // da segunda da semana leiloada
export const VEZES_MIN = 2
export const VEZES_MAX = 6

export interface Tarefa {
  id: string
  nome: string
  freq: Freq
  /** Só para freq 'vezes': quantas vezes por semana (2 a 6). */
  vezes?: number
  esforco: Esforco
  /** 0 ou 1: em que semanas pares/ímpares a tarefa quinzenal cai. */
  fase: 0 | 1
}

export type Lances = Record<string, number>

export interface Resultado {
  tarefaId: string
  vencedor: string
  perdedor: string
  /** Lance de cada um (member_id -> valor). */
  lances: Record<string, number>
  /** Quanto o vencedor recebe (= lance do perdedor). */
  valor: number
  desempate?: 'carga' | 'sorteio'
}
export interface Feita { por: string; em: number; fotos: string[] }

export interface Leilao {
  v: 1
  /** '2026-W52' (semana leiloada). */
  semana: string
  /** Segunda 00:00 da semana leiloada. */
  inicio: number
  abertoEm: number
  fechaEm: number
  /** Tarefas que valem nesta semana (cópia: editar o cadastro depois não muda um leilão que já abriu). */
  tarefas: Tarefa[]
  status: 'aberto' | 'fechado' | 'cancelado'
  fechadoEm?: number
  motivo?: 'todos' | 'prazo' | 'vazio'
  /** Quem não deu lances a tempo (status 'cancelado'). */
  semLances?: string[]
  resultado: Resultado[]
  feitas: Record<string, Feita>
}

export interface Ocorrencia {
  id: string
  tarefaId: string
  nome: string
  esforco: Esforco
  /** 0-based */
  i: number
  total: number
  abre: number
  prazo: number
  valor: number
  vencedor: string
  perdedor: string
}
export type Situacao = 'futura' | 'pendente' | 'feita' | 'vencida'

// ---------------------------------------------------------------- semanas
const DIA = 86400000
/** Índice da semana (segundas desde 1970) de um instante de segunda-feira 00:00. */
export function indiceSemana(inicio: number, tz: string): number {
  const z = zoned(inicio, tz)
  const dias = Math.round(Date.UTC(z.year, z.month - 1, z.day) / DIA)
  return Math.round((dias - 4) / 7) // 5/jan/1970 foi segunda
}
export function faseDaSemana(inicio: number, tz: string): 0 | 1 { return (((indiceSemana(inicio, tz) % 2) + 2) % 2) as 0 | 1 }
export const fimDaSemana = (inicio: number, tz: string): number => addDays(inicio, 7, tz) - 1
export const chaveEstado = (semana: string): string => `semana-${semana}`
export const chaveLances = (semana: string): string => `lances-${semana}`

export interface Alvo { key: string; inicio: number; abreEm: number; fechaEm: number }
export function alvoDe(inicio: number, tz: string): Alvo {
  return { key: weekKey(inicio, tz), inicio, abreEm: atLocalTime(addDays(inicio, -1, tz), ABRE_HORA, tz), fechaEm: atLocalTime(inicio, FECHA_HORA, tz) }
}
/** Semana que está (ou vai estar) em leilão: até segunda 10h é a semana corrente; depois, a próxima. */
export function semanaAlvo(now: number, tz: string): Alvo {
  const ws = weekStart(now, tz)
  return alvoDe(now < atLocalTime(ws, FECHA_HORA, tz) ? ws : addDays(ws, 7, tz), tz)
}
/** Dentro da janela natural (domingo 18h até segunda 10h)? */
export const naJanela = (a: Alvo, now: number): boolean => now >= a.abreEm && now < a.fechaEm

// ---------------------------------------------------------------- tarefas e ocorrências
export function vezesDe(t: Tarefa): number { return Math.max(VEZES_MIN, Math.min(VEZES_MAX, Math.round(t.vezes ?? 3))) }

export function tarefaNaSemana(t: Tarefa, inicio: number, tz: string): boolean {
  return t.freq !== 'quinzenal' || t.fase === faseDaSemana(inicio, tz)
}
/** Janelas (abre/prazo) das ocorrências da tarefa na semana que começa em `inicio`. Prazo = 23:59:59.999 do dia. */
export function janelasDe(t: Tarefa, inicio: number, tz: string): { i: number; abre: number; prazo: number }[] {
  const z = zoned(inicio, tz)
  const dia = (n: number) => zonedToMs(z.year, z.month, z.day + n, 0, 0, tz)
  const out: { i: number; abre: number; prazo: number }[] = []
  if (t.freq === 'diaria') {
    for (let d = 0; d < 7; d++) out.push({ i: d, abre: dia(d), prazo: dia(d + 1) - 1 })
  } else if (t.freq === 'vezes') {
    const n = vezesDe(t)
    let prev = -1
    for (let k = 1; k <= n; k++) {
      const d = Math.ceil((k * 7) / n) - 1 // dia (0 = segunda) do prazo
      out.push({ i: k - 1, abre: dia(prev + 1), prazo: dia(d + 1) - 1 })
      prev = d
    }
  } else {
    out.push({ i: 0, abre: dia(0), prazo: dia(7) - 1 })
  }
  return out
}
export const numOcorrencias = (t: Tarefa, inicio: number, tz: string): number => janelasDe(t, inicio, tz).length
/** Carga da tarefa na semana (esforço x ocorrências). */
export const cargaDaTarefa = (t: Tarefa, inicio: number, tz: string): number => PESO[t.esforco] * numOcorrencias(t, inicio, tz)

/** Divide `valor` em `n` partes inteiras que somam `valor` (as primeiras levam o resto). */
export function partes(valor: number, n: number): number[] {
  const base = Math.floor(valor / n), resto = valor % n
  return Array.from({ length: n }, (_, i) => base + (i < resto ? 1 : 0))
}

export const idOcorrencia = (tarefaId: string, i: number): string => `${tarefaId}_${i}`

/** Um leilão novo, aberto (ou já "fechado e vazio" se nenhuma tarefa cai nesta semana). */
export function novoLeilao(alvo: Alvo, tarefas: Tarefa[], now: number, tz: string): Leilao {
  const lista = tarefas.filter((t) => tarefaNaSemana(t, alvo.inicio, tz))
  const base: Leilao = { v: 1, semana: alvo.key, inicio: alvo.inicio, abertoEm: now, fechaEm: alvo.fechaEm, tarefas: lista, status: 'aberto', resultado: [], feitas: {} }
  return lista.length ? base : { ...base, status: 'fechado', fechadoEm: now, motivo: 'vazio' }
}

// ---------------------------------------------------------------- lances e fechamento
export const lanceValido = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= LANCE_MIN && n <= LANCE_MAX
/** A pessoa deu lance em TODAS as tarefas do leilão? */
export function lancesCompletos(tarefas: Tarefa[], lances: Lances | null | undefined): boolean {
  return !!lances && tarefas.every((t) => lanceValido(lances[t.id]))
}
export function faltamLances(tarefas: Tarefa[], lances: Partial<Record<string, number>>): number {
  return tarefas.filter((t) => !lanceValido(lances[t.id])).length
}

function hash32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}

/**
 * Fecha o leilão com os lances revelados (`lances[member_id]`). Idempotente: se já não está aberto, devolve o mesmo objeto.
 * Se algum dos dois não deu lance em tudo, o leilão da semana é cancelado (ninguém paga nada).
 * `cargaAnterior`: carga feita por cada um na semana anterior (desempate).
 */
export function fechar(l: Leilao, lances: Record<string, Lances | undefined>, membros: [string, string], cargaAnterior: Record<string, number>, now: number, motivo: 'todos' | 'prazo'): Leilao {
  if (l.status !== 'aberto') return l
  const [a, b] = [...membros].sort() as [string, string]
  const sem = [a, b].filter((m) => !lancesCompletos(l.tarefas, lances[m]))
  if (sem.length) return { ...l, status: 'cancelado', fechadoEm: now, motivo, semLances: sem }
  const resultado: Resultado[] = l.tarefas.map((t) => {
    const la = lances[a]![t.id], lb = lances[b]![t.id]
    let vencedor: string, desempate: Resultado['desempate']
    if (la !== lb) vencedor = la < lb ? a : b
    else {
      const ca = cargaAnterior[a] ?? 0, cb = cargaAnterior[b] ?? 0
      if (ca !== cb) { vencedor = ca < cb ? a : b; desempate = 'carga' }
      else { vencedor = hash32(`${l.semana}:${t.id}`) % 2 === 0 ? a : b; desempate = 'sorteio' }
    }
    const perdedor = vencedor === a ? b : a
    const r: Resultado = { tarefaId: t.id, vencedor, perdedor, lances: { [a]: la, [b]: lb }, valor: vencedor === a ? lb : la }
    if (desempate) r.desempate = desempate
    return r
  })
  return { ...l, status: 'fechado', fechadoEm: now, motivo, resultado }
}

// ---------------------------------------------------------------- ocorrências, tarefa feita, prazos
export function ocorrencias(l: Leilao, tz: string): Ocorrencia[] {
  if (l.status !== 'fechado') return []
  const out: Ocorrencia[] = []
  for (const r of l.resultado) {
    const t = l.tarefas.find((x) => x.id === r.tarefaId)
    if (!t) continue
    const js = janelasDe(t, l.inicio, tz)
    const vs = partes(r.valor, js.length)
    for (const j of js) out.push({ id: idOcorrencia(t.id, j.i), tarefaId: t.id, nome: t.nome, esforco: t.esforco, i: j.i, total: js.length, abre: j.abre, prazo: j.prazo, valor: vs[j.i], vencedor: r.vencedor, perdedor: r.perdedor })
  }
  return out.sort((x, y) => x.prazo - y.prazo || x.nome.localeCompare(y.nome, 'pt-BR'))
}
export function situacao(l: Leilao, o: Ocorrencia, now: number): Situacao {
  if (l.feitas[o.id]) return 'feita'
  if (now > o.prazo) return 'vencida'
  return now >= o.abre ? 'pendente' : 'futura'
}
/** Marca uma ocorrência como feita. Só o vencedor, dentro da janela (abre..prazo), uma vez. Senão devolve `l` sem mudar. */
export function marcarFeita(l: Leilao, occId: string, quem: string, now: number, tz: string, fotos: string[] = []): Leilao {
  const o = ocorrencias(l, tz).find((x) => x.id === occId)
  if (!o || o.vencedor !== quem || l.feitas[occId] || now < o.abre || now > o.prazo) return l
  return { ...l, feitas: { ...l.feitas, [occId]: { por: quem, em: now, fotos } } }
}

export interface TxPlano { id: string; member_id: string; amount: number; reason: string }
/**
 * Tudo o que o leilão já deve ter lançado em Carinhos neste instante, com ids determinísticos.
 * Rodar duas vezes (ou nos dois celulares) grava as mesmas transações: addTx ignora id repetido.
 */
export function transacoes(l: Leilao, now: number, tz: string): TxPlano[] {
  if (l.status !== 'fechado') return []
  const out: TxPlano[] = []
  const nome = (id: string) => l.tarefas.find((t) => t.id === id)?.nome ?? 'tarefa'
  const push = (id: string, member_id: string, amount: number, reason: string) => { if (amount !== 0) out.push({ id: `leilao:${l.semana}:${id}`, member_id, amount, reason }) }
  for (const r of l.resultado) push(`${r.tarefaId}:reserva`, r.perdedor, -r.valor, `Leilão: garantia de "${nome(r.tarefaId)}"`)
  for (const o of ocorrencias(l, tz)) {
    const s = situacao(l, o, now)
    if (s === 'feita') push(`${o.id}:pagamento`, o.vencedor, o.valor, `Leilão: fez "${o.nome}"`)
    else if (s === 'vencida') {
      push(`${o.id}:devolucao`, o.perdedor, o.valor, `Leilão: garantia devolvida ("${o.nome}")`)
      push(`${o.id}:multa-recebida`, o.perdedor, o.valor, `Leilão: prazo vencido ("${o.nome}")`)
      push(`${o.id}:multa-paga`, o.vencedor, -o.valor, `Leilão: não fez "${o.nome}" no prazo`)
    }
  }
  return out
}

// ---------------------------------------------------------------- carga e termômetro
/** Carga realmente feita por cada um (esforço de cada ocorrência marcada como feita). Serve de desempate. */
export function cargaFeita(l: Leilao | null | undefined): Record<string, number> {
  const out: Record<string, number> = {}
  if (!l || l.status !== 'fechado') return out
  for (const [id, f] of Object.entries(l.feitas)) {
    const tarefaId = id.slice(0, id.lastIndexOf('_'))
    const t = l.tarefas.find((x) => x.id === tarefaId)
    if (t) out[f.por] = (out[f.por] ?? 0) + PESO[t.esforco]
  }
  return out
}

export interface Termometro { carga: Record<string, number>; total: number; pct: Record<string, number>; alerta: string | null }
/** Carga ponderada (esforço x ocorrências) das tarefas que cada um ganhou. `alerta` = quem passou de 65%. */
export function termometro(l: Leilao, membros: string[], tz: string): Termometro {
  const carga: Record<string, number> = {}
  membros.forEach((m) => (carga[m] = 0))
  if (l.status === 'fechado') for (const r of l.resultado) {
    const t = l.tarefas.find((x) => x.id === r.tarefaId)
    if (t) carga[r.vencedor] = (carga[r.vencedor] ?? 0) + cargaDaTarefa(t, l.inicio, tz)
  }
  const total = Object.values(carga).reduce((s, n) => s + n, 0)
  const pct: Record<string, number> = {}
  let alerta: string | null = null
  for (const m of Object.keys(carga)) {
    pct[m] = total ? carga[m] / total : 0
    if (total && carga[m] > LIMITE_CARGA * total + 1e-9) alerta = m
  }
  return { carga, total, pct, alerta }
}

// ---------------------------------------------------------------- saldo em garantia
export interface Garantia {
  /** Quanto ainda está reservado de mim, aguardando a tarefa do outro. */
  reservado: number
  /** Quanto ainda vou receber das tarefas que ganhei (ocorrências pendentes ou futuras). */
  aReceber: number
}
export function garantia(l: Leilao, eu: string, now: number, tz: string): Garantia {
  const g: Garantia = { reservado: 0, aReceber: 0 }
  for (const o of ocorrencias(l, tz)) {
    const s = situacao(l, o, now)
    if (s !== 'futura' && s !== 'pendente') continue
    if (o.perdedor === eu) g.reservado += o.valor
    if (o.vencedor === eu) g.aReceber += o.valor
  }
  return g
}

// ---------------------------------------------------------------- "O que a casa descobriu"
export interface Achado { tarefaId: string; nome: string; media: Record<string, number>; semanas: number }
export interface Descobertas {
  pronto: boolean
  /** Leilões fechados com lances. */
  semanas: number
  faltam: number
  /** Tarefas que cada um mais odeia (maior média de lance), até 3 por pessoa. */
  odeia: Record<string, Achado[]>
  /** Maiores diferenças de lance: um não liga, o outro quase paga para não fazer. */
  complementares: (Achado & { quemFaz: string; quemEvita: string; diferenca: number })[]
  /** Tarefas que os dois dão lance alto: ninguém quer. */
  ninguemQuer: Achado[]
}
export function descobertas(leiloes: Leilao[], membros: string[]): Descobertas {
  const com = leiloes.filter((l) => l.status === 'fechado' && l.resultado.length > 0)
  const semanas = com.length
  const vazio: Descobertas = { pronto: false, semanas, faltam: Math.max(0, SEMANAS_PARA_DESCOBRIR - semanas), odeia: {}, complementares: [], ninguemQuer: [] }
  if (semanas < SEMANAS_PARA_DESCOBRIR || membros.length < 2) return vazio
  const acc = new Map<string, { nome: string; soma: Record<string, number>; n: number }>()
  for (const l of com) for (const r of l.resultado) {
    const nome = l.tarefas.find((t) => t.id === r.tarefaId)?.nome ?? r.tarefaId
    const e = acc.get(r.tarefaId) ?? { nome, soma: {}, n: 0 }
    e.nome = nome; e.n++
    for (const m of membros) e.soma[m] = (e.soma[m] ?? 0) + (r.lances[m] ?? 0)
    acc.set(r.tarefaId, e)
  }
  const todos: Achado[] = [...acc.entries()].filter(([, e]) => e.n >= 2).map(([tarefaId, e]) => ({
    tarefaId, nome: e.nome, semanas: e.n, media: Object.fromEntries(membros.map((m) => [m, Math.round((e.soma[m] / e.n) * 10) / 10])),
  }))
  const odeia: Record<string, Achado[]> = {}
  for (const m of membros) odeia[m] = [...todos].filter((a) => a.media[m] > 0).sort((x, y) => y.media[m] - x.media[m] || x.nome.localeCompare(y.nome, 'pt-BR')).slice(0, 3)
  const [a, b] = membros
  const complementares = todos.map((x) => ({ ...x, diferenca: Math.abs(x.media[a] - x.media[b]), quemFaz: x.media[a] <= x.media[b] ? a : b, quemEvita: x.media[a] <= x.media[b] ? b : a }))
    .filter((x) => x.diferenca >= 10).sort((x, y) => y.diferenca - x.diferenca).slice(0, 3)
  const ninguemQuer = todos.filter((x) => x.media[a] >= 30 && x.media[b] >= 30).sort((x, y) => (y.media[a] + y.media[b]) - (x.media[a] + x.media[b])).slice(0, 3)
  return { pronto: true, semanas, faltam: 0, odeia, complementares, ninguemQuer }
}

// ---------------------------------------------------------------- textos curtos
export function rotuloFreq(t: Pick<Tarefa, 'freq' | 'vezes'>): string {
  if (t.freq === 'diaria') return 'Todo dia'
  if (t.freq === 'vezes') return `${vezesDe(t as Tarefa)} vezes por semana`
  return t.freq === 'semanal' ? 'Semanal' : 'Quinzenal'
}
export const rotuloEsforco = (e: Esforco): string => (e === 'leve' ? 'Leve' : e === 'medio' ? 'Médio' : 'Pesado')
