import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { DemoBadge, TopBar } from '../../platform/components/ui'
import { GameIcon } from '../icons'
import { ACENTO } from './content'
import { carinhos, menos } from './shared'
import TabCasa from './TabCasa'
import TabSemana from './TabSemana'
import TabTarefas from './TabTarefas'
import { useLeilao } from './useLeilao'

type Aba = 'semana' | 'tarefas' | 'casa'
const ABAS: { id: Aba; nome: string }[] = [{ id: 'semana', nome: 'Semana' }, { id: 'tarefas', nome: 'Tarefas' }, { id: 'casa', nome: 'A casa' }]

export default function Leilao() {
  const nav = useNavigate()
  const { snap, me } = useApp()
  const ctx = useLeilao()
  const [aba, setAba] = useState<Aba>('semana')
  const saldo = me ? snap.balances[me.id] ?? 0 : 0
  return (
    <main className="page page-nonav" data-testid="leilao">
      <TopBar back={() => nav('/')} right={<DemoBadge />} />
      <header className="-mt-2 mb-5 flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl" style={{ background: ACENTO + '22', color: ACENTO }}><GameIcon id="leilao" className="h-8 w-8" /></span>
        <div className="min-w-0 flex-1">
          <h1 className="h-serif text-[1.7rem] leading-[1.05]">Leilão de Tarefas</h1>
          <p className="mt-1 text-sm text-creme-mute" data-testid="leilao-saldo" data-saldo={saldo}>
            Seu saldo: <span className={saldo < 0 ? 'font-semibold text-coral' : 'font-semibold text-creme-dim'}>{menos(saldo)} {carinhos(saldo)}</span>{saldo < 0 && <span className="text-coral"> · no vermelho</span>}
          </p>
        </div>
      </header>
      {saldo < 0 && (
        <p className="mb-4 rounded-2xl bg-white/[.05] p-3.5 text-[0.92rem] leading-snug text-creme-dim ring-1 ring-inset ring-white/10" data-testid="no-vermelho">
          Sem susto: o leilão deixa o valor em garantia, e por isso o saldo pode ficar no vermelho. Ele se acerta conforme as tarefas forem feitas.
        </p>
      )}
      <div className="mb-5 grid grid-cols-3 gap-1 rounded-full bg-white/[.06] p-1 ring-1 ring-inset ring-white/10" role="tablist" aria-label="Seções do Leilão">
        {ABAS.map((a) => (
          <button key={a.id} role="tab" aria-selected={aba === a.id} data-testid={`aba-${a.id}`} onClick={() => setAba(a.id)}
            className={`min-h-[3rem] rounded-full text-[0.95rem] font-semibold transition-colors ${aba === a.id ? 'bg-ambar text-vinho-950' : 'text-creme-dim hover:text-creme'}`}>{a.nome}</button>
        ))}
      </div>
      <div key={aba}>
        {aba === 'semana' && <TabSemana ctx={ctx} irParaTarefas={() => setAba('tarefas')} />}
        {aba === 'tarefas' && <TabTarefas ctx={ctx} />}
        {aba === 'casa' && <TabCasa ctx={ctx} />}
      </div>
    </main>
  )
}
