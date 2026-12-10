import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { adapter, isDemo } from '../../sync'
import { askNotifyPermission, notifyPermission } from '../../lib/notify'
import { DemoBadge, TopBar } from '../components/ui'

export default function Settings() {
  const { me } = useApp()
  const [nick, setNick] = useState(me?.nickname ?? '')
  const [from, setFrom] = useState('19:00')
  const [to, setTo] = useState('22:30')
  const [perm, setPerm] = useState(notifyPermission())
  const [msg, setMsg] = useState('')
  const [confirmLeave, setConfirmLeave] = useState(false)

  useEffect(() => { adapter.getSettings().then((s) => { setFrom(s.notify_from); setTo(s.notify_to) }).catch(() => {}) }, [])
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2000) }

  return (
    <main className="page">
      <TopBar title="Ajustes" right={<DemoBadge />} />

      <section className="panel space-y-3 p-5">
        <label className="eyebrow" htmlFor="nick">Seu apelido</label>
        <div className="flex gap-2">
          <input id="nick" data-testid="ajuste-apelido" className="input" value={nick} maxLength={24} onChange={(e) => setNick(e.target.value)} />
          <button className="btn btn-ghost btn-sm" disabled={!nick.trim() || nick.trim() === me?.nickname} onClick={() => adapter.updateNickname(nick).then(() => flash('Apelido salvo'))}>Salvar</button>
        </div>
      </section>

      <section className="panel mt-4 space-y-4 p-5">
        <div>
          <h2 className="h-serif text-xl">Avisos de vez</h2>
          <p className="muted mt-1 text-sm">Avisamos quando for a sua vez e o app estiver em segundo plano, só dentro deste horário.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="eyebrow">De</span>
            <input type="time" className="input mt-1" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={() => adapter.saveSettings({ notify_from: from })} /></label>
          <label className="block"><span className="eyebrow">Até</span>
            <input type="time" className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} onBlur={() => adapter.saveSettings({ notify_to: to })} /></label>
        </div>
        {perm === 'unsupported' ? <p className="text-sm text-creme-mute">Este navegador não oferece notificações.</p>
          : perm === 'granted' ? <p className="text-sm text-ambar">Notificações permitidas neste aparelho.</p>
          : perm === 'denied' ? <p className="text-sm text-creme-mute">Notificações bloqueadas. Libere nas configurações do navegador.</p>
          : <button className="btn btn-ghost" onClick={() => askNotifyPermission().then(() => setPerm(notifyPermission()))}>Permitir notificações</button>}
        {/* TODO(push): envio real em segundo plano (Web Push + função no Supabase). */}
      </section>

      <section className="panel mt-4 p-5">
        <h2 className="h-serif text-xl">Modo</h2>
        <p className="mt-2 text-[0.95rem]" data-testid="modo">{isDemo ? 'Demo' : 'Produção (Supabase)'}</p>
        <p className="muted mt-1 text-sm">{isDemo ? 'Os dados ficam só neste navegador; duas abas fazem o papel de dois celulares. Veja o README para ligar o Supabase.' : 'Os dados sincronizam pela nuvem entre os dois aparelhos.'}</p>
      </section>

      <section className="mt-6">
        {!confirmLeave
          ? <button className="btn btn-ghost text-coral" data-testid="sair" onClick={() => setConfirmLeave(true)}>Sair do casal</button>
          : (<div className="panel p-5"><p className="font-medium">Sair do casal?</p><p className="muted mt-1 text-sm">Você perde o acesso aos Carinhos e ao álbum deste casal.</p>
              <div className="mt-4 flex gap-2"><button className="btn btn-ghost btn-sm flex-1" onClick={() => setConfirmLeave(false)}>Cancelar</button>
              <button className="btn btn-coral btn-sm flex-1" data-testid="sair-confirmar" onClick={() => adapter.leaveCouple().then(() => { location.hash = '#/'; location.reload() })}>Sair</button></div></div>)}
      </section>
      {msg && <p role="status" className="fixed inset-x-0 bottom-24 mx-auto w-fit rounded-full bg-ambar px-4 py-2 text-sm font-semibold text-vinho-950">{msg}</p>}
    </main>
  )
}
