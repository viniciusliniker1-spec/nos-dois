// Detetive da Casa: lógica pura. Nada de React, rede ou Date.now(): tudo recebe `now` (ms) e o fuso `tz`.
// O estado compartilhado do dia (game_state, chave 'YYYY-MM-DD') NÃO guarda nenhum segredo: cômodo, altura,
// cor e descrição ficam em `secrets`; aqui só ficam fatos públicos (quem é quem, se armou, quantas pistas, veredito).
import { DEFAULT_TZ, dayDiff, isLastDayOfMonth, monthKey, zonedToMs } from '../../lib/clock'
import { HORA_ARMAR, HORA_PALPITE, JANELA_CONTESTAR_MS, MAX_PISTAS, PONTOS_CULPADO } from './config'

export interface DiaState {
  v: 1
  /** 'YYYY-MM-DD' no fuso do casal (é também a chave do game_state). */
  dia: string
  culpado: string
  detetive: string
  armado?: { at: number; antesId: string; depoisId: string }
  /** Pistas já pedidas (0 a 3), sempre na ordem cômodo, altura, cor. */
  pistas: number
  /** O Detetive enviou o palpite (único). `pistas` = quantas tinha pedido até então. */
  palpitou?: { at: number; pistas: number }
  veredito?: { acertou: boolean; at: number }
  discordou?: { at: number }
  /** Segunda decisão do Culpado depois do "Discordo". Vale e encerra. */
  revisao?: { acertou: boolean; at: number }
  aceitou?: { at: number }
  /** Efeitos (Carinhos, placar, Álbum) já gravados. Só otimização: os ids são determinísticos. */
  fechado?: { at: number }
}

export type TipoResultado = 'folga' | 'acertou' | 'errou' | 'sem-palpite'
export interface Resultado {
  tipo: TipoResultado
  /** Pontos (= Carinhos) por member_id. Vazio na folga. */
  pontos: Record<string, number>
  pistas: number
}

export type Fase = 'arme' | 'folga' | 'caca' | 'julgar' | 'contestar' | 'revisar' | 'fim'

// ------------------------------------------------------------------ quem é quem
/** `membros`: ids ordenados por entrada no casal (o primeiro é quem criou). Dia 0 (criação) o primeiro é o Culpado. */
export function papeisDoDia(criadoEm: number, now: number, membros: string[], tz: string = DEFAULT_TZ): { culpado: string; detetive: string } | null {
  if (membros.length < 2) return null
  const n = dayDiff(criadoEm, now, tz)
  const i = ((n % 2) + 2) % 2
  return { culpado: membros[i], detetive: membros[1 - i] }
}

export function novoDia(dia: string, culpado: string, detetive: string): DiaState {
  return { v: 1, dia, culpado, detetive, pistas: 0 }
}

// ------------------------------------------------------------------ horários
function partes(dia: string): [number, number, number] {
  const [y, m, d] = dia.split('-').map(Number)
  return [y, m, d]
}
export interface Prazos { armarAte: number; palpiteAte: number; fimDoDia: number }
export function prazosDoDia(dia: string, tz: string = DEFAULT_TZ): Prazos {
  const [y, m, d] = partes(dia)
  const at = (hhmm: string) => { const [h, mi] = hhmm.split(':').map(Number); return zonedToMs(y, m, d, h, mi, tz) }
  return { armarAte: at(HORA_ARMAR), palpiteAte: at(HORA_PALPITE), fimDoDia: zonedToMs(y, m, d + 1, 0, 0, tz) }
}

// ------------------------------------------------------------------ pontos
/** Acertou sem pista 3, com 1 pista 2, com 2 ou 3 pistas 1. */
export function pontosDoAcerto(pistas: number): number { return pistas <= 0 ? 3 : pistas === 1 ? 2 : 1 }

// ------------------------------------------------------------------ resultado e fase
function final(d: DiaState, acertou: boolean): Resultado {
  const pistas = d.palpitou?.pistas ?? d.pistas
  return acertou
    ? { tipo: 'acertou', pontos: { [d.detetive]: pontosDoAcerto(pistas) }, pistas }
    : { tipo: 'errou', pontos: { [d.culpado]: PONTOS_CULPADO }, pistas }
}

/** O dia já tem desfecho? Deriva só do estado e da hora (por isso qualquer aparelho chega à mesma conclusão). */
export function resolver(d: DiaState, now: number, tz: string = DEFAULT_TZ): Resultado | null {
  const p = prazosDoDia(d.dia, tz)
  if (!d.armado) return now >= p.armarAte ? { tipo: 'folga', pontos: {}, pistas: 0 } : null
  if (!d.palpitou) return now >= p.palpiteAte ? { tipo: 'sem-palpite', pontos: { [d.culpado]: PONTOS_CULPADO }, pistas: d.pistas } : null
  if (!d.veredito) return null
  if (d.revisao) return final(d, d.revisao.acertou)
  if (d.veredito.acertou) return final(d, true)
  if (d.discordou) return null // esperando a segunda decisão
  if (d.aceitou || now >= d.veredito.at + JANELA_CONTESTAR_MS) return final(d, false)
  return null
}

export function fase(d: DiaState, now: number, tz: string = DEFAULT_TZ): Fase {
  if (resolver(d, now, tz)) return d.armado ? 'fim' : 'folga'
  if (!d.armado) return 'arme'
  if (!d.palpitou) return 'caca'
  if (!d.veredito) return 'julgar'
  if (d.discordou && !d.revisao) return 'revisar'
  return 'contestar'
}

/** Fotos e segredo já podem aparecer: o Detetive palpitou ou deu 22h. */
export function revelado(d: DiaState, now: number, tz: string = DEFAULT_TZ): boolean {
  return !!d.armado && (!!d.palpitou || now >= prazosDoDia(d.dia, tz).palpiteAte)
}

// ------------------------------------------------------------------ ações (devolvem o MESMO objeto quando a ação não vale)
export function armar(d: DiaState, now: number, ids: { antesId: string; depoisId: string }, tz: string = DEFAULT_TZ): DiaState {
  if (d.armado || now >= prazosDoDia(d.dia, tz).armarAte) return d
  return { ...d, armado: { at: now, ...ids } }
}
/** Pede a próxima pista (cômodo, depois altura, depois cor). Só enquanto o palpite não foi enviado. */
export function pedirPista(d: DiaState, now: number, tz: string = DEFAULT_TZ): DiaState {
  if (fase(d, now, tz) !== 'caca' || d.pistas >= MAX_PISTAS) return d
  return { ...d, pistas: d.pistas + 1 }
}
export function palpitar(d: DiaState, now: number, tz: string = DEFAULT_TZ): DiaState {
  if (fase(d, now, tz) !== 'caca') return d
  return { ...d, palpitou: { at: now, pistas: d.pistas } }
}
export function julgar(d: DiaState, acertou: boolean, now: number, tz: string = DEFAULT_TZ): DiaState {
  if (fase(d, now, tz) !== 'julgar') return d
  return { ...d, veredito: { acertou, at: now } }
}
/** O Detetive discorda de um "não acertou" (uma vez). */
export function discordar(d: DiaState, now: number, tz: string = DEFAULT_TZ): DiaState {
  if (fase(d, now, tz) !== 'contestar' || d.veredito?.acertou !== false || d.discordou) return d
  return { ...d, discordou: { at: now } }
}
/** O Detetive aceita o "não acertou": encerra na hora. */
export function aceitar(d: DiaState, now: number, tz: string = DEFAULT_TZ): DiaState {
  if (fase(d, now, tz) !== 'contestar' || d.veredito?.acertou !== false) return d
  return { ...d, aceitou: { at: now } }
}
/** Segunda decisão do Culpado depois do "Discordo". Só acontece uma vez. */
export function rejulgar(d: DiaState, acertou: boolean, now: number, tz: string = DEFAULT_TZ): DiaState {
  if (fase(d, now, tz) !== 'revisar') return d
  return { ...d, revisao: { acertou, at: now } }
}
export function marcarFechado(d: DiaState, now: number): DiaState { return d.fechado ? d : { ...d, fechado: { at: now } } }

// ------------------------------------------------------------------ temporada mensal
export interface Placar {
  mes: string
  pontos: Record<string, number>
  /** Dias com desfecho que valeram ponto (acertou, errou, sem palpite). */
  dias: number
  acertos: number
  /** Quem lidera (null = empate ou sem pontos). */
  lider: string | null
  /** Quem está perdendo o mês: planeja o próximo encontro. null = empate. */
  perdedor: string | null
  empate: boolean
  /** Hoje é o último dia do mês (mostra o banner). */
  ultimoDia: boolean
}
export function temporada(docs: DiaState[], mes: string, membros: string[], now: number, tz: string = DEFAULT_TZ): Placar {
  const pontos: Record<string, number> = Object.fromEntries(membros.map((m) => [m, 0]))
  let dias = 0, acertos = 0
  for (const d of docs) {
    if (!d.dia.startsWith(mes)) continue
    const r = resolver(d, now, tz)
    if (!r || r.tipo === 'folga') continue
    dias++; if (r.tipo === 'acertou') acertos++
    for (const [id, p] of Object.entries(r.pontos)) pontos[id] = (pontos[id] ?? 0) + p
  }
  const [a, b] = membros
  const pa = pontos[a] ?? 0, pb = pontos[b] ?? 0
  const empate = membros.length < 2 || pa === pb
  return {
    mes, pontos, dias, acertos, empate,
    lider: empate ? null : pa > pb ? a : b,
    perdedor: empate ? null : pa > pb ? b : a,
    ultimoDia: isLastDayOfMonth(now, tz),
  }
}
export const mesDe = (now: number, tz: string = DEFAULT_TZ) => monthKey(now, tz)

// ------------------------------------------------------------------ linha de status do Início
export function linhaDeStatus(d: DiaState, eu: string, nomeDoOutro: string, now: number, tz: string = DEFAULT_TZ): { text: string; action?: boolean } {
  const culpado = d.culpado === eu
  const f = fase(d, now, tz)
  const pts = (n: number) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`
  switch (f) {
    case 'arme':
      return culpado ? { text: 'Hoje você é o Culpado. Arme o mistério até as 20h', action: true } : { text: `Hoje você é o Detetive. ${nomeDoOutro} está preparando algo` }
    case 'folga':
      return { text: 'Dia de folga do mistério. Ninguém pontua hoje' }
    case 'caca':
      return culpado ? { text: `Mistério armado. ${nomeDoOutro} tem até as 22h para achar` } : { text: 'Tem algo diferente na casa. Ache até as 22h', action: true }
    case 'julgar':
      return culpado ? { text: `${nomeDoOutro} deu o palpite. Diga se acertou`, action: true } : { text: `Palpite enviado. Esperando ${nomeDoOutro} julgar` }
    case 'contestar':
      return culpado ? { text: `Esperando ${nomeDoOutro} aceitar ou discordar` } : { text: `${nomeDoOutro} disse que você não acertou. Aceitar ou discordar?`, action: true }
    case 'revisar':
      return culpado ? { text: `${nomeDoOutro} discordou. Decida de novo`, action: true } : { text: `Esperando ${nomeDoOutro} decidir de novo` }
    case 'fim': {
      const r = resolver(d, now, tz)!
      const [quem, n] = Object.entries(r.pontos)[0] ?? ['', 0]
      const eu_ = quem === eu
      if (r.tipo === 'acertou') return eu_ ? { text: `Você achou e ganhou ${pts(n)}` } : { text: `${nomeDoOutro} achou e ganhou ${pts(n)}` }
      if (r.tipo === 'errou') return eu_ ? { text: `${nomeDoOutro} não achou. Você ganhou ${pts(n)}` } : { text: `Você não achou. ${nomeDoOutro} ganhou ${pts(n)}` }
      return eu_ ? { text: `${nomeDoOutro} não deu palpite. Você ganhou ${pts(n)}` } : { text: `Você não deu palpite. ${nomeDoOutro} ganhou ${pts(n)}` }
    }
  }
}
