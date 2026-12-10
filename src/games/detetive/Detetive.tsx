import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { Ic, Sheet, TopBar } from '../../platform/components/ui'
import { GameIcon } from '../icons'
import { useGameState, usePhotos, useSecrets } from '../../lib/hooks'
import { useClock } from '../../lib/useClock'
import { now as clockNow } from '../../lib/clock'
import type { SegredoCulpado } from './acoes'
import { ACCENT, GAME, HORA_ARMAR_TXT, HORA_PALPITE_TXT } from './config'
import { aceitar, discordar, fase, julgar, mesDe, prazosDoDia, rejulgar, revelado, temporada } from './engine'
import type { DiaState } from './engine'
import { useDetetive } from './hooks'
import type { Atualizar } from './hooks'
import { Aviso, Contagem } from './bits'
import Armar from './Armar'
import Cacada from './Cacada'
import Comparador from './Comparador'
import { Julgamento, ResultadoCard, Revelacao } from './Revelacao'
import { BannerFimDeMes, ListaDias, PlacarMes } from './Temporada'
import { altura, cor } from './content'

function CartaoPapel({ culpado, now, tz, aberto }: { culpado: boolean; now: number; tz: string; aberto: boolean }) {
  return (
    <section className="panel flex items-center gap-4 p-5" data-testid="papel-hoje" data-papel={culpado ? 'culpado' : 'detetive'}>
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl" style={{ background: ACCENT + '26', color: ACCENT }}><GameIcon id="detetive" className="h-8 w-8" /></span>
      <div className="min-w-0">
        <p className="eyebrow">{new Date(now).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz })}</p>
        <h2 className="h-serif mt-0.5 text-[1.55rem] leading-tight">Hoje você é o {culpado ? 'Culpado' : 'Detetive'}</h2>
        {aberto && <p className="mt-1 text-[0.9rem] leading-snug text-creme-dim">{culpado ? `Mude um detalhe da casa até as ${HORA_ARMAR_TXT}.` : `Ache o que mudou até as ${HORA_PALPITE_TXT}.`}</p>}
      </div>
    </section>
  )
}

/** O Culpado, depois de armar, vê o próprio mistério e espera. */
function MisterioArmado({ dia, now, tz, fotos }: { dia: DiaState; now: number; tz: string; fotos: ReturnType<typeof usePhotos> }) {
  const { partner } = useApp()
  const s = useSecrets<SegredoCulpado>(GAME, dia.dia, { tryReveal: false })
  const mine = s.mine
  const pn = partner?.nickname ?? 'o outro'
  return (
    <div className="space-y-4" data-testid="misterio-armado">
      <section className="panel p-5">
        <p className="eyebrow" style={{ color: ACCENT }}>Mistério armado</p>
        <h3 className="h-serif mt-1.5 text-[1.5rem] leading-tight">Agora é com {pn}</h3>
        <p className="muted mt-2 text-[0.95rem] leading-snug">Nada para fazer além de agir naturalmente. {pn} tem até as {HORA_PALPITE_TXT} e pode pedir pistas.</p>
        <div className="mt-3 space-y-1.5">
          <Contagem ate={prazosDoDia(dia.dia, tz).palpiteAte} now={now} antes="Revelação em" depois="Hora de revelar" />
          <p className="text-[0.9rem] text-creme-dim" data-testid="pistas-pedidas">{dia.pistas === 0 ? `${pn} ainda não pediu pistas.` : `${pn} já pediu ${dia.pistas} ${dia.pistas === 1 ? 'pista' : 'pistas'}.`}</p>
        </div>
      </section>
      {mine && (
        <section className="panel p-5" aria-label="Seu segredo">
          <p className="eyebrow">Seu segredo (só você vê)</p>
          <p className="mt-1.5 text-[1.05rem] leading-snug" data-testid="meu-segredo">{mine.descricao}</p>
          <p className="mt-1 text-[0.88rem] text-creme-dim">{mine.comodo} · {altura(mine.altura)?.nome ?? mine.altura} · {cor(mine.cor)?.nome ?? mine.cor}</p>
        </section>
      )}
      {dia.armado && <Comparador antes={fotos?.find((p) => p.id === dia.armado!.antesId)} depois={fotos?.find((p) => p.id === dia.armado!.depoisId)} />}
    </div>
  )
}

/** Um dia inteiro (hoje ou um dia passado), na fase em que estiver. */
export function DiaView({ dia, atualizar, ehHoje }: { dia: DiaState; atualizar: Atualizar; ehHoje: boolean }) {
  const { me, partner } = useApp()
  const { now, tz } = useClock()
  const segredos = useSecrets(GAME, dia.dia)
  const fotos = usePhotos(GAME, dia.dia)
  const souCulpado = me?.id === dia.culpado
  const f = fase(dia, now, tz)
  const rev = revelado(dia, now, tz)
  const pn = partner?.nickname ?? 'o outro'
  useEffect(() => { if (rev && !segredos.revealed) void segredos.reveal() }, [rev, segredos.revealed, now]) // eslint-disable-line react-hooks/exhaustive-deps

  const revelacao = <Revelacao dia={dia} segredos={segredos} fotos={fotos} />
  const acao = (fn: (d: DiaState) => DiaState) => atualizar((prev) => (prev ? fn(prev) : prev))

  return (
    <div className="space-y-4" data-testid="dia" data-fase={f}>
      {ehHoje && me && <CartaoPapel culpado={souCulpado} now={now} tz={tz} aberto={f === 'arme' || f === 'caca'} />}
      {!ehHoje && <p className="eyebrow">Mistério de {dia.dia.split('-').reverse().join('/')}</p>}

      {f === 'arme' && (souCulpado
        ? <Armar dia={dia} atualizar={atualizar} now={now} tz={tz} />
        : (
          <section className="panel p-6 text-center" data-testid="espera-arme">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl" style={{ background: ACCENT + '1f', color: ACCENT }}><Ic name="moon" className="h-7 w-7" /></span>
            <h3 className="h-serif mt-3 text-[1.5rem] leading-tight">{pn} está preparando algo</h3>
            <p className="muted mt-2 text-[0.95rem] leading-snug">Quando o mistério estiver armado, ele aparece aqui. Aproveite o dia: depois você vai precisar de olhos atentos.</p>
            <div className="mt-3 flex justify-center"><Contagem ate={prazosDoDia(dia.dia, tz).armarAte} now={now} antes={`O prazo de ${pn} é às ${HORA_ARMAR_TXT}. Faltam`} /></div>
          </section>
        ))}

      {f === 'caca' && (souCulpado ? <MisterioArmado dia={dia} now={now} tz={tz} fotos={fotos} /> : <Cacada dia={dia} atualizar={atualizar} now={now} tz={tz} />)}

      {f === 'julgar' && (
        <>
          {revelacao}
          {souCulpado
            ? <Julgamento titulo="O palpite acertou?" texto={`Compare as fotos com o palpite de ${pn}. Pode ser o cômodo e a ideia, sem exigir o detalhe exato.`} onConfirmar={async (a) => { await acao((d) => julgar(d, a, clockNow(), tz)) }} />
            : <Aviso tom="destaque" testid="espera-julgamento">Palpite enviado. {pn} está olhando as fotos para dizer se você acertou.</Aviso>}
        </>
      )}

      {f === 'contestar' && (
        <>
          {revelacao}
          {souCulpado
            ? <Aviso tom="destaque" testid="espera-contestacao">Você disse que não acertou. {pn} pode aceitar ou discordar; se discordar, você decide de novo.</Aviso>
            : (
              <section className="panel p-5" data-testid="contestar">
                <p className="eyebrow" style={{ color: ACCENT }}>Veredito</p>
                <h3 className="h-serif mt-1.5 text-[1.5rem] leading-tight">{pn} disse que você não acertou</h3>
                <p className="muted mt-2 text-[0.95rem] leading-snug">Se achar que seu palpite estava certo, toque em Discordo e vocês conversam. {pn} decide de novo, uma única vez.</p>
                <div className="mt-4 grid gap-2">
                  <button className="btn btn-ghost" onClick={() => void acao((d) => aceitar(d, clockNow(), tz))} data-testid="concordo">Concordo</button>
                  <button className="btn btn-primary" onClick={() => void acao((d) => discordar(d, clockNow(), tz))} data-testid="discordo">Discordo</button>
                </div>
              </section>
            )}
        </>
      )}

      {f === 'revisar' && (
        <>
          {revelacao}
          {souCulpado
            ? <Julgamento ultima titulo={`${pn} discordou. E agora?`} texto="Conversem, olhem as fotos de novo e decida. Esta é a última palavra." onConfirmar={async (a) => { await acao((d) => rejulgar(d, a, clockNow(), tz)) }} />
            : <Aviso tom="destaque" testid="espera-revisao">Você discordou. {pn} vai decidir de novo, e essa decisão vale.</Aviso>}
        </>
      )}

      {(f === 'fim' || f === 'folga') && (
        <>
          <ResultadoCard dia={dia} now={now} tz={tz} />
          {f === 'fim' && revelacao}
        </>
      )}
    </div>
  )
}

/** Um dia antigo, aberto pela lista. */
function DiaPassado({ chave, onVoltar }: { chave: string; onVoltar: () => void }) {
  const { state, update } = useGameState<DiaState>(GAME, chave)
  return (
    <div>
      <button className="mb-3 flex min-h-[3rem] items-center gap-1 text-[0.95rem] text-creme-dim" onClick={onVoltar} data-testid="voltar-dias"><Ic name="back" className="h-5 w-5" />Voltar aos dias</button>
      {state ? <DiaView dia={state} atualizar={(fn) => update(fn)} ehHoje={false} /> : <p className="muted">Carregando…</p>}
    </div>
  )
}

const REGRAS: [string, string][] = [
  ['Um é o Culpado, o outro o Detetive', 'Todo dia os papéis se trocam, sozinhos.'],
  [`Culpado, até as ${HORA_ARMAR_TXT}`, 'Tira a foto de antes, muda um detalhe pequeno da casa, tira a foto de depois e guarda em segredo o cômodo, a altura e a cor.'],
  [`Detetive, até as ${HORA_PALPITE_TXT}`, 'Procura o que mudou. Pode pedir pistas (cômodo, depois altura, depois cor) e envia um único palpite.'],
  ['Revelação', `Quando o palpite é enviado ou às ${HORA_PALPITE_TXT}, o que vier primeiro. As fotos aparecem lado a lado.`],
  ['Julgamento', 'O Culpado diz se acertou. O Detetive pode discordar uma vez, e o Culpado decide de novo.'],
  ['Pontos', 'Achou sem pista: 3. Com 1 pista: 2. Com 2 ou 3 pistas: 1. Não achou ou não palpitou: o Culpado leva 2. Pontos viram Carinhos.'],
  ['Dia de folga', `Se o Culpado não armar até as ${HORA_ARMAR_TXT}, ninguém pontua.`],
  ['Temporada', 'O placar zera todo mês. Quem perder o mês planeja o próximo encontro.'],
]

export default function Detetive() {
  const nav = useNavigate()
  const d = useDetetive()
  const [aba, setAba] = useState<'hoje' | 'temporada' | 'dias'>('hoje')
  const [aberto, setAberto] = useState<string | null>(null)
  const [regras, setRegras] = useState(false)
  const abas: { id: typeof aba; nome: string }[] = [{ id: 'hoje', nome: 'Hoje' }, { id: 'temporada', nome: 'Temporada' }, { id: 'dias', nome: 'Dias' }]

  const placar = d.papeis && d.pronto ? temporada(d.docs, mesDe(d.now, d.tz), d.membros.map((m) => m.id), d.now, d.tz) : null

  return (
    <main className="page page-nonav" data-testid="detetive">
      <TopBar title="Detetive da Casa" back={() => nav('/')} right={<button className="btn btn-ghost btn-sm !min-h-[3rem]" onClick={() => setRegras(true)} data-testid="regras-abrir">Regras</button>} />

      {d.carregando ? null : !d.pronto || !d.dia ? (
        <div className="panel px-6 py-10 text-center"><p className="h-serif text-xl">Esperando o casal completo.</p><p className="muted mt-2 text-sm">O Detetive da Casa precisa dos dois por perto.</p></div>
      ) : (
        <>
          <div role="tablist" aria-label="Seções" className="mb-5 grid grid-cols-3 gap-1 rounded-full bg-white/[.06] p-1 ring-1 ring-inset ring-white/10">
            {abas.map((a) => (
              <button key={a.id} role="tab" aria-selected={aba === a.id} data-testid={`aba-${a.id}`} onClick={() => { setAba(a.id); setAberto(null) }}
                className={`min-h-[2.9rem] rounded-full text-[0.92rem] font-semibold transition ${aba === a.id ? 'text-vinho-950' : 'text-creme-dim'}`} style={aba === a.id ? { background: ACCENT } : undefined}>{a.nome}</button>
            ))}
          </div>

          {aba === 'hoje' && (
            <div className="space-y-4">
              {d.pendencias.map((p) => (
                <button key={p.dia} className="panel flex w-full items-center gap-3 px-4 py-3 text-left" style={{ boxShadow: `inset 0 0 0 1px ${ACCENT}77` }} onClick={() => { setAba('dias'); setAberto(p.dia) }} data-testid="pendencia">
                  <span className="min-w-0 flex-1 text-[0.95rem] leading-snug">{p.texto}</span><Ic name="chevR" className="h-5 w-5 shrink-0 text-creme-mute" />
                </button>
              ))}
              {placar && <BannerFimDeMes placar={placar} />}
              <DiaView dia={d.dia} atualizar={d.atualizar} ehHoje />
            </div>
          )}

          {aba === 'temporada' && placar && (
            <div className="space-y-4" data-testid="aba-temporada-conteudo">
              <BannerFimDeMes placar={placar} />
              <PlacarMes placar={placar} membros={d.membros} />
              {!placar.ultimoDia && <Aviso>No último dia de cada mês, quem estiver perdendo planeja o próximo encontro.</Aviso>}
            </div>
          )}

          {aba === 'dias' && (aberto
            ? <DiaPassado chave={aberto} onVoltar={() => setAberto(null)} />
            : <ListaDias docs={d.docs} now={d.now} tz={d.tz} onAbrir={(k) => { if (k === d.hoje) setAba('hoje'); else setAberto(k) }} />)}
        </>
      )}

      <Sheet open={regras} onClose={() => setRegras(false)} label="Regras do Detetive da Casa">
        <h2 className="h-serif text-2xl">Como funciona</h2>
        <ul className="mt-3 max-h-[60vh] space-y-3 overflow-y-auto pr-1" data-testid="regras">
          {REGRAS.map(([t, x]) => <li key={t}><p className="text-[0.98rem] font-semibold">{t}</p><p className="text-[0.9rem] leading-snug text-creme-dim">{x}</p></li>)}
        </ul>
        <button className="btn btn-ghost mt-4" onClick={() => setRegras(false)}>Entendi</button>
      </Sheet>
    </main>
  )
}
