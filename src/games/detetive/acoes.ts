// Efeitos colaterais do Detetive (Carinhos, placar, Álbum, segredos). Tudo idempotente: ids determinísticos,
// então os dois celulares podem chamar ao mesmo tempo sem duplicar nada.
import { now as clockNow } from '../../lib/clock'
import type { GameId, SyncAdapter } from '../../sync'
import { GAME } from './config'
import { PISTAS } from './content'
import type { Altura } from './content'
import { armar, marcarFechado, prazosDoDia, resolver } from './engine'
import type { DiaState } from './engine'

export interface SegredoCulpado { comodo: string; descricao: string; altura: Altura; cor: string; at: number }
export interface PalpiteSegredo { comodo: string; texto: string; at: number }
export interface PistaSegredo { valor?: string; pedida?: boolean }

export const chavePista = (dia: string, n: number) => `${dia}-p${n}`
const g: GameId = GAME

export interface FormArmar { comodo: string; descricao: string; altura: Altura; cor: string; antes: Blob; depois: Blob }

/** Culpado arma: fotos secretas, segredo (revela sozinho às 22h) e um segredo por pista. Por fim publica "armado". */
export async function armarMisterio(
  adapter: SyncAdapter, dia: DiaState, f: FormArmar, tz: string,
  update: (fn: (prev: DiaState | null) => DiaState | null) => Promise<unknown>,
) {
  const antes = await adapter.uploadPhoto(g, dia.dia, f.antes, { secret: true })
  const depois = await adapter.uploadPhoto(g, dia.dia, f.depois, { secret: true })
  const segredo: SegredoCulpado = { comodo: f.comodo, descricao: f.descricao.trim(), altura: f.altura, cor: f.cor, at: clockNow() }
  await adapter.putSecret(g, dia.dia, segredo, { revealAfter: new Date(prazosDoDia(dia.dia, tz).palpiteAte) })
  const valores = [f.comodo, f.altura, f.cor]
  for (let i = 0; i < PISTAS.length; i++) await adapter.putSecret(g, chavePista(dia.dia, i + 1), { valor: valores[i] } satisfies PistaSegredo)
  await update((prev) => armar(prev ?? dia, clockNow(), { antesId: antes.id, depoisId: depois.id }, tz))
}

export async function enviarPalpite(adapter: SyncAdapter, dia: string, p: { comodo: string; texto: string }) {
  const payload: PalpiteSegredo = { comodo: p.comodo, texto: p.texto.trim(), at: clockNow() }
  await adapter.putSecret(g, dia, payload)
}

const pts = (n: number) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`

/**
 * Grava Carinhos, partida e item do Álbum de um dia que já tem desfecho, e marca `fechado`.
 * Seguro de chamar várias vezes e dos dois aparelhos.
 */
export async function concluirDia(
  adapter: SyncAdapter, dia: DiaState, tz: string, nomes: Record<string, string>,
  update: (fn: (prev: DiaState | null) => DiaState | null) => Promise<unknown>,
): Promise<boolean> {
  const agora = clockNow()
  const r = resolver(dia, agora, tz)
  if (!r || r.tipo === 'folga' || dia.fechado) return false
  // 1) revelar (às 22h sem palpite o RPC revela pelo horário)
  try { await adapter.revealSecrets(g, dia.dia) } catch { /* tenta de novo depois */ }
  const rev = await adapter.getRevealed<SegredoCulpado | PalpiteSegredo>(g, dia.dia)
  const segredo = rev[dia.culpado] as SegredoCulpado | undefined
  if (!segredo) return false // ainda trancado: nada é gravado pela metade, tenta na próxima
  const palpite = rev[dia.detetive] as PalpiteSegredo | undefined
  // 2) Carinhos, 1 para 1
  const motivo = r.tipo === 'acertou' ? 'Detetive da Casa: achou o mistério' : r.tipo === 'errou' ? 'Detetive da Casa: o mistério passou batido' : 'Detetive da Casa: ninguém palpitou'
  for (const [member_id, amount] of Object.entries(r.pontos)) {
    if (amount > 0) await adapter.addTx({ id: `detetive:${dia.dia}:${member_id}`, member_id, amount, reason: motivo, game: g })
  }
  // 3) placar do jogo
  const vencedor = Object.keys(r.pontos)[0] ?? null
  await adapter.saveMatch({ id: `detetive:${dia.dia}`, game: g, winner_member_id: vencedor, data: { dia: dia.dia, tipo: r.tipo, pontos: r.pontos, pistas: r.pistas } })
  // 4) Álbum: as duas fotos, a descrição e como terminou
  if (dia.armado) {
    const [y, m, d] = dia.dia.split('-').map(Number)
    const dataTxt = new Date(Date.UTC(y, m - 1, d, 15)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })
    const como = r.tipo === 'acertou' ? `${nomes[dia.detetive] ?? 'O Detetive'} achou${r.pistas ? ` com ${r.pistas} ${r.pistas === 1 ? 'pista' : 'pistas'}` : ' sem pista'} e ganhou ${pts(r.pontos[dia.detetive] ?? 0)}.`
      : r.tipo === 'errou' ? `${nomes[dia.culpado] ?? 'O Culpado'} ganhou ${pts(2)}: o palpite não bateu.`
      : `Ninguém palpitou. ${nomes[dia.culpado] ?? 'O Culpado'} ganhou ${pts(2)}.`
    const fim = (t: string) => t.trim().replace(/[.!?]+$/, '') + '.'
    const caption = [
      fim(`${segredo.comodo}: ${segredo.descricao}`),
      palpite ? fim(`Palpite de ${nomes[dia.detetive] ?? 'quem procurou'}: ${palpite.texto} (${palpite.comodo})`) : '',
      como,
    ].filter(Boolean).join(' ')
    await adapter.addAlbumItem({ id: `detetive:${dia.dia}`, kind: 'foto', title: `Mistério de ${dataTxt}`, payload: { game: g, caption, photo_ids: [dia.armado.antesId, dia.armado.depoisId], dia: dia.dia } })
  }
  await update((prev) => (prev ? marcarFechado(prev, agora) : prev))
  return true
}
