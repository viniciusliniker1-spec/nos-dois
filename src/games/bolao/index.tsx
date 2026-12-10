import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Ic, TopBar } from '../../platform/components/ui'
import { addDays, monthLabel, weekKey } from '../../lib/clock'
import { GameIcon } from '../icons'
import type { HomeStatus } from '../meta'
import { ACC } from './Certeza'
import Diario from './Diario'
import Mes from './Mes'
import Semana, { Resultado } from './Semana'
import { PER_PERSON, TOTAL, monthClosed, monthOfWeek, monthSummary, pendingMarks } from './engine'
import { useHistory, useSettle, useWeek } from './hooks'
import { Card } from './partes'

type Aba = 'semana' | 'diario' | 'mes'

export default function Bolao() {
  const nav = useNavigate()
  const w = useWeek()
  const tick = useSettle()
  const weeks = useHistory([tick, w.cur.key, w.state?.settled, w.state?.preds.length, w.phase])
  const [aba, setAba] = useState<Aba>('semana')
  const { me, partner, tz, now, cur } = w

  const anterior = useMemo(() => {
    const k = weekKey(addDays(cur.start, -7, tz), tz)
    const s = weeks.find((x) => x.week === k)
    return s?.settled && s.members.some((m) => s.settled!.participated[m]) ? s : null
  }, [weeks, cur.start, tz])
  const mesFechado = useMemo(() => {
    if (!me || !partner) return null
    const prevMonth = monthOfWeek(addDays(cur.start, -7, tz), tz)
    if (prevMonth === monthOfWeek(cur.start, tz) || !monthClosed(prevMonth, now, tz)) return null
    const sum = monthSummary(weeks, prevMonth, [me.id, partner.id], tz)
    return sum.weeks ? { month: prevMonth, sum } : null
  }, [weeks, cur.start, now, tz, me, partner])

  if (!me || !partner || w.loading) {
    return (
      <main className="page page-nonav">
        <TopBar back={() => nav('/')} title="Bolão da Vida" />
        {me && !partner && <p className="muted" data-testid="bolao-sozinho">O Bolão precisa dos dois no casal. Convide a outra pessoa com o código.</p>}
      </main>
    )
  }
  const nome = (id: string) => (id === me.id ? 'Você' : partner.nickname)
  const abas: { id: Aba; label: string }[] = [{ id: 'semana', label: 'Semana' }, { id: 'diario', label: 'Diário' }, { id: 'mes', label: 'Profeta' }]

  return (
    <main className="page page-nonav" data-testid="bolao">
      <TopBar back={() => nav('/')} title="Bolão da Vida" right={<span className="grid h-10 w-10 place-items-center rounded-full" style={{ background: ACC + '26', color: ACC }}><GameIcon id="bolao" className="h-6 w-6" /></span>} />
      <div role="tablist" aria-label="Bolão" className="mb-5 grid grid-cols-3 gap-1 rounded-full bg-white/[.06] p-1 ring-1 ring-inset ring-white/10">
        {abas.map((a) => (
          <button key={a.id} role="tab" aria-selected={aba === a.id} data-testid={`aba-${a.id}`} onClick={() => setAba(a.id)} className={`min-h-[2.9rem] rounded-full text-[0.92rem] font-semibold transition ${aba === a.id ? 'text-vinho-950' : 'text-creme-dim'}`} style={aba === a.id ? { background: ACC } : undefined}>{a.label}</button>
        ))}
      </div>

      {aba === 'semana' && (
        <div className="space-y-4">
          {mesFechado && (
            <section data-testid="mes-fechado" className="panel flex items-center gap-3 p-4" style={{ boxShadow: `inset 0 0 0 1px ${ACC}66` }}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: ACC + '26', color: ACC }}><Ic name="star" className="h-6 w-6" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.78rem] font-semibold uppercase tracking-wider text-creme-mute">Mês fechado: {monthLabel(mesFechado.month)}</p>
                <p className="h-serif text-lg leading-tight" data-testid="mes-fechado-texto">{mesFechado.sum.prophet ? `${nome(mesFechado.sum.prophet)} é o Profeta do Mês` : 'Empate no mês: título dividido'}</p>
              </div>
              <button className="min-h-[3rem] px-2 text-[0.88rem] font-semibold underline underline-offset-4" onClick={() => setAba('mes')}>Ver</button>
            </section>
          )}
          <Semana w={w} />
          {anterior && <Resultado state={anterior} me={me} partner={partner} titulo="Semana passada" />}
        </div>
      )}
      {aba === 'diario' && <Diario weeks={weeks} me={me} partner={partner} tz={tz} />}
      {aba === 'mes' && <Mes weeks={weeks} me={me} partner={partner} now={now} tz={tz} />}

      {aba === 'semana' && w.phase !== 'fim' && (
        <Card className="mt-4"><p className="eyebrow">Como pontua</p>
          <p className="muted mt-1 text-[0.88rem] leading-relaxed">50% vale 0. Acertar com 99% de certeza vale quase 10; errar com 99% custa uns 29. Quem fecha a semana na frente leva +10 Carinhos, e os dois ganham +3 por participar.</p></Card>
      )}
    </main>
  )
}

/** Linha de status do Início. Também liquida semanas encerradas ao abrir o app. */
export function useHomeStatus(): HomeStatus | null {
  const w = useWeek()
  useSettle()
  const { me, partner, state, phase, sec } = w
  if (!me || !partner || w.loading) return null
  const minhas = state?.preds.filter((p) => p.author === me.id).length ?? 0
  const dela = state?.preds.filter((p) => p.author === partner.id).length ?? 0
  const enviei = sec.sent.includes(me.id)
  switch (phase) {
    case 'propor':
      if (minhas < PER_PERSON) return { text: minhas === 0 ? `Semana nova: proponha suas ${PER_PERSON} previsões (até quarta)` : `Faltam ${PER_PERSON - minhas} previsões suas (até quarta)`, action: true }
      return { text: dela < PER_PERSON ? `Suas previsões estão prontas. Esperando ${partner.nickname} (${dela} de ${PER_PERSON})` : `${TOTAL} previsões prontas` }
    case 'responder':
      return enviei ? { text: `Respostas enviadas. Esperando ${partner.nickname} responder` } : { text: `As ${TOTAL} previsões estão prontas. Responda até quarta 23h59`, action: true }
    case 'espera':
      return { text: 'Previsões valendo. Resultado a partir de sábado, 18h' }
    case 'resolver': {
      if (!state) return null
      const n = pendingMarks(state, me.id).length
      return n ? { text: `Hora do resultado: ${n} ${n === 1 ? 'previsão espera' : 'previsões esperam'} sua marcação até domingo`, action: true } : { text: `Você marcou tudo. Esperando ${partner.nickname} confirmar` }
    }
    case 'vazia': return { text: 'Semana sem bolão. Na segunda começa outra' }
    default: return null
  }
}
