import { useMemo, useState } from 'react'
import { useApp } from '../store'
import { GAMES } from '../../games/registry'
import { Dot, TopBar, fmtDate } from '../components/ui'
import { monthKey, monthLabel, now } from '../../lib/clock'

const REASON: Record<string, string> = { accusation: 'acusação certa', goal: 'objetivo cumprido', limit: 'empate em 16 frases' }

export default function Score() {
  const { snap, matches, settings } = useApp()
  const tz = settings.timezone
  const nameOf = (id: string | null) => snap.members.find((m) => m.id === id)
  const current = monthKey(now(), tz)
  // meses com atividade (partidas ou Carinhos) + o mês atual, do mais novo ao mais velho
  const months = useMemo(() => {
    const set = new Set<string>([current])
    matches.forEach((m) => set.add(monthKey(Date.parse(m.created_at), tz)))
    snap.txs.forEach((t) => set.add(monthKey(Date.parse(t.created_at), tz)))
    return [...set].sort().reverse()
  }, [matches, snap.txs, tz, current])
  const [period, setPeriod] = useState<'geral' | string>('geral')
  const inPeriod = (iso: string) => period === 'geral' || monthKey(Date.parse(iso), tz) === period

  const ms = matches.filter((m) => inPeriod(m.created_at))
  const txs = snap.txs.filter((t) => t.amount > 0 && inPeriod(t.created_at))
  const wins: Record<string, number> = {}
  snap.members.forEach((m) => (wins[m.id] = 0))
  ms.forEach((m) => { if (m.winner_member_id) wins[m.winner_member_id] = (wins[m.winner_member_id] ?? 0) + 1 })
  const draws = ms.filter((m) => !m.winner_member_id).length
  const earned = (game: string | null, id: string) => txs.filter((t) => t.member_id === id && (game === null || t.game === game)).reduce((a, t) => a + t.amount, 0)
  const title = period === 'geral' ? 'Geral' : `Temporada de ${monthLabel(period)}`

  return (
    <main className="page">
      <TopBar title="Placar" />
      <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist" aria-label="Período" data-testid="periodos">
        {['geral', ...months].map((p) => (
          <button key={p} role="tab" aria-selected={period === p} data-testid={`periodo-${p}`} onClick={() => setPeriod(p)}
            className={`min-h-[2.75rem] shrink-0 rounded-full px-4 text-[0.9rem] font-medium capitalize ring-1 ring-inset transition ${period === p ? 'bg-ambar text-vinho-950 ring-ambar' : 'bg-white/[.06] text-creme-dim ring-white/10'}`}>
            {p === 'geral' ? 'Geral' : p === current ? 'Este mês' : monthLabel(p)}
          </button>
        ))}
      </div>

      <section className="panel px-5 py-6" aria-label={title}>
        <p className="eyebrow capitalize">{title}</p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          {snap.members.map((m) => (
            <div key={m.id}>
              <p className="flex items-center gap-2 text-sm text-creme-dim"><Dot color={m.color} />{m.nickname}</p>
              <p className="h-serif mt-1 text-5xl" data-testid={`vit-${m.nickname}`}>{wins[m.id] ?? 0}</p>
              <p className="text-sm text-creme-mute">{wins[m.id] === 1 ? 'vitória' : 'vitórias'} · +{earned(null, m.id)} Carinhos</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-creme-mute">{ms.length} {ms.length === 1 ? 'partida' : 'partidas'}{draws ? `, ${draws} ${draws === 1 ? 'empate' : 'empates'}` : ''}</p>
      </section>

      <h2 className="eyebrow mb-1 mt-8">Por jogo</h2>
      <ul className="divide-y divide-white/[.07]" data-testid="placar-por-jogo">
        {GAMES.map((g) => {
          const gm = ms.filter((m) => m.game === g.id)
          return (
            <li key={g.id} className="py-3.5" data-testid={`placar-${g.id}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5"><Dot color={g.accent} size={9} /><span className="h-serif text-lg">{g.name}</span></span>
                <span className="text-creme-dim" data-testid={`placar-${g.id}-vit`}>{snap.members.map((m) => gm.filter((x) => x.winner_member_id === m.id).length).join(' × ') || '0 × 0'}</span>
              </div>
              <p className="mt-0.5 pl-[1.15rem] text-sm text-creme-mute">
                {snap.members.map((m) => `${m.nickname} +${earned(g.id, m.id)}`).join(' · ')} Carinhos
              </p>
            </li>
          )
        })}
      </ul>

      <h2 className="eyebrow mb-1 mt-8">Últimas partidas</h2>
      {ms.length === 0 ? (
        <p className="muted py-6 text-[1.02rem]">{matches.length === 0 ? 'Nenhuma partida ainda. A primeira história está esperando por vocês.' : 'Nenhuma partida neste período.'}</p>
      ) : (
        <ul className="divide-y divide-white/[.07]" data-testid="lista-partidas">
          {ms.slice(0, 12).map((m) => {
            const w = nameOf(m.winner_member_id)
            const g = GAMES.find((x) => x.id === m.game)
            return (
              <li key={m.id} className="py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{w ? <>Venceu <span style={{ color: w.color }}>{w.nickname}</span></> : 'Empate'}</span>
                  <span className="text-sm text-creme-mute">{fmtDate(m.created_at)}</span>
                </div>
                <p className="mt-0.5 text-sm text-creme-mute">{g?.name}{REASON[m.data?.reason] ? ` · ${REASON[m.data.reason]}` : ''}{m.data?.premise ? ` · ${m.data.premise}` : ''}</p>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
