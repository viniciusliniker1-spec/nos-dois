// MasterChef de Casal: cada um cozinha a sua receita fácil, com um desafio para a noite toda, e depois dá notas ao prato do outro.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { Sheet } from '../../platform/components/ui'
import CameraButton from '../../platform/components/CameraButton'
import PhotoImg from '../../platform/components/PhotoImg'
import { usePhotos } from '../../lib/hooks'
import { useClock } from '../../lib/useClock'
import { nomeIng } from './catalogo'
import { DESAFIO_POR_ID } from './regras'
import { restanteLadoMs, outroMaster } from './master'
import type { AcaoMaster, Master } from './master'
import { ACENTO, AvisoPerigo, Chip, Cronometro, fmtMin, NivelChip, Nota, Progresso } from './bits'

type SemBy<T> = T extends unknown ? Omit<T, 'by'> : never

export default function MasterView({ m, meId, dispatch }: { m: Master; meId: string; dispatch: (a: AcaoMaster) => Promise<unknown> }) {
  const nav = useNavigate()
  const { adapter, reload } = useApp()
  const { now: agora } = useClock(1000)
  const key = `mc-${m.id}`
  const fotos = usePhotos('cozinha', key)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [n, setN] = useState({ sabor: 0, aparencia: 0, capricho: 0 })
  const [ver, setVer] = useState(false)
  const go = (a: SemBy<AcaoMaster>) => dispatch({ ...a, by: meId } as AcaoMaster)
  const eu = m.lados[meId]
  const outroId = outroMaster(m, meId)
  const ele = m.lados[outroId]
  const nomeOutro = m.names[outroId] ?? 'o outro'
  const fotoDe = (id: string | null) => (id ? (fotos ?? []).find((f) => f.id === id) : undefined)

  const guardar = async () => {
    if (!blob) return
    setBusy(true); setErr('')
    try {
      const p = await adapter.uploadPhoto('cozinha', key, blob, { secret: false })
      await go({ type: 'foto', id: p.id })
      setBlob(null)
    } catch { setErr('Não consegui guardar a foto. Tente de novo.') } finally { setBusy(false) }
  }

  // grava o resultado uma vez (ids determinísticos)
  const salvou = useRef(false)
  useEffect(() => {
    if (m.fase !== 'fim' || !m.resultado) return
    const r = m.resultado
    const persistir = async () => {
      if (salvou.current) return
      salvou.current = true
      try {
        await adapter.saveMatch({ id: `cozinha-master:${m.id}`, game: 'cozinha', winner_member_id: r.vencedor, data: { modo: 'masterchef', receitas: Object.fromEntries(m.players.map((p) => [p, m.lados[p].receita.nome])), totais: r.totais, carinhos: r.carinhos } })
        for (const p of m.players) await adapter.addTx({ id: `cozinha-master:${m.id}:${p}`, member_id: p, amount: r.carinhos[p], reason: r.vencedor === p ? 'MasterChef de Casal: vitória' : 'MasterChef de Casal', game: 'cozinha' })
        const ids = m.players.map((p) => m.lados[p].fotoId).filter((x): x is string => !!x)
        if (ids.length) await adapter.addAlbumItem({ id: `cozinha-master:${m.id}`, kind: 'foto', title: 'MasterChef de Casal', payload: { game: 'cozinha', caption: m.players.map((p) => `${m.names[p]}: ${m.lados[p].receita.nome}`).join('. '), photo_ids: ids } })
        await reload()
      } catch { salvou.current = false }
    }
    const t = setTimeout(() => { void persistir() }, m.players[0] === meId ? 0 : 6000)
    return () => clearTimeout(t)
  }, [m.fase, m.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!eu) return null
  const rest = restanteLadoMs(eu, agora)
  const e = eu.receita.etapas[eu.etapa]
  const d = DESAFIO_POR_ID[eu.desafio]
  const meuTotal = m.resultado?.totais[meId]
  const seuTotal = m.resultado?.totais[outroId]

  return (
    <main className="page page-nonav" data-testid="mc-sessao" data-fase={m.fase}>
      <div className="mb-4">
        <p className="eyebrow" style={{ color: ACENTO }}>MasterChef de Casal</p>
        <h1 className="h-serif text-[1.9rem] leading-tight">{m.fase === 'preparo' ? 'Cada um com a sua receita' : m.fase === 'cozinhando' ? 'Mãos à obra' : m.fase === 'notas' ? 'Hora das notas' : 'Resultado'}</h1>
      </div>

      {(m.fase === 'preparo' || m.fase === 'cozinhando') && (
        <section className="rounded-xl3 px-4 py-4 ring-1 ring-inset" style={{ background: ACENTO + '1c', ['--tw-ring-color' as string]: ACENTO + '66' }} data-testid="mc-desafio">
          <p className="eyebrow" style={{ color: ACENTO }}>Seu desafio da noite</p>
          <p className="h-serif mt-1 text-[1.35rem] leading-tight">{d?.titulo}</p>
          <p className="mt-1.5 text-[1.02rem] leading-snug">{d?.texto}</p>
        </section>
      )}

      {m.fase === 'preparo' && (
        <>
          <section className="panel mt-3 p-5">
            <p className="eyebrow">Sua receita</p>
            <h2 className="h-serif mt-1 text-[1.8rem] leading-[1.05]" data-testid="mc-receita-nome">{eu.receita.nome}</h2>
            <div className="mt-3 flex flex-wrap gap-2"><NivelChip nivel={eu.receita.nivel} /><Chip cor="#cdbfae">{eu.receita.rendimento}</Chip><Chip cor="#cdbfae">{fmtMin(eu.receita.minutos)}</Chip></div>
            <ul className="mt-3 divide-y divide-white/[.06]">
              {eu.receita.ingredientes.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span><span className="font-medium">{nomeIng(i.id, i.nome)}</span><span className="text-creme-dim"> · {i.qtd}{i.opcional ? ' (opcional)' : ''}</span></span>
                  {eu.faltando.includes(i.id) && <Chip cor="#ee7b6a">comprar</Chip>}
                </li>
              ))}
            </ul>
            {eu.faltando.length > 0 && <p className="mt-2 text-sm text-coral" data-testid="mc-compras">Falta comprar: {eu.faltando.map((id) => nomeIng(id)).join(', ')}.</p>}
          </section>
          <p className="mt-3 text-center text-[0.95rem] text-creme-dim" data-testid="mc-status">{m.prontos[meId] ? `Esperando ${nomeOutro} ficar pronto.` : m.prontos[outroId] ? `${nomeOutro} já separou tudo. Falta você.` : 'Separem os ingredientes. Cada um cozinha o seu prato, ao mesmo tempo.'}</p>
          <div className="mt-4"><button className="btn btn-primary !min-h-[3.75rem]" data-testid="mc-pronto" disabled={!!m.prontos[meId]} onClick={() => go({ type: 'pronto' })}>{m.prontos[meId] ? 'Pronto, esperando' : 'Tudo separado. Pronto!'}</button></div>
        </>
      )}

      {m.fase === 'cozinhando' && (
        <>
          <div className="mt-4 mb-3">
            <div className="mb-2 flex items-baseline justify-between"><p className="eyebrow">{eu.receita.nome}</p><p className="text-sm text-creme-mute" data-testid="mc-etapa-n">{eu.pronto ? 'Terminou' : `Etapa ${eu.etapa + 1} de ${eu.receita.etapas.length}`}</p></div>
            <Progresso atual={eu.pronto ? eu.receita.etapas.length : eu.etapa + 1} total={eu.receita.etapas.length} />
          </div>
          {eu.pronto ? (
            <section className="panel p-5 text-center" data-testid="mc-terminou">
              <p className="h-serif text-[1.5rem]">Seu prato está pronto.</p>
              <p className="mt-1 text-creme-dim">Esperando {nomeOutro} terminar o dele. Que tal uma foto?</p>
            </section>
          ) : (
            <>
              <section className="panel p-5"><p className="text-[1.25rem] leading-snug" data-testid="mc-etapa-texto">{e.texto}</p></section>
              {e.perigo && <div className="mt-3"><AvisoPerigo perigo={e.perigo} /></div>}
              <div className="mt-3"><Cronometro restante={rest} /></div>
              <div className="mt-4 space-y-2.5">
                <button className="btn btn-primary !min-h-[3.75rem] !text-[1.1rem]" data-testid="mc-proxima" onClick={() => go({ type: 'avancar' })}>{eu.etapa >= eu.receita.etapas.length - 1 ? 'Terminei meu prato' : 'Etapa feita'}</button>
                <button className="btn btn-ghost btn-sm !w-full" onClick={() => setVer(true)}>Ver ingredientes</button>
              </div>
            </>
          )}
          <p className="mt-3 text-center text-sm text-creme-mute" data-testid="mc-ele">{nomeOutro}: {ele.pronto ? 'terminou' : `etapa ${ele.etapa + 1} de ${ele.receita.etapas.length}`}</p>
          <div className="mt-4 space-y-2">
            {fotoDe(eu.fotoId) ? <PhotoImg photo={fotoDe(eu.fotoId)!} className="aspect-video rounded-2xl" /> : <>
              <CameraButton onChange={setBlob} label="Foto do meu prato" gallery={false} />
              {blob && <button className="btn btn-primary" data-testid="mc-foto-guardar" disabled={busy} onClick={guardar}>{busy ? 'Guardando…' : 'Guardar esta foto'}</button>}
            </>}
            {err && <p role="alert" className="text-center text-sm text-coral">{err}</p>}
          </div>
          <Sheet open={ver} onClose={() => setVer(false)} label="Ingredientes">
            <div className="max-h-[70vh] overflow-y-auto"><h3 className="h-serif text-xl">{eu.receita.nome}</h3>
              <ul className="mt-2 divide-y divide-white/[.06]">{eu.receita.ingredientes.map((i) => <li key={i.id} className="py-2.5"><span className="font-medium">{nomeIng(i.id, i.nome)}</span><span className="text-creme-dim"> · {i.qtd}</span></li>)}</ul></div>
            <button className="btn btn-ghost mt-4" onClick={() => setVer(false)}>Fechar</button>
          </Sheet>
        </>
      )}

      {m.fase === 'notas' && (
        <>
          <section className="panel p-5">
            <p className="eyebrow">Prato de {nomeOutro}</p>
            <h2 className="h-serif mt-1 text-[1.6rem] leading-tight" data-testid="mc-prato-outro">{ele.receita.nome}</h2>
            {fotoDe(ele.fotoId) && <PhotoImg photo={fotoDe(ele.fotoId)!} className="mt-3 aspect-video rounded-2xl" />}
          </section>
          {!fotoDe(eu.fotoId) && (
            <div className="mt-3 space-y-2"><CameraButton onChange={setBlob} label="Foto do meu prato" gallery={false} />{blob && <button className="btn btn-primary" data-testid="mc-foto-guardar" disabled={busy} onClick={guardar}>{busy ? 'Guardando…' : 'Guardar esta foto'}</button>}</div>
          )}
          {m.notas[meId] ? (
            <section className="panel mt-3 p-5 text-center" data-testid="mc-notas-enviadas"><p className="h-serif text-[1.4rem]">Notas enviadas.</p><p className="mt-1 text-creme-dim">Esperando {nomeOutro}.</p></section>
          ) : (
            <section className="panel mt-3 space-y-5 p-5">
              <Nota rotulo="Sabor" id="sabor" valor={n.sabor} onChange={(v) => setN((x) => ({ ...x, sabor: v }))} />
              <Nota rotulo="Aparência" id="aparencia" valor={n.aparencia} onChange={(v) => setN((x) => ({ ...x, aparencia: v }))} />
              <Nota rotulo="Capricho e desafio cumprido" id="capricho" valor={n.capricho} onChange={(v) => setN((x) => ({ ...x, capricho: v }))} />
              <button className="btn btn-primary !min-h-[3.5rem]" data-testid="mc-notas-enviar" disabled={!n.sabor || !n.aparencia || !n.capricho} onClick={() => go({ type: 'nota', notas: n })}>Enviar notas ao prato de {nomeOutro}</button>
            </section>
          )}
        </>
      )}

      {m.fase === 'fim' && m.resultado && (
        <>
          <section className="rounded-xl3 p-6 text-center ring-1 ring-inset" style={{ background: `linear-gradient(160deg, ${ACENTO}33, ${ACENTO}10)`, ['--tw-ring-color' as string]: ACENTO + '77' }} data-testid="mc-fim">
            <p className="eyebrow" style={{ color: ACENTO }}>{m.resultado.vencedor ? 'Vencedor' : 'Empate'}</p>
            <h2 className="h-serif mt-2 text-[2rem] leading-tight" data-testid="mc-vencedor">{m.resultado.vencedor ? m.names[m.resultado.vencedor] : 'Os dois!'}</h2>
            <p className="mt-2 text-creme-dim">{m.resultado.vencedor ? 'Maior nota recebida: +10 Carinhos de bônus.' : 'Notas iguais: sem bônus, cada um leva só o +5.'}</p>
          </section>
          <section className="panel mt-3 p-4">
            {m.players.map((p) => (
              <div key={p} className="flex items-center justify-between py-2">
                <div><p className="font-medium">{m.names[p]}</p><p className="text-sm text-creme-dim">{m.lados[p].receita.nome}</p></div>
                <div className="text-right"><p className="h-serif text-2xl">{m.resultado!.totais[p]} <span className="text-sm text-creme-mute">de 15</span></p><p className="text-sm" style={{ color: ACENTO }}>+{m.resultado!.carinhos[p]} Carinhos</p></div>
              </div>
            ))}
            <p className="mt-2 text-xs text-creme-mute">{meuTotal != null && seuTotal != null ? `Você recebeu ${meuTotal}; ${nomeOutro} recebeu ${seuTotal}.` : ''}</p>
          </section>
          <div className="mt-5 space-y-2.5">
            {m.players.some((p) => m.lados[p].fotoId) && <button className="btn btn-ghost" onClick={() => nav('/album')}>Ver no Álbum</button>}
            <button className="btn btn-primary" data-testid="mc-encerrar" onClick={() => go({ type: 'encerrar' })}>Voltar à cozinha</button>
          </div>
        </>
      )}

      {m.fase !== 'fim' && <button className="mx-auto mt-6 block min-h-[3rem] px-3 text-sm text-creme-mute underline-offset-4 hover:underline" data-testid="mc-abandonar" onClick={() => setConfirmar(true)}>Encerrar sem terminar</button>}
      <Sheet open={confirmar} onClose={() => setConfirmar(false)} label="Encerrar o MasterChef">
        <h3 className="h-serif text-xl">Encerrar o MasterChef?</h3>
        <p className="muted mt-2">A disputa some para os dois e ninguém ganha Carinhos.</p>
        <div className="mt-5 space-y-2.5"><button className="btn btn-coral" onClick={() => { setConfirmar(false); void go({ type: 'encerrar' }) }}>Encerrar</button><button className="btn btn-ghost" onClick={() => setConfirmar(false)}>Continuar</button></div>
      </Sheet>
    </main>
  )
}
