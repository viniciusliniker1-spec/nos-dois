import { useEffect, useState } from 'react'
import { useApp } from '../../platform/store'
import { now as clockNow } from '../../lib/clock'
import { Ic, Sheet } from '../../platform/components/ui'
import SecretBadge from '../../platform/components/SecretBadge'
import { useSecrets } from '../../lib/hooks'
import { chavePista, enviarPalpite } from './acoes'
import type { PistaSegredo } from './acoes'
import { GAME, HORA_PALPITE_TXT, ACCENT } from './config'
import { PISTAS, altura, cor } from './content'
import { palpitar, pedirPista, pontosDoAcerto, prazosDoDia } from './engine'
import type { DiaState } from './engine'
import type { Atualizar } from './hooks'
import { Aviso, Chip, Contagem, pontosTxt } from './bits'

function valorDaPista(id: string, valor: string | undefined): string {
  if (!valor) return '…'
  if (id === 'altura') return altura(valor)?.nome ?? valor
  if (id === 'cor') return cor(valor)?.nome ?? valor
  return valor
}

/** Uma pista: já pedida (mostra o valor), a próxima (botão) ou trancada. */
function Pista({ dia, n, pedida, proxima, onPedir }: { dia: DiaState; n: number; pedida: boolean; proxima: boolean; onPedir: () => void }) {
  const meta = PISTAS[n - 1]
  const s = useSecrets<PistaSegredo>(GAME, chavePista(dia.dia, n))
  const jaEnvieiPedido = s.mine !== null
  // o pedido só vira "segredo" (e revela a pista) depois que o estado público aceitou: assim ele nunca vira pista de graça
  useEffect(() => { if (pedida && !jaEnvieiPedido) void s.put({ pedida: true }).catch(() => {}) }, [pedida, jaEnvieiPedido]) // eslint-disable-line react-hooks/exhaustive-deps
  const valor = s.revealed ? s.all[dia.culpado]?.valor : undefined
  return (
    <li className="flex min-h-[3.75rem] items-center gap-3 rounded-2xl bg-white/[.05] px-4 py-2.5 ring-1 ring-inset ring-white/10" data-testid={`pista-${n}`} data-estado={pedida ? 'aberta' : proxima ? 'proxima' : 'trancada'}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.85rem] font-bold" style={pedida ? { background: ACCENT, color: '#190c15' } : { background: '#ffffff14' }}>
        {pedida ? <Ic name="check" className="h-4 w-4" /> : <Ic name="lock" className="h-4 w-4 text-creme-mute" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.78rem] uppercase tracking-[0.12em] text-creme-mute">Pista {n} · {meta.curta}</p>
        {pedida
          ? <p className="text-[1.05rem] font-semibold" data-testid={`pista-${n}-valor`}>{s.revealed ? valorDaPista(meta.id, valor) : 'Buscando a pista…'}</p>
          : proxima ? null : <p className="text-[0.9rem] text-creme-mute">Libera depois da pista {n - 1}</p>}
      </div>
      {proxima && <button className="btn btn-ghost btn-sm shrink-0" onClick={onPedir} data-testid="pedir-pista">Pedir</button>}
    </li>
  )
}

/** Tela do Detetive entre o mistério armado e as 22h: pistas e um único palpite. */
export default function Cacada({ dia, atualizar, now, tz }: { dia: DiaState; atualizar: Atualizar; now: number; tz: string }) {
  const { adapter, settings, partner } = useApp()
  const secrets = useSecrets(GAME, dia.dia, { tryReveal: false })
  const [comodo, setComodo] = useState('')
  const [texto, setTexto] = useState('')
  const [confirma, setConfirma] = useState(false)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const pn = partner?.nickname ?? 'o outro'
  const valeAgora = pontosDoAcerto(dia.pistas)
  const completo = !!comodo && texto.trim().length >= 3

  const pedir = () => { void atualizar((prev) => (prev ? pedirPista(prev, clockNow(), tz) : prev)) }
  const enviar = async () => {
    setBusy(true); setErro('')
    try {
      await enviarPalpite(adapter, dia.dia, { comodo, texto })
      await atualizar((prev) => (prev ? palpitar(prev, clockNow(), tz) : prev))
      setConfirma(false)
    } catch {
      setErro('Não consegui enviar o palpite. Confira a internet e tente de novo.')
    } finally { setBusy(false) }
  }

  return (
    <div className="space-y-4" data-testid="cacada">
      <section className="panel p-5">
        <p className="eyebrow" style={{ color: ACCENT }}>O mistério está armado</p>
        <h2 className="h-serif mt-1.5 text-[1.75rem] leading-tight" data-testid="algo-diferente">Tem algo diferente na casa</h2>
        <p className="muted mt-2 text-[0.98rem] leading-relaxed">{pn} mudou um detalhe. Dê uma volta, olhe com calma e envie um palpite até as {HORA_PALPITE_TXT}.</p>
        <div className="mt-3 space-y-2">
          <Contagem ate={prazosDoDia(dia.dia, tz).palpiteAte} now={now} antes="Faltam" />
          <SecretBadge sent={secrets.sent} verb={['armou', 'armaram']} />
        </div>
      </section>

      <section className="panel p-5" aria-label="Pistas">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[1.02rem] font-semibold">Pistas</h3>
          <p className="text-[0.85rem] text-creme-mute" data-testid="vale-agora">Acertar agora vale {pontosTxt(valeAgora)}</p>
        </div>
        <p className="mt-1 text-[0.85rem] leading-snug text-creme-mute">Sem pista: 3 pontos. Com 1: 2. Com 2 ou 3: 1. Elas vêm sempre nesta ordem.</p>
        <ul className="mt-3 space-y-2">
          {PISTAS.map((_, i) => <Pista key={i} dia={dia} n={i + 1} pedida={dia.pistas >= i + 1} proxima={dia.pistas === i} onPedir={pedir} />)}
        </ul>
      </section>

      <section className="panel space-y-5 p-5" aria-label="Palpite">
        <div>
          <h3 className="text-[1.02rem] font-semibold">Seu palpite</h3>
          <p className="mt-1 text-[0.85rem] text-creme-mute">Só dá para enviar um. Depois dele, o mistério é revelado.</p>
        </div>
        <fieldset>
          <legend className="eyebrow mb-2">Em que cômodo</legend>
          <div role="radiogroup" aria-label="Cômodo do palpite" className="flex flex-wrap gap-2">
            {settings.rooms.map((r) => <Chip key={r} ativo={comodo === r} onClick={() => setComodo(r)} testid="palpite-comodo" className={comodo === r ? '' : 'bg-white/[.06] ring-white/10'}>{r}</Chip>)}
          </div>
        </fieldset>
        <label className="block">
          <span className="eyebrow">O que mudou</span>
          <textarea className="input mt-2 min-h-[5.5rem] py-3" maxLength={140} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: o vaso não estava ali" data-testid="palpite-texto" />
        </label>
        {erro && <Aviso tom="destaque"><span role="alert">{erro}</span></Aviso>}
        <button className="btn btn-primary" disabled={!completo} onClick={() => setConfirma(true)} data-testid="palpite-enviar">Enviar palpite</button>
      </section>

      <Sheet open={confirma} onClose={() => !busy && setConfirma(false)} label="Confirmar palpite">
        <h3 className="h-serif text-2xl">Enviar este palpite?</h3>
        <p className="mt-2 rounded-2xl bg-white/[.06] p-4 text-[1rem] leading-snug"><strong>{comodo}</strong>: {texto.trim()}</p>
        <p className="muted mt-3 text-[0.92rem]">Só vale um. Depois que você enviar, o mistério é revelado para os dois{dia.pistas ? ` (você usou ${dia.pistas} ${dia.pistas === 1 ? 'pista' : 'pistas'})` : ' (sem nenhuma pista)'}.</p>
        <div className="mt-4 grid gap-2">
          <button className="btn btn-primary" onClick={enviar} disabled={busy} data-testid="palpite-confirmar">{busy ? 'Enviando…' : 'Enviar palpite'}</button>
          <button className="btn btn-ghost" onClick={() => setConfirma(false)} disabled={busy}>Voltar e olhar mais</button>
        </div>
      </Sheet>
    </div>
  )
}
