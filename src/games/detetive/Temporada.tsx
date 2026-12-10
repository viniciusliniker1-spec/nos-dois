import { Link } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { Ic } from '../../platform/components/ui'
import { monthLabel } from '../../lib/clock'
import { ACCENT } from './config'
import { resolver } from './engine'
import type { DiaState, Placar } from './engine'
import { pontosTxt } from './bits'

/** Banner do último dia do mês: quem perder planeja o próximo encontro. */
export function BannerFimDeMes({ placar }: { placar: Placar }) {
  const { snap, me } = useApp()
  if (!placar.ultimoDia) return null
  const nome = (id: string) => (id === me?.id ? 'Você' : snap.members.find((m) => m.id === id)?.nickname ?? 'Alguém')
  const linha = placar.empate
    ? 'Por enquanto está empatado: se continuar assim, os dois planejam juntos.'
    : `Por enquanto ${placar.perdedor === me?.id ? 'você está perdendo' : `${nome(placar.perdedor!)} está perdendo`}: ${placar.perdedor === me?.id ? 'você planejaria' : 'planejaria'} o próximo encontro.`
  return (
    <section className="rise rounded-xl3 p-5" style={{ background: `linear-gradient(160deg, ${ACCENT}33, ${ACCENT}12)`, boxShadow: `inset 0 0 0 1px ${ACCENT}77` }} data-testid="banner-mes">
      <p className="eyebrow" style={{ color: ACCENT }}>Último dia do mês</p>
      <h3 className="h-serif mt-1.5 text-[1.45rem] leading-tight">Quem perder o mês planeja o próximo encontro</h3>
      <p className="muted mt-2 text-[0.95rem] leading-snug">{linha}</p>
      <Link to="/jogo/encontro" className="btn btn-primary btn-sm mt-4 !inline-flex" data-testid="banner-encontro">Ir para o Encontro às Cegas</Link>
    </section>
  )
}

export function PlacarMes({ placar, membros }: { placar: Placar; membros: { id: string; nickname: string; color: string }[] }) {
  const { me } = useApp()
  const max = Math.max(1, ...membros.map((m) => placar.pontos[m.id] ?? 0))
  return (
    <section className="panel p-5" aria-label="Placar do mês" data-testid="placar-mes">
      <p className="eyebrow">Temporada de {monthLabel(placar.mes)}</p>
      <ul className="mt-4 space-y-4">
        {membros.map((m) => {
          const p = placar.pontos[m.id] ?? 0
          return (
            <li key={m.id} data-testid={`placar-${m.id === me?.id ? 'eu' : 'outro'}`}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex items-center gap-2 text-[1.02rem] font-semibold"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: m.color }} aria-hidden />{m.id === me?.id ? 'Você' : m.nickname}{placar.lider === m.id && <Ic name="star" className="h-4 w-4" />}</span>
                <span className="h-serif text-[1.6rem]" data-testid="placar-pontos">{p}</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/[.07]" aria-hidden><div className="h-full rounded-full transition-all duration-500" style={{ width: `${(p / max) * 100}%`, background: m.color }} /></div>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 text-[0.88rem] text-creme-mute">
        {placar.dias === 0 ? 'Nenhum mistério resolvido neste mês ainda.' : `${placar.dias} ${placar.dias === 1 ? 'mistério valeu' : 'mistérios valeram'} ponto, ${placar.acertos} ${placar.acertos === 1 ? 'achado' : 'achados'} pelo Detetive.`}
      </p>
    </section>
  )
}

const ROTULO: Record<string, string> = { acertou: 'Achou', errou: 'Passou batido', 'sem-palpite': 'Sem palpite', folga: 'Folga' }
export function ListaDias({ docs, now, tz, onAbrir }: { docs: DiaState[]; now: number; tz: string; onAbrir: (dia: string) => void }) {
  const { snap, me } = useApp()
  const nome = (id: string) => (id === me?.id ? 'Você' : snap.members.find((m) => m.id === id)?.nickname ?? 'Alguém')
  const lista = [...docs].filter((d) => d.armado || resolver(d, now, tz)).sort((a, b) => b.dia.localeCompare(a.dia))
  if (!lista.length) return <div className="panel px-6 py-10 text-center" data-testid="sem-dias"><p className="h-serif text-xl">Ainda não há mistérios.</p><p className="muted mt-2 text-sm">Cada dia revelado vira um item aqui e no Álbum.</p></div>
  return (
    <ul className="space-y-2.5" data-testid="lista-dias">
      {lista.map((d) => {
        const r = resolver(d, now, tz)
        const [quem, n] = r ? Object.entries(r.pontos)[0] ?? ['', 0] : ['', 0]
        const [y, m, dd] = d.dia.split('-').map(Number)
        const dataTxt = new Date(Date.UTC(y, m - 1, dd, 12)).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
        return (
          <li key={d.dia}>
            <button className="panel flex min-h-[4rem] w-full items-center gap-3 px-4 py-3 text-left transition active:scale-[.99]" onClick={() => onAbrir(d.dia)} data-testid="dia-item" data-dia={d.dia}>
              <div className="min-w-0 flex-1">
                <p className="text-[1rem] font-semibold first-letter:uppercase">{dataTxt}</p>
                <p className="truncate text-[0.85rem] text-creme-mute">Culpado: {nome(d.culpado)}</p>
              </div>
              <div className="text-right">
                <p className="text-[0.9rem] font-semibold" style={{ color: r ? ACCENT : undefined }}>{r ? ROTULO[r.tipo] : 'Em aberto'}</p>
                {n > 0 && <p className="text-[0.8rem] text-creme-mute">{nome(quem)} +{pontosTxt(n)}</p>}
              </div>
              <Ic name="chevR" className="h-5 w-5 shrink-0 text-creme-mute" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
