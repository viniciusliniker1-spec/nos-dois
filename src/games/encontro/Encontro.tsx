import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { Ic, Sheet, TopBar, Dot } from '../../platform/components/ui'
import SecretBadge from '../../platform/components/SecretBadge'
import CameraButton from '../../platform/components/CameraButton'
import PhotoImg from '../../platform/components/PhotoImg'
import Lightbox from '../../platform/components/Lightbox'
import { useGameState, usePhotos, useSecrets } from '../../lib/hooks'
import { useClock } from '../../lib/useClock'
import { fmtRemaining, minutesOfDay, now as clockNow, ymd, zonedToMs } from '../../lib/clock'
import { GameIcon } from '../icons'
import { sortearMaos } from './baralho'
import { CATEGORIA_NOME, carta } from './cartas'
import { fmtDur } from './generator'
import {
  DURACOES, GAME, PONTEIRO, abrirEnvelope, apurar, concluir, criarEncontro, dataLonga, envelopeAtual, gerar, horaCurta, jaAbri, jaFiz,
  kCartas, kFoto, kPalpite, kVeto, lancamentos, mapsUrl, momento, novoId, outro, palpiteValido, remarcar, resolverVetos, roteiroEscolhido, marcarFeito,
  PONTOS_POR_ACERTO,
} from './engine'
import type { Encontro as Enc, Ponteiro } from './engine'
import { EnvelopeGrande, EnvelopeMini, EnvStyles, ACENTO, useRevelacao } from './Envelope'
import type { Carta, Roteiro } from './tipos'
import type { Photo, SyncAdapter } from '../../sync'

type Upd = (patch: Partial<Enc> | ((prev: Enc | null) => Enc | null)) => Promise<Enc | null>
const semMovimento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const mapa = <T,>(all: Record<string, { cartas: string[] } & T>): Record<string, string[]> => Object.fromEntries(Object.entries(all).map(([m, p]) => [m, p.cartas]))

/** Muda o ponteiro do encontro atual só se ele ainda aponta para `esperado` (os dois aparelhos podem tocar ao mesmo tempo). */
async function apontar(adapter: SyncAdapter, esperado: string | null, novo: string) {
  await adapter.updateState<Ponteiro>(GAME, PONTEIRO, (prev) => ((prev?.id ?? null) === esperado ? { id: novo } : prev))
}

// ------------------------------------------------------------------------------------------------ página
export default function Encontro() {
  const nav = useNavigate()
  const { me, partner } = useApp()
  const { now } = useClock()
  const ponteiro = useGameState<Ponteiro>(GAME, PONTEIRO)
  const id = ponteiro.state?.id && ponteiro.state.id !== '_' ? ponteiro.state.id : null
  const enc = useGameState<Enc>(GAME, id ?? '_')
  const carregando = ponteiro.state === undefined || (!!id && enc.state === undefined)

  let corpo: ReactNode
  if (!me || !partner) corpo = <Vazio titulo="Falta o seu par" texto="O encontro é para dois. Quando a outra pessoa entrar no app com o código, o jogo abre." />
  else if (carregando) corpo = <div className="panel h-40 animate-pulse" />
  else if (!enc.state) corpo = <Marcar anterior={ponteiro.state?.id ?? null} />
  else corpo = <Jogo e={enc.state} update={enc.update} now={now} />

  return (
    <main className="page page-nonav" data-testid="encontro-pagina">
      <EnvStyles />
      <TopBar title="Encontro às Cegas" back={() => nav('/')} />
      {corpo}
    </main>
  )
}

function Vazio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="panel p-6 text-center">
      <h2 className="h-serif text-xl">{titulo}</h2>
      <p className="muted mt-2 leading-relaxed">{texto}</p>
    </div>
  )
}

// ------------------------------------------------------------------------------------------------ marcar o encontro
const PASSOS = [
  ['Marquem', 'Dia, hora, duração e a cidade do encontro.'],
  ['Escolham', 'Cada um recebe 3 cartas de regras e escolhe 2, em segredo.'],
  ['Vetem', 'O app monta 3 roteiros que cumprem as 4 regras. Cada um veta 1.'],
  ['Abram', 'No dia, um envelope de cada vez. O próximo só abre quando os dois tocam Feito.'],
]

function Marcar({ anterior }: { anterior: string | null }) {
  const { adapter, me, partner, settings, saveSettings } = useApp()
  const { tz } = useClock()
  const hoje = clockNow()
  const [data, setData] = useState(() => ymd(hoje + 3 * 86400000, tz))
  const [hora, setHora] = useState('15:00')
  const [dur, setDur] = useState<number>(180)
  const [cidade, setCidade] = useState(settings.city)
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)
  const [hist, setHist] = useState<Enc[]>([])
  useEffect(() => { setCidade((c) => c || settings.city) }, [settings.city])
  useEffect(() => {
    let vivo = true
    void adapter.listStates<Enc>(GAME, 'e').then((l) => { if (vivo) setHist(l.map((x) => x.state).filter((x) => x.fase === 'fim').sort((a, b) => b.inicio - a.inicio)) }).catch(() => {})
    return () => { vivo = false }
  }, [adapter])

  const marcar = async () => {
    setErro('')
    const [y, m, d] = data.split('-').map(Number)
    const [h, mi] = hora.split(':').map(Number)
    if (!y || !m || !d || Number.isNaN(h)) return setErro('Escolha o dia e a hora do encontro.')
    if (h < 7 || h > 21 || (h === 21 && mi > 30)) return setErro('Escolha um horário entre 7h e 21h30.')
    const inicio = zonedToMs(y, m, d, h, mi || 0, tz)
    const agora = clockNow()
    if (inicio <= agora + 5 * 60_000) return setErro('O encontro precisa ser no futuro. Escolha outro dia ou horário.')
    if (!cidade.trim()) return setErro('Diga a cidade: é ela que o botão "Achar perto" usa para procurar lugares.')
    setBusy(true)
    try {
      await new Promise((r) => setTimeout(r, 40)) // deixa a tela mostrar "Embaralhando" antes do cálculo
      const seed = agora % 2147483647
      const sorteio = sortearMaos(seed, minutesOfDay(inicio, tz), dur)
      const novo = criarEncontro({ id: novoId(agora), now: agora, criadoPor: me!.id, seed, inicio, duracaoMin: dur, cidade, tz, membros: [me!.id, partner!.id], maos: sorteio.maos })
      await adapter.updateState<Enc>(GAME, novo.id, () => novo)
      await apontar(adapter, anterior, novo.id)
      if (cidade.trim() !== settings.city) void saveSettings({ city: cidade.trim() })
    } catch (e: any) {
      setErro(e?.message ?? 'Não consegui marcar agora. Tente de novo.')
    } finally { setBusy(false) }
  }

  return (
    <div className="space-y-6 rise">
      <section className="panel overflow-hidden p-6">
        <span className="grid h-14 w-14 place-items-center rounded-2xl" style={{ background: ACENTO + '24', color: ACENTO }}><GameIcon id="encontro" className="h-8 w-8" /></span>
        <h2 className="h-serif mt-4 text-[1.9rem] leading-[1.1]">Encontro às Cegas Cruzado</h2>
        <p className="muted mt-3 leading-relaxed">Cada um escolhe, em segredo, metade das regras. O app monta um programa que nenhum dos dois controlou, em envelopes que só abrem no dia.</p>
        <ol className="mt-5 space-y-3">
          {PASSOS.map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold text-vinho-950" style={{ background: ACENTO }}>{i + 1}</span>
              <p className="text-[0.95rem] leading-snug"><b className="font-semibold">{t}.</b> <span className="text-creme-dim">{d}</span></p>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel space-y-4 p-5" aria-label="Marcar o encontro">
        <h3 className="h-serif text-xl">Marcar o encontro</h3>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="eyebrow">Dia</span>
            <input className="input mt-1" type="date" data-testid="enc-marcar-data" value={data} min={ymd(hoje, tz)} onChange={(e) => setData(e.target.value)} /></label>
          <label className="block"><span className="eyebrow">Começa às</span>
            <input className="input mt-1" type="time" data-testid="enc-marcar-hora" value={hora} min="07:00" max="21:30" onChange={(e) => setHora(e.target.value)} /></label>
        </div>
        <fieldset>
          <legend className="eyebrow">Duração</legend>
          <div className="mt-1 grid grid-cols-5 gap-2">
            {DURACOES.map((d) => (
              <button key={d} type="button" data-testid={`enc-dur-${d}`} aria-pressed={dur === d} onClick={() => setDur(d)}
                className={`min-h-[3rem] rounded-2xl px-1 text-[0.9rem] font-semibold ring-1 ring-inset transition ${dur === d ? 'text-vinho-950' : 'bg-white/[.06] text-creme ring-white/10'}`}
                style={dur === d ? { background: ACENTO } : undefined}>{fmtDur(d).replace(' min', '').replace(' h ', 'h')}</button>
            ))}
          </div>
        </fieldset>
        <label className="block"><span className="eyebrow">Cidade</span>
          <input className="input mt-1" data-testid="enc-cidade" value={cidade} maxLength={60} placeholder="Ex.: Recife" onChange={(e) => setCidade(e.target.value)} />
          <span className="mt-1 block text-xs text-creme-mute">Fica guardada nos Ajustes e serve para o botão "Achar perto".</span></label>
        {erro && <p role="alert" data-testid="enc-erro" className="rounded-2xl bg-coral/15 px-4 py-3 text-sm text-coral">{erro}</p>}
        <button className="btn btn-primary" data-testid="enc-marcar-ok" disabled={busy} onClick={() => void marcar()}>{busy ? 'Embaralhando as cartas…' : 'Marcar e sortear as cartas'}</button>
      </section>

      {hist.length > 0 && (
        <section aria-label="Encontros anteriores">
          <h3 className="eyebrow mb-2">Encontros anteriores</h3>
          <ul className="space-y-2">
            {hist.map((h) => (
              <li key={h.id} className="panel flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0"><b className="block truncate font-semibold">{h.roteiros?.[h.escolhido ?? 0]?.titulo ?? 'Encontro'}</b><span className="text-creme-mute">{dataLonga(h.inicio, h.tz)}</span></span>
                <span className="shrink-0 text-creme-dim">{Object.values(h.resultado?.acertos ?? {}).join(' × ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

// ------------------------------------------------------------------------------------------------ o jogo
function Jogo({ e, update, now }: { e: Enc; update: Upd; now: number }) {
  const { adapter, partner, reload } = useApp()
  const m = momento(e, now)
  const pn = partner!.nickname

  // fim: lança Carinhos e Placar (ids fixos: rodar nos dois aparelhos não duplica)
  useEffect(() => {
    if (e.fase !== 'fim' || !e.resultado) return
    void (async () => {
      try {
        for (const t of lancamentos(e)) await adapter.addTx(t)
        await adapter.saveMatch({ id: 'encontro:' + e.id, game: 'encontro', winner_member_id: e.resultado!.vencedor, data: { titulo: roteiroEscolhido(e)?.titulo, acertos: e.resultado!.acertos } })
        await reload()
      } catch { /* tenta de novo na próxima abertura */ }
    })()
  }, [e.fase, e.id, e.resultado]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-5 rise">
      <Cabecalho e={e} now={now} update={update} podeRemarcar={m !== 'dia' && m !== 'adivinha' && m !== 'fim'} />
      {m === 'cartas' && <FaseCartas e={e} update={update} pn={pn} />}
      {m === 'roteiros' && <FaseVeto e={e} update={update} pn={pn} />}
      {m === 'espera' && <FaseEspera e={e} now={now} />}
      {m === 'dia' && <FaseDia e={e} update={update} pn={pn} />}
      {m === 'adivinha' && <FaseAdivinha e={e} update={update} pn={pn} />}
      {m === 'fim' && <FaseFim e={e} />}
    </div>
  )
}

function Cabecalho({ e, now, update, podeRemarcar }: { e: Enc; now: number; update: Upd; podeRemarcar: boolean }) {
  const { adapter } = useApp()
  const [aberto, setAberto] = useState(false)
  const [data, setData] = useState(ymd(e.inicio, e.tz))
  const [hora, setHora] = useState(horaIso(e))
  const [erro, setErro] = useState('')
  const pode = e.fase === 'cartas' || e.fase === 'roteiros'
  const salvar = async () => {
    const [y, mo, d] = data.split('-').map(Number)
    const [h, mi] = hora.split(':').map(Number)
    const ini = zonedToMs(y, mo, d, e.fase === 'cartas' ? h : Math.floor(minutesOfDay(e.inicio, e.tz) / 60), e.fase === 'cartas' ? mi : minutesOfDay(e.inicio, e.tz) % 60, e.tz)
    if (ini <= clockNow() + 5 * 60_000) return setErro('Escolha um momento no futuro.')
    await update((prev) => (prev ? remarcar(prev, ini, clockNow()) : prev))
    setAberto(false); setErro('')
  }
  return (
    <section className="panel p-5" aria-label="O encontro" data-testid="enc-cabecalho">
      <p className="eyebrow" style={{ color: ACENTO }}>{e.cidade}</p>
      <h2 className="h-serif mt-1 text-[1.45rem] leading-tight first-letter:uppercase">{dataLonga(e.inicio, e.tz)}</h2>
      <p className="muted mt-1 text-[0.95rem]">Começa às {horaCurta(e.inicio, e.tz)} · {fmtDur(e.duracaoMin)}</p>
      {podeRemarcar && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-ghost btn-sm" data-testid="enc-remarcar" onClick={() => setAberto(true)}>Remarcar</button>
          {pode && <button className="btn btn-ghost btn-sm" data-testid="enc-cancelar" onClick={() => { if (window.confirm('Cancelar este encontro e começar outro? As cartas e os roteiros serão descartados.')) void apontar(adapter, e.id, '_') }}>Começar de novo</button>}
        </div>
      )}
      <Sheet open={aberto} onClose={() => setAberto(false)} label="Remarcar o encontro">
        <h3 className="h-serif text-xl">Remarcar o encontro</h3>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block"><span className="eyebrow">Dia</span><input className="input mt-1" type="date" data-testid="enc-remarcar-data" value={data} min={ymd(now, e.tz)} onChange={(ev) => setData(ev.target.value)} /></label>
          <label className="block"><span className="eyebrow">Hora</span><input className="input mt-1" type="time" disabled={e.fase !== 'cartas'} value={hora} onChange={(ev) => setHora(ev.target.value)} /></label>
        </div>
        {e.fase !== 'cartas' && <p className="mt-2 text-xs text-creme-mute">Depois que as cartas foram escolhidas, só o dia pode mudar. Para mudar a hora, comecem um novo encontro.</p>}
        {erro && <p role="alert" className="mt-3 text-sm text-coral">{erro}</p>}
        <button className="btn btn-primary mt-4" data-testid="enc-remarcar-ok" onClick={() => void salvar()}>Salvar novo dia</button>
        <button className="btn btn-ghost mt-2" onClick={() => setAberto(false)}>Fechar</button>
      </Sheet>
    </section>
  )
}
const horaIso = (e: Enc) => { const mm = minutesOfDay(e.inicio, e.tz); return `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}` }

// ------------------------------------------------------------------------------------------------ cartas
function Pips({ n }: { n: number }) {
  return <span className="inline-flex items-center gap-1" role="img" aria-label={`Dificuldade ${n} de 3`}>{[1, 2, 3].map((i) => <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: i <= n ? ACENTO : 'rgba(255,255,255,.18)' }} />)}</span>
}

function CartaView({ c, marcada, onToggle, rotulo, testid = 'enc-carta', desabilitada = false }: { c: Carta; marcada: boolean; onToggle?: () => void; rotulo?: string; testid?: string; desabilitada?: boolean }) {
  return (
    <button type="button" data-testid={testid} data-id={c.id} aria-pressed={marcada} disabled={desabilitada || !onToggle} onClick={onToggle}
      className={`relative w-full rounded-xl3 p-4 pr-12 text-left ring-2 ring-inset transition active:scale-[.99] disabled:opacity-100 ${marcada ? 'shadow-suave' : 'ring-white/10 hover:ring-white/25'}`}
      style={marcada ? { background: `linear-gradient(160deg, ${ACENTO}33, ${ACENTO}10)`, ['--tw-ring-color' as string]: ACENTO } : { background: 'rgba(43,22,36,.8)' }}>
      <span className="flex items-center justify-between gap-2"><span className="eyebrow" style={{ color: ACENTO }}>{rotulo ?? CATEGORIA_NOME[c.categoria]}</span><Pips n={c.dificuldade} /></span>
      <span className="h-serif mt-1.5 block text-[1.3rem] leading-snug">{c.titulo}</span>
      <span className="mt-1.5 block text-[0.92rem] leading-snug text-creme-dim">{c.texto}</span>
      <span className={`absolute right-3 top-9 grid h-7 w-7 place-items-center rounded-full ring-2 ring-inset ${marcada ? 'text-vinho-950' : 'ring-white/20'}`} style={marcada ? { background: ACENTO, ['--tw-ring-color' as string]: ACENTO } : undefined} aria-hidden>
        {marcada && <Ic name="check" className="h-4 w-4" />}
      </span>
    </button>
  )
}

function useDuas(inicial: string[] | undefined) {
  const [sel, setSel] = useState<string[]>(inicial ?? [])
  const chave = (inicial ?? []).join()
  useEffect(() => { if (inicial?.length) setSel(inicial) }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 2 ? [...s, id] : [s[1], id]))
  return { sel, toggle }
}

function FaseCartas({ e, update, pn }: { e: Enc; update: Upd; pn: string }) {
  const { me } = useApp()
  const s = useSecrets<{ cartas: string[] }>(GAME, kCartas(e.id))
  const mao = useMemo(() => e.maos[me!.id].map(carta), [e.maos, me])
  const { sel, toggle } = useDuas(s.mine?.cartas)
  const enviou = s.sent.includes(me!.id)
  const mudou = !s.mine || [...sel].sort().join() !== [...s.mine.cartas].sort().join()
  const [erro, setErro] = useState('')

  // quando os dois escolheram, qualquer aparelho gera os roteiros (idempotente)
  useEffect(() => {
    if (!s.revealed || e.fase !== 'cartas') return
    const escolhas = mapa(s.all)
    if (e.membros.some((m) => !escolhas[m])) return
    void update((prev) => { try { return prev && prev.fase === 'cartas' ? gerar(prev, escolhas) : prev } catch { return prev } })
  }, [s.revealed, s.all, e.fase]) // eslint-disable-line react-hooks/exhaustive-deps

  if (s.revealed) return <div className="panel p-6 text-center" data-testid="enc-gerando" role="status"><p className="h-serif text-xl">Montando os 3 roteiros…</p><p className="muted mt-2 text-sm">As quatro regras estão na mesa. Já já aparecem.</p></div>

  const enviar = async () => {
    setErro('')
    try { await s.put({ cartas: sel }) } catch (x: any) { setErro(x?.message ?? 'Não consegui enviar. Tente de novo.') }
  }
  return (
    <section aria-label="Suas cartas" className="space-y-4">
      <div>
        <h3 className="h-serif text-xl">Escolha 2 das suas 3 cartas</h3>
        <p className="muted mt-1 text-[0.95rem] leading-snug">São as regras do encontro. {pn} não vê as suas cartas nem a sua escolha, e o app só junta as quatro depois que os dois escolherem.</p>
      </div>
      <div className="space-y-3">
        {mao.map((c) => <CartaView key={c.id} c={c} marcada={sel.includes(c.id)} onToggle={() => toggle(c.id)} />)}
      </div>
      <SecretBadge sent={s.sent} revealed={s.revealed} verb={['escolheu', 'escolheram']} />
      {erro && <p role="alert" className="text-sm text-coral">{erro}</p>}
      <button className="btn btn-primary" data-testid="enc-cartas-enviar" disabled={sel.length !== 2 || (enviou && !mudou)} onClick={() => void enviar()}>
        {enviou ? (mudou ? 'Atualizar minha escolha' : 'Escolha enviada em segredo') : `Enviar escolha em segredo (${sel.length} de 2)`}
      </button>
    </section>
  )
}

// ------------------------------------------------------------------------------------------------ veto
function FaseVeto({ e, update, pn }: { e: Enc; update: Upd; pn: string }) {
  const { me } = useApp()
  const s = useSecrets<{ veto: number }>(GAME, kVeto(e.id))
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => { if (s.mine) setSel(s.mine.veto) }, [s.mine?.veto]) // eslint-disable-line react-hooks/exhaustive-deps
  const enviou = s.sent.includes(me!.id)
  const roteiros = e.roteiros ?? []
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!s.revealed || e.fase !== 'roteiros') return
    const vetos = Object.fromEntries(Object.entries(s.all).map(([m, p]) => [m, p.veto]))
    if (e.membros.some((m) => vetos[m] === undefined)) return
    void update((prev) => { try { return prev && prev.fase === 'roteiros' ? resolverVetos(prev, vetos) : prev } catch { return prev } })
  }, [s.revealed, s.all, e.fase]) // eslint-disable-line react-hooks/exhaustive-deps

  if (s.revealed) return <div className="panel p-6 text-center" role="status"><p className="h-serif text-xl">Contando os vetos…</p></div>
  const enviar = async () => {
    if (sel === null) return
    setErro('')
    try { await s.put({ veto: sel }) } catch (x: any) { setErro(x?.message ?? 'Não consegui enviar. Tente de novo.') }
  }
  return (
    <section aria-label="Roteiros" className="space-y-4">
      <div>
        <h3 className="h-serif text-xl">Três roteiros, um veto cada</h3>
        <p className="muted mt-1 text-[0.95rem] leading-snug">Os três cumprem as 4 regras, mas você só vê o título e um resumo. Vete o que menos quer. Se vocês vetarem o mesmo, o app sorteia entre os dois que sobraram.</p>
      </div>
      <div className="space-y-3">
        {roteiros.map((r, i) => (
          <article key={r.id} data-testid="enc-roteiro" className={`panel p-4 ring-2 ring-inset transition ${sel === i ? 'ring-coral' : 'ring-transparent'}`}>
            <p className="eyebrow">Roteiro {i + 1}</p>
            <h4 className="h-serif mt-1 text-[1.3rem] leading-snug">{r.titulo}</h4>
            <p className="mt-1.5 text-[0.93rem] leading-snug text-creme-dim">{r.resumo}</p>
            {r.aviso && <p className="mt-2 rounded-xl bg-white/[.06] px-3 py-2 text-[0.85rem] leading-snug text-creme-dim" data-testid="enc-aviso">{r.aviso}</p>}
            <button type="button" data-testid={`enc-vetar-${i}`} aria-pressed={sel === i} onClick={() => setSel(i)}
              className={`mt-3 inline-flex min-h-[3rem] w-full items-center justify-center gap-2 rounded-full px-5 text-[0.95rem] font-semibold ring-1 ring-inset transition ${sel === i ? 'bg-coral text-vinho-950 ring-coral' : 'bg-white/[.06] text-creme ring-white/10'}`}>
              <Ic name="close" className="h-4 w-4" />{sel === i ? 'Vetado por você' : 'Vetar este roteiro'}
            </button>
          </article>
        ))}
      </div>
      <SecretBadge sent={s.sent} revealed={s.revealed} verb={['vetou', 'vetaram']} />
      {erro && <p role="alert" className="text-sm text-coral">{erro}</p>}
      <button className="btn btn-primary" data-testid="enc-veto-enviar" disabled={sel === null || (enviou && sel === s.mine?.veto)} onClick={() => void enviar()}>
        {enviou ? (sel === s.mine?.veto ? `Veto enviado. Esperando ${pn}` : 'Atualizar meu veto') : 'Enviar meu veto em segredo'}
      </button>
    </section>
  )
}

// ------------------------------------------------------------------------------------------------ antes do dia
function FaseEspera({ e, now }: { e: Enc; now: number }) {
  const r = roteiroEscolhido(e)!
  const falta = e.inicio - now
  return (
    <section className="space-y-5" aria-label="Contagem regressiva">
      <div className="panel p-5 text-center">
        <p className="eyebrow">Faltam</p>
        <p className="h-serif mt-1 text-[2.3rem] leading-none" data-testid="enc-contagem" style={{ color: ACENTO }}>{fmtRemaining(falta)}</p>
        <p className="muted mt-2 text-sm">Os envelopes só abrem a partir das {horaCurta(e.inicio, e.tz)}.</p>
      </div>
      <div className="panel p-5">
        <p className="eyebrow" data-testid="enc-sorteio">{e.sorteado ? 'Vetaram o mesmo: sorteamos entre os dois que sobraram' : 'Cada um vetou um roteiro diferente: sobrou este'}</p>
        <h3 className="h-serif mt-2 text-[1.5rem] leading-snug" data-testid="enc-roteiro-titulo">{r.titulo}</h3>
        <p className="mt-1.5 text-[0.93rem] leading-snug text-creme-dim">{r.resumo}</p>
        <div className="mt-4 flex flex-wrap gap-2.5" aria-label={`${r.envelopes.length} envelopes lacrados`} data-testid="enc-lacrados">
          {r.envelopes.map((_, i) => <EnvelopeMini key={i} numero={i + 1} />)}
        </div>
        <p className="mt-4 text-[0.88rem] leading-snug text-creme-mute">Nada de espiar: o que está dentro de cada envelope só aparece no dia, na hora.</p>
      </div>
    </section>
  )
}

// ------------------------------------------------------------------------------------------------ o dia
function FaseDia({ e, update, pn }: { e: Enc; update: Upd; pn: string }) {
  const { adapter, me, partner, reload } = useApp()
  const r = roteiroEscolhido(e)!
  const idx = envelopeAtual(e)
  const env = r.envelopes[idx]
  const aberto = !!env && jaAbri(e, idx, me!.id)
  const nasceuAberto = useRef(aberto)
  const mostra = useRevelacao(aberto, nasceuAberto.current || semMovimento() ? 0 : 1100)
  const eu = !!env && jaFiz(e, idx, me!.id)
  const outroFez = !!env && jaFiz(e, idx, partner!.id)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState('')
  const [camKey, setCamKey] = useState(0)
  const fotos = usePhotos(GAME, env ? kFoto(e.id, idx) : '_')
  const [box, setBox] = useState<number | null>(null)
  useEffect(() => { nasceuAberto.current = false }, [idx])

  if (!env) return <div className="panel p-6 text-center" role="status"><p className="h-serif text-xl">Último envelope feito</p></div>
  const rec = (fn: (p: Enc) => Enc) => update((prev) => (prev ? fn(prev) : prev))
  const guardar = async () => {
    if (!blob) return
    setGuardando(true); setMsg('')
    try {
      const p = await adapter.uploadPhoto(GAME, kFoto(e.id, idx), blob)
      await adapter.addAlbumItem({ id: `encontro:${e.id}:${idx}:${p.id}`, kind: 'foto', title: `Encontro às Cegas: ${env.titulo}`, payload: { game: 'encontro', caption: `${r.titulo}, envelope ${idx + 1}: ${env.titulo}`, photo_ids: [p.id] } })
      await reload()
      setBlob(null); setCamKey((k) => k + 1); setMsg('Foto guardada no Álbum.')
    } catch { setMsg('Não consegui guardar a foto agora. Tente de novo.') }
    finally { setGuardando(false) }
  }
  const meus = (fotos ?? [])
  const feitos = r.envelopes.slice(0, idx)

  return (
    <section className="space-y-5" aria-label={`Envelope ${idx + 1}`}>
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1" aria-label="Progresso">
        {r.envelopes.map((_, i) => <EnvelopeMini key={i} numero={i + 1} feito={i < idx} atual={i === idx} />)}
      </div>
      <p className="eyebrow" data-testid="enc-progresso">Envelope {idx + 1} de {r.envelopes.length} · previsto para {horaPrev(env.inicioMin)}</p>

      <div key={idx} className={`px-1 transition-[padding] duration-700 ${aberto ? "pt-14" : "pt-2"}`}>
        <EnvelopeGrande numero={idx + 1} aberto={aberto} />
      </div>

      {!aberto && (
        <div className="space-y-2 text-center">
          <p className="muted text-sm">Cada um abre o seu, no seu celular. O texto só aparece para quem abrir.</p>
          <button className="btn btn-primary" data-testid="enc-envelope-abrir" onClick={() => void rec((p) => abrirEnvelope(p, idx, me!.id, clockNow()))}>Abrir envelope {idx + 1}</button>
        </div>
      )}

      {aberto && mostra && (
        <div className="panel enc-surge space-y-3 p-5" data-testid="enc-envelope-conteudo">
          <p className="eyebrow" style={{ color: ACENTO }}>Missão {idx + 1}</p>
          <h3 className="h-serif text-[1.45rem] leading-snug" data-testid="enc-envelope-titulo">{env.titulo}</h3>
          <p className="text-[1.02rem] leading-relaxed" data-testid="enc-envelope-texto">{env.texto}</p>
          {env.regras.map((t) => (
            <p key={t} className="rounded-2xl px-4 py-3 text-[0.93rem] leading-snug" style={{ background: ACENTO + '1c' }} data-testid="enc-envelope-regra">{t}</p>
          ))}
          <p className="text-xs text-creme-mute">Duração prevista: {fmtDur(env.dur)}.</p>
          {env.busca && (
            <a className="btn btn-ghost" data-testid="enc-achar-perto" href={mapsUrl(env.busca, e.cidade)} target="_blank" rel="noreferrer noopener">
              <Ic name="share" className="h-5 w-5" />Achar perto: {env.busca}
            </a>
          )}
        </div>
      )}

      {aberto && mostra && (
        <div className="space-y-3">
          <div className="panel space-y-3 p-4">
            <h4 className="h-serif text-lg">Foto do momento (opcional)</h4>
            <CameraButton key={camKey} onChange={setBlob} label="Tirar foto deste envelope" />
            {blob && <button className="btn btn-ghost" data-testid="enc-foto-guardar" disabled={guardando} onClick={() => void guardar()}>{guardando ? 'Guardando…' : 'Guardar no Álbum'}</button>}
            {msg && <p role="status" className="text-center text-sm text-creme-dim" data-testid="enc-foto-msg">{msg}</p>}
            {meus.length > 0 && (
              <div className="grid grid-cols-3 gap-2" data-testid="enc-fotos">
                {meus.map((p, i) => <PhotoImg key={p.id} photo={p} className="aspect-square rounded-xl" alt={`Foto do envelope ${idx + 1}`} onClick={() => setBox(i)} />)}
              </div>
            )}
          </div>
          <div className="panel flex items-center justify-between gap-3 p-4" data-testid="enc-feito-status">
            <span className="flex items-center gap-3 text-sm">
              {[me!, partner!].map((p) => <span key={p.id} className="flex items-center gap-1.5"><Dot color={p.color} />{p.id === me!.id ? 'Você' : p.nickname}: {jaFiz(e, idx, p.id) ? 'feito' : 'falta'}</span>)}
            </span>
          </div>
          <button className="btn btn-primary" data-testid="enc-feito" disabled={eu} onClick={() => void rec((p) => marcarFeito(p, idx, me!.id, clockNow()))}>
            {eu ? (outroFez ? 'Feito pelos dois' : `Feito. Esperando ${pn}`) : 'Feito'}
          </button>
          {eu && !outroFez && <p className="text-center text-sm text-creme-mute">O próximo envelope abre quando {pn} também tocar em Feito.</p>}
        </div>
      )}

      {feitos.length > 0 && (
        <details className="panel p-4" data-testid="enc-ja-feitos">
          <summary className="cursor-pointer text-[0.95rem] font-medium">Já feitos ({feitos.length})</summary>
          <ul className="mt-3 space-y-2 text-sm text-creme-dim">{feitos.map((f, i) => <li key={i}><b className="font-semibold text-creme">{i + 1}.</b> {f.titulo}</li>)}</ul>
        </details>
      )}
      {box !== null && fotos && <Lightbox photos={fotos} index={box} onIndex={setBox} onClose={() => setBox(null)} caption={env.titulo} />}
    </section>
  )
}
const horaPrev = (min: number) => { const m = ((min % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mi = m % 60; return mi ? `${h}h${String(mi).padStart(2, '0')}` : `${h}h` }

// ------------------------------------------------------------------------------------------------ adivinhação
function FaseAdivinha({ e, update, pn }: { e: Enc; update: Upd; pn: string }) {
  const { me } = useApp()
  const sp = useSecrets<{ cartas: string[] }>(GAME, kPalpite(e.id))
  const sc = useSecrets<{ cartas: string[] }>(GAME, kCartas(e.id), { tryReveal: false })
  const { sel, toggle } = useDuas(sp.mine?.cartas)
  const alvo = useMemo(() => e.maos[outro(e, me!.id)].map(carta), [e, me])
  const enviou = sp.sent.includes(me!.id)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!sp.revealed || !sc.revealed || e.fase !== 'adivinha') return
    const palp = mapa(sp.all), esc = mapa(sc.all)
    if (e.membros.some((m) => !palp[m] || !esc[m])) return
    void update((prev) => (prev && prev.fase === 'adivinha' ? concluir(prev, esc, palp) : prev))
  }, [sp.revealed, sp.all, sc.revealed, sc.all, e.fase]) // eslint-disable-line react-hooks/exhaustive-deps

  if (sp.revealed) return <div className="panel p-6 text-center" role="status" data-testid="enc-apurando"><p className="h-serif text-xl">Apurando os palpites…</p></div>
  const enviar = async () => {
    setErro('')
    if (!palpiteValido(e, me!.id, sel)) return setErro('Escolha 2 cartas.')
    try { await sp.put({ cartas: sel }) } catch (x: any) { setErro(x?.message ?? 'Não consegui enviar. Tente de novo.') }
  }
  return (
    <section className="space-y-4" aria-label="Adivinhação final">
      <div className="panel p-5 text-center">
        <p className="eyebrow" style={{ color: ACENTO }}>Todos os envelopes foram abertos</p>
        <h3 className="h-serif mt-1 text-[1.5rem] leading-snug">Quais 2 regras foram de {pn}?</h3>
        <p className="muted mt-2 text-[0.93rem] leading-snug">Estas eram as 3 cartas de {pn}. Escolheu 2 delas, em segredo. Cada acerto vale +{PONTOS_POR_ACERTO} Carinhos.</p>
      </div>
      <div className="space-y-3">
        {alvo.map((c) => <CartaView key={c.id} c={c} testid="enc-palpite-carta" marcada={sel.includes(c.id)} onToggle={() => toggle(c.id)} />)}
      </div>
      <SecretBadge sent={sp.sent} revealed={sp.revealed} verb={['palpitou', 'palpitaram']} />
      {erro && <p role="alert" className="text-sm text-coral">{erro}</p>}
      <button className="btn btn-primary" data-testid="enc-palpite-enviar" disabled={sel.length !== 2 || (enviou && sp.mine?.cartas.slice().sort().join() === sel.slice().sort().join())} onClick={() => void enviar()}>
        {enviou ? 'Atualizar meu palpite' : `Enviar palpite (${sel.length} de 2)`}
      </button>
    </section>
  )
}

// ------------------------------------------------------------------------------------------------ fim
function FaseFim({ e }: { e: Enc }) {
  const { adapter, me, partner } = useApp()
  const nav = useNavigate()
  const sc = useSecrets<{ cartas: string[] }>(GAME, kCartas(e.id), { tryReveal: false })
  const todas = usePhotos(GAME)
  const [box, setBox] = useState<{ list: Photo[]; i: number } | null>(null)
  const r = roteiroEscolhido(e)!
  const res = e.resultado ?? apurar(e, mapa(sc.all), e.palpites ?? {})
  const nome = (id: string) => (id === me!.id ? 'Você' : partner!.nickname)
  const fotosDe = (idx: number) => (todas ?? []).filter((p) => p.key === kFoto(e.id, idx))
  const escolhas = mapa(sc.all)
  const venc = res.vencedor
  return (
    <section className="space-y-5" aria-label="Fim do encontro" data-testid="enc-fim">
      <div className="panel p-6 text-center">
        <p className="eyebrow" style={{ color: ACENTO }}>Encontro encerrado</p>
        <h3 className="h-serif mt-1 text-[1.6rem] leading-snug">{r.titulo}</h3>
        <ul className="mt-4 space-y-2" data-testid="enc-resultado">
          {e.membros.map((m) => (
            <li key={m} className="flex items-center justify-between rounded-2xl bg-white/[.05] px-4 py-3 text-[0.95rem]">
              <span className="flex items-center gap-2"><Dot color={m === me!.id ? me!.color : partner!.color} />{nome(m)} acertou {res.acertos[m]} de 2</span>
              <b className="font-semibold" style={{ color: ACENTO }}>+{res.carinhos[m]} Carinhos</b>
            </li>
          ))}
        </ul>
        <p className="muted mt-3 text-sm">{venc ? `${nome(venc)} conhece melhor o outro.` : 'Empate: os dois se conhecem bem.'}</p>
      </div>

      {sc.revealed && (
        <div className="panel space-y-4 p-5" data-testid="enc-quem-escolheu">
          <h4 className="h-serif text-lg">Quem escolheu o quê</h4>
          {e.membros.map((m) => (
            <div key={m}>
              <p className="eyebrow mb-2">{nome(m) === 'Você' ? 'Suas cartas' : `Cartas de ${nome(m)}`}</p>
              <ul className="space-y-2">
                {e.maos[m].map((id) => {
                  const c = carta(id), esc = (escolhas[m] ?? []).includes(id)
                  const palpitou = (e.palpites?.[outro(e, m)] ?? []).includes(id)
                  return (
                    <li key={id} className={`rounded-2xl px-4 py-3 text-sm ${esc ? 'bg-white/[.08]' : 'bg-white/[.03] text-creme-mute'}`}>
                      <b className="font-semibold">{c.titulo}</b>
                      <span className="ml-2 text-xs">{esc ? 'escolhida' : 'ficou na mão'}{palpitou ? (esc ? ' · foi palpitada e acertou' : ' · foi palpitada (errou)') : ''}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3" aria-label="O roteiro completo">
        <h4 className="h-serif text-lg">O roteiro completo</h4>
        {r.envelopes.map((env, i) => {
          const fs = fotosDe(i)
          return (
            <article key={i} className="panel p-4" data-testid="enc-final-envelope">
              <p className="eyebrow" style={{ color: ACENTO }}>Envelope {i + 1} · {horaPrev(env.inicioMin)}</p>
              <h5 className="h-serif mt-1 text-[1.15rem] leading-snug">{env.titulo}</h5>
              <p className="mt-1 text-[0.92rem] leading-snug text-creme-dim">{env.texto}</p>
              {fs.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">{fs.map((p, k) => <PhotoImg key={p.id} photo={p} className="aspect-square rounded-xl" alt={`Foto do envelope ${i + 1}`} onClick={() => setBox({ list: fs, i: k })} />)}</div>}
            </article>
          )
        })}
      </div>
      <button className="btn btn-primary" data-testid="enc-outro" onClick={() => void apontar(adapter, e.id, '_')}>Marcar outro encontro</button>
      <button className="btn btn-ghost" onClick={() => nav('/')}>Voltar ao início</button>
      {box && <Lightbox photos={box.list} index={box.i} onIndex={(i) => setBox({ ...box, i })} onClose={() => setBox(null)} />}
    </section>
  )
}

export type { Roteiro }
