import { useMemo, useState } from 'react'
import { Ic, Sheet } from '../../platform/components/ui'
import { uuid } from '../../sync'
import { ACENTO, ESFORCOS, FREQS, MAX_TAREFAS, SUGESTOES } from './content'
import { VEZES_MAX, VEZES_MIN, rotuloFreq } from './engine'
import type { Esforco, Freq, Tarefa } from './engine'
import { Chip, Esforcos, Eyebrow } from './shared'
import type { LeilaoCtx } from './useLeilao'

interface Rascunho { id: string | null; nome: string; freq: Freq; vezes: number; esforco: Esforco }
const vazio: Rascunho = { id: null, nome: '', freq: 'semanal', vezes: 3, esforco: 'medio' }

export default function TabTarefas({ ctx }: { ctx: LeilaoCtx }) {
  const { tarefas } = ctx
  const [r, setR] = useState<Rascunho | null>(null)
  const [verTodas, setVerTodas] = useState(false)
  const [err, setErr] = useState('')
  const jaTem = useMemo(() => new Set(tarefas.map((t) => t.id)), [tarefas])
  const sugestoes = SUGESTOES.filter((s) => !jaTem.has('s-' + s.slug))
  const lista = verTodas ? sugestoes : sugestoes.slice(0, 8)
  const cheio = tarefas.length >= MAX_TAREFAS

  const add = (t: Tarefa) => ctx.salvarTarefas((itens) => (itens.some((x) => x.id === t.id) ? itens : [...itens, t]))
  const salvar = async () => {
    if (!r) return
    const nome = r.nome.trim()
    if (!nome) { setErr('Dê um nome para a tarefa.'); return }
    setErr('')
    const base = { nome, freq: r.freq, esforco: r.esforco, ...(r.freq === 'vezes' ? { vezes: r.vezes } : {}) }
    if (r.id) await ctx.salvarTarefas((itens) => itens.map((t) => (t.id === r.id ? { ...t, ...base, vezes: r.freq === 'vezes' ? r.vezes : undefined } : t)))
    else await add({ id: 'c-' + uuid().slice(0, 8), fase: ctx.fase, ...base })
    setR(null)
  }
  const remover = async () => { if (r?.id) { await ctx.salvarTarefas((itens) => itens.filter((t) => t.id !== r.id)); setR(null) } }

  return (
    <div className="space-y-6">
      <p className="muted text-[0.98rem] leading-snug">As tarefas que a casa precisa. Toda semana elas vão a leilão. Mudanças valem a partir do próximo leilão.</p>

      <section aria-label="Tarefas cadastradas">
        <Eyebrow>Da casa ({tarefas.length})</Eyebrow>
        {tarefas.length === 0 ? (
          <p className="panel p-5 text-center text-[0.95rem] text-creme-dim" data-testid="tarefas-vazio">Nenhuma tarefa ainda. Toque numa sugestão abaixo ou crie a sua.</p>
        ) : (
          <ul className="space-y-2.5" data-testid="tarefas">
            {tarefas.map((t) => (
              <li key={t.id}>
                <button className="panel flex min-h-[4.25rem] w-full items-center gap-3 p-3.5 text-left" data-testid="tarefa" onClick={() => { setR({ id: t.id, nome: t.nome, freq: t.freq, vezes: t.vezes ?? 3, esforco: t.esforco }); setErr('') }}>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug">{t.nome}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5"><Chip>{rotuloFreq(t)}</Chip><Esforcos e={t.esforco} /></div>
                  </div>
                  <Ic name="chevR" className="h-5 w-5 shrink-0 text-creme-mute" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button className="btn btn-primary mt-3" disabled={cheio} onClick={() => { setR({ ...vazio }); setErr('') }} data-testid="nova-tarefa"><Ic name="plus" className="h-5 w-5" />Nova tarefa</button>
        {cheio && <p className="mt-2 text-center text-sm text-creme-mute">Limite de {MAX_TAREFAS} tarefas.</p>}
      </section>

      {sugestoes.length > 0 && (
        <section aria-label="Sugestões">
          <Eyebrow>Sugestões, em 1 toque</Eyebrow>
          <ul className="space-y-2" data-testid="sugestoes">
            {lista.map((s) => (
              <li key={s.slug} className="flex items-center gap-3 rounded-2xl bg-white/[.04] p-3 pl-4 ring-1 ring-inset ring-white/[.06]" data-testid="sugestao">
                <div className="min-w-0 flex-1">
                  <p className="leading-snug">{s.nome}</p>
                  <p className="text-sm text-creme-mute">{rotuloFreq({ freq: s.freq, vezes: s.vezes })} · {ESFORCOS.find((e) => e.id === s.esforco)!.nome}</p>
                </div>
                <button className="grid h-12 w-12 shrink-0 place-items-center rounded-full ring-1 ring-inset disabled:opacity-40" style={{ background: ACENTO + '22', color: ACENTO, ['--tw-ring-color' as string]: ACENTO + '55' }}
                  disabled={cheio} aria-label={`Adicionar ${s.nome}`} data-testid="sugestao-add"
                  onClick={() => add({ id: 's-' + s.slug, nome: s.nome, freq: s.freq, ...(s.vezes ? { vezes: s.vezes } : {}), esforco: s.esforco, fase: ctx.fase })}><Ic name="plus" /></button>
              </li>
            ))}
          </ul>
          {sugestoes.length > 8 && <button className="mx-auto mt-2 block min-h-[3rem] px-4 text-[0.95rem] text-creme-dim underline-offset-4 hover:underline" onClick={() => setVerTodas((v) => !v)} data-testid="ver-todas">{verTodas ? 'Ver menos' : `Ver todas (${sugestoes.length})`}</button>}
        </section>
      )}

      <Sheet open={!!r} onClose={() => setR(null)} label={r?.id ? 'Editar tarefa' : 'Nova tarefa'}>
        {r && (
          <div data-testid="tarefa-form" className="max-h-[80vh] overflow-y-auto">
            <h3 className="h-serif text-2xl">{r.id ? 'Editar tarefa' : 'Nova tarefa'}</h3>
            <label className="eyebrow mt-4 block" htmlFor="tarefa-nome">Nome</label>
            <input id="tarefa-nome" className="input mt-1.5" maxLength={50} value={r.nome} onChange={(e) => { setErr(''); setR({ ...r, nome: e.target.value }) }} placeholder="Ex.: Lavar o banheiro" data-testid="tarefa-nome" />

            <p className="eyebrow mt-4">Com que frequência</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Frequência">
              {FREQS.map((f) => (
                <button key={f.id} role="radio" aria-checked={r.freq === f.id} className={`btn btn-sm !w-full ${r.freq === f.id ? 'btn-primary' : 'btn-ghost'}`} data-testid={`freq-${f.id}`} onClick={() => setR({ ...r, freq: f.id })}>{f.nome}</button>
              ))}
            </div>
            {r.freq === 'vezes' && (
              <div className="mt-3 flex items-center justify-between rounded-2xl bg-white/[.05] p-2 pl-4" data-testid="vezes">
                <span className="text-[0.95rem]">Vezes por semana</span>
                <div className="flex items-center gap-1">
                  <button className="grid h-12 w-12 place-items-center rounded-full bg-white/[.07] text-xl" aria-label="Menos uma vez" onClick={() => setR({ ...r, vezes: Math.max(VEZES_MIN, r.vezes - 1) })}>{'−'}</button>
                  <span className="h-serif w-8 text-center text-2xl" data-testid="vezes-n">{r.vezes}</span>
                  <button className="grid h-12 w-12 place-items-center rounded-full bg-white/[.07] text-xl" aria-label="Mais uma vez" onClick={() => setR({ ...r, vezes: Math.min(VEZES_MAX, r.vezes + 1) })}>+</button>
                </div>
              </div>
            )}

            <p className="eyebrow mt-4">Esforço</p>
            <div className="mt-1.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Esforço">
              {ESFORCOS.map((e) => (
                <button key={e.id} role="radio" aria-checked={r.esforco === e.id} className={`flex min-h-[3.5rem] flex-col items-center justify-center rounded-2xl px-1 text-center ring-1 ring-inset ${r.esforco === e.id ? 'bg-ambar text-vinho-950 ring-ambar' : 'bg-white/[.06] ring-white/10'}`} data-testid={`esforco-${e.id}`} onClick={() => setR({ ...r, esforco: e.id })}>
                  <span className="font-semibold">{e.nome}</span><span className={`text-[0.65rem] leading-tight ${r.esforco === e.id ? 'text-vinho-900' : 'text-creme-mute'}`}>{e.dica}</span>
                </button>
              ))}
            </div>
            {err && <p role="alert" className="mt-3 text-center text-sm text-coral">{err}</p>}
            <div className="mt-5 space-y-2">
              <button className="btn btn-primary" onClick={salvar} data-testid="tarefa-salvar">{r.id ? 'Salvar' : 'Adicionar tarefa'}</button>
              {r.id && <button className="btn btn-ghost !text-coral" onClick={remover} data-testid="tarefa-remover">Remover tarefa</button>}
              <button className="btn btn-ghost" onClick={() => setR(null)}>Cancelar</button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
