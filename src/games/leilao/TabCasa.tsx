// "O que a casa descobriu": depois de 3 leilões, o que cada um mais odeia e onde vocês se completam.
import { useMemo } from 'react'
import { ACENTO } from './content'
import { SEMANAS_PARA_DESCOBRIR, descobertas } from './engine'
import { Eyebrow, num, useNomes } from './shared'
import type { LeilaoCtx } from './useLeilao'

export default function TabCasa({ ctx }: { ctx: LeilaoCtx }) {
  const { apelido, cor } = useNomes()
  const ids = ctx.ids
  const d = useMemo(() => descobertas(ctx.leiloes ?? [], ids), [ctx.leiloes, ids])
  if (!ctx.prontoCasal) return null
  if (!d.pronto) {
    return (
      <section className="panel p-6 text-center" data-testid="casa-vazio">
        <div className="mx-auto flex w-fit gap-2" aria-hidden>
          {Array.from({ length: SEMANAS_PARA_DESCOBRIR }, (_, i) => <span key={i} className="h-3.5 w-3.5 rounded-full ring-1 ring-inset ring-white/20" style={{ background: i < d.semanas ? ACENTO : 'transparent' }} />)}
        </div>
        <h2 className="h-serif mt-4 text-2xl">Ainda aprendendo sobre vocês</h2>
        <p className="muted mt-2 leading-snug">Depois de {SEMANAS_PARA_DESCOBRIR} leilões fechados, o app mostra o que cada um mais odeia fazer e onde vocês se completam. {d.semanas === 0 ? 'Nenhum leilão fechou ainda.' : `Já fecharam ${d.semanas}. Faltam ${d.faltam}.`}</p>
      </section>
    )
  }
  return (
    <div className="space-y-6" data-testid="casa-descobertas">
      <p className="muted text-[0.98rem] leading-snug">Pelos lances de {d.semanas} semanas. Quem pede mais para fazer uma tarefa é quem menos gosta dela.</p>
      {ids.map((id) => (
        <section key={id} className="panel p-5">
          <Eyebrow><span style={{ color: cor(id) }}>{apelido(id)}</span> mais evita</Eyebrow>
          {d.odeia[id].length === 0 ? <p className="text-creme-dim">Nada que incomode muito.</p> : (
            <ol className="space-y-2.5">
              {d.odeia[id].map((a, i) => (
                <li key={a.tarefaId} className="flex items-baseline gap-3" data-testid="odeia">
                  <span className="h-serif w-5 text-xl text-creme-mute">{i + 1}</span>
                  <span className="flex-1 leading-snug">{a.nome}</span>
                  <span className="tabular-nums text-sm text-creme-dim">média {num(a.media[id])}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
      {d.complementares.length > 0 && (
        <section className="panel p-5" data-testid="complementares">
          <Eyebrow>Onde vocês se completam</Eyebrow>
          <ul className="space-y-3">
            {d.complementares.map((c) => (
              <li key={c.tarefaId} className="leading-snug"><span className="font-medium">{c.nome}</span><br /><span className="text-[0.95rem] text-creme-dim">{apelido(c.quemFaz)} pede {num(c.media[c.quemFaz])}, {apelido(c.quemEvita)} pede {num(c.media[c.quemEvita])}. Combina deixar com {apelido(c.quemFaz)}.</span></li>
            ))}
          </ul>
        </section>
      )}
      {d.ninguemQuer.length > 0 && (
        <section className="panel p-5" data-testid="ninguem-quer">
          <Eyebrow>Ninguém quer</Eyebrow>
          <ul className="space-y-2">{d.ninguemQuer.map((c) => <li key={c.tarefaId} className="leading-snug">{c.nome}<span className="text-sm text-creme-mute"> · os dois pedem bastante. Vale um mutirão ou um vale de presente.</span></li>)}</ul>
        </section>
      )}
    </div>
  )
}
