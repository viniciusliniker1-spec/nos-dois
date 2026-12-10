import { useState } from 'react'
import { GameIcon } from '../icons'
import { fmtRemaining } from '../../lib/clock'
import SecretBadge from '../../platform/components/SecretBadge'
import { Ic } from '../../platform/components/ui'
import { ACENTO, REGRAS } from './content'
import { rotuloSemana, useNomes, Eyebrow, diaHora } from './shared'
import LancesForm from './Lances'
import SemanaCard, { ResumoSemanaPassada } from './SemanaCard'
import { fimDaSemana, naJanela } from './engine'
import type { LeilaoCtx } from './useLeilao'

export default function TabSemana({ ctx, irParaTarefas }: { ctx: LeilaoCtx; irParaTarefas: () => void }) {
  const { alvo, alvoLeilao, corrente, tarefas, leiloes, lances, partner, me, now, tz } = ctx
  const { apelido } = useNomes()
  const [editando, setEditando] = useState(false)
  const [abrindo, setAbrindo] = useState(false)
  const [regras, setRegras] = useState(false)

  if (ctx.carregando || !me || !partner) return <p className="muted py-10 text-center" data-testid="leilao-carregando">Carregando…</p>
  const pn = apelido(partner.id)
  const primeira = (leiloes ?? []).length === 0
  const janela = naJanela(alvo, now)

  // semana passada: a última já encerrada
  const passadas = (leiloes ?? []).filter((l) => l.status === 'fechado' && l.resultado.length > 0 && now > fimDaSemana(l.inicio, tz))
  const passada = passadas.length ? passadas[passadas.length - 1] : null
  const cancelada = (leiloes ?? []).filter((l) => l.status === 'cancelado' && now <= fimDaSemana(l.inicio, tz)).slice(-1)[0]

  const euEnvieiLances = lances.sent.includes(me.id)

  const abrir = async () => { setAbrindo(true); try { await ctx.abrirAgora() } finally { setAbrindo(false) } }

  return (
    <div className="space-y-5">
      {tarefas.length === 0 && !alvoLeilao && !corrente && (
        <section className="panel p-6 text-center" data-testid="sem-tarefas">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl" style={{ background: ACENTO + '22', color: ACENTO }}><GameIcon id="leilao" className="h-8 w-8" /></span>
          <h2 className="h-serif mt-4 text-2xl">Comece pelas tarefas da casa</h2>
          <p className="muted mt-2 leading-snug">Cadastre o que precisa ser feito. Toda semana elas vão a leilão: cada um diz quanto quer receber para fazer.</p>
          <button className="btn btn-primary mt-5" onClick={irParaTarefas} data-testid="cadastrar-tarefas">Cadastrar tarefas</button>
        </section>
      )}

      {/* leilão em aberto (semana alvo) */}
      {alvoLeilao?.status === 'aberto' && (
        <section className="panel p-5" data-testid="leilao-aberto" aria-label="Leilão aberto">
          <p className="eyebrow" style={{ color: ACENTO }}>Leilão aberto</p>
          <h2 className="h-serif mt-1 text-[1.6rem] leading-tight">Semana de {rotuloSemana(alvo.inicio, tz)}</h2>
          <p className="muted mt-2 text-[0.95rem] leading-snug">
            Fecha quando os dois derem lance em tudo, ou na {diaHora(alvoLeilao.fechaEm, tz)} (faltam {fmtRemaining(Math.max(0, alvoLeilao.fechaEm - now))}).
          </p>
          <div className="mt-3"><SecretBadge sent={lances.sent} revealed={lances.revealed} verb={['deu os lances', 'deram os lances']} /></div>
          {(!euEnvieiLances || editando) ? (
            <div className="mt-5">
              <LancesForm tarefas={alvoLeilao.tarefas} inicio={alvoLeilao.inicio} tz={tz} inicial={euEnvieiLances ? lances.mine : null} outro={pn}
                onEnviar={async (v) => { await ctx.enviarLances(v); setEditando(false) }} onCancelar={editando ? () => setEditando(false) : undefined} />
            </div>
          ) : (
            <div className="mt-4 rounded-2xl bg-white/[.04] p-4 ring-1 ring-inset ring-white/[.06]" data-testid="lances-enviados">
              <p className="flex items-center gap-2 font-medium"><Ic name="check" className="h-5 w-5 text-ambar" />Seus lances estão guardados em segredo.</p>
              <p className="muted mt-1 text-[0.95rem]">O resultado sai quando {pn} der os lances. Você pode mudar os seus até lá.</p>
              <button className="btn btn-ghost btn-sm mt-3" onClick={() => setEditando(true)} data-testid="editar-lances">Editar meus lances</button>
            </div>
          )}
        </section>
      )}

      {cancelada && (
        <section className="panel p-5" data-testid="leilao-cancelado">
          <p className="eyebrow">Semana de {rotuloSemana(cancelada.inicio, tz)}</p>
          <h2 className="h-serif mt-1 text-xl">Sem leilão desta vez</h2>
          <p className="muted mt-1 text-[0.95rem] leading-snug">
            {(cancelada.semLances ?? []).map((id) => (id === me.id ? 'Você' : apelido(id))).join(' e ')} não {(cancelada.semLances ?? []).length > 1 ? 'deram' : 'deu'} lances a tempo. Nada foi cobrado, e a próxima semana tem leilão normal.
          </p>
        </section>
      )}

      {/* sem leilão ainda */}
      {!alvoLeilao && tarefas.length > 0 && (
        <section className="panel p-5" data-testid="leilao-fechado-aguardando">
          <p className="eyebrow" style={{ color: ACENTO }}>Próximo leilão</p>
          {janela ? (
            <><h2 className="h-serif mt-1 text-xl">Abrindo…</h2><p className="muted mt-1">Preparando as tarefas da semana.</p></>
          ) : (
            <>
              <h2 className="h-serif mt-1 text-[1.6rem] leading-tight">Abre {diaHora(alvo.abreEm, tz)}</h2>
              <p className="muted mt-2 text-[0.95rem] leading-snug">Em {fmtRemaining(Math.max(0, alvo.abreEm - now))}, valendo para a semana de {rotuloSemana(alvo.inicio, tz)}.</p>
              {primeira && (
                <>
                  <p className="muted mt-3 text-[0.95rem] leading-snug">Primeira vez? Não precisa esperar: abra agora e deem os lances. As tarefas valem a partir de segunda.</p>
                  <button className="btn btn-primary mt-4" disabled={abrindo} onClick={abrir} data-testid="abrir-primeiro">{abrindo ? 'Abrindo…' : 'Abrir o primeiro leilão agora'}</button>
                </>
              )}
            </>
          )}
        </section>
      )}

      {corrente && <SemanaCard l={corrente} ctx={ctx} titulo="Semana em andamento" />}
      {alvoLeilao?.status === 'fechado' && alvoLeilao.semana !== corrente?.semana && alvoLeilao.resultado.length > 0 && (
        <SemanaCard l={alvoLeilao} ctx={ctx} titulo="Resultado do leilão" />
      )}
      {passada && passada.semana !== corrente?.semana && passada.semana !== alvoLeilao?.semana && <ResumoSemanaPassada l={passada} ctx={ctx} />}

      <section className="panel p-4">
        <button className="flex min-h-[3rem] w-full items-center justify-between text-left text-[0.95rem] font-medium" onClick={() => setRegras((r) => !r)} aria-expanded={regras} data-testid="regras-botao">
          Como funciona o leilão<Ic name="chevR" className={`h-5 w-5 text-creme-mute transition-transform ${regras ? 'rotate-90' : ''}`} />
        </button>
        {regras && (
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-[0.95rem] leading-snug text-creme-dim marker:text-creme-mute" data-testid="regras">
            {REGRAS.map((r) => <li key={r}>{r}</li>)}
          </ol>
        )}
      </section>
      <Eyebrow className="sr-only">fim</Eyebrow>
    </div>
  )
}
