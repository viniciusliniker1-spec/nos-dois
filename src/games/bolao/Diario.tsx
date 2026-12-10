import { useMemo, useState } from 'react'
import type { Member } from '../../sync'
import { Ic } from '../../platform/components/ui'
import { ACC } from './Certeza'
import { diaryEntries, filterDiary } from './engine'
import type { DiaryFilter, Outcome, WeekState } from './engine'
import { Card, OutcomeBadge, RespostaChip } from './partes'
import { faixaSemana } from './Semana'

const RESULTADOS: { id: Outcome | 'todas'; label: string }[] = [
  { id: 'todas', label: 'Todas' }, { id: 'sim', label: 'Aconteceu' }, { id: 'nao', label: 'Não aconteceu' }, { id: 'polemica', label: 'Polêmicas' }, { id: 'sem', label: 'Sem resultado' },
]

function Chip({ on, onClick, children, testid }: { on: boolean; onClick: () => void; children: React.ReactNode; testid?: string }) {
  return (
    <button onClick={onClick} aria-pressed={on} data-testid={testid} className={`min-h-[2.75rem] shrink-0 whitespace-nowrap rounded-full px-4 text-[0.88rem] font-semibold ring-1 ring-inset transition ${on ? 'text-vinho-950 ring-transparent' : 'bg-white/[.06] text-creme-dim ring-white/10'}`} style={on ? { background: ACC } : undefined}>{children}</button>
  )
}

export default function Diario({ weeks, me, partner, tz }: { weeks: WeekState[]; me: Member; partner: Member; tz: string }) {
  const [f, setF] = useState<DiaryFilter>({ outcome: 'todas', author: 'todos', q: '' })
  const all = useMemo(() => diaryEntries(weeks), [weeks])
  const list = useMemo(() => filterDiary(all, f), [all, f])
  const nome = (id: string) => (id === me.id ? 'Você' : partner.nickname)
  const groups = useMemo(() => {
    const g: { week: string; start: number; items: typeof list }[] = []
    for (const e of list) { const last = g[g.length - 1]; if (last && last.week === e.week) last.items.push(e); else g.push({ week: e.week, start: e.start, items: [e] }) }
    return g
  }, [list])

  if (!all.length) {
    return <Card testid="diario-vazio"><h2 className="h-serif text-xl">O diário começa na primeira semana fechada</h2><p className="muted mt-2 leading-relaxed">Depois do primeiro domingo, cada previsão fica aqui com o resultado e o que cada um apostou. Dá para rir muito.</p></Card>
  }
  return (
    <div className="space-y-4" data-testid="diario">
      <div>
        <div className="relative">
          <Ic name="eye" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-creme-mute" />
          <input className="input pl-12" type="search" data-testid="diario-busca" aria-label="Buscar no diário" placeholder="Buscar uma previsão" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        </div>
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Filtrar por resultado">
          {RESULTADOS.map((r) => <Chip key={r.id} on={f.outcome === r.id} onClick={() => setF({ ...f, outcome: r.id })} testid={`filtro-${r.id}`}>{r.label}</Chip>)}
        </div>
        <div className="-mx-5 mt-1 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Filtrar por autor">
          <Chip on={f.author === 'todos'} onClick={() => setF({ ...f, author: 'todos' })} testid="autor-todos">De todos</Chip>
          <Chip on={f.author === me.id} onClick={() => setF({ ...f, author: me.id })} testid="autor-eu">Minhas</Chip>
          <Chip on={f.author === partner.id} onClick={() => setF({ ...f, author: partner.id })} testid="autor-outro">De {partner.nickname}</Chip>
        </div>
      </div>
      <p className="text-[0.85rem] text-creme-mute" data-testid="diario-contagem" aria-live="polite">{list.length} {list.length === 1 ? 'previsão' : 'previsões'}</p>
      {!list.length && <Card><p className="muted">Nenhuma previsão com esse filtro.</p></Card>}
      {groups.map((g) => (
        <section key={g.week} aria-label={`Semana de ${faixaSemana(g.start, tz)}`}>
          <h3 className="eyebrow mb-2 px-1">Semana de {faixaSemana(g.start, tz)}</h3>
          <ul className="space-y-3">
            {g.items.map((e) => (
              <li key={e.week + e.predId} data-testid="diario-item" data-outcome={e.outcome} className="panel p-4">
                <p className="text-[1rem] leading-snug">{e.text}</p>
                <p className="mt-0.5 text-[0.78rem] text-creme-mute">de {e.author === me.id ? 'você' : partner.nickname}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <OutcomeBadge outcome={e.outcome} />
                  {[me.id, partner.id].map((id) => <RespostaChip key={id} nome={nome(id)} a={e.answers[id]} pts={e.points[id]} />)}
                </div>
                {e.outcome === 'polemica' && <p className="mt-2 text-[0.85rem] italic text-creme-dim">Os dois discordaram. Piada interna oficial.</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
