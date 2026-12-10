import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { ContoText } from '../../platform/pages/Album'
import { Dot, Ic, Sheet, TopBar } from '../../platform/components/ui'
import { useCountdown } from '../../lib/timer'
import { createRecognizer, recognitionSupported, speak, stopSpeaking, synthesisSupported } from '../../lib/speech'
import type { Recognizer } from '../../lib/speech'
import { notifyTurn } from '../../lib/notify'
import { CARINHOS, MAX_SENTENCES, REROLLS_MAX, TIMEOUT_GRACE_SECONDS, TURN_SECONDS } from './config'
import { drawPremise } from './generator'
import { accuseCooldown, buildConto, canClaim, createGame, other, reduce } from './engine'
import type { Action, NarrState } from './engine'

const GAME = 'narradores' as const
const lsGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }

export default function Narradores() {
  const nav = useNavigate()
  const { adapter, snap, me } = useApp()
  const [st, setSt] = useState<NarrState | null | undefined>(undefined)
  const [voice, setVoice] = useState(lsGet('nd:voice') === '1')
  const [err, setErr] = useState('')

  useEffect(() => adapter.subscribeSession<NarrState>(GAME, setSt), [adapter])
  useEffect(() => () => stopSpeaking(), [])

  const dispatch = useCallback((a: Action) => {
    setErr('')
    return adapter.updateSession<NarrState>(GAME, (prev) => (prev ? reduce(prev, a) : prev)).catch(() => setErr('Sem conexão. Tente de novo.'))
  }, [adapter])

  const newGame = async (force = false) => {
    if (snap.members.length < 2) return
    const ids = snap.members.map((m) => m.id) as [string, string]
    const names = Object.fromEntries(snap.members.map((m) => [m.id, m.nickname]))
    try {
      // Nunca repete: os ids já usados pelo casal ficam guardados (premissas e objetivos).
      const [up, ug] = await Promise.all([adapter.listUsedPrompts('premise'), adapter.listUsedPrompts('goal')])
      const used = new Set([...up, ...ug])
      let made: NarrState | null = null
      await adapter.updateSession<NarrState>(GAME, (prev) => {
        if (prev && prev.phase !== 'done' && !force) { made = null; return prev }
        made = createGame(ids, names, Math.random, undefined, undefined, { used, recent: prev?.recent ?? st?.recent })
        return made
      })
      const g = made as NarrState | null
      if (g?.premiseId && g.goalIds) {
        await adapter.markPromptsUsed('premise', [g.premiseId])
        await adapter.markPromptsUsed('goal', Object.values(g.goalIds))
      }
    } catch { setErr('Sem conexão. Tente de novo.') }
  }
  const toggleVoice = () => { const v = !voice; setVoice(v); localStorage.setItem('nd:voice', v ? '1' : '0'); if (!v) stopSpeaking() }

  if (!me || st === undefined) return <main className="page page-nonav" />

  const header = (title: string, extra?: React.ReactNode) => (
    <TopBar back={() => nav('/')} title={title} right={<>{extra}{synthesisSupported() && (
      <button onClick={toggleVoice} aria-pressed={voice} aria-label={`Narração em voz alta ${voice ? 'ligada' : 'desligada'}`} data-testid="voz" className="flex min-h-[3rem] items-center gap-2 rounded-full bg-white/[.06] px-3.5 text-[0.8rem] font-semibold text-creme-dim ring-1 ring-inset ring-white/10 transition">
        Narração
        <span className={`relative h-5 w-9 rounded-full transition-colors duration-200 ${voice ? 'bg-ambar' : 'bg-white/20'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-creme transition-all duration-200 ${voice ? 'left-[1.1rem]' : 'left-0.5'}`} /></span>
      </button>)}</>} />
  )

  // ---------- sem partida
  if (!st) {
    return (
      <main className="page page-nonav flex min-h-full flex-col">
        {header('')}
        <p className="eyebrow">Jogo para dois</p>
        <h1 className="h-serif mt-2 text-[2.6rem] leading-[1.05]">Dois Narradores</h1>
        <p className="muted mt-4 text-[1.05rem] leading-relaxed">Vocês contam uma história juntos, uma frase por vez. Cada um recebeu em segredo um objetivo que precisa encaixar na trama sem ninguém perceber.</p>
        <ol className="mt-6 space-y-3 text-[0.98rem] text-creme-dim">
          <li className="flex gap-3"><b className="h-serif text-ambar">1</b>Cada um fala por {TURN_SECONDS} segundos e passa a vez.</li>
          <li className="flex gap-3"><b className="h-serif text-ambar">2</b>Desconfiou? Acuse e tente adivinhar o objetivo do outro.</li>
          <li className="flex gap-3"><b className="h-serif text-ambar">3</b>Em {MAX_SENTENCES} frases a história acaba. Quem ganha leva Carinhos.</li>
        </ol>
        <div className="mt-auto pt-10">
          <button className="btn btn-primary" data-testid="nova-historia" onClick={() => newGame()}>Nova história</button>
          {err && <p role="alert" className="mt-3 text-center text-sm text-coral">{err}</p>}
        </div>
      </main>
    )
  }

  const props = { st, me: me.id, dispatch, voice, header, newGame, err }
  if (st.phase === 'prep') return <Prep {...props} />
  if (st.phase === 'playing') return <Playing {...props} />
  return <Done {...props} />
}

interface P {
  st: NarrState; me: string; dispatch: (a: Action) => Promise<unknown>; voice: boolean
  header: (t: string, extra?: React.ReactNode) => React.ReactNode
  newGame: (force?: boolean) => Promise<unknown> | undefined; err: string
}

// ---------- segredo: só aparece enquanto o dedo está pressionado
function SecretGoal({ goal, label = 'Seu objetivo secreto', compact = false }: { goal: string; label?: string; compact?: boolean }) {
  const [show, setShow] = useState(false)
  const on = () => setShow(true), off = () => setShow(false)
  return (
    <div>
      <button
        data-testid="segredo" aria-label={`${label}: toque e segure para ver`}
        className={`panel relative block w-full select-none text-left ${compact ? 'min-h-[3.25rem] px-3.5 py-2' : 'px-5 py-5'}`}
        style={{ touchAction: 'none', WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
        onPointerDown={on} onPointerUp={off} onPointerLeave={off} onPointerCancel={off} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); on() } }} onKeyUp={off} onBlur={off}
      >
        <span className="eyebrow flex items-center gap-2"><Ic name="eye" className="h-4 w-4" />{label}</span>
        {show
          ? <span data-testid="segredo-texto" className={compact ? 'pointer-events-none fixed inset-x-5 bottom-44 z-40 mx-auto block max-w-sm rounded-3xl bg-vinho-950 p-5 font-serif text-[1.3rem] font-semibold leading-snug text-ambar-soft shadow-2xl ring-1 ring-ambar/40' : 'h-serif mt-2 block text-[1.35rem] leading-snug text-ambar-soft'}>{goal}</span>
          : compact ? <span className="block text-[0.8rem] leading-tight text-creme-mute">Segure para ver</span>
          : <span className="mt-2 block text-[0.98rem] text-creme-mute">Toque e segure para ver. Solte para esconder.</span>}
      </button>
    </div>
  )
}

// ---------- preparação
function Prep({ st, me, dispatch, header, err }: P) {
  const { adapter } = useApp()
  const pronto = st.ready[me]
  const par = other(st, me)
  const restam = REROLLS_MAX - (st.rerolls ?? 0)
  const [sorteando, setSorteando] = useState(false)
  const sortearOutro = async () => {
    if (sorteando || restam <= 0 || !st.premiseId) return
    setSorteando(true)
    try {
      const used = new Set([...(await adapter.listUsedPrompts('premise')), ...(st.usedIds ?? [])])
      const d = drawPremise(Math.random, { used, recent: st.recent })
      await dispatch({ type: 'reroll', by: me, from: st.premiseId, premise: { id: d.id, text: d.text, ents: d.ents } })
      await adapter.markPromptsUsed('premise', [d.id])
    } catch { /* sem conexão: o botão continua disponível */ }
    setSorteando(false)
  }
  return (
    <main className="page page-nonav flex min-h-full flex-col">
      {header('Preparação')}
      <p className="eyebrow">Ponto de partida</p>
      <p data-testid="premissa" className="h-serif mt-3 text-[2rem] italic leading-[1.15]" style={{ fontWeight: 400 }}>{st.premise}</p>
      {st.premiseId && (
        <button className="mt-3 min-h-[2.75rem] self-start text-sm font-semibold text-ambar underline-offset-4 hover:underline disabled:opacity-40 disabled:no-underline" data-testid="sortear-outro" disabled={restam <= 0 || sorteando} onClick={sortearOutro}>
          {restam > 0 ? `Sortear outro ponto de partida (${restam === 1 ? 'resta 1 troca' : `restam ${restam} trocas`})` : 'Sem mais trocas nesta história'}
        </button>)}
      <div className="mt-6"><SecretGoal goal={st.goals[me]} /></div>
      <p className="muted mt-3 text-sm">Só você vê isso. Dê um jeito de encaixar na história sem que {st.names[par]} perceba.</p>
      <div className="mt-auto pt-8">
        <p className="mb-3 flex items-center justify-center gap-2 text-sm text-creme-dim" role="status">
          <Dot color={st.ready[par] ? '#f2a65a' : '#9c8c86'} />{st.ready[par] ? `${st.names[par]} está pronto(a)` : `${st.names[par]} ainda está lendo`}
        </p>
        <button className="btn btn-primary" disabled={pronto} data-testid="pronto" onClick={() => dispatch({ type: 'ready', by: me })}>{pronto ? 'Esperando o outro…' : 'Pronto'}</button>
        {err && <p role="alert" className="mt-3 text-center text-sm text-coral">{err}</p>}
      </div>
    </main>
  )
}

// ---------- anel do tempo
function Ring({ ms, color, label, pulse }: { ms: number; color: string; label: string; pulse: boolean }) {
  const r = 84, c = 2 * Math.PI * r
  const frac = Math.max(0, Math.min(1, ms / (TURN_SECONDS * 1000)))
  return (
    <div className={`relative mx-auto h-[10.5rem] w-[10.5rem] ${pulse ? 'pulse-soft' : ''}`} data-testid="timer" role="timer" aria-label={`${Math.ceil(ms / 1000)} segundos`}>
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
        <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="10" />
        <circle cx="100" cy="100" r={r} fill="none" stroke={pulse ? '#ee7b6a' : color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="h-serif text-[3.4rem] leading-none tabular-nums" data-testid="segundos">{Math.ceil(ms / 1000)}</div>
          <div className="mt-1 text-sm text-creme-dim">{label}</div>
        </div>
      </div>
    </div>
  )
}

// ---------- partida
function Playing({ st, me, dispatch, voice, header, err, newGame }: P) {
  const { snap, adapter } = useApp()
  const win = useRef({ from: '19:00', to: '22:30' })
  useEffect(() => { adapter.getSettings().then((s) => { win.current = { from: s.notify_from, to: s.notify_to } }).catch(() => {}) }, [adapter])
  const par = other(st, me)
  const myTurn = st.turn === me
  const color = snap.members.find((m) => m.id === st.turn)?.color ?? '#f2a65a'
  const [draft, setDraft] = useState('')
  const [interim, setInterim] = useState('')
  const [listening, setListening] = useState(false)
  const [micErr, setMicErr] = useState('')
  const rec = useRef<Recognizer | null>(null)
  const draftRef = useRef(draft); draftRef.current = draft
  const turnKey = `${st.gameId}:${st.sentences.length}`
  const paused = !!st.pause

  const { ms } = useCountdown(TURN_SECONDS, turnKey, paused, true, () => {
    if (voice) speak('Tempo!')
    if (st.turn === me) void dispatch({ type: 'pass', by: me, text: draftRef.current.trim(), auto: true })
  })

  // Se o falante sumiu, o outro aparelho encerra o turno depois de uma folga.
  useEffect(() => {
    if (myTurn || paused || ms > 0) return
    const t = setTimeout(() => { void dispatch({ type: 'force_timeout', by: me }) }, TIMEOUT_GRACE_SECONDS * 1000)
    return () => clearTimeout(t)
  }, [myTurn, paused, ms, me, dispatch, turnKey])

  // Novo turno: limpa rascunho, anuncia, avisa.
  useEffect(() => {
    setDraft(''); setInterim('')
    if (voice) speak(`Vez de ${st.names[st.turn]}. ${TURN_SECONDS} segundos.`)
    if (myTurn && st.sentences.length > 0) void notifyTurn('Nós Dois', 'É a sua vez de narrar.', win.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey])

  // Microfone
  useEffect(() => {
    rec.current = createRecognizer({
      onFinal: (t) => t && setDraft((d) => (d ? d + ' ' : '') + t),
      onInterim: setInterim, onState: setListening,
      onError: (c) => setMicErr(c === 'not-allowed' ? 'Microfone bloqueado. Digite a frase.' : 'Não consegui ouvir. Digite a frase.'),
    })
    return () => rec.current?.stop()
  }, [])
  useEffect(() => {
    if (!myTurn || paused) { rec.current?.stop(); return }
    if (lsGet('nd:mic') === '1') rec.current?.start()
    return () => rec.current?.stop()
  }, [myTurn, paused, turnKey])
  const toggleMic = () => {
    if (listening) { rec.current?.stop(); localStorage.setItem('nd:mic', '0') }
    else { setMicErr(''); rec.current?.start(); localStorage.setItem('nd:mic', '1') }
  }

  const [confirmNew, setConfirmNew] = useState(false)
  const cooldown = accuseCooldown(st, me)
  const acuso = st.pause?.kind === 'accuse' ? st.pause.by : null
  const claimer = st.pause?.kind === 'claim' ? st.pause.by : null
  const story = st.sentences
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [story.length])
  const label = myTurn ? 'Sua vez' : `Vez de ${st.names[st.turn]}`
  const n = Math.min(st.sentences.length + 1, MAX_SENTENCES)

  return (
    <main className="page page-nonav flex h-[100dvh] flex-col overflow-hidden" style={{ paddingTop: 'calc(env(safe-area-inset-top) + .25rem)' }}>
      {header(`${n}/${MAX_SENTENCES}`)}
      <p className="h-serif -mt-3 line-clamp-2 text-center text-[0.95rem] italic leading-snug text-creme-dim" style={{ fontWeight: 400 }}>{st.premise}</p>

      <div className="mt-2 shrink-0"><Ring ms={ms} color={color} label={label} pulse={ms <= 5000 && ms > 0 && !paused} /></div>

      <div className="mt-3 min-h-[4rem] flex-1 overflow-y-auto rounded-2xl bg-black/15 px-4 py-3 ring-1 ring-inset ring-white/5" data-testid="historia" aria-live="polite">
        {st.sentences.length === 0 && <p className="text-sm text-creme-mute">A história ainda não começou. {myTurn ? 'Abra com a primeira frase.' : `${st.names[st.turn]} vai abrir.`}</p>}
        {story.map((s) => s.kind === 'skipped'
          ? <p key={s.n} className="py-1 text-sm italic text-creme-mute">{st.names[s.author]} perdeu a vez.</p>
          : <p key={s.n} className="py-1 font-serif text-[1.05rem] leading-snug">
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: snap.members.find((m) => m.id === s.author)?.color }} />{s.text}
            </p>)}
        <div ref={endRef} />
      </div>

      <div className="mt-3 shrink-0 space-y-2">
        {myTurn ? (
          <>
            <div className="relative">
              <textarea data-testid="frase" className="input min-h-[4.75rem] resize-none py-2.5 pr-14 leading-snug" value={draft + (interim ? (draft ? ' ' : '') + interim : '')} onChange={(e) => { setDraft(e.target.value); setInterim('') }}
                placeholder={recognitionSupported() ? 'Fale ou digite a sua frase…' : 'Digite a sua frase…'} disabled={paused} aria-label="Sua frase" />
              {recognitionSupported() && (
                <button onClick={toggleMic} aria-pressed={listening} aria-label={listening ? 'Parar microfone' : 'Falar'} data-testid="mic" className={`absolute right-2 top-2 grid h-12 w-12 place-items-center rounded-full transition ${listening ? 'bg-coral text-vinho-950' : 'bg-white/10 text-creme'}`}><Ic name="mic" /></button>)}
            </div>
            {micErr && <p className="text-sm text-coral">{micErr}</p>}
            {!recognitionSupported() && <p className="text-xs text-creme-mute">Seu navegador não transcreve voz; digite a frase.</p>}
            <button className="btn btn-primary" data-testid="passar" disabled={!draft.trim() && !interim || paused} onClick={() => dispatch({ type: 'pass', by: me, text: (draft + ' ' + interim).trim() })}>Passar a vez</button>
          </>
        ) : (
          <button className="btn btn-coral" data-testid="acusar" disabled={cooldown > 0 || paused} onClick={() => dispatch({ type: 'accuse_open', by: me })}>
            {cooldown > 0 ? `Acusar (libera em ${cooldown} ${cooldown === 1 ? 'frase' : 'frases'})` : `Acusar ${st.names[par]}`}
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <SecretGoal goal={st.goals[me]} label="Meu objetivo" compact />
          <button className="panel min-h-[3.25rem] px-3 text-[0.9rem] font-semibold leading-tight disabled:opacity-40" data-testid="cumpri" disabled={!canClaim(st, me) || paused} onClick={() => dispatch({ type: 'claim', by: me })}>Cumpri meu objetivo</button>
        </div>
        {err && <p role="alert" className="text-center text-sm text-coral">{err}</p>}
        <button className="mx-auto block min-h-[2rem] text-xs text-creme-mute underline-offset-4 hover:underline" onClick={() => setConfirmNew(true)}>Desistir desta história</button>
      </div>

      {/* eu estou acusando */}
      <Sheet open={acuso === me} label="Acusar">
        <p className="eyebrow">Acusação · o tempo está parado</p>
        <h2 className="h-serif mt-1 text-2xl leading-snug">Qual é o objetivo secreto de {st.names[par]}?</h2>
        <ul className="mt-4 space-y-2" data-testid="opcoes">
          {st.options[me].map((o) => (
            <li key={o}><button data-testid="opcao" className="panel min-h-[3.5rem] w-full px-4 py-3 text-left text-[1rem] leading-snug transition active:scale-[.99]" onClick={() => dispatch({ type: 'accuse_pick', by: me, guess: o })}>{o}</button></li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-creme-mute">Errou? Você perde a próxima frase.</p>
        <button className="btn btn-ghost mt-3" onClick={() => dispatch({ type: 'accuse_cancel', by: me })}>Voltar para a história</button>
      </Sheet>
      {/* o outro está acusando */}
      <Sheet open={!!acuso && acuso !== me} label="Acusação em andamento">
        <p className="h-serif text-2xl" role="status">{st.names[acuso ?? par]} está acusando…</p>
        <p className="muted mt-2">O tempo está parado até a escolha.</p>
      </Sheet>
      {/* eu disse que cumpri */}
      <Sheet open={claimer === me} label="Aguardando confirmação">
        <p className="h-serif text-2xl" role="status">Esperando {st.names[par]} confirmar…</p>
        <p className="muted mt-2">Ele(a) vai ver o seu objetivo e dizer se a história chegou lá de forma natural.</p>
      </Sheet>
      {/* o outro disse que cumpriu */}
      <Sheet open={!!claimer && claimer !== me} label="Confirmar objetivo">
        <p className="eyebrow">{st.names[claimer ?? par]} diz que cumpriu o objetivo</p>
        <p className="h-serif mt-2 text-[1.5rem] leading-snug text-ambar-soft" data-testid="objetivo-alheio">{st.goals[claimer ?? par]}</p>
        <p className="mt-4 text-[1.05rem]">Foi natural?</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost" data-testid="nao-natural" onClick={() => dispatch({ type: 'confirm', by: me, ok: false })}>Não</button>
          <button className="btn btn-primary" data-testid="sim-natural" onClick={() => dispatch({ type: 'confirm', by: me, ok: true })}>Sim</button>
        </div>
      </Sheet>
      <Sheet open={confirmNew} onClose={() => setConfirmNew(false)} label="Desistir">
        <p className="h-serif text-2xl">Desistir desta história?</p>
        <p className="muted mt-2">Ninguém ganha Carinhos e a partida não entra no placar.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost" onClick={() => setConfirmNew(false)}>Continuar</button>
          <button className="btn btn-coral" onClick={() => { setConfirmNew(false); void newGame(true) }}>Desistir</button>
        </div>
      </Sheet>
    </main>
  )
}

// ---------- fim
function Done({ st, me, dispatch, newGame, err }: P) {
  const nav = useNavigate()
  const { adapter, snap } = useApp()
  const r = st.result!
  const persisted = useRef(false)
  const [saving, setSaving] = useState(false)

  const persist = useCallback(async () => {
    const conto = buildConto(st)
    await adapter.saveMatch({
      id: st.gameId, game: GAME, winner_member_id: r.winner,
      data: { reason: r.reason, premise: st.premise, goals: st.goals, sentences: st.sentences.length, carinhos: r.carinhos },
    })
    await adapter.addAlbumItem({ id: st.gameId, kind: 'conto', title: conto.title, payload: { ...conto, game: GAME, winner: r.winner, goals: st.goals, names: st.names } })
    for (const p of st.players) {
      await adapter.addTx({ id: `${st.gameId}:${p}`, member_id: p, amount: r.carinhos[p], reason: r.winner === null ? 'empate' : r.winner === p ? 'vitória' : 'participação', game: GAME })
    }
  }, [adapter, st, r])

  // Um só aparelho responsável por gravar (compare-and-swap em `saved`); ids idempotentes protegem de repetição.
  useEffect(() => {
    if (!st.saved) { void dispatch({ type: 'claim_save', by: me }); return }
    if (st.saved.by === me && !st.saved.done && !persisted.current) {
      persisted.current = true
      persist().then(() => dispatch({ type: 'mark_saved', by: me })).catch(() => { persisted.current = false })
    }
    if (st.saved.by !== me && !st.saved.done) {
      const t = setTimeout(() => { void persist().catch(() => {}) }, 8000) // plano B: o responsável sumiu
      return () => clearTimeout(t)
    }
  }, [st.saved, st.gameId, me, dispatch, persist])

  const w = r.winner ? snap.members.find((m) => m.id === r.winner) : null
  const conto = buildConto(st)
  const razao = r.reason === 'accusation' ? `${st.names[r.winner!]} descobriu o objetivo de ${st.names[other(st, r.winner!)]}.`
    : r.reason === 'goal' ? `${st.names[r.winner!]} cumpriu o objetivo e o outro confirmou.`
    : `Chegaram às ${MAX_SENTENCES} frases sem vencedor.`
  return (
    <main className="page page-nonav">
      <TopBar back={() => nav('/')} title="Fim da história" />
      <section className="rise">
        <p className="eyebrow">{w ? 'Vencedor(a)' : 'Resultado'}</p>
        <h1 className="h-serif mt-1 text-[2.6rem] leading-[1.05]" data-testid="resultado-titulo" style={w ? { color: w.color } : undefined}>{w ? w.nickname : 'Empate'}</h1>
        <p className="muted mt-2 text-[1.02rem]" data-testid="resultado-razao">{razao}</p>
      </section>

      <section className="panel mt-6 divide-y divide-white/[.07]" aria-label="Carinhos">
        {st.players.map((p) => (
          <div key={p} className="flex items-center justify-between px-5 py-3.5" data-testid={`carinhos-${st.names[p]}`}>
            <span className="flex items-center gap-2"><Dot color={snap.members.find((m) => m.id === p)?.color ?? '#fff'} />{st.names[p]}</span>
            <span className="h-serif text-xl text-ambar">+{r.carinhos[p]} <span className="font-sans text-xs font-medium uppercase tracking-wider text-creme-mute">Carinhos</span></span>
          </div>
        ))}
      </section>

      <h2 className="eyebrow mb-2 mt-8">Os objetivos secretos</h2>
      <div className="space-y-2">
        {st.players.map((p) => (
          <div key={p} className="rounded-2xl bg-white/[.05] px-4 py-3 ring-1 ring-inset ring-white/[.07]">
            <p className="text-xs text-creme-mute">{st.names[p]}</p>
            <p className="mt-0.5 leading-snug" data-testid="objetivo-revelado">{st.goals[p]}</p>
          </div>
        ))}
      </div>

      <h2 className="eyebrow mb-1 mt-8">O conto</h2>
      <article className="panel px-5 py-5" data-testid="conto">
        <h3 className="h-serif text-xl italic leading-snug" style={{ fontWeight: 400 }}>{conto.title}</h3>
        <ContoText payload={conto} />
        <p className="mt-4 text-sm text-creme-mute">por {conto.authors.join(' e ')}</p>
      </article>

      <div className="mt-8 space-y-2">
        <button className={`btn ${st.saved?.done ? 'btn-ghost' : 'btn-primary'}`} data-testid="guardar" disabled={!!st.saved?.done || saving} onClick={() => { setSaving(true); persist().finally(() => setSaving(false)) }}>
          {st.saved?.done ? <><Ic name="check" className="h-5 w-5" />Guardado no Álbum</> : 'Guardar no Álbum'}
        </button>
        <button className="btn btn-ghost" data-testid="nova-outra" onClick={() => newGame()}>Nova história</button>
        {err && <p role="alert" className="text-center text-sm text-coral">{err}</p>}
        <p className="pt-1 text-center text-xs text-creme-mute">Carinhos: participar +{CARINHOS.participar}, vencer +{CARINHOS.vencer}, empate +{CARINHOS.empate} cada.</p>
      </div>
    </main>
  )
}
