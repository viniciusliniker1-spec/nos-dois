import { Link } from 'react-router-dom'
import { useApp } from '../store'
import { GAMES } from '../../games/registry'
import { DemoBadge, Dot } from '../components/ui'

export default function Home() {
  const { snap, me, partner, wins } = useApp()
  const people = [me, partner].filter(Boolean) as NonNullable<typeof me>[]
  const active = GAMES.filter((g) => g.status === 'ativo')
  const soon = GAMES.filter((g) => g.status === 'em-breve')
  return (
    <main className="page">
      <header className="mb-6 flex items-center justify-between">
        <span className="h-serif text-xl text-ambar">Nós Dois</span>
        <DemoBadge />
      </header>

      <section className="panel rise px-5 pb-5 pt-6" aria-label="Placar do casal">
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
      </section>

      {active.map((g) => (
        <Link key={g.id} to={g.path!} data-testid={`jogo-${g.id}`} className="rise mt-5 block overflow-hidden rounded-xl3 bg-ambar p-6 text-vinho-950 shadow-suave transition active:scale-[.99]">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] opacity-70">Jogar agora</p>
          <h2 className="h-serif mt-2 text-[2rem] leading-[1.05]">{g.name}</h2>
          <p className="mt-3 text-[1rem] leading-snug opacity-85">{g.tagline}</p>
          <span className="mt-5 inline-flex min-h-[3rem] items-center rounded-full bg-vinho-950 px-5 text-[0.95rem] font-semibold text-ambar-soft">Abrir jogo</span>
        </Link>
      ))}

      <h2 className="eyebrow mb-1 mt-9">Em breve</h2>
      <ul className="divide-y divide-white/[.07]">
        {soon.map((g) => (
          <li key={g.id} className="py-4" data-testid={`breve-${g.id}`}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="h-serif text-lg text-creme-dim">{g.name}</h3>
              <span className="shrink-0 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-creme-mute">em breve</span>
            </div>
            <p className="mt-1 text-[0.92rem] leading-snug text-creme-mute">{g.tagline}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
