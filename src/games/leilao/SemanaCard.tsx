// Uma semana de leilão já fechada: resultado, termômetro de carga, o que fazer e a garantia.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CameraButton from '../../platform/components/CameraButton'
import Lightbox from '../../platform/components/Lightbox'
import PhotoImg from '../../platform/components/PhotoImg'
import { Ic, Sheet } from '../../platform/components/ui'
import { useApp } from '../../platform/store'
import { usePhotos } from '../../lib/hooks'
import { ACENTO } from './content'
import { fimDaSemana, garantia, ocorrencias, rotuloFreq, situacao, termometro, transacoes } from './engine'
import type { Leilao, Ocorrencia } from './engine'
import type { LeilaoCtx } from './useLeilao'
import { Chip, Eyebrow, menos, prazoTexto, rotuloSemana, useNomes } from './shared'

export function TermometroCarga({ l, tz }: { l: Leilao; tz: string }) {
  const { snap } = useApp()
  const nav = useNavigate()
  const { apelido, cor } = useNomes()
  const ids = snap.members.map((m) => m.id)
  const t = useMemo(() => termometro(l, ids, tz), [l, ids.join(','), tz]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!t.total) return null
  return (
    <section aria-label="Termômetro de carga" data-testid="termometro">
      <Eyebrow>Termômetro de carga</Eyebrow>
      <div className="space-y-3">
        {ids.map((id) => (
          <div key={id} data-testid="termometro-linha" data-pessoa={id}>
            <div className="mb-1 flex items-baseline justify-between text-sm"><span className="font-medium">{apelido(id)}</span><span className="tabular-nums text-creme-dim" data-testid="termometro-pct">{Math.round(t.pct[id] * 100)}%</span></div>
            <div className="relative h-3.5 overflow-hidden rounded-full bg-white/[.07]" role="img" aria-label={`${apelido(id)}: ${Math.round(t.pct[id] * 100)}% da carga`}>
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(2, t.pct[id] * 100)}%`, background: cor(id) }} />
              <span className="absolute inset-y-0 w-px bg-creme/60" style={{ left: '65%' }} aria-hidden />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-creme-mute">Pesa o esforço de cada tarefa e quantas vezes ela se repete, não só o número de tarefas. A marca é 65%.</p>
      {t.alerta && (
        <div className="mt-3 rounded-2xl bg-coral/15 p-4 ring-1 ring-inset ring-coral/40" role="status" data-testid="alerta-carga">
          <p className="font-medium leading-snug">Está pesado para {apelido(t.alerta)} esta semana.</p>
          <p className="mt-1 text-[0.95rem] text-creme-dim">Que tal um vale de presente?</p>
          <button className="btn btn-ghost btn-sm mt-3" onClick={() => nav('/loja')}>Ir à Loja de vales</button>
        </div>
      )}
    </section>
  )
}

export default function SemanaCard({ l, ctx, titulo }: { l: Leilao; ctx: LeilaoCtx; titulo: string }) {
  const { adapter, me, partner, reload } = useApp()
  const { now, tz } = ctx
  const { nome, apelido, cor } = useNomes()
  const fotos = usePhotos('leilao')
  const [fazendo, setFazendo] = useState<Ocorrencia | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [lb, setLb] = useState<{ ids: string[]; i: number } | null>(null)
  if (!me || !partner) return null
  const occ = ocorrencias(l, tz)
  const sit = (o: Ocorrencia) => situacao(l, o, now)
  const minhas = occ.filter((o) => o.vencedor === me.id)
  const dele = occ.filter((o) => o.vencedor === partner.id)
  const paraFazer = minhas.filter((o) => sit(o) === 'pendente')
  const vencidasMinhas = minhas.filter((o) => sit(o) === 'vencida')
  const feitasMinhas = minhas.filter((o) => sit(o) === 'feita')
  const feitasDele = dele.filter((o) => sit(o) === 'feita')
  const comecou = now >= l.inicio
  const acabou = now > fimDaSemana(l.inicio, tz)
  const g = garantia(l, me.id, now, tz)
  const saldoSemana = transacoes(l, now, tz).filter((t) => t.member_id === me.id).reduce((s, t) => s + t.amount, 0)
  const comFoto = Object.entries(l.feitas).flatMap(([id, f]) => (f.fotos ?? []).map((pid) => ({ occ: id, pid, por: f.por }))).slice(-6)
  const fotosDe = (pids: string[]) => (fotos ?? []).filter((p) => pids.includes(p.id))

  const confirmar = async () => {
    if (!fazendo) return
    setBusy(true); setErr('')
    try {
      const key = `${l.semana}-${fazendo.id}`
      const pids: string[] = []
      if (blob) {
        const p = await adapter.uploadPhoto('leilao', key, blob, { secret: false })
        pids.push(p.id)
        await adapter.addAlbumItem({ id: `leilao:${key}:album`, kind: 'foto', title: `${nome(me.id) === 'Você' ? me.nickname : nome(me.id)}: ${fazendo.nome}`, payload: { game: 'leilao', caption: `${me.nickname} fez: ${fazendo.nome}`, photo_ids: [p.id] } })
        void reload()
      }
      await ctx.feita(l, fazendo.id, pids)
      setFazendo(null); setBlob(null)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Não consegui registrar. Tente de novo.') } finally { setBusy(false) }
  }

  const status = acabou ? 'Encerrada' : comecou ? 'Em andamento' : `Começa ${new Date(l.inicio).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: tz }).split('-')[0]}`
  const termo = <div className="mt-6"><TermometroCarga l={l} tz={tz} /></div>
  return (
    <section className="panel p-5" data-testid="semana-card" data-semana={l.semana} aria-label={titulo}>
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow" style={{ color: ACENTO }}>{titulo}</p>
        <Chip className="shrink-0"><span data-testid="semana-status">{status}</span></Chip>
      </div>
      <h3 className="h-serif mt-1.5 text-[1.5rem] leading-tight">{rotuloSemana(l.inicio, tz)}</h3>

      {l.status === 'fechado' && l.motivo === 'vazio' && <p className="muted mt-3">Nenhuma tarefa cai nesta semana.</p>}

      {l.resultado.length > 0 && (
        <>
          {!comecou && termo}

          {paraFazer.length > 0 && (
            <div className="mt-6" data-testid="para-fazer">
              <Eyebrow className="!text-ambar">Para fazer agora</Eyebrow>
              <ul className="space-y-2.5">
                {paraFazer.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 rounded-2xl bg-ambar/10 p-3.5 ring-1 ring-inset ring-ambar/30" data-testid="ocorrencia" data-ocorrencia={o.id}>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug">{o.nome}</p>
                      <p className="text-sm text-creme-dim">até {prazoTexto(o.prazo, now, tz)} · <span className="text-ambar">+{o.valor}</span></p>
                    </div>
                    <button className="btn btn-primary btn-sm shrink-0" data-testid="marcar-feita" onClick={() => { setFazendo(o); setBlob(null); setErr('') }}>Feita</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {vencidasMinhas.length > 0 && (
            <div className="mt-5 rounded-2xl bg-coral/10 p-3.5 text-sm ring-1 ring-inset ring-coral/30" data-testid="vencidas">
              <p className="font-medium">Passou do prazo: {vencidasMinhas.length} {vencidasMinhas.length === 1 ? 'tarefa' : 'tarefas'}.</p>
              <p className="mt-1 text-creme-dim">O valor voltou em dobro para {apelido(partner.id)}: {vencidasMinhas.map((o) => o.nome).filter((n, i, a) => a.indexOf(n) === i).join(', ')}.</p>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 text-center" data-testid="progresso">
            {[{ id: me.id, tot: minhas.length, fei: feitasMinhas.length }, { id: partner.id, tot: dele.length, fei: feitasDele.length }].map((p) => (
              <div key={p.id} className="rounded-2xl bg-white/[.04] p-3 ring-1 ring-inset ring-white/[.06]">
                <p className="text-sm text-creme-dim">{p.id === me.id ? 'Você' : apelido(p.id)}</p>
                <p className="h-serif mt-0.5 text-2xl" style={{ color: cor(p.id) }}>{p.fei}<span className="text-base text-creme-mute"> de {p.tot}</span></p>
                <p className="text-xs text-creme-mute">feitas até agora</p>
              </div>
            ))}
          </div>

          {comecou && termo}

          <div className="mt-6 rounded-2xl bg-white/[.04] p-4 ring-1 ring-inset ring-white/[.06]" data-testid="garantia">
            <Eyebrow>Em garantia</Eyebrow>
            <dl className="space-y-1.5 text-[0.95rem]">
              <div className="flex justify-between"><dt className="text-creme-dim">Reservado de você</dt><dd className="tabular-nums" data-testid="garantia-reservado">{g.reservado}</dd></div>
              <div className="flex justify-between"><dt className="text-creme-dim">A receber se fizer</dt><dd className="tabular-nums text-ambar" data-testid="garantia-receber">{g.aReceber}</dd></div>
              <div className="flex justify-between border-t border-white/10 pt-1.5"><dt className="text-creme-dim">Resultado até agora</dt><dd className={`tabular-nums font-semibold ${saldoSemana < 0 ? 'text-coral' : ''}`} data-testid="garantia-saldo">{saldoSemana > 0 ? '+' : ''}{menos(saldoSemana)}</dd></div>
            </dl>
          </div>

          <details className="group mt-6" open={!comecou}>
            <summary className="flex min-h-[3rem] cursor-pointer list-none items-center justify-between text-[0.95rem] font-medium">
              <span>O leilão, tarefa por tarefa</span>
              <Ic name="chevR" className="h-5 w-5 text-creme-mute transition-transform group-open:rotate-90" />
            </summary>
            <ul className="mt-1 space-y-2" data-testid="resultado-leilao">
              {l.resultado.map((r) => {
                const t = l.tarefas.find((x) => x.id === r.tarefaId)!
                const perd = r.lances[r.perdedor]
                return (
                  <li key={r.tarefaId} className="rounded-2xl bg-white/[.04] p-3.5 ring-1 ring-inset ring-white/[.06]" data-testid="resultado-linha">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium leading-snug">{t.nome}</p>
                      <span className="shrink-0 text-sm font-semibold" style={{ color: cor(r.vencedor) }}>{r.vencedor === me.id ? 'Você' : apelido(r.vencedor)}</span>
                    </div>
                    <p className="mt-1 text-sm text-creme-dim">
                      Lances: você {r.lances[me.id] === 0 ? 'de graça' : r.lances[me.id]} · {apelido(partner.id)} {r.lances[partner.id] === 0 ? 'de graça' : r.lances[partner.id]}
                    </p>
                    <p className="mt-0.5 text-sm text-creme-mute">{rotuloFreq(t)} · recebe {perd} {r.desempate === 'carga' ? '· desempate: menos carga na semana passada' : r.desempate === 'sorteio' ? '· desempate: sorteio' : ''}</p>
                  </li>
                )
              })}
            </ul>
          </details>

          {comFoto.length > 0 && (
            <div className="mt-6">
              <Eyebrow>Provas de tarefa feita</Eyebrow>
              <ul className="grid grid-cols-3 gap-2">
                {comFoto.map((c) => {
                  const ph = fotosDe([c.pid])
                  const todas = fotosDe(comFoto.map((x) => x.pid))
                  return ph[0] ? <li key={c.pid}><PhotoImg photo={ph[0]} className="aspect-square rounded-xl" alt={`Prova de ${apelido(c.por)}`} onClick={() => setLb({ ids: todas.map((p) => p.id), i: todas.findIndex((p) => p.id === c.pid) })} /></li> : null
                })}
              </ul>
            </div>
          )}
        </>
      )}

      <Sheet open={!!fazendo} onClose={() => !busy && setFazendo(null)} label="Marcar tarefa como feita">
        {fazendo && (
          <div data-testid="folha-feita">
            <p className="eyebrow">Tarefa feita</p>
            <h3 className="h-serif mt-1 text-2xl leading-tight">{fazendo.nome}</h3>
            <p className="muted mt-1 text-[0.95rem]">Você recebe <span className="text-ambar">{fazendo.valor} Carinhos</span>. Uma foto de prova é opcional e vai para o Álbum.</p>
            <CameraButton className="mt-4" onChange={setBlob} label="Foto de prova" gallery={false} />
            {err && <p role="alert" className="mt-2 text-center text-sm text-coral">{err}</p>}
            <div className="mt-4 space-y-2">
              <button className="btn btn-primary" disabled={busy} onClick={confirmar} data-testid="confirmar-feita">{busy ? 'Registrando…' : 'Confirmar: está feita'}</button>
              <button className="btn btn-ghost" disabled={busy} onClick={() => setFazendo(null)}>Ainda não</button>
            </div>
          </div>
        )}
      </Sheet>
      {lb && fotos && <Lightbox photos={lb.ids.map((id) => fotos.find((p) => p.id === id)!).filter(Boolean)} index={lb.i} onIndex={(i) => setLb({ ...lb, i })} onClose={() => setLb(null)} />}
    </section>
  )
}

export function ResumoSemanaPassada({ l, ctx }: { l: Leilao; ctx: LeilaoCtx }) {
  const { snap } = useApp()
  const { apelido } = useNomes()
  const { now, tz } = ctx
  const occ = ocorrencias(l, tz)
  const feitas = occ.filter((o) => situacao(l, o, now) === 'feita').length
  const vencidas = occ.filter((o) => situacao(l, o, now) === 'vencida').length
  const net: Record<string, number> = {}
  for (const t of transacoes(l, now, tz)) net[t.member_id] = (net[t.member_id] ?? 0) + t.amount
  return (
    <section className="panel p-4" data-testid="semana-passada">
      <p className="eyebrow">Semana passada · {rotuloSemana(l.inicio, tz)}</p>
      <p className="mt-1.5 text-[0.95rem] text-creme-dim">{feitas} {feitas === 1 ? 'tarefa feita' : 'tarefas feitas'}{vencidas ? `, ${vencidas} fora do prazo` : ''}.</p>
      <p className="mt-1 text-[0.95rem]">
        {snap.members.map((m, i) => <span key={m.id}>{i ? ' · ' : ''}{apelido(m.id)} <strong className={(net[m.id] ?? 0) < 0 ? 'text-coral' : 'text-ambar'}>{(net[m.id] ?? 0) > 0 ? '+' : ''}{menos(net[m.id] ?? 0)}</strong></span>)}
      </p>
    </section>
  )
}

