import { useMemo, useState } from 'react'
import { Ic } from '../../platform/components/ui'
import SecretBadge from '../../platform/components/SecretBadge'
import { addDays, fmtRemaining } from '../../lib/clock'
import type { Member } from '../../sync'
import { ACC } from './Certeza'
import Responder from './Responder'
import { sorteiaSugestoes } from './content'
import { MAX_TEXT, PER_PERSON, TOTAL, answerPoints, isCompleteAnswers, outcomeOf, pendingMarks, fmtPts } from './engine'
import type { Pred, WeekState } from './engine'
import type { useWeek } from './hooks'
import { Card, Etapas, OutcomeBadge, RespostaChip } from './partes'

type W = ReturnType<typeof useWeek>

export function faixaSemana(start: number, tz: string): string {
  const end = addDays(start, 6, tz)
  const f = (ms: number, mes: boolean) => new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', ...(mes ? { month: 'short' } : {}), timeZone: tz }).replace('.', '')
  return `${f(start, false)} a ${f(end, true)}`
}

export default function Semana({ w }: { w: W }) {
  const { me, partner, state, phase, now, cur } = w
  if (!me || !partner) return null
  const nome = (id: string) => (id === me.id ? 'Você' : partner.nickname)
  const etapa = phase === 'propor' ? 0 : phase === 'responder' ? 1 : phase === 'espera' ? 2 : 3
  const falta = phase === 'propor' || phase === 'responder' ? cur.times.answerEnd - now : phase === 'espera' ? cur.times.resolveStart - now : cur.times.end - now
  const prazo = phase === 'propor' ? 'Propor até quarta, 23h59' : phase === 'responder' ? 'Responder até quarta, 23h59' : phase === 'espera' ? 'Resultado: sábado, 18h' : 'Marcar até domingo, 23h59'

  return (
    <div className="space-y-4">
      <Card className="!p-4">
        <div className="flex items-end justify-between gap-3">
          <div><p className="eyebrow">Semana de</p><p className="h-serif whitespace-nowrap text-xl" data-testid="semana-faixa">{faixaSemana(cur.start, w.tz)}</p></div>
          {phase !== 'vazia' && phase !== 'fim' && <p className="text-right text-[0.8rem] leading-tight text-creme-dim" data-testid="prazo"><span className="block">{prazo}</span><b className="text-creme">faltam {fmtRemaining(falta)}</b></p>}
        </div>
        {phase !== 'vazia' && phase !== 'fim' && <div className="mt-3"><Etapas atual={etapa} /></div>}
      </Card>

      {phase === 'propor' && <Propor w={w} />}
      {phase === 'responder' && <FaseResponder w={w} nome={nome} />}
      {phase === 'espera' && state && <Espera w={w} state={state} nome={nome} />}
      {phase === 'resolver' && state && <Resolver w={w} state={state} nome={nome} />}
      {phase === 'vazia' && (
        <Card testid="semana-vazia"><h2 className="h-serif text-xl">Semana sem bolão</h2><p className="muted mt-2 leading-relaxed">As 6 previsões não ficaram prontas até quarta. Sem problema: na segunda começa uma nova, e cada um propõe as suas {PER_PERSON}.</p></Card>
      )}
      {phase === 'fim' && <Card><p className="muted" data-testid="fechando">Fechando a semana...</p></Card>}
    </div>
  )
}

// ---------------------------------------------------------------- propor
function Propor({ w }: { w: W }) {
  const { me, partner, state } = w
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)
  const [ideias, setIdeias] = useState<string[] | null>(null)
  const preds = state?.preds ?? []
  const minhas = preds.filter((p) => p.author === me!.id), dela = preds.filter((p) => p.author === partner!.id)
  const posso = minhas.length < PER_PERSON

  const enviar = async () => {
    if (!texto.trim() || busy) return
    setBusy(true); setErro('')
    try {
      await w.propor(texto)
      setTexto('')
    } catch { setErro('Sem conexão. Tente de novo.') }
    setBusy(false)
  }
  const len = texto.trim().length
  return (
    <>
      <Card testid="propor">
        <div className="flex items-center justify-between"><h2 className="h-serif text-xl">Suas previsões</h2><span className="rounded-full bg-white/[.07] px-3 py-1 text-[0.82rem] font-semibold tabular-nums" data-testid="contagem-minhas">{minhas.length} de {PER_PERSON}</span></div>
        <p className="muted mt-1 text-[0.92rem] leading-relaxed">Algo que dê para conferir até domingo, de um jeito que os dois concordem se aconteceu ou não.</p>
        {minhas.length > 0 && <ul className="mt-3 space-y-2">{minhas.map((p) => <PredItem key={p.id} p={p} onDel={() => w.apagar(p.id)} />)}</ul>}
        {posso ? (
          <div className="mt-4">
            <label className="sr-only" htmlFor="pred-texto">Nova previsão</label>
            <textarea id="pred-texto" data-testid="pred-texto" rows={3} maxLength={MAX_TEXT} value={texto} onChange={(e) => { setTexto(e.target.value); setErro('') }} placeholder="Ex.: Vamos pedir pizza no sábado mesmo com a geladeira cheia" className="input min-h-[5.5rem] resize-none py-3 leading-snug" />
            <div className="mt-1 flex justify-between text-[0.78rem] text-creme-mute"><span>{erro && <span role="alert" className="text-coral">{erro}</span>}</span><span>{len}/{MAX_TEXT}</span></div>
            <button className="btn btn-primary mt-2" data-testid="pred-add" disabled={busy || len < 8} onClick={enviar}><Ic name="plus" className="h-5 w-5" />Propor previsão</button>
          </div>
        ) : (
          <p className="mt-4 rounded-2xl bg-white/[.05] px-4 py-3 text-[0.95rem] text-creme-dim" data-testid="minhas-prontas">Suas {PER_PERSON} estão prontas.{dela.length < PER_PERSON ? ` Esperando ${partner!.nickname} propor ${PER_PERSON - dela.length}.` : ''}</p>
        )}
      </Card>

      <Card testid="dela">
        <div className="flex items-center justify-between"><h2 className="h-serif text-xl">De {partner!.nickname}</h2><span className="rounded-full bg-white/[.07] px-3 py-1 text-[0.82rem] font-semibold tabular-nums" data-testid="contagem-dela">{dela.length} de {PER_PERSON}</span></div>
        {dela.length ? <ul className="mt-3 space-y-2">{dela.map((p) => <PredItem key={p.id} p={p} />)}</ul> : <p className="muted mt-2 text-[0.92rem]">Ainda nada. Quando as 6 existirem, vocês respondem todas em segredo.</p>}
        <p className="mt-3 text-[0.8rem] text-creme-mute">{preds.length} de {TOTAL} previsões na semana.</p>
      </Card>

      <Card testid="ideias">
        <button className="flex w-full min-h-[3rem] items-center justify-between text-left" onClick={() => setIdeias(ideias ? null : sorteiaSugestoes(5))} aria-expanded={!!ideias} data-testid="ideias-toggle">
          <span><span className="h-serif text-lg">Sem ideia?</span><span className="block text-[0.85rem] text-creme-mute">Só para inspirar. Escreva do seu jeito.</span></span>
          <Ic name="chevR" className={`h-5 w-5 text-creme-dim transition ${ideias ? 'rotate-90' : ''}`} />
        </button>
        {ideias && (
          <div className="rise mt-3">
            <ul className="space-y-2" data-testid="ideias-lista">{ideias.map((s) => <li key={s} className="rounded-2xl bg-white/[.04] px-4 py-3 text-[0.93rem] italic leading-snug text-creme-dim ring-1 ring-inset ring-white/[.06]">{s}</li>)}</ul>
            <button className="btn btn-ghost btn-sm mt-3" data-testid="ideias-outras" onClick={() => setIdeias(sorteiaSugestoes(5, Math.random, ideias))}>Outras ideias</button>
          </div>
        )}
      </Card>
    </>
  )
}

function PredItem({ p, onDel }: { p: Pred; onDel?: () => void }) {
  return (
    <li className="flex items-start gap-2 rounded-2xl bg-white/[.05] py-2.5 pl-4 pr-1.5 ring-1 ring-inset ring-white/[.07]" data-testid="pred-item">
      <span className="mt-[0.2rem] flex-1 text-[0.97rem] leading-snug">{p.text}</span>
      {onDel && <button onClick={onDel} aria-label="Apagar previsão" data-testid="pred-apagar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-creme-mute hover:bg-white/5"><Ic name="close" className="h-5 w-5" /></button>}
    </li>
  )
}

// ---------------------------------------------------------------- responder
function FaseResponder({ w, nome }: { w: W; nome: (id: string) => string }) {
  const { me, partner, state, sec } = w
  const [editando, setEditando] = useState(false)
  const preds = state!.preds
  const enviou = sec.sent.includes(me!.id)
  if (!enviou || editando) {
    return (
      <Card testid="fase-responder" className="!px-4 !py-3">
        <Responder preds={preds} meId={me!.id} names={{ [me!.id]: 'Você', [partner!.id]: partner!.nickname }} partnerName={partner!.nickname} initial={sec.mine?.answers ?? null} week={w.cur.key}
          onSend={async (a) => { await w.enviar(a); setEditando(false) }} />
      </Card>
    )
  }
  return (
    <Card testid="respostas-enviadas">
      <h2 className="h-serif text-xl">Respostas enviadas</h2>
      <div className="mt-3"><SecretBadge sent={sec.sent} revealed={sec.revealed} verb={['respondeu', 'responderam']} /></div>
      <p className="muted mt-3 text-[0.92rem] leading-relaxed">Quando {partner!.nickname} terminar, as respostas dos dois aparecem aqui. Até lá, dá para mudar as suas.</p>
      <ul className="mt-3 space-y-2">{preds.map((p) => <li key={p.id} className="rounded-2xl bg-white/[.05] px-4 py-3 text-[0.93rem] leading-snug">{p.text}<span className="mt-1 block text-[0.78rem] text-creme-mute">de {nome(p.author) === 'Você' ? 'você' : nome(p.author)}</span></li>)}</ul>
      <button className="btn btn-ghost mt-4" data-testid="editar-respostas" onClick={() => setEditando(true)}>Mudar minhas respostas</button>
    </Card>
  )
}

// ---------------------------------------------------------------- espera
function Espera({ w, state, nome }: { w: W; state: WeekState; nome: (id: string) => string }) {
  const { me, partner, sec } = w
  const ok = sec.revealed
  const meuOk = isCompleteAnswers(sec.mine?.answers, state.preds)
  return (
    <Card testid="espera">
      <h2 className="h-serif text-xl">{ok ? 'Apostas feitas' : 'Esperando as respostas'}</h2>
      <div className="mt-3"><SecretBadge sent={sec.sent} revealed={sec.revealed} verb={['respondeu', 'responderam']} /></div>
      {!ok && !meuOk && <p className="mt-3 text-[0.92rem] text-coral">O prazo de responder acabou e você não enviou. Esta semana você acompanha de fora.</p>}
      <ul className="mt-4 space-y-3">
        {state.preds.map((p) => (
          <li key={p.id} className="rounded-2xl bg-white/[.05] p-4 ring-1 ring-inset ring-white/[.07]" data-testid="espera-pred">
            <p className="text-[0.97rem] leading-snug">{p.text}</p>
            <p className="mt-0.5 text-[0.78rem] text-creme-mute">de {p.author === me!.id ? 'você' : partner!.nickname}</p>
            {ok && <div className="mt-2 flex flex-wrap gap-1.5">{[me!.id, partner!.id].map((id) => <RespostaChip key={id} nome={nome(id)} a={sec.all[id]?.answers?.[p.id]} />)}</div>}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[0.88rem] text-creme-dim">No sábado, às 18h, vocês marcam o que aconteceu.</p>
    </Card>
  )
}

// ---------------------------------------------------------------- resolver
function Resolver({ w, state, nome }: { w: W; state: WeekState; nome: (id: string) => string }) {
  const { me, partner, sec } = w
  const pend = pendingMarks(state, me!.id).length
  const [aviso, setAviso] = useState<string>('')
  const marcar = async (id: string, v: boolean) => { setAviso(''); try { await w.marcar(id, v) } catch { setAviso('Sem conexão. Tente de novo.') } }
  return (
    <Card testid="resolver">
      <h2 className="h-serif text-xl">O que aconteceu?</h2>
      <p className="muted mt-1 text-[0.92rem] leading-relaxed">Cada resultado precisa dos dois. Se discordarem, a previsão é anulada e vira piada interna.</p>
      <p className="mt-2 text-[0.85rem] font-semibold" style={{ color: ACC }} data-testid="pendentes">{pend ? `${pend} esperando você` : 'Você marcou tudo'}</p>
      {aviso && <p role="alert" className="mt-2 text-[0.9rem] text-coral">{aviso}</p>}
      <ul className="mt-4 space-y-3">
        {state.preds.map((p, i) => {
          const marks = state.marks[p.id] ?? {}
          const meu = marks[me!.id], dela = marks[partner!.id]
          const out = outcomeOf(state, p.id)
          return (
            <li key={p.id} data-testid={`pred-${i}`} data-outcome={out} className="rounded-2xl bg-white/[.05] p-4 ring-1 ring-inset ring-white/[.07]">
              <p className="text-[0.97rem] leading-snug">{p.text}</p>
              <p className="mt-0.5 text-[0.78rem] text-creme-mute">de {p.author === me!.id ? 'você' : partner!.nickname}</p>
              {sec.revealed && <div className="mt-2 flex flex-wrap gap-1.5">{[me!.id, partner!.id].map((id) => <RespostaChip key={id} nome={nome(id)} a={sec.all[id]?.answers?.[p.id]} />)}</div>}
              <div className="mt-3">
                {out !== 'sem' ? (
                  <div className="flex flex-wrap items-center gap-2"><OutcomeBadge outcome={out} />{out === 'polemica' && <span className="text-[0.85rem] text-creme-dim">Anulada: não vale ponto para ninguém.</span>}{out !== 'polemica' && <span className="text-[0.85rem] text-creme-dim">Confirmado pelos dois.</span>}</div>
                ) : meu === undefined && dela === undefined ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button className="btn btn-ghost btn-sm" data-testid="marca-aconteceu" onClick={() => marcar(p.id, true)}>Aconteceu</button>
                    <button className="btn btn-ghost btn-sm" data-testid="marca-nao" onClick={() => marcar(p.id, false)}>Não aconteceu</button>
                  </div>
                ) : meu === undefined ? (
                  <div>
                    <p className="text-[0.9rem] text-creme-dim"><b className="text-creme">{partner!.nickname}</b> marcou: {dela ? 'aconteceu' : 'não aconteceu'}.</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button className="btn btn-primary btn-sm" data-testid="confirmo" onClick={() => marcar(p.id, !!dela)}>Confirmo</button>
                      <button className="btn btn-ghost btn-sm" data-testid="discordo" onClick={() => marcar(p.id, !dela)}>Discordo</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[0.9rem] text-creme-dim">Você marcou: <b className="text-creme">{meu ? 'aconteceu' : 'não aconteceu'}</b>. Esperando {partner!.nickname}.</p>
                    <button className="min-h-[2.75rem] px-2 text-[0.85rem] font-semibold underline underline-offset-4" data-testid="mudar-marca" onClick={() => marcar(p.id, !meu)}>Mudar</button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

// ---------------------------------------------------------------- resultado de uma semana liquidada
export function Resultado({ state, me, partner, titulo = 'Resultado da semana' }: { state: WeekState; me: Member; partner: Member; titulo?: string }) {
  const s = state.settled
  const [aberto, setAberto] = useState(false)
  const nome = (id: string) => (id === me.id ? 'Você' : partner.nickname)
  const ids = useMemo(() => [me.id, partner.id], [me.id, partner.id])
  if (!s) return null
  const alguem = ids.some((id) => s.participated[id])
  return (
    <Card testid="resultado-semana">
      <p className="eyebrow">{titulo}</p>
      {!alguem ? <p className="muted mt-2">Ninguém respondeu essa semana. Sem pontos.</p> : (
        <>
          <h2 className="h-serif mt-1 text-2xl" data-testid="resultado-titulo">{s.winner ? `${nome(s.winner) === 'Você' ? 'Você foi' : partner.nickname + ' foi'} o melhor profeta` : 'Empate de profetas'}</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {ids.map((id) => (
              <div key={id} className="rounded-2xl bg-white/[.05] p-3.5 ring-1 ring-inset ring-white/[.07]" data-testid={`placar-${id === me.id ? 'eu' : 'outro'}`}>
                <p className="text-[0.82rem] text-creme-dim">{nome(id)}</p>
                <p className="h-serif text-[1.9rem] leading-tight tabular-nums">{s.participated[id] ? fmtPts(s.points[id] ?? 0) : '-'}<span className="ml-1 text-sm text-creme-mute">pts</span></p>
                <p className="text-[0.82rem] text-ambar">{s.carinhos[id] ? `+${s.carinhos[id]} Carinhos` : 'sem Carinhos'}</p>
              </div>
            ))}
          </div>
          <button className="mt-3 min-h-[3rem] text-[0.9rem] font-semibold underline underline-offset-4" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>{aberto ? 'Esconder previsões' : 'Ver previsão por previsão'}</button>
          {aberto && (
            <ul className="mt-2 space-y-3">
              {state.preds.map((p) => {
                const o = s.outcomes[p.id] ?? 'sem'
                return (
                  <li key={p.id} className="rounded-2xl bg-white/[.04] p-3.5">
                    <p className="text-[0.93rem] leading-snug">{p.text}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5"><OutcomeBadge outcome={o} />
                      {ids.map((id) => { const a = s.answers[id]?.[p.id]; return <RespostaChip key={id} nome={nome(id)} a={a} pts={a && (o === 'sim' || o === 'nao') ? answerPoints(a, o === 'sim') : undefined} /> })}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </Card>
  )
}
