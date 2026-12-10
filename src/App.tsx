import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AppProvider, useApp } from './platform/store'
import Welcome from './platform/pages/Welcome'
import Lobby from './platform/pages/Lobby'
import Home from './platform/pages/Home'
import Score from './platform/pages/Score'
import Album from './platform/pages/Album'
import Settings from './platform/pages/Settings'
import Loja from './platform/pages/Loja'
import Lab from './platform/pages/Lab'
import { GAMES } from './games/registry'
import { isDemo } from './sync'
import { BottomNav } from './platform/components/ui'

function Gate({ children }: { children: ReactNode }) {
  const { ready, me, snap } = useApp()
  const loc = useLocation()
  if (!ready) return <div className="grid h-full place-items-center text-creme-mute" role="status">Carregando…</div>
  if (!me) return <Navigate to="/boas-vindas" replace />
  if (snap.members.length < 2) return <Lobby />
  const inGame = loc.pathname.startsWith('/jogo/') || loc.pathname === '/lab'
  return <>{children}{!inGame && <BottomNav />}</>
}

function Shell() {
  const { ready, me } = useApp()
  return (
    <Routes>
      <Route path="/boas-vindas" element={ready && me ? <Navigate to="/" replace /> : <Welcome />} />
      <Route path="/" element={<Gate><Home /></Gate>} />
      <Route path="/placar" element={<Gate><Score /></Gate>} />
      <Route path="/album" element={<Gate><Album /></Gate>} />
      <Route path="/loja" element={<Gate><Loja /></Gate>} />
      <Route path="/ajustes" element={<Gate><Settings /></Gate>} />
      {GAMES.map((g) => <Route key={g.id} path={`/jogo/${g.id}`} element={<Gate><g.Page /></Gate>} />)}
      {isDemo && <Route path="/lab" element={<Gate><Lab /></Gate>} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return <AppProvider><HashRouter><Shell /></HashRouter></AppProvider>
}
