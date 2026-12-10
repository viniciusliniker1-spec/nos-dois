import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { adapter, isDemo } from '../../sync'
import { askNotifyPermission, notifyPermission } from '../../lib/notify'
import { DemoBadge, Ic, TopBar } from '../components/ui'
import { DEFAULT_ROOMS } from '../../sync'
import { fmtHour, now } from '../../lib/clock'

const ZONES: { id: string; label: string }[] = [
  { id: 'America/Sao_Paulo', label: 'Brasília (São Paulo, Rio, Belo Horizonte, Sul)' },
  { id: 'America/Fortaleza', label: 'Nordeste (Fortaleza, Recife, Salvador)' },
  { id: 'America/Belem', label: 'Belém e Macapá' },
  { id: 'America/Manaus', label: 'Manaus (Amazonas)' },
  { id: 'America/Cuiaba', label: 'Cuiabá e Campo Grande' },
  { id: 'America/Rio_Branco', label: 'Rio Branco (Acre)' },
  { id: 'America/Noronha', label: 'Fernando de Noronha' },
  { id: 'Europe/Lisbon', label: 'Lisboa' },
  { id: 'America/New_York', label: 'Nova York' },
]

export default function Settings() {
  const { me, settings, saveSettings } = useApp()
  const [nick, setNick] = useState(me?.nickname ?? '')
  const [from, setFrom] = useState('19:00')
  const [to, setTo] = useState('22:30')
  const [city, setCity] = useState('')
  const [room, setRoom] = useState('')
  const [perm, setPerm] = useState(notifyPermission())
  const [msg, setMsg] = useState('')
  const [confirmLeave, setConfirmLeave] = useState(false)

  useEffect(() => { setFrom(settings.notify_from); setTo(settings.notify_to); setCity(settings.city) }, [settings.notify_from, settings.notify_to, settings.city])
  const rooms = settings.rooms
  const addRoom = () => {
    const r = room.trim().slice(0, 24)
    if (!r || rooms.some((x) => x.toLowerCase() === r.toLowerCase())) { setRoom(''); return }
    void saveSettings({ rooms: [...rooms, r] }); setRoom('')
  }
  const zoneKnown = ZONES.some((z) => z.id === settings.timezone)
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
            <input type="time" className="input mt-1" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={() => saveSettings({ notify_from: from })} /></label>
          <label className="block"><span className="eyebrow">Até</span>
            <input type="time" className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} onBlur={() => saveSettings({ notify_to: to })} /></label>
        </div>
        {perm === 'unsupported' ? <p className="text-sm text-creme-mute">Este navegador não oferece notificações.</p>
          : perm === 'granted' ? <p className="text-sm text-ambar">Notificações permitidas neste aparelho.</p>
          : perm === 'denied' ? <p className="text-sm text-creme-mute">Notificações bloqueadas. Libere nas configurações do navegador.</p>
          : <button className="btn btn-ghost" onClick={() => askNotifyPermission().then(() => setPerm(notifyPermission()))}>Permitir notificações</button>}
        {/* TODO(push): envio real em segundo plano (Web Push + função no Supabase). */}
      </section>

      <section className="panel mt-4 space-y-4 p-5" aria-label="Casa e lugar">
        <div>
          <h2 className="h-serif text-xl">Nossa casa</h2>
          <p className="muted mt-1 text-sm">Os cômodos entram no Detetive da Casa. O fuso decide o "até as 22h" de todos os jogos.</p>
        </div>
        <div>
          <p className="eyebrow">Cômodos</p>
          <ul className="mt-2 flex flex-wrap gap-2" data-testid="comodos">
            {rooms.map((r) => (
              <li key={r} className="flex items-center gap-1 rounded-full bg-white/[.07] py-1 pl-4 pr-1 text-[0.95rem] ring-1 ring-inset ring-white/10">
                {r}
                <button aria-label={`Remover ${r}`} disabled={rooms.length <= 2} className="grid h-10 w-10 place-items-center rounded-full text-creme-mute hover:bg-white/10 disabled:opacity-30" onClick={() => saveSettings({ rooms: rooms.filter((x) => x !== r) })}><Ic name="close" className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <input className="input" data-testid="comodo-novo" value={room} maxLength={24} placeholder="Novo cômodo" onChange={(e) => setRoom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addRoom() }} />
            <button className="btn btn-ghost btn-sm" data-testid="comodo-add" disabled={!room.trim()} onClick={addRoom}>Incluir</button>
          </div>
          {rooms.join('|') !== DEFAULT_ROOMS.join('|') && <button className="mt-2 min-h-[3rem] text-sm text-creme-mute underline-offset-4 hover:underline" onClick={() => saveSettings({ rooms: DEFAULT_ROOMS })}>Voltar aos cômodos padrão</button>}
        </div>
        <label className="block"><span className="eyebrow">Fuso horário</span>
          <select className="input mt-1" data-testid="fuso" value={settings.timezone} onChange={(e) => saveSettings({ timezone: e.target.value })}>
            {!zoneKnown && <option value={settings.timezone}>{settings.timezone}</option>}
            {ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
          </select>
          <span className="mt-1 block text-sm text-creme-mute">Agora aí: {fmtHour(now(), settings.timezone)}</span>
        </label>
        <label className="block"><span className="eyebrow">Cidade (para o Encontro às Cegas)</span>
          <input className="input mt-1" data-testid="cidade" value={city} maxLength={60} placeholder="Ex.: Recife" onChange={(e) => setCity(e.target.value)} onBlur={() => { if (city.trim() !== settings.city) void saveSettings({ city: city.trim() }) }} /></label>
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
