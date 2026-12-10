import { useMemo, useState } from 'react'
import { monthLabel, weekStart } from '../../lib/clock'
import type { Member } from '../../sync'
import { Ic } from '../../platform/components/ui'
import { ACC } from './Certeza'
import Calibracao, { LegendaMarca } from './Calibracao'
import { calibration, calibrationVerdict, fmtPts, monthClosed, monthOfWeek, monthSummary, monthsPlayed } from './engine'
import type { WeekState } from './engine'
import { Card } from './partes'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const VEREDITO = {
  poucos: 'Poucos dados ainda (a leitura aparece com 5 respostas).',
  confiante: 'Confia demais: acerta menos do que a certeza que diz ter.',
  modesto: 'Modesto: acerta mais do que imagina.',
  calibrado: 'Bem calibrado: a certeza bate com os acertos.',
} as const

export default function Mes({ weeks, me, partner, now, tz }: { weeks: WeekState[]; me: Member; partner: Member; now: number; tz: string }) {
  const atual = monthOfWeek(weekStart(now, tz), tz)
  const jogados = useMemo(() => monthsPlayed(weeks, tz), [weeks, tz])
  const meses = useMemo(() => [...new Set([...jogados, atual])].sort().reverse(), [jogados, atual])
  const [escolhido, setMes] = useState<string | null>(null)
  const mes = escolhido ?? jogados[0] ?? atual
  const [escopo, setEscopo] = useState<'mes' | 'sempre'>('sempre')
  const ids = [me.id, partner.id]
  const nome = (id: string) => (id === me.id ? 'Você' : partner.nickname)
  const sum = useMemo(() => monthSummary(weeks, mes, ids, tz), [weeks, mes, me.id, partner.id, tz]) // eslint-disable-line react-hooks/exhaustive-deps
  const fechado = monthClosed(mes, now, tz)
  const filtro = escopo === 'mes' ? (w: WeekState) => monthOfWeek(w.start, tz) === mes : undefined
  const bins = ids.map((id) => calibration(weeks, id, filtro))
  const nResp = bins.reduce((s, b) => s + b.reduce((a, x) => a + x.n, 0), 0)

  return (
    <div className="space-y-4" data-testid="mes">
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Mês">
        {meses.map((m) => (
          <button key={m} onClick={() => setMes(m)} aria-pressed={mes === m} data-testid={`mes-${m}`} className={`min-h-[2.75rem] shrink-0 rounded-full px-4 text-[0.88rem] font-semibold ring-1 ring-inset ${mes === m ? 'text-vinho-950 ring-transparent' : 'bg-white/[.06] text-creme-dim ring-white/10'}`} style={mes === m ? { background: ACC } : undefined}>{cap(monthLabel(m))}</button>
        ))}
      </div>

      <Card testid="profeta">
        <p className="eyebrow">{fechado ? `Profeta de ${monthLabel(mes)}` : `Profeta do mês, até agora`}</p>
        {sum.weeks === 0 ? <p className="muted mt-2">Nenhuma semana fechada neste mês ainda.</p> : (
          <>
            <div className="mt-2 flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full" style={{ background: ACC + '26', color: ACC }}><Ic name="star" className="h-7 w-7" /></span>
              <h2 className="h-serif text-[1.8rem] leading-tight" data-testid="profeta-nome">{sum.prophet ? nome(sum.prophet) : 'Empate'}</h2>
            </div>
            <p className="muted mt-2 text-[0.92rem]" data-testid="profeta-frase">
              {sum.prophet ? (fechado ? `${sum.prophet === me.id ? 'Você fechou' : partner.nickname + ' fechou'} o mês na frente.` : `${sum.prophet === me.id ? 'Você lidera' : partner.nickname + ' lidera'} por enquanto.`) : 'Os dois somam o mesmo. Título dividido.'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {ids.map((id) => (
                <div key={id} className="rounded-2xl bg-white/[.05] p-3.5 ring-1 ring-inset ring-white/[.07]" data-testid={`mes-placar-${id === me.id ? 'eu' : 'outro'}`}>
                  <p className="text-[0.82rem] text-creme-dim">{nome(id)}</p>
                  <p className="h-serif text-[1.8rem] leading-tight tabular-nums">{fmtPts(sum.totals[id] ?? 0)}<span className="ml-1 text-sm text-creme-mute">pts</span></p>
                  <p className="text-[0.82rem] text-creme-dim">{sum.wins[id] ?? 0} {(sum.wins[id] ?? 0) === 1 ? 'semana vencida' : 'semanas vencidas'}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[0.8rem] text-creme-mute">{sum.weeks} {sum.weeks === 1 ? 'semana jogada' : 'semanas jogadas'}</p>
          </>
        )}
      </Card>

      <Card testid="calibracao">
        <div className="flex items-center justify-between gap-3">
          <h2 className="h-serif text-xl">Calibração</h2>
          <div className="flex gap-1.5" role="group" aria-label="Período">
            {(['mes', 'sempre'] as const).map((e) => <button key={e} aria-pressed={escopo === e} data-testid={`escopo-${e}`} onClick={() => setEscopo(e)} className={`min-h-[2.75rem] rounded-full px-3.5 text-[0.82rem] font-semibold ring-1 ring-inset ${escopo === e ? 'bg-white/15 text-creme ring-white/25' : 'text-creme-mute ring-white/10'}`}>{e === 'mes' ? 'Mês' : 'Sempre'}</button>)}
          </div>
        </div>
        <p className="muted mt-1 text-[0.9rem] leading-relaxed">Quando alguém diz 80% de certeza, deveria acertar umas 80% das vezes. Aqui dá para ver quem sabe o quanto sabe.</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.88rem]" data-testid="legenda">
          {ids.map((id, i) => <span key={id} className="inline-flex min-h-[2rem] items-center gap-2"><LegendaMarca i={i} />{nome(id)}</span>)}
        </div>
        {nResp === 0 ? <p className="muted mt-4 rounded-2xl bg-white/[.04] p-4 text-[0.92rem]">Ainda não há respostas conferidas {escopo === 'mes' ? 'neste mês' : ''}. O gráfico nasce na primeira semana fechada.</p> : (
          <div className="mt-2"><Calibracao series={[{ nome: nome(ids[0]), bins: bins[0] }, { nome: nome(ids[1]), bins: bins[1] }]} /></div>
        )}
        <ul className="mt-3 space-y-2" data-testid="veredito">
          {ids.map((id, i) => <li key={id} className="flex items-start gap-2 text-[0.9rem] text-creme-dim"><span className="mt-1"><LegendaMarca i={i} /></span><span><b className="text-creme">{nome(id)}.</b> {VEREDITO[calibrationVerdict(bins[i])]}</span></li>)}
        </ul>
      </Card>
    </div>
  )
}
