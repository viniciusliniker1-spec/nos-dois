import { useApp } from '../store'
import { GAMES } from '../../games/registry'
import { Dot, TopBar, fmtDate } from '../components/ui'

const REASON: Record<string, string> = { accusation: 'acusação certa', goal: 'objetivo cumprido', limit: 'empate em 16 frases' }

export default function Score() {
  const { snap, matches, wins } = useApp()
  const nameOf = (id: string | null) => snap.members.find((m) => m.id === id)
  const total = matches.length
  const draws = matches.filter((m) => !m.winner_member_id).length
  const byGame = GAMES.filter((g) => g.status === 'ativo')
  return (
    <main className="page">
      <TopBar title="Placar" />
      <section className="panel px-5 py-6" aria-label="Vitórias no geral">
        <p className="eyebrow">Geral</p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          {snap.members.map((m) => (
            <div key={m.id}>
              <p className="flex items-center gap-2 text-sm text-creme-dim"><Dot color={m.color} />{m.nickname}</p>
              <p className="h-serif mt-1 text-5xl" data-testid={`vit-${m.nickname}`}>{wins[m.id] ?? 0}</p>
              <p className="text-sm text-creme-mute">{wins[m.id] === 1 ? 'vitória' : 'vitórias'}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-creme-mute">{total} {total === 1 ? 'partida' : 'partidas'}{draws ? `, ${draws} ${draws === 1 ? 'empate' : 'empates'}` : ''}</p>
      </section>

      <h2 className="eyebrow mb-1 mt-8">Por jogo</h2>
      <ul className="divide-y divide-white/[.07]">
        {byGame.map((g) => {
          const ms = matches.filter((m) => m.game === g.id)
          return (
            <li key={g.id} className="flex items-center justify-between py-4">
              <span className="h-serif text-lg">{g.name}</span>
              <span className="text-creme-dim">{snap.members.map((m) => ms.filter((x) => x.winner_member_id === m.id).length).join(' × ') || '0 × 0'}</span>
            </li>
          )
        })}
      </ul>

      <h2 className="eyebrow mb-1 mt-8">Últimas partidas</h2>
      {matches.length === 0 ? (
        <p className="muted py-6 text-[1.02rem]">Nenhuma partida ainda. A primeira história está esperando por vocês.</p>
      ) : (
        <ul className="divide-y divide-white/[.07]" data-testid="lista-partidas">
          {matches.slice(0, 12).map((m) => {
            const w = nameOf(m.winner_member_id)
            return (
              <li key={m.id} className="py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{w ? <>Venceu <span style={{ color: w.color }}>{w.nickname}</span></> : 'Empate'}</span>
                  <span className="text-sm text-creme-mute">{fmtDate(m.created_at)}</span>
                </div>
                <p className="mt-0.5 text-sm text-creme-mute">{REASON[m.data?.reason] ?? ''}{m.data?.premise ? ` · ${m.data.premise}` : ''}</p>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
