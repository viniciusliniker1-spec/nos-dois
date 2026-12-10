import { useState } from 'react'
import { useApp } from '../store'
import { adapter } from '../../sync'
import { DemoBadge, Ic } from '../components/ui'

export default function Lobby() {
  const { snap, me } = useApp()
  const [copied, setCopied] = useState(false)
  const code = snap.couple?.code ?? ''
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* */ }
  }
  const share = async () => {
    const text = `Entra no Nós Dois comigo! Código do casal: ${code}`
    if (navigator.share) { try { await navigator.share({ title: 'Nós Dois', text }); return } catch { return } }
    void copy()
  }
  return (
    <main className="page page-nonav flex min-h-full flex-col">
      <div className="flex justify-end"><DemoBadge /></div>
      <p className="eyebrow mt-8">Sala de espera</p>
      <h1 className="h-serif mt-2 text-4xl leading-tight">Falta só o seu par, {me?.nickname}.</h1>
      <p className="muted mt-3 text-[1.05rem]">Passe este código. Quando a outra pessoa entrar, tudo abre sozinho.</p>

      <div className="panel mt-8 px-5 py-8 text-center">
        <p className="eyebrow">Código do casal</p>
        <p data-testid="codigo-casal" className="h-serif mt-3 select-all text-[3.4rem] leading-none tracking-[0.18em]" aria-label={code.split('').join(' ')}>{code}</p>
        <div className="mt-6 flex gap-2">
          <button className="btn btn-ghost btn-sm flex-1" onClick={copy}><Ic name={copied ? 'check' : 'copy'} className="h-5 w-5" />{copied ? 'Copiado' : 'Copiar'}</button>
          <button className="btn btn-primary btn-sm flex-1" onClick={share}><Ic name="share" className="h-5 w-5" />Compartilhar</button>
        </div>
      </div>

      <p className="mt-8 flex items-center justify-center gap-3 text-creme-dim" role="status">
        <span className="pulse-soft inline-block h-2.5 w-2.5 rounded-full bg-ambar" />Esperando a outra pessoa entrar…
      </p>
      <button className="btn mt-auto pt-10 text-creme-mute" onClick={() => adapter.leaveCouple().then(() => location.reload())}>Cancelar e sair</button>
    </main>
  )
}
