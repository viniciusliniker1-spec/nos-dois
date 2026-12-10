import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { adapter, SyncError } from '../../sync'
import { DemoBadge, Ic } from '../components/ui'

export default function Welcome() {
  const nav = useNavigate()
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [nick, setNick] = useState('')
  const [joining, setJoining] = useState(false)
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const go = async (fn: () => Promise<unknown>) => {
    setErr(''); setBusy(true)
    try { await fn(); nav('/', { replace: true }) }
    catch (e) { setErr(e instanceof SyncError || e instanceof Error ? e.message : 'Algo deu errado.') }
    finally { setBusy(false) }
  }

  return (
    <main className="page page-nonav flex min-h-full flex-col">
      <div className="flex justify-end"><DemoBadge /></div>

      {step === 0 && (
        <section className="rise flex flex-1 flex-col justify-between pt-6">
          <div>
            <svg viewBox="0 0 120 64" className="mb-8 h-14 w-auto" aria-hidden>
              <circle cx="44" cy="32" r="26" fill="none" stroke="#f2a65a" strokeWidth="6" />
              <circle cx="76" cy="32" r="26" fill="none" stroke="#ee7b6a" strokeWidth="6" />
            </svg>
            <h1 className="h-serif text-[3.25rem] leading-[1.02]">Nós<br />Dois</h1>
            <p className="muted mt-5 max-w-[19rem] text-[1.1rem] leading-relaxed">
              Jogos para duas pessoas, cada uma no seu celular. Uma história, um segredo e vontade de descobrir o outro.
            </p>
          </div>
          <ol className="mt-10 space-y-4 border-l border-white/10 pl-5 text-[0.98rem] text-creme-dim">
            <li><span className="block font-medium text-creme">Um ponto de partida</span>Uma cena estranha para a história começar.</li>
            <li><span className="block font-medium text-creme">Um objetivo secreto para cada um</span>Encaixe na trama sem ser descoberto.</li>
            <li><span className="block font-medium text-creme">Uma frase por vez, 20 segundos</span>Fale ou digite, e passe a vez.</li>
          </ol>
          <div className="mt-10">
            <button className="btn btn-primary" data-testid="comecar" onClick={() => setStep(1)}>Começar</button>
            <p className="mt-4 text-center text-sm text-creme-mute">Sem cadastro. Só um apelido e um código.</p>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="rise flex flex-1 flex-col pt-10">
          <p className="eyebrow">Passo 1 de 2</p>
          <h1 className="h-serif mt-2 text-4xl leading-tight">Como o seu par chama você?</h1>
          <label className="mt-8 block">
            <span className="sr-only">Apelido</span>
            <input className="input" data-testid="apelido" value={nick} maxLength={24} autoFocus placeholder="Seu apelido" onChange={(e) => setNick(e.target.value)} />
          </label>
          <div className="mt-auto pt-8">
            <button className="btn btn-primary" disabled={!nick.trim()} data-testid="apelido-ok" onClick={() => setStep(2)}>Continuar</button>
            <button className="btn mt-2 text-creme-dim" onClick={() => setStep(0)}>Voltar</button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="rise flex flex-1 flex-col pt-10">
          <p className="eyebrow">Passo 2 de 2</p>
          <h1 className="h-serif mt-2 text-4xl leading-tight">Olá, {nick.trim()}.</h1>
          <p className="muted mt-3 text-[1.05rem]">Um de vocês cria o casal e passa o código. O outro entra com ele.</p>

          {!joining ? (
            <div className="mt-8 space-y-3">
              <button className="btn btn-primary" disabled={busy} data-testid="criar" onClick={() => go(() => adapter.createCouple(nick))}>Criar casal</button>
              <button className="btn btn-ghost" data-testid="tenho-codigo" onClick={() => setJoining(true)}>Entrar com código</button>
            </div>
          ) : (
            <form className="mt-8" onSubmit={(e) => { e.preventDefault(); void go(() => adapter.joinCouple(code, nick)) }}>
              <label className="eyebrow" htmlFor="code">Código do casal</label>
              <input id="code" data-testid="codigo" className="input mt-2 text-center font-serif text-3xl uppercase tracking-[0.35em]" autoFocus autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={7} value={code} placeholder="••••••" onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <button className="btn btn-primary mt-4" disabled={busy || code.replace(/\W/g, '').length < 6} data-testid="entrar">Entrar</button>
              <button type="button" className="btn mt-1 text-creme-dim" onClick={() => { setJoining(false); setErr('') }}>Voltar</button>
            </form>
          )}
          {err && <p role="alert" data-testid="erro" className="mt-4 rounded-2xl bg-coral/15 px-4 py-3 text-[0.95rem] text-coral ring-1 ring-inset ring-coral/30">{err}</p>}
          {!joining && <button className="btn mt-auto text-creme-dim" onClick={() => setStep(1)}><Ic name="back" className="h-5 w-5" />Mudar apelido</button>}
        </section>
      )}
    </main>
  )
}
