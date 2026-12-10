import { useApp } from '../store'
import { Ic } from './ui'

/**
 * Mostra quem já enviou um segredo, sem revelar o conteúdo:
 * "Beto já enviou. Esperando você." / "Você já enviou. Esperando Beto." / "Os dois já enviaram."
 * `sent` vem de adapter.secretStatus ou de SecretsView.sent. `verb`: [singular, plural] ("votou", "votaram").
 */
export default function SecretBadge({ sent, verb = ['enviou', 'enviaram'], revealed = false }: { sent: string[]; verb?: [string, string]; revealed?: boolean }) {
  const { me, partner } = useApp()
  const mine = !!me && sent.includes(me.id)
  const theirs = !!partner && sent.includes(partner.id)
  const state = revealed ? 'revelado' : mine && theirs ? 'ambos' : theirs ? 'parceiro' : mine ? 'eu' : 'nenhum'
  const pn = partner?.nickname ?? 'o outro'
  const text = revealed ? 'Revelado.'
    : state === 'ambos' ? `Os dois já ${verb[1]}.`
    : state === 'parceiro' ? `${pn} já ${verb[0]}. Esperando você.`
    : state === 'eu' ? `Você já ${verb[0]}. Esperando ${pn}.`
    : `Ninguém ${verb[0]} ainda.`
  return (
    <p role="status" data-testid="secret-badge" data-state={state} className="inline-flex min-h-[2.5rem] items-center gap-2.5 rounded-full bg-white/[.06] px-4 py-1.5 text-[0.9rem] text-creme-dim ring-1 ring-inset ring-white/10">
      <Ic name={revealed ? 'eye' : 'lock'} className="h-4 w-4 shrink-0 text-ambar" />
      <span className="flex items-center gap-1" aria-hidden>
        {[me, partner].map((m, i) => (
          <span key={i} className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-inset ring-white/25" style={{ background: m && (revealed || sent.includes(m.id)) ? m.color : 'transparent' }} />
        ))}
      </span>
      {text}
    </p>
  )
}
