import { Link } from 'react-router-dom'
import { useApp } from '../store'
import { GAMES, useGameStatuses } from '../../games/registry'
import type { GameInfo, HomeStatus } from '../../games/registry'
import { GameIcon } from '../../games/icons'
import { DemoBadge, Dot, Ic } from '../components/ui'

function GameCard({ g, status }: { g: GameInfo; status: HomeStatus | null }) {
  const action = !!status?.action
  return (
    <Link
      to={g.path} data-testid={`jogo-${g.id}`} data-action={action ? 'sim' : 'nao'}
      className={`rise group block rounded-xl3 transition active:scale-[.99] ${action ? 'p-5 shadow-suave ring-1 ring-inset' : 'panel p-4'}`}
      style={action ? { background: `linear-gradient(160deg, ${g.accent}2e, ${g.accent}12)`, ['--tw-ring-color' as string]: g.accent + '88' } : undefined}
    >
      <div className="flex items-start gap-4">
        <span className={`grid shrink-0 place-items-center rounded-2xl ${action ? 'h-14 w-14' : 'h-12 w-12'}`} style={{ background: g.accent + (action ? '33' : '1f'), color: g.accent }}>
          <GameIcon id={g.id} className={action ? 'h-8 w-8' : 'h-7 w-7'} />
        </span>
        <div className="min-w-0 flex-1">
          {action && <p className="mb-0.5 text-[0.68rem] font-semibold uppercase tracking-[0.16em]" style={{ color: g.accent }}>Pede você</p>}
          <h3 className={`h-serif leading-tight ${action ? 'text-[1.5rem]' : 'text-[1.2rem]'}`}>{g.name}</h3>
          {status
            ? <p className={`mt-1.5 flex items-start gap-2 leading-snug ${action ? 'text-[1.02rem] text-creme' : 'text-[0.92rem] text-creme-dim'}`} data-testid={`status-${g.id}`}>
                <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: g.accent }} aria-hidden />{status.text}
              </p>
            : <p className="mt-1 line-clamp-2 text-[0.9rem] leading-snug text-creme-mute">{g.tagline}</p>}
        </div>
        <Ic name="chevR" className="mt-1 h-5 w-5 shrink-0 text-creme-mute transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  )
}

export default function Home() {
  const { snap, me, partner, wins } = useApp()
  const status = useGameStatuses()
  const people = [me, partner].filter(Boolean) as NonNullable<typeof me>[]
  const pending = GAMES.filter((g) => status[g.id]?.action)
  const rest = GAMES.filter((g) => !status[g.id]?.action)
  return (
    <main className="page">
      <header className="mb-6 flex items-center justify-between">
        <span className="h-serif text-xl text-ambar">Nós Dois</span>
        <DemoBadge />
      </header>

      <section className="panel rise px-5 pb-4 pt-6" aria-label="Placar do casal">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
          {people.map((p, i) => (
            <div key={p.id} className={i === 0 ? 'text-left' : 'text-right'} style={{ gridColumn: i === 0 ? 1 : 3, gridRow: 1 }} data-testid={`pessoa-${i}`}>
              <p className={`flex items-center gap-2 text-sm font-medium text-creme-dim ${i === 1 ? 'justify-end' : ''}`}><Dot color={p.color} />{p.nickname}{p.id === me?.id ? ' (você)' : ''}</p>
              <p className="h-serif mt-2 text-5xl leading-none" data-testid={`saldo-${p.id === me?.id ? 'eu' : 'par'}`}>{snap.balances[p.id] ?? 0}</p>
              <p className="eyebrow mt-2">Carinhos</p>
            </div>
          ))}
          <div className="text-center" style={{ gridColumn: 2, gridRow: 1 }}>
            <p className="h-serif text-2xl text-creme-mute" data-testid="placar-geral">{wins[people[0]?.id] ?? 0} <span className="text-creme-mute/60">×</span> {wins[people[1]?.id] ?? 0}</p>
            <p className="eyebrow mt-2">vitórias</p>
          </div>
        </div>
        <Link to="/loja" data-testid="ir-loja" className="mt-4 flex min-h-[3rem] items-center justify-between border-t border-white/[.07] pt-1 text-[0.95rem] text-creme-dim">
          <span className="flex items-center gap-2"><Ic name="tag" className="h-5 w-5 text-ambar" />Gastar na loja de vales</span>
          <Ic name="chevR" className="h-5 w-5 text-creme-mute" />
        </Link>
      </section>

      {pending.length > 0 && (
        <section className="mt-7" aria-label="Pedem você agora">
          <h2 className="eyebrow mb-3">Esperando por você</h2>
          <div className="space-y-3" data-testid="jogos-acao">{pending.map((g) => <GameCard key={g.id} g={g} status={status[g.id]} />)}</div>
        </section>
      )}

      <section className="mt-7" aria-label="Todos os jogos">
        <h2 className="eyebrow mb-3">{pending.length ? 'Os outros jogos' : 'Jogos'}</h2>
        <div className="space-y-2.5" data-testid="jogos-lista">{rest.map((g) => <GameCard key={g.id} g={g} status={status[g.id]} />)}</div>
      </section>
    </main>
  )
}
