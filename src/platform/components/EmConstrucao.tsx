import { useNavigate } from 'react-router-dom'
import { GameIcon } from '../../games/icons'
import { GAME_META } from '../../games/meta'
import { TopBar } from './ui'
import type { GameId } from '../../sync'

/** Página provisória de um jogo que ainda está sendo feito. Cada jogo substitui o seu `index.tsx`. */
export default function EmConstrucao({ id }: { id: GameId }) {
  const nav = useNavigate()
  const g = GAME_META[id]
  return (
    <main className="page page-nonav flex min-h-full flex-col" data-testid={`em-construcao-${id}`}>
      <TopBar back={() => nav('/')} />
      <div className="flex flex-1 flex-col justify-center pb-16">
        <span className="grid h-16 w-16 place-items-center rounded-2xl" style={{ background: g.accent + '22', color: g.accent }}><GameIcon id={id} className="h-9 w-9" /></span>
        <p className="eyebrow mt-6" style={{ color: g.accent }}>Em construção</p>
        <h1 className="h-serif mt-2 text-[2.4rem] leading-[1.05]">{g.name}</h1>
        <p className="muted mt-4 text-[1.05rem] leading-relaxed">{g.tagline}</p>
        <p className="mt-6 text-[0.95rem] text-creme-mute">Estamos caprichando neste jogo. Ele chega em breve.</p>
        <button className="btn btn-ghost mt-8" onClick={() => nav('/')}>Voltar ao início</button>
      </div>
    </main>
  )
}
