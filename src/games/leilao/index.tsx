import { fmtHour } from '../../lib/clock'
import { diaHora } from './shared'
import { situacao, ocorrencias, termometro } from './engine'
import { useLeilao } from './useLeilao'
import Leilao from './Leilao'
import type { HomeStatus } from '../meta'

export default Leilao

/** Linha de status do Início. Também roda o "motor" preguiçoso (abrir, fechar, liquidar) quando o Início está aberto. */
export function useHomeStatus(): HomeStatus | null {
  const ctx = useLeilao()
  const { me, partner, alvo, alvoLeilao, corrente, tarefas, lances, now, tz, carregando } = ctx
  if (carregando || !me || !partner) return null
  const pn = partner.nickname
  const quando = (ms: number) => diaHora(ms, tz)

  if (alvoLeilao?.status === 'aberto') {
    return lances.sent.includes(me.id)
      ? { text: `Lances enviados. Esperando ${pn} (fecha ${quando(alvoLeilao.fechaEm)})` }
      : { text: `Leilão aberto até ${quando(alvoLeilao.fechaEm)}. Dê seus lances`, action: true }
  }
  if (corrente) {
    const occ = ocorrencias(corrente, tz)
    const hoje = occ.filter((o) => o.vencedor === me.id && situacao(corrente, o, now) === 'pendente')
    if (hoje.length) {
      const prox = hoje.reduce((a, b) => (b.prazo < a.prazo ? b : a))
      return { text: hoje.length === 1 ? `Tarefa do leilão: ${prox.nome}, até ${fmtHour(prox.prazo, tz)}` : `${hoje.length} tarefas do leilão para fazer (a mais próxima vence ${fmtHour(prox.prazo, tz)})`, action: true }
    }
    const t = termometro(corrente, [me.id, partner.id], tz)
    if (t.alerta) return { text: `Semana pesada para ${t.alerta === me.id ? 'você' : pn}. Um vale de presente?` }
    return { text: `Tarefas em dia. Próximo leilão ${quando(alvo.abreEm)}` }
  }
  if (alvoLeilao?.status === 'fechado' && alvoLeilao.resultado.length) return { text: `Leilão fechado. As tarefas começam ${quando(alvoLeilao.inicio)}` }
  if (!tarefas.length) return { text: 'Cadastre as tarefas da casa para o primeiro leilão' }
  return { text: `Próximo leilão: ${quando(alvo.abreEm)}` }
}
