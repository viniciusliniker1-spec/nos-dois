// MasterChef de Casal: cada um sorteia uma receita fácil e um desafio para a noite toda, cozinham ao mesmo tempo
// (cada um no seu ritmo) e depois cada um dá notas ao prato do outro. Lógica pura, como a do jogo principal.
import { faltandoDe, candidatas, embaralhar, BONUS_MASTER, PARTICIPAR_MASTER, NOTA_MAX, NOTA_MIN, FOLGA_S } from './engine'
import type { PlayerId, Rng } from './engine'
import { DESAFIOS } from './regras'
import type { Receita } from './tipos'

export interface NotasMaster { sabor: number; aparencia: number; capricho: number }
export interface Lado {
  receita: Receita; faltando: string[]; desafio: string
  etapa: number; inicio: number | null; pronto: boolean; fotoId: string | null
}
export type FaseMaster = 'ocioso' | 'preparo' | 'cozinhando' | 'notas' | 'fim'
export interface Master {
  id: string; seq: number; fase: FaseMaster
  players: [PlayerId, PlayerId]; names: Record<PlayerId, string>
  lados: Record<PlayerId, Lado>
  /** quem já separou os ingredientes e está pronto para começar */
  prontos: Record<PlayerId, boolean>
  /** nota que cada pessoa deu ao prato do outro */
  notas: Record<PlayerId, NotasMaster>
  resultado: null | { totais: Record<PlayerId, number>; vencedor: PlayerId | null; carinhos: Record<PlayerId, number> }
  recentes: string[]
}
export type AcaoMaster =
  | { type: 'pronto'; by: PlayerId }
  | { type: 'avancar'; by: PlayerId }
  | { type: 'foto'; by: PlayerId; id: string }
  | { type: 'nota'; by: PlayerId; notas: NotasMaster }
  | { type: 'encerrar'; by: PlayerId }

/** Sorteia duas receitas fáceis diferentes compatíveis com a geladeira e dois desafios diferentes; null se não houver. */
export function sortearMaster(receitas: readonly Receita[], geladeira: readonly string[], rng: Rng, recentes: readonly string[] = []): { receitas: [Receita, Receita]; desafios: [string, string] } | null {
  const faceis = candidatas(receitas, geladeira, { nivel: 'facil' })
  if (faceis.length < 2) return null
  const rec = new Set(recentes)
  const frescas = faceis.filter((c) => !rec.has(c.receita.id))
  const pool = embaralhar(frescas.length >= 2 ? frescas : faceis, rng)
  const ds = embaralhar(DESAFIOS, rng)
  return { receitas: [pool[0].receita, pool[1].receita], desafios: [ds[0].id, ds[1].id] }
}

export function novoMaster(p: {
  id: string; players: [PlayerId, PlayerId]; names: Record<PlayerId, string>
  receitas: [Receita, Receita]; desafios: [string, string]; geladeira: readonly string[]; recentes?: string[]
}): Master {
  const lado = (i: 0 | 1): Lado => ({ receita: p.receitas[i], faltando: faltandoDe(p.receitas[i], p.geladeira), desafio: p.desafios[i], etapa: 0, inicio: null, pronto: false, fotoId: null })
  return {
    id: p.id, seq: 0, fase: 'preparo', players: p.players, names: p.names,
    lados: { [p.players[0]]: lado(0), [p.players[1]]: lado(1) },
    prontos: {}, notas: {}, resultado: null, recentes: p.recentes ?? [],
  }
}

const bump = (m: Master): Master => ({ ...m, seq: m.seq + 1 })
const ok = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= NOTA_MIN && n <= NOTA_MAX
export const outroMaster = (m: Pick<Master, 'players'>, id: PlayerId): PlayerId => (m.players[0] === id ? m.players[1] : m.players[0])

export function reduzirMaster(m: Master, a: AcaoMaster, now: number): Master {
  switch (a.type) {
    case 'pronto': {
      if (m.fase !== 'preparo' || !m.players.includes(a.by) || m.prontos[a.by]) return m
      const prontos = { ...m.prontos, [a.by]: true }
      if (!m.players.every((p) => prontos[p])) return bump({ ...m, prontos })
      const lados = Object.fromEntries(m.players.map((p) => [p, { ...m.lados[p], inicio: now }]))
      return bump({ ...m, prontos, fase: 'cozinhando', lados, recentes: [...m.recentes, ...m.players.map((p) => m.lados[p].receita.id)].slice(-12) })
    }
    case 'avancar': {
      const l = m.lados[a.by]
      if (m.fase !== 'cozinhando' || !l || l.pronto) return m
      const ultima = l.etapa >= l.receita.etapas.length - 1
      const novo: Lado = ultima ? { ...l, pronto: true, inicio: null } : { ...l, etapa: l.etapa + 1, inicio: now }
      const lados = { ...m.lados, [a.by]: novo }
      const todos = m.players.every((p) => lados[p].pronto)
      return bump({ ...m, lados, fase: todos ? 'notas' : 'cozinhando' })
    }
    case 'foto': {
      const l = m.lados[a.by]
      if (!l || (m.fase !== 'cozinhando' && m.fase !== 'notas') || l.fotoId === a.id) return m
      return bump({ ...m, lados: { ...m.lados, [a.by]: { ...l, fotoId: a.id } } })
    }
    case 'nota': {
      if (m.fase !== 'notas' || !m.players.includes(a.by) || m.notas[a.by]) return m
      const n = a.notas
      if (!n || !ok(n.sabor) || !ok(n.aparencia) || !ok(n.capricho)) return m
      const notas = { ...m.notas, [a.by]: { sabor: n.sabor, aparencia: n.aparencia, capricho: n.capricho } }
      if (!m.players.every((p) => notas[p])) return bump({ ...m, notas })
      return bump({ ...m, notas, fase: 'fim', resultado: resultadoMaster(m.players, notas) })
    }
    case 'encerrar':
      return bump({ ...m, fase: 'ocioso' })
  }
}

/** Total recebido por cada prato = notas que o OUTRO deu. Maior total vence (+10); empate sem vencedor. Os dois ganham +5 por cozinhar. */
export function resultadoMaster(players: [PlayerId, PlayerId], notas: Record<PlayerId, NotasMaster>): NonNullable<Master['resultado']> {
  const soma = (n: NotasMaster) => n.sabor + n.aparencia + n.capricho
  const [a, b] = players
  const totais = { [a]: soma(notas[b]), [b]: soma(notas[a]) }
  const vencedor = totais[a] === totais[b] ? null : totais[a] > totais[b] ? a : b
  const carinhos = { [a]: PARTICIPAR_MASTER + (vencedor === a ? BONUS_MASTER : 0), [b]: PARTICIPAR_MASTER + (vencedor === b ? BONUS_MASTER : 0) }
  return { totais, vencedor, carinhos }
}

/** Tempo previsto de uma etapa do lado (ms que faltam; negativo = passou). */
export function restanteLadoMs(l: Lado, now: number): number | null {
  if (l.inicio == null || l.pronto) return null
  const e = l.receita.etapas[l.etapa]
  return l.inicio + (e.min * 60 + FOLGA_S) * 1000 - now
}
