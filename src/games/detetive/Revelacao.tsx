import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { Ic } from '../../platform/components/ui'
import type { Photo } from '../../sync'
import type { PalpiteSegredo, SegredoCulpado } from './acoes'
import { ACCENT } from './config'
import { altura, cor } from './content'
import { resolver } from './engine'
import type { DiaState } from './engine'
import { pontosTxt } from './bits'
import Comparador from './Comparador'

type SegredosVisiveis = { revealed: boolean; all: Record<string, unknown> }

/** Fotos lado a lado + o segredo do Culpado + o palpite do Detetive. */
export function Revelacao({ dia, segredos, fotos }: { dia: DiaState; segredos: SegredosVisiveis; fotos: Photo[] | undefined }) {
  const { snap } = useApp()
  const nome = (id: string) => snap.members.find((m) => m.id === id)?.nickname ?? 'Alguém'
  const antes = fotos?.find((p) => p.id === dia.armado?.antesId)
  const depois = fotos?.find((p) => p.id === dia.armado?.depoisId)
  if (!segredos.revealed) {
    return <div className="panel animate-pulse p-6 text-center text-creme-dim" data-testid="revelando"><Ic name="lock" className="mx-auto mb-2 h-6 w-6" />Revelando o mistério…</div>
  }
  const seg = segredos.all[dia.culpado] as SegredoCulpado | undefined
  const pal = segredos.all[dia.detetive] as PalpiteSegredo | undefined
  const h = seg ? altura(seg.altura) : undefined
  const c = seg ? cor(seg.cor) : undefined
  const comodoBate = !!(seg && pal && seg.comodo.trim().toLowerCase() === pal.comodo.trim().toLowerCase())
  return (
    <div className="space-y-4" data-testid="revelacao">
      <Comparador antes={antes} depois={depois} />
      {seg && (
        <section className="panel p-5" aria-label="O que mudou">
          <p className="eyebrow" style={{ color: ACCENT }}>O que {nome(dia.culpado)} mudou</p>
          <p className="h-serif mt-1.5 text-[1.45rem] leading-snug" data-testid="rev-descricao">{seg.descricao}</p>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white/[.05] px-2 py-3"><dt className="text-[0.68rem] uppercase tracking-[0.12em] text-creme-mute">Cômodo</dt><dd className="mt-1 text-[0.95rem] font-semibold" data-testid="rev-comodo">{seg.comodo}</dd></div>
            <div className="rounded-2xl bg-white/[.05] px-2 py-3"><dt className="text-[0.68rem] uppercase tracking-[0.12em] text-creme-mute">Altura</dt><dd className="mt-1 text-[0.95rem] font-semibold leading-tight" data-testid="rev-altura">{h?.nome ?? seg.altura}</dd></div>
            <div className="rounded-2xl bg-white/[.05] px-2 py-3"><dt className="text-[0.68rem] uppercase tracking-[0.12em] text-creme-mute">Cor</dt><dd className="mt-1 flex items-center justify-center gap-1.5 text-[0.95rem] font-semibold" data-testid="rev-cor"><span className="inline-block h-3.5 w-3.5 rounded-full ring-1 ring-white/30" style={{ background: c?.hex }} aria-hidden />{c?.nome ?? seg.cor}</dd></div>
          </dl>
        </section>
      )}
      <section className="panel p-5" aria-label="Palpite" data-testid="rev-palpite">
        <p className="eyebrow">Palpite de {nome(dia.detetive)}</p>
        {pal ? (
          <>
            <p className="mt-1.5 text-[1.05rem] leading-snug"><strong>{pal.comodo}</strong>: {pal.texto}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/[.07] px-3 py-1 text-[0.8rem] text-creme-dim">
              <Ic name={comodoBate ? 'check' : 'close'} className="h-3.5 w-3.5" />{comodoBate ? 'Acertou o cômodo' : 'Outro cômodo'}
            </p>
          </>
        ) : <p className="mt-1.5 text-creme-dim">{nome(dia.detetive)} não chegou a palpitar.</p>}
      </section>
    </div>
  )
}

/** O Culpado diz se o palpite acertou. Duas etapas (escolher e confirmar) para não errar o toque. */
export function Julgamento({ titulo, texto, onConfirmar, ultima = false }: { titulo: string; texto: string; onConfirmar: (acertou: boolean) => Promise<void>; ultima?: boolean }) {
  const [escolha, setEscolha] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const ir = async () => {
    if (escolha === null) return
    setBusy(true); setErro('')
    try { await onConfirmar(escolha) } catch { setErro('Não consegui salvar. Tente de novo.') } finally { setBusy(false) }
  }
  const opt = (v: boolean, rotulo: string, id: string) => (
    <button type="button" role="radio" aria-checked={escolha === v} data-testid={id} onClick={() => setEscolha(v)}
      className={`flex min-h-[3.5rem] items-center justify-center gap-2 rounded-2xl px-3 text-[1.02rem] font-semibold ring-1 ring-inset transition active:scale-[.98] ${escolha === v ? 'text-vinho-950' : 'bg-white/[.06] text-creme ring-white/10'}`}
      style={escolha === v ? { background: ACCENT, ['--tw-ring-color' as string]: ACCENT } : undefined}>
      {escolha === v && <Ic name="check" className="h-5 w-5" />}{rotulo}
    </button>
  )
  return (
    <section className="panel p-5" aria-label="Julgamento" data-testid="julgamento">
      <p className="eyebrow" style={{ color: ACCENT }}>{ultima ? 'Última palavra' : 'Sua vez de julgar'}</p>
      <h3 className="h-serif mt-1.5 text-[1.5rem] leading-tight">{titulo}</h3>
      <p className="muted mt-2 text-[0.95rem] leading-snug">{texto}</p>
      <div role="radiogroup" aria-label="Veredito" className="mt-4 grid grid-cols-2 gap-2">
        {opt(true, 'Acertou', 'veredito-sim')}{opt(false, 'Não acertou', 'veredito-nao')}
      </div>
      {erro && <p role="alert" className="mt-2 text-sm text-coral">{erro}</p>}
      <button className="btn btn-primary mt-3" disabled={escolha === null || busy} onClick={ir} data-testid="veredito-confirmar">{busy ? 'Salvando…' : 'Confirmar'}</button>
    </section>
  )
}

/** Desfecho do dia: quem ganhou o quê. */
export function ResultadoCard({ dia, now, tz }: { dia: DiaState; now: number; tz: string }) {
  const { snap, me } = useApp()
  const r = resolver(dia, now, tz)
  if (!r) return null
  const nome = (id: string) => (id === me?.id ? 'Você' : snap.members.find((m) => m.id === id)?.nickname ?? 'Alguém')
  const [quem, n] = Object.entries(r.pontos)[0] ?? ['', 0]
  const eu = quem === me?.id
  const titulo = r.tipo === 'folga' ? 'Dia de folga do mistério'
    : r.tipo === 'acertou' ? (quem === me?.id ? 'Você achou!' : `${nome(quem)} achou!`)
    : r.tipo === 'errou' ? 'O mistério passou batido'
    : 'Ninguém palpitou'
  const detalhe = r.tipo === 'folga' ? 'O Culpado não armou nada até as 20h, então ninguém pontua hoje. Amanhã tem mais.'
    : r.tipo === 'acertou' ? `${r.pistas === 0 ? 'Sem nenhuma pista' : `Com ${r.pistas} ${r.pistas === 1 ? 'pista' : 'pistas'}`}: ${pontosTxt(n)} para ${eu ? 'você' : nome(quem)}.`
    : r.tipo === 'errou' ? `${eu ? 'Você ganhou' : `${nome(quem)} ganhou`} ${pontosTxt(n)} por ter escondido bem.`
    : `${eu ? 'Você ganhou' : `${nome(quem)} ganhou`} ${pontosTxt(n)}: o tempo acabou às 22h.`
  return (
    <section className="panel rise p-6 text-center" data-testid="resultado" data-tipo={r.tipo}>
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl" style={{ background: ACCENT + '26', color: ACCENT }}><Ic name={r.tipo === 'folga' ? 'moon' : r.tipo === 'acertou' ? 'star' : 'eye'} className="h-8 w-8" /></span>
      <h3 className="h-serif mt-3 text-[1.7rem] leading-tight" data-testid="resultado-titulo">{titulo}</h3>
      <p className="muted mt-2 text-[0.98rem] leading-snug" data-testid="resultado-texto">{detalhe}</p>
      {r.tipo !== 'folga' && (
        <>
          <p className="mt-3 text-[0.88rem] text-creme-mute">Os pontos viram Carinhos e entram na temporada do mês. O mistério foi para o Álbum.</p>
          <Link to="/album" className="btn btn-ghost btn-sm mt-4 !inline-flex" data-testid="ir-album">Ver no Álbum</Link>
        </>
      )}
    </section>
  )
}
