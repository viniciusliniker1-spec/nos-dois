// Telas de uma sessão de Chef + Cozinheiro. Cada celular mostra só o que o papel dele pode ver.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { Ic, Sheet } from '../../platform/components/ui'
import CameraButton from '../../platform/components/CameraButton'
import PhotoImg from '../../platform/components/PhotoImg'
import { usePhotos } from '../../lib/hooks'
import { useClock } from '../../lib/useClock'
import { now as clockNow } from '../../lib/clock'
import { nomeIng } from './catalogo'
import { CARTA_POR_ID } from './cartas'
import { REGRA_POR_ID, textoRegra } from './regras'
import {
  etapaAtual, outro, regraPedeTeclado, regraRestanteMs, reduzir, restanteMs, silencioRestanteMs, somaNotas, resumoNotas, sortearReceita, totalEtapas, TROCAS_MAX, fmtMinSeg,
} from './engine'
import type { Acao, Sessao } from './engine'
import type { Receita } from './tipos'
import { ACENTO, AvisoPerigo, Chip, Cronometro, EmojisRecebidos, fmtMin, NivelChip, Nota, PainelRegra, Progresso, Teclado } from './bits'

type SemBy<T> = T extends unknown ? Omit<T, 'by'> : never
export type Despachar = (a: SemBy<Acao>) => Promise<unknown>

function Cabecalho({ papel, nome }: { papel: 'Chef' | 'Cozinheiro'; nome: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3" data-testid={papel === 'Chef' ? 'cz-tela-chef' : 'cz-tela-cozinheiro'}>
      <div>
        <p className="eyebrow" style={{ color: ACENTO }}>Você é o</p>
        <h1 className="h-serif text-[2rem] leading-none" data-testid="cz-papel">{papel}</h1>
      </div>
      <span className="rounded-full bg-white/[.07] px-3 py-1.5 text-sm text-creme-dim">com {nome}</span>
    </div>
  )
}

function ListaIngredientes({ r, faltando, marcaveis = false }: { r: Receita; faltando: string[]; marcaveis?: boolean }) {
  const [ok, setOk] = useState<Record<string, boolean>>({})
  return (
    <ul className="divide-y divide-white/[.06]" data-testid="cz-ing-lista">
      {r.ingredientes.map((i) => {
        const falta = faltando.includes(i.id)
        return (
          <li key={i.id}>
            <button disabled={!marcaveis} onClick={() => setOk((o) => ({ ...o, [i.id]: !o[i.id] }))} className="flex min-h-[3rem] w-full items-center gap-3 py-2 text-left">
              {marcaveis && <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg ring-1 ring-inset ring-white/25" style={ok[i.id] ? { background: ACENTO, color: '#190c15' } : undefined}>{ok[i.id] && <Ic name="check" className="h-4 w-4" />}</span>}
              <span className={`min-w-0 flex-1 ${ok[i.id] ? 'text-creme-mute line-through' : ''}`}>
                <span className="font-medium">{nomeIng(i.id, i.nome)}</span>
                <span className="text-creme-dim"> · {i.qtd}{i.opcional ? ' (opcional)' : ''}</span>
              </span>
              {falta && <Chip cor="#ee7b6a">comprar</Chip>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Receitinha({ r }: { r: Receita }) {
  return (
    <ol className="space-y-3">
      {r.etapas.map((e, i) => (
        <li key={i} className="flex gap-3">
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-semibold">{i + 1}</span>
          <div className="min-w-0 text-[0.98rem] leading-snug"><p>{e.texto}</p>{e.perigo && <Chip cor="#ee7b6a" className="mt-1">atenção</Chip>}</div>
        </li>
      ))}
    </ol>
  )
}

// =========================================================================================== preparo
function PreparoChef({ s, despachar, trocarReceita }: { s: Sessao; despachar: Despachar; trocarReceita: () => void }) {
  const r = s.receita!
  const [ver, setVer] = useState(false)
  return (
    <>
      <section className="panel p-5">
        <p className="eyebrow">A receita sorteada</p>
        <h2 className="h-serif mt-1.5 text-[2rem] leading-[1.05]" data-testid="cz-receita-nome">{r.nome}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <NivelChip nivel={r.nivel} />
          <Chip cor="#cdbfae">{r.rendimento}</Chip>
          <Chip cor="#cdbfae">{fmtMin(r.minutos)}</Chip>
          {r.autoria && <Chip>{r.autoria}</Chip>}
        </div>
        <p className="mt-3 text-sm text-creme-dim">{r.etapas.length} etapas. O Cozinheiro não vê a receita: ele só vai receber as suas instruções.</p>
      </section>

      {s.faltando.length > 0 && (
        <section className="mt-3 rounded-xl3 bg-coral/12 p-4 ring-1 ring-inset ring-coral/35" data-testid="cz-compras">
          <p className="eyebrow !text-coral">Lista de compras</p>
          <p className="mt-1 text-[0.95rem] text-creme-dim">Faltam estes itens na geladeira. Comprem antes de começar ou sorteiem outra receita.</p>
          <ul className="mt-2 space-y-1">{s.faltando.map((id) => <li key={id} className="text-[1.05rem] font-medium" data-testid="cz-compras-item">{nomeIng(id)}</li>)}</ul>
        </section>
      )}

      <section className="panel mt-3 p-4">
        <p className="eyebrow mb-1">Separe os ingredientes</p>
        <ListaIngredientes r={r} faltando={s.faltando} marcaveis />
      </section>

      <div className="mt-5 space-y-2.5">
        <button className="btn btn-primary !min-h-[3.75rem] !text-[1.1rem]" data-testid="cz-comecar" onClick={() => despachar({ type: 'comecar' })}>Começar a cozinhar</button>
        <button className="btn btn-ghost" data-testid="cz-outra" disabled={s.rerolls >= TROCAS_MAX} onClick={trocarReceita}>Sortear outra receita{s.rerolls > 0 ? ` (${TROCAS_MAX - s.rerolls} restantes)` : ''}</button>
        <button className="mx-auto block min-h-[3rem] px-3 text-sm text-creme-dim underline-offset-4 hover:underline" onClick={() => setVer(true)}>Ver as etapas antes de começar</button>
      </div>
      <Sheet open={ver} onClose={() => setVer(false)} label="Etapas da receita">
        <div className="max-h-[70vh] overflow-y-auto"><h3 className="h-serif mb-3 text-xl">{r.nome}</h3><Receitinha r={r} /></div>
        <button className="btn btn-ghost mt-4" onClick={() => setVer(false)}>Fechar</button>
      </Sheet>
    </>
  )
}

function PreparoCook({ s }: { s: Sessao }) {
  return (
    <>
      <section className="panel p-5" data-testid="cz-cook-espera">
        <p className="eyebrow">Receita secreta</p>
        <p className="h-serif mt-1.5 text-[1.7rem] leading-tight">Você não vai ver a receita. Nem o nome do prato.</p>
        <p className="mt-3 text-[1.02rem] text-creme-dim">O Chef está lendo e separando os ingredientes. Quando ele começar, você verá a regra de cada etapa e o tempo.</p>
      </section>
      <section className="panel mt-3 p-5">
        <p className="eyebrow mb-2">Enquanto isso, prepare-se</p>
        <ul className="space-y-2.5 text-[1.02rem]">
          {['Lave as mãos e prenda o cabelo, se for comprido.', 'Deixe a bancada limpa e seca.', 'Tenha à mão uma tábua, uma faca, uma panela e uma frigideira.', 'Avise o Chef se tiver alguma alergia ou restrição.', 'Sem pressa: o objetivo é rir e comer bem.'].map((t) => (
            <li key={t} className="flex gap-3"><Ic name="check" className="mt-0.5 h-5 w-5 shrink-0" /><span>{t}</span></li>
          ))}
        </ul>
      </section>
      <p className="mt-4 text-center text-[0.95rem] text-creme-mute">Esperando {s.names[s.chef]} começar.</p>
    </>
  )
}

// =========================================================================================== cozinhando
function CartaView({ s, despachar }: { s: Sessao; despachar: Despachar }) {
  const c = CARTA_POR_ID[s.carta!]
  return (
    <section className="rounded-xl3 p-6 text-center ring-1 ring-inset" style={{ background: `linear-gradient(160deg, ${ACENTO}33, ${ACENTO}10)`, ['--tw-ring-color' as string]: ACENTO + '77' }} data-testid="cz-carta">
      <p className="eyebrow" style={{ color: ACENTO }}>Carta de evento</p>
      <h2 className="h-serif mt-3 text-[2.1rem] leading-[1.05]" data-testid="cz-carta-titulo">{c?.titulo}</h2>
      <p className="mt-4 text-[1.12rem] leading-snug" data-testid="cz-carta-texto">{c?.texto}</p>
      {c?.efeito === 'trocar' && <p className="mt-4 rounded-2xl bg-black/25 px-4 py-3 text-[0.95rem] text-creme-dim">Ao tocar em "Vamos lá", os celulares trocam de tela: {s.names[s.cozinheiro]} vira Chef e {s.names[s.chef]} vira Cozinheiro.</p>}
      <button className="btn btn-primary mt-6 !min-h-[3.75rem] !text-[1.1rem]" data-testid="cz-carta-ok" onClick={() => despachar({ type: 'carta_ok' })}>Vamos lá</button>
    </section>
  )
}

function EscolhaView({ s, meId, despachar }: { s: Sessao; meId: string; despachar: Despachar }) {
  const e = s.escolha!
  const eu = e.quem === meId
  if (!eu) return (
    <section className="panel p-6 text-center" data-testid="cz-escolha-espera">
      <p className="eyebrow" style={{ color: ACENTO }}>Carta de evento</p>
      <p className="h-serif mt-2 text-[1.6rem] leading-tight">{s.names[e.quem]} está escolhendo a regra desta etapa.</p>
    </section>
  )
  return (
    <section data-testid="cz-escolha">
      <p className="eyebrow" style={{ color: ACENTO }}>Você escolhe a regra</p>
      <h2 className="h-serif mt-1 mb-3 text-[1.7rem] leading-tight">Qual destas vale para a etapa?</h2>
      <div className="space-y-2.5">
        {e.opcoes.map((o) => (
          <button key={o.id} onClick={() => despachar({ type: 'escolher', regra: o.id })} data-testid={`cz-escolha-${o.id}`} className="panel block w-full p-4 text-left transition active:scale-[.99]">
            <p className="h-serif text-[1.3rem]">{REGRA_POR_ID[o.id].titulo}</p>
            <p className="mt-1 text-[0.98rem] text-creme-dim">{textoRegra(o, s.cozinheiro === meId ? 'cook' : 'chef')}</p>
          </button>
        ))}
      </div>
    </section>
  )
}

function CozinhandoChef({ s, agora, despachar }: { s: Sessao; agora: number; despachar: Despachar }) {
  const e = etapaAtual(s)!
  const r = s.receita!
  const total = totalEtapas(s)
  const ultima = s.etapa >= total - 1
  const [ver, setVer] = useState(false)
  const rest = restanteMs(s, agora)
  const sil = silencioRestanteMs(s, agora)
  return (
    <>
      <div className="mb-3">
        <div className="mb-2 flex items-baseline justify-between"><p className="eyebrow">Etapa <span data-testid="cz-etapa-n">{s.etapa + 1}</span> de {total}</p><p className="text-sm text-creme-mute">{r.nome}</p></div>
        <Progresso atual={s.etapa + 1} total={total} />
      </div>
      <section className="panel p-5">
        <p className="text-[1.3rem] leading-snug" data-testid="cz-etapa-texto">{e.texto}</p>
      </section>
      {e.perigo && <div className="mt-3"><AvisoPerigo perigo={e.perigo} /></div>}
      {sil > 0 && <div className="mt-3 rounded-2xl bg-white/10 px-4 py-3 text-center" data-testid="cz-silencio"><p className="eyebrow">Silêncio total</p><p className="h-serif text-[2rem] tabular-nums">{fmtMinSeg(sil)}</p></div>}
      <div className="mt-3 space-y-3">
        <PainelRegra regra={s.regra} quem="chef" restanteRegra={regraRestanteMs(s, agora, s.regra)} parada={s.regraParada} />
        {s.regra2 && !s.regraParada && <PainelRegra regra={s.regra2} quem="chef" restanteRegra={regraRestanteMs(s, agora, s.regra2)} parada={false} titulo="Segunda regra" />}
        {regraPedeTeclado(s) && <Teclado mensagem={s.emojis} onEmoji={(emoji) => despachar({ type: 'emoji', emoji })} onVoltar={() => despachar({ type: 'emoji_voltar' })} onLimpar={() => despachar({ type: 'emoji_limpar' })} />}
        <Cronometro restante={rest} />
      </div>
      <div className="mt-5 space-y-2.5">
        <button className="btn btn-primary !min-h-[3.75rem] !text-[1.1rem]" data-testid="cz-proxima" onClick={() => despachar({ type: 'avancar' })}>{ultima ? 'Pronto! Hora de provar' : 'Próxima etapa'}</button>
        <div className="grid grid-cols-2 gap-2.5">
          <button className="btn btn-ghost btn-sm !w-full" onClick={() => setVer(true)} data-testid="cz-ver-receita">Receita completa</button>
          <button className="btn btn-ghost btn-sm !w-full" onClick={() => despachar({ type: 'parar_regra' })} disabled={s.regraParada || (!s.regra && !s.regra2)} data-testid="cz-parar-regra">Parar a regra</button>
        </div>
      </div>
      <Sheet open={ver} onClose={() => setVer(false)} label="Receita completa">
        <div className="max-h-[72vh] overflow-y-auto">
          <h3 className="h-serif text-xl">{r.nome}</h3>
          <p className="eyebrow mt-3 mb-1">Ingredientes</p>
          <ListaIngredientes r={r} faltando={s.faltando} />
          <p className="eyebrow mt-4 mb-2">Etapas</p>
          <Receitinha r={r} />
        </div>
        <button className="btn btn-ghost mt-4" onClick={() => setVer(false)}>Fechar</button>
      </Sheet>
    </>
  )
}

function CozinhandoCook({ s, agora, despachar }: { s: Sessao; agora: number; despachar: Despachar }) {
  const e = etapaAtual(s)!
  const total = totalEtapas(s)
  const rest = restanteMs(s, agora)
  const sil = silencioRestanteMs(s, agora)
  const emojiAtivo = regraPedeTeclado(s) || s.emojis.length > 0
  return (
    <>
      <div className="mb-3">
        <div className="mb-2 flex items-baseline justify-between"><p className="eyebrow">Etapa <span data-testid="cz-etapa-n">{s.etapa + 1}</span> de {total}</p><p className="text-sm text-creme-mute">Receita secreta</p></div>
        <Progresso atual={s.etapa + 1} total={total} />
      </div>
      {e.perigo && <div className="mb-3"><AvisoPerigo perigo={e.perigo} forte /></div>}
      {sil > 0 && <div className="mb-3 rounded-2xl bg-white/10 px-4 py-4 text-center" data-testid="cz-silencio"><p className="eyebrow">Silêncio total</p><p className="h-serif text-[2.6rem] tabular-nums">{fmtMinSeg(sil)}</p><p className="text-sm text-creme-dim">Ninguém fala. Olhe para o Chef e descubra.</p></div>}
      <div className="space-y-3">
        <PainelRegra regra={s.regra} quem="cook" restanteRegra={regraRestanteMs(s, agora, s.regra)} parada={s.regraParada} />
        {s.regra2 && !s.regraParada && <PainelRegra regra={s.regra2} quem="cook" restanteRegra={regraRestanteMs(s, agora, s.regra2)} parada={false} titulo="Segunda regra" />}
        {emojiAtivo && <EmojisRecebidos emojis={s.emojis} grande />}
        <Cronometro restante={rest} />
      </div>
      <div className="mt-4 space-y-2.5">
        <p className="rounded-2xl bg-white/[.05] px-4 py-3 text-center text-[0.95rem] text-creme-dim">Pergunte ao Chef o que fazer. Você não vê a receita.</p>
        <button className="btn btn-ghost btn-sm !w-full" onClick={() => despachar({ type: 'parar_regra' })} disabled={s.regraParada || (!s.regra && !s.regra2)} data-testid="cz-parar-regra">Parar a regra desta etapa</button>
      </div>
    </>
  )
}

// =========================================================================================== final
function FotoView({ s, despachar }: { s: Sessao; despachar: Despachar }) {
  const { adapter } = useApp()
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const fotos = usePhotos('cozinha', s.id)
  const doSeu = (fotos ?? []).filter((f) => s.fotos.includes(f.id))
  const guardar = async () => {
    if (!blob) return
    setBusy(true); setErr('')
    try {
      const p = await adapter.uploadPhoto('cozinha', s.id, blob, { secret: false })
      await despachar({ type: 'foto', id: p.id })
      setBlob(null)
    } catch { setErr('Não consegui guardar a foto. Tente de novo.') } finally { setBusy(false) }
  }
  return (
    <>
      <section className="panel p-5 text-center" data-testid="cz-revelacao">
        <p className="eyebrow" style={{ color: ACENTO }}>O prato era</p>
        <h2 className="h-serif mt-2 text-[2rem] leading-[1.05]" data-testid="cz-revelacao-nome">{s.receita!.nome}</h2>
        <p className="mt-2 text-[0.95rem] text-creme-dim">{s.receita!.rendimento}. {s.names[s.chef]} e {s.names[s.cozinheiro]}, hora do prato pronto.</p>
      </section>
      <section className="mt-3 space-y-3">
        <p className="eyebrow">Foto do prato (vai para o Álbum)</p>
        {doSeu.length > 0 && <div className="grid grid-cols-2 gap-2" data-testid="cz-fotos">{doSeu.map((f) => <PhotoImg key={f.id} photo={f} className="aspect-square rounded-2xl" />)}</div>}
        <CameraButton onChange={setBlob} label="Tirar foto do prato" gallery />
        {blob && <button className="btn btn-primary" onClick={guardar} disabled={busy} data-testid="cz-foto-guardar">{busy ? 'Guardando…' : 'Guardar esta foto'}</button>}
        {err && <p role="alert" className="text-center text-sm text-coral">{err}</p>}
      </section>
      <div className="mt-5 space-y-2.5">
        <button className="btn btn-primary !min-h-[3.75rem]" data-testid="cz-foto-seguir" disabled={!!blob || busy} onClick={() => despachar({ type: 'fotos_ok' })}>{s.fotos.length ? 'Seguir para as notas' : 'Seguir sem foto'}</button>
      </div>
      <p className="mt-3 text-center text-sm text-creme-mute">Qualquer um dos dois pode tirar a foto. Provem antes de comer tudo.</p>
    </>
  )
}

function NotasView({ s, meId, despachar }: { s: Sessao; meId: string; despachar: Despachar }) {
  const [n, setN] = useState({ sabor: 0, aparencia: 0, risadas: 0 })
  const enviadas = !!s.notas[meId]
  const outroId = outro(s, meId)
  return (
    <>
      <section className="panel p-5">
        <p className="eyebrow" style={{ color: ACENTO }}>Notas do prato</p>
        <h2 className="h-serif mt-1 text-[1.6rem] leading-tight">{s.receita!.nome}</h2>
        <p className="mt-1 text-sm text-creme-dim">Cada um dá 3 notas de 1 a 5. Os Carinhos são a soma das 6 notas, para os dois.</p>
      </section>
      {enviadas ? (
        <section className="panel mt-3 p-5 text-center" data-testid="cz-notas-enviadas">
          <p className="h-serif text-[1.4rem]">Notas enviadas.</p>
          <p className="mt-1 text-creme-dim">Esperando {s.names[outroId]} dar as notas.</p>
        </section>
      ) : (
        <section className="panel mt-3 space-y-5 p-5">
          <Nota rotulo="Sabor" id="sabor" valor={n.sabor} onChange={(v) => setN((x) => ({ ...x, sabor: v }))} />
          <Nota rotulo="Aparência" id="aparencia" valor={n.aparencia} onChange={(v) => setN((x) => ({ ...x, aparencia: v }))} />
          <Nota rotulo="Quanto rimos" id="risadas" valor={n.risadas} onChange={(v) => setN((x) => ({ ...x, risadas: v }))} ajuda="Das confusões, das regras e dos erros." />
          <button className="btn btn-primary !min-h-[3.5rem]" data-testid="cz-notas-enviar" disabled={!n.sabor || !n.aparencia || !n.risadas} onClick={() => despachar({ type: 'nota', notas: n })}>Enviar minhas notas</button>
        </section>
      )}
      <p className="mt-3 text-center text-sm text-creme-mute" data-testid="cz-notas-status">{s.notas[outroId] ? `${s.names[outroId]} já deu as notas.` : `${s.names[outroId]} ainda não deu as notas.`}</p>
    </>
  )
}

function FimView({ s, despachar }: { s: Sessao; despachar: Despachar }) {
  const nav = useNavigate()
  const fotos = usePhotos('cozinha', s.id)
  const doSeu = (fotos ?? []).filter((f) => s.fotos.includes(f.id))
  const t = resumoNotas(s.notas)
  const total = somaNotas(s.notas)
  return (
    <>
      <section className="rounded-xl3 p-6 text-center ring-1 ring-inset" style={{ background: `linear-gradient(160deg, ${ACENTO}33, ${ACENTO}10)`, ['--tw-ring-color' as string]: ACENTO + '77' }} data-testid="cz-fim">
        <p className="eyebrow" style={{ color: ACENTO }}>Prato servido</p>
        <h2 className="h-serif mt-2 text-[1.9rem] leading-[1.05]">{s.receita!.nome}</h2>
        <p className="h-serif mt-4 text-[3.6rem] leading-none" data-testid="cz-carinhos">+{total}</p>
        <p className="eyebrow mt-1">Carinhos para cada um</p>
      </section>
      {doSeu.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2">{doSeu.map((f) => <PhotoImg key={f.id} photo={f} className="aspect-square rounded-2xl" />)}</div>}
      <section className="panel mt-3 p-4">
        <ul className="space-y-1.5 text-[1.02rem]">
          <li className="flex justify-between"><span>Sabor</span><span className="font-semibold">{t.sabor} de 10</span></li>
          <li className="flex justify-between"><span>Aparência</span><span className="font-semibold">{t.aparencia} de 10</span></li>
          <li className="flex justify-between"><span>Quanto rimos</span><span className="font-semibold">{t.risadas} de 10</span></li>
        </ul>
        <p className="mt-3 text-sm text-creme-mute">{s.trocas > 0 ? `Trocaram de papel ${s.trocas} ${s.trocas === 1 ? 'vez' : 'vezes'}. ` : ''}Guardado no Placar e, com foto, no Álbum.</p>
      </section>
      <div className="mt-5 space-y-2.5">
        {fotos && doSeu.length > 0 && <button className="btn btn-ghost" onClick={() => nav('/album')}>Ver no Álbum</button>}
        <button className="btn btn-primary" data-testid="cz-encerrar" onClick={() => despachar({ type: 'encerrar' })}>Voltar à cozinha</button>
      </div>
    </>
  )
}

// =========================================================================================== raiz
export default function SessaoView({ s, meId, dispatch, update, receitas }: { s: Sessao; meId: string; dispatch: (a: Acao) => Promise<unknown>; update: (fn: (prev: Sessao | null) => Sessao | null) => Promise<unknown>; receitas: Receita[] }) {
  const { adapter, reload, settings } = useApp()
  const [confirmar, setConfirmar] = useState(false)
  const { now: agora } = useClock(1000)
  const souChef = s.chef === meId
  const papel = souChef ? 'Chef' : 'Cozinheiro'
  const despachar: Despachar = (a) => dispatch({ ...a, by: meId } as Acao)

  // grava o resultado (Carinhos, Placar, Álbum) uma única vez; ids determinísticos protegem de repetição
  const salvou = useRef(false)
  const fim = s.fase === 'fim'
  useEffect(() => {
    if (!fim || !s.receita || s.carinhos == null) return
    const persistir = async () => {
      if (salvou.current) return
      salvou.current = true
      try {
        const nome = s.receita!.nome
        await adapter.saveMatch({ id: `cozinha:${s.id}`, game: 'cozinha', winner_member_id: null, data: { receita: nome, nivel: s.receita!.nivel, carinhos: s.carinhos, trocas: s.trocas, notas: s.notas, chef: s.chef, cozinheiro: s.cozinheiro } })
        for (const p of s.players) await adapter.addTx({ id: `cozinha:${s.id}:${p}`, member_id: p, amount: s.carinhos!, reason: `Cozinha às Cegas: ${nome}`, game: 'cozinha' })
        if (s.fotos.length) await adapter.addAlbumItem({ id: `cozinha:${s.id}`, kind: 'foto', title: nome, payload: { game: 'cozinha', caption: `Feito por ${s.names[s.players[0]]} e ${s.names[s.players[1]]}${s.trocas > 0 ? ', trocando de papel no meio do caminho' : ''}. Nota final: ${s.carinhos} de 30.`, photo_ids: s.fotos } })
        await reload()
      } catch { salvou.current = false }
    }
    const t = setTimeout(() => { void persistir() }, souChef ? 0 : 6000)
    return () => clearTimeout(t)
  }, [fim, s.id, s.carinhos, souChef, adapter, reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const trocarReceita = () => {
    update((prev) => {
      if (!prev || prev.fase !== 'preparo' || !prev.receita) return prev
      const c = sortearReceita(receitas, settings.fridge, Math.random, { nivel: prev.filtro, recentes: [...prev.recentes, prev.receita.id] })
      return c ? reduzir(prev, { type: 'trocar_receita', by: prev.chef, receita: c.receita, faltando: c.faltando }, clockNow()) : prev
    })
  }

  const nomeOutro = s.names[outro(s, meId)] ?? 'o outro'
  return (
    <main className="page page-nonav" data-testid="cz-sessao" data-fase={s.fase} data-papel={papel}>
      <Cabecalho papel={papel} nome={nomeOutro} />
      {s.fase === 'preparo' && (souChef ? <PreparoChef s={s} despachar={despachar} trocarReceita={trocarReceita} /> : <PreparoCook s={s} />)}
      {s.fase === 'cozinhando' && (
        s.carta ? <CartaView s={s} despachar={despachar} />
        : s.escolha ? <EscolhaView s={s} meId={meId} despachar={despachar} />
        : souChef ? <CozinhandoChef s={s} agora={agora} despachar={despachar} /> : <CozinhandoCook s={s} agora={agora} despachar={despachar} />
      )}
      {s.fase === 'foto' && <FotoView s={s} despachar={despachar} />}
      {s.fase === 'notas' && <NotasView s={s} meId={meId} despachar={despachar} />}
      {s.fase === 'fim' && <FimView s={s} despachar={despachar} />}
      {s.fase !== 'fim' && (
        <button className="mx-auto mt-6 block min-h-[3rem] px-3 text-sm text-creme-mute underline-offset-4 hover:underline" data-testid="cz-abandonar" onClick={() => setConfirmar(true)}>Encerrar sem terminar</button>
      )}
      <Sheet open={confirmar} onClose={() => setConfirmar(false)} label="Encerrar a receita">
        <h3 className="h-serif text-xl">Encerrar sem terminar?</h3>
        <p className="muted mt-2">Esta receita some para os dois e ninguém ganha Carinhos.</p>
        <div className="mt-5 space-y-2.5">
          <button className="btn btn-coral" data-testid="cz-abandonar-sim" onClick={() => { setConfirmar(false); void despachar({ type: 'encerrar' }) }}>Encerrar</button>
          <button className="btn btn-ghost" onClick={() => setConfirmar(false)}>Continuar cozinhando</button>
        </div>
      </Sheet>
    </main>
  )
}
