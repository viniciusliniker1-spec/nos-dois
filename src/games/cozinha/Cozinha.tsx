import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../platform/store'
import { Ic, Sheet, TopBar } from '../../platform/components/ui'
import { GameIcon } from '../icons'
import { useGameState } from '../../lib/hooks'
import { now as clockNow } from '../../lib/clock'
import { uuid } from '../../sync'
import { BASICO_CASA, CATEGORIAS, INGREDIENTES, nomeIng } from './catalogo'
import { candidatas, novaSessao, reduzir, sortearChef, sortearReceita } from './engine'
import type { Acao, Sessao } from './engine'
import { novoMaster, reduzirMaster, sortearMaster } from './master'
import type { AcaoMaster, Master } from './master'
import { RECEITAS } from './receitas'
import type { Receita } from './tipos'
import { NIVEL_NOME } from './tipos'
import { etapasSemMarca, idLivre, montarReceita, sugerirPerigo, validarRascunho, VAZIA } from './vovo'
import type { RascunhoReceita, Vovo } from './vovo'
import { PERIGO_NOME } from './tipos'
import type { Nivel, Perigo } from './tipos'
import SessaoView from './SessaoView'
import MasterView from './MasterView'
import { ACENTO, fmtMin, norm } from './bits'

type Vista = 'menu' | 'geladeira' | 'sorteio' | 'vovo' | 'vovo-form' | 'master'
type Filtro = Nivel | 'qualquer' | 'familia'

function Carregando() { return <main className="page page-nonav"><p className="muted mt-10 text-center">Abrindo a cozinha…</p></main> }

// ================================================================================ geladeira
function Geladeira({ voltar }: { voltar: () => void }) {
  const { settings, saveSettings } = useApp()
  const [busca, setBusca] = useState('')
  const tem = useMemo(() => new Set(settings.fridge), [settings.fridge])
  const q = norm(busca.trim())
  const alternar = (id: string) => { const n = new Set(tem); if (n.has(id)) n.delete(id); else n.add(id); void saveSettings({ fridge: INGREDIENTES.map((i) => i.id).filter((x) => n.has(x)) }) }
  const marcar = (ids: string[]) => void saveSettings({ fridge: INGREDIENTES.map((i) => i.id).filter((x) => tem.has(x) || ids.includes(x)) })
  const possiveis = candidatas(RECEITAS, settings.fridge).length
  return (
    <main className="page page-nonav" data-testid="cz-geladeira">
      <TopBar title="Geladeira" back={voltar} />
      <div className="sticky top-0 z-10 -mx-5 mb-3 border-b border-white/[.06] bg-vinho-900/95 px-5 py-3 backdrop-blur">
        <p className="text-[1rem]"><span className="h-serif text-2xl" data-testid="cz-geladeira-contagem">{settings.fridge.length}</span> <span className="text-creme-dim">de {INGREDIENTES.length} itens em casa</span></p>
        <p className="text-sm" style={{ color: ACENTO }} data-testid="cz-geladeira-receitas">{possiveis === 0 ? 'Marque mais itens para liberar receitas.' : `${possiveis} receitas possíveis (faltando até 2 itens).`}</p>
        <input className="input mt-2 !min-h-[3rem]" placeholder="Buscar ingrediente" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar ingrediente" />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2">
        <button className="btn btn-ghost btn-sm !w-full" data-testid="cz-geladeira-basico" onClick={() => marcar(BASICO_CASA)}>Marcar o básico</button>
        <button className="btn btn-ghost btn-sm !w-full" data-testid="cz-geladeira-limpar" onClick={() => void saveSettings({ fridge: [] })}>Limpar tudo</button>
      </div>
      {CATEGORIAS.map((c) => {
        const itens = INGREDIENTES.filter((i) => i.cat === c.id && (!q || norm(i.nome).includes(q)))
        if (!itens.length) return null
        const n = INGREDIENTES.filter((i) => i.cat === c.id && tem.has(i.id)).length
        return (
          <section key={c.id} className="mb-5" aria-label={c.nome}>
            <div className="mb-2 flex items-baseline justify-between"><h2 className="eyebrow">{c.nome}</h2><span className="text-xs text-creme-mute">{n} de {INGREDIENTES.filter((i) => i.cat === c.id).length}</span></div>
            <div className="flex flex-wrap gap-2">
              {itens.map((i) => {
                const on = tem.has(i.id)
                return (
                  <button key={i.id} data-testid={`cz-ing-${i.id}`} aria-pressed={on} onClick={() => alternar(i.id)}
                    className={`min-h-[2.9rem] rounded-full px-4 text-[0.95rem] font-medium transition active:scale-95 ${on ? 'text-vinho-950' : 'bg-white/[.07] text-creme-dim ring-1 ring-inset ring-white/10'}`}
                    style={on ? { background: ACENTO } : undefined}>{on && <Ic name="check" className="-ml-1 mr-1 inline h-4 w-4" />}{i.nome}</button>
                )
              })}
            </div>
          </section>
        )
      })}
      <button className="btn btn-primary mt-4" data-testid="cz-geladeira-voltar" onClick={voltar}>Pronto</button>
    </main>
  )
}

// ================================================================================ receita da vovó
function VovoLista({ vovo, voltar, nova, editar, remover }: { vovo: Receita[]; voltar: () => void; nova: () => void; editar: (r: Receita) => void; remover: (id: string) => void }) {
  return (
    <main className="page page-nonav" data-testid="cz-vovo">
      <TopBar title="Receita da Vovó" back={voltar} />
      <p className="muted mb-4 text-[1.02rem]">Cadastrem as receitas da família: elas entram no sorteio junto com as do app, com os mesmos avisos de segurança.</p>
      {vovo.length === 0 ? (
        <div className="panel p-5 text-center"><p className="h-serif text-xl">Nenhuma receita ainda.</p><p className="muted mt-1 text-[0.95rem]">Que tal começar pela que mais lembra a casa de alguém?</p></div>
      ) : (
        <ul className="space-y-2.5" data-testid="cz-vovo-lista">
          {vovo.map((r) => (
            <li key={r.id} className="panel p-4">
              <p className="h-serif text-[1.25rem] leading-tight" data-testid="cz-vovo-item">{r.nome}</p>
              <p className="mt-1 text-sm text-creme-dim">{r.autoria ? `${r.autoria} · ` : ''}{r.etapas.length} etapas · {fmtMin(r.minutos)}</p>
              <div className="mt-3 grid grid-cols-2 gap-2"><button className="btn btn-ghost btn-sm !w-full" onClick={() => editar(r)}>Editar</button><button className="btn btn-ghost btn-sm !w-full" onClick={() => remover(r.id)}>Remover</button></div>
            </li>
          ))}
        </ul>
      )}
      <button className="btn btn-primary mt-5" data-testid="cz-vovo-nova" onClick={nova}>Cadastrar uma receita</button>
    </main>
  )
}

const PERIGOS: Perigo[] = ['faca', 'fogo', 'oleo', 'forno', 'vapor']

function VovoForm({ inicial, onSalvar, onCancelar }: { inicial: RascunhoReceita; onSalvar: (r: RascunhoReceita) => void; onCancelar: () => void }) {
  const [r, setR] = useState<RascunhoReceita>(inicial)
  const [manual, setManual] = useState<boolean[]>(() => inicial.etapas.map((e) => !!e.perigo))
  const [busca, setBusca] = useState('')
  const [erros, setErros] = useState<string[]>([])
  const q = norm(busca.trim())
  const achados = q ? INGREDIENTES.filter((i) => norm(i.nome).includes(q) && !r.ingredientes.some((x) => x.id === i.id)).slice(0, 6) : []
  const add = (id: string, nome?: string) => { setR((x) => ({ ...x, ingredientes: [...x.ingredientes, { id, qtd: '', ...(nome ? { nome } : {}) }] })); setBusca('') }
  const setEtapa = (i: number, patch: Partial<RascunhoReceita['etapas'][number]>) => setR((x) => ({ ...x, etapas: x.etapas.map((e, k) => (k === i ? { ...e, ...patch } : e)) }))
  const semMarca = etapasSemMarca(r)
  return (
    <main className="page page-nonav" data-testid="cz-vovo-form">
      <TopBar title="Nova receita" back={onCancelar} />
      <div className="space-y-4">
        <label className="block"><span className="eyebrow">Nome da receita</span><input className="input mt-1" data-testid="vf-nome" value={r.nome} maxLength={60} onChange={(e) => setR({ ...r, nome: e.target.value })} placeholder="Ex.: Bolo de laranja da Vovó Lourdes" /></label>
        <label className="block"><span className="eyebrow">De quem é (opcional)</span><input className="input mt-1" data-testid="vf-autoria" value={r.autoria} maxLength={40} onChange={(e) => setR({ ...r, autoria: e.target.value })} placeholder="Ex.: Vovó Lourdes" /></label>
        <div>
          <span className="eyebrow">Nível</span>
          <div className="mt-1 grid grid-cols-3 gap-2">{(['facil', 'medio', 'ousado'] as Nivel[]).map((n) => <button key={n} onClick={() => setR({ ...r, nivel: n })} aria-pressed={r.nivel === n} className={`min-h-[3rem] rounded-2xl font-semibold ${r.nivel === n ? 'text-vinho-950' : 'bg-white/[.07] text-creme-dim'}`} style={r.nivel === n ? { background: ACENTO } : undefined}>{NIVEL_NOME[n]}</button>)}</div>
        </div>
        <label className="block"><span className="eyebrow">Rendimento</span><input className="input mt-1" value={r.rendimento} maxLength={40} onChange={(e) => setR({ ...r, rendimento: e.target.value })} placeholder="Ex.: 8 fatias" /></label>

        <section aria-label="Ingredientes">
          <span className="eyebrow">Ingredientes</span>
          <ul className="mt-2 space-y-2">
            {r.ingredientes.map((i, k) => (
              <li key={k} className="panel flex items-center gap-2 p-2.5">
                <div className="min-w-0 flex-1"><p className="truncate text-[0.98rem] font-medium">{nomeIng(i.id, i.nome)}</p>
                  <input className="input mt-1 !min-h-[2.75rem] !text-[0.95rem]" aria-label={`Quantidade de ${nomeIng(i.id, i.nome)}`} placeholder="Quantidade (ex.: 2 xícaras)" value={i.qtd} onChange={(e) => setR((x) => ({ ...x, ingredientes: x.ingredientes.map((y, z) => (z === k ? { ...y, qtd: e.target.value } : y)) }))} /></div>
                <button aria-label="Remover ingrediente" className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-creme-mute hover:bg-white/10" onClick={() => setR((x) => ({ ...x, ingredientes: x.ingredientes.filter((_, z) => z !== k) }))}><Ic name="close" className="h-5 w-5" /></button>
              </li>
            ))}
          </ul>
          <input className="input mt-2" data-testid="vf-ing-busca" placeholder="Buscar ingrediente para somar" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar ingrediente" />
          {(achados.length > 0 || q) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {achados.map((i) => <button key={i.id} data-testid={`vf-add-${i.id}`} className="min-h-[2.75rem] rounded-full bg-white/[.08] px-4 text-[0.95rem]" onClick={() => add(i.id)}>+ {i.nome}</button>)}
              {q && !INGREDIENTES.some((i) => norm(i.nome) === q) && <button className="min-h-[2.75rem] rounded-full px-4 text-[0.95rem] ring-1 ring-inset ring-white/25" onClick={() => add(idLivre(busca), busca.trim())}>+ Outro: {busca.trim()}</button>}
            </div>
          )}
        </section>

        <section aria-label="Etapas">
          <span className="eyebrow">Etapas (de 3 a 12)</span>
          <ol className="mt-2 space-y-3">
            {r.etapas.map((e, i) => (
              <li key={i} className="panel p-3">
                <div className="flex items-center justify-between"><span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-sm font-semibold">{i + 1}</span>
                  {r.etapas.length > 1 && <button aria-label={`Remover etapa ${i + 1}`} className="grid h-11 w-11 place-items-center rounded-full text-creme-mute hover:bg-white/10" onClick={() => { setR((x) => ({ ...x, etapas: x.etapas.filter((_, z) => z !== i) })); setManual((m) => m.filter((_, z) => z !== i)) }}><Ic name="close" className="h-5 w-5" /></button>}</div>
                <textarea className="input mt-1 !min-h-[5.5rem] py-3" data-testid={`vf-etapa-${i}`} value={e.texto} placeholder="Descreva o que fazer, de forma clara" onChange={(ev) => { const texto = ev.target.value; setEtapa(i, { texto, ...(manual[i] ? {} : { perigo: sugerirPerigo(texto) }) }) }} />
                <label className="mt-2 flex items-center gap-3 text-sm text-creme-dim">Tempo (min)
                  <input type="number" inputMode="numeric" min={1} max={600} className="input !min-h-[2.75rem] !w-24" value={e.min} onChange={(ev) => setEtapa(i, { min: Number(ev.target.value) })} aria-label={`Minutos da etapa ${i + 1}`} /></label>
                <p className="eyebrow mt-3">Perigo nesta etapa?</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button className={`min-h-[2.6rem] rounded-full px-3.5 text-[0.88rem] font-medium ${!e.perigo ? 'bg-white/20' : 'bg-white/[.06] text-creme-dim'}`} onClick={() => { setManual((m) => { const n = [...m]; n[i] = true; return n }); setEtapa(i, { perigo: undefined }) }}>Nenhum</button>
                  {PERIGOS.map((p) => <button key={p} data-testid={`vf-perigo-${i}-${p}`} aria-pressed={e.perigo === p} className={`min-h-[2.6rem] rounded-full px-3.5 text-[0.88rem] font-medium ${e.perigo === p ? 'text-vinho-950' : 'bg-white/[.06] text-creme-dim'}`} style={e.perigo === p ? { background: '#ee7b6a' } : undefined} onClick={() => { setManual((m) => { const n = [...m]; n[i] = true; return n }); setEtapa(i, { perigo: p }) }}>{PERIGO_NOME[p]}</button>)}
                </div>
                {semMarca.includes(i) && <p className="mt-2 text-sm text-ambar-soft">Esta etapa parece ter perigo. Se for mesmo, marque acima: o jogo só usa regras leves nelas.</p>}
              </li>
            ))}
          </ol>
          {r.etapas.length < 12 && <button className="btn btn-ghost mt-3" data-testid="vf-mais-etapa" onClick={() => { setR((x) => ({ ...x, etapas: [...x.etapas, { texto: '', min: 5 }] })); setManual((m) => [...m, false]) }}>Mais uma etapa</button>}
        </section>
        {erros.length > 0 && <ul role="alert" className="rounded-2xl bg-coral/15 px-4 py-3 text-[0.95rem] text-coral ring-1 ring-inset ring-coral/30">{erros.map((x) => <li key={x}>{x}</li>)}</ul>}
        <button className="btn btn-primary !min-h-[3.5rem]" data-testid="vf-salvar" onClick={() => { const e = validarRascunho(r); setErros(e); if (!e.length) onSalvar(r) }}>Guardar a receita</button>
      </div>
    </main>
  )
}

// ================================================================================ sorteio
function Sorteio({ voltar, temFamilia, onSortear, erro, possiveis }: { voltar: () => void; temFamilia: boolean; onSortear: (nivel: Filtro, chef: 'sorteio' | 'eu' | 'par') => void; erro: string; possiveis: Record<Filtro, number> }) {
  const { partner } = useApp()
  const [nivel, setNivel] = useState<Filtro>('qualquer')
  const [chef, setChef] = useState<'sorteio' | 'eu' | 'par'>('sorteio')
  const niveis: [Filtro, string][] = [['qualquer', 'Qualquer'], ['facil', 'Fácil'], ['medio', 'Médio'], ['ousado', 'Ousado'], ...(temFamilia ? [['familia', 'Da família'] as [Filtro, string]] : [])]
  const n = possiveis[nivel]
  return (
    <main className="page page-nonav" data-testid="cz-sorteio">
      <TopBar title="Sortear receita" back={voltar} />
      <section>
        <p className="eyebrow mb-2">Nível</p>
        <div className="flex flex-wrap gap-2">{niveis.map(([k, l]) => <button key={k} data-testid={`cz-nivel-${k}`} aria-pressed={nivel === k} onClick={() => setNivel(k)} className={`min-h-[3rem] rounded-full px-5 font-semibold ${nivel === k ? 'text-vinho-950' : 'bg-white/[.07] text-creme-dim ring-1 ring-inset ring-white/10'}`} style={nivel === k ? { background: ACENTO } : undefined}>{l}</button>)}</div>
        <p className="mt-2 text-sm text-creme-dim" data-testid="cz-sorteio-quantas">{n} {n === 1 ? 'receita possível' : 'receitas possíveis'} com a sua geladeira.</p>
      </section>
      <section className="mt-6">
        <p className="eyebrow mb-2">Quem é o Chef?</p>
        <div className="grid grid-cols-3 gap-2">{([['sorteio', 'Sorteio'], ['eu', 'Eu'], ['par', partner?.nickname ?? 'O outro']] as const).map(([k, l]) => <button key={k} data-testid={`cz-chef-${k}`} aria-pressed={chef === k} onClick={() => setChef(k)} className={`min-h-[3.25rem] truncate rounded-2xl px-2 font-semibold ${chef === k ? 'text-vinho-950' : 'bg-white/[.07] text-creme-dim ring-1 ring-inset ring-white/10'}`} style={chef === k ? { background: ACENTO } : undefined}>{l}</button>)}</div>
        <p className="mt-2 text-sm text-creme-dim">O Chef lê a receita e não toca em nada. O Cozinheiro executa e não vê a receita.</p>
      </section>
      <section className="panel mt-6 p-4 text-[0.95rem] text-creme-dim">
        <p className="eyebrow mb-1">Antes de começar</p>
        <p>Lavem as mãos, deixem a bancada limpa e cozinhem sem pressa. Quem for o Cozinheiro: não espie o celular do Chef!</p>
      </section>
      {erro && <p role="alert" data-testid="cz-sorteio-erro" className="mt-4 rounded-2xl bg-coral/15 px-4 py-3 text-[0.95rem] text-coral ring-1 ring-inset ring-coral/30">{erro}</p>}
      <button className="btn btn-primary mt-5 !min-h-[3.75rem] !text-[1.1rem]" data-testid="cz-sortear-ok" onClick={() => onSortear(nivel, chef)}>Sortear a receita</button>
    </main>
  )
}

// ================================================================================ página
export default function Cozinha() {
  const nav = useNavigate()
  const { me, partner, snap, settings } = useApp()
  const ses = useGameState<Sessao>('cozinha', 'ativa')
  const mas = useGameState<Master>('cozinha', 'master')
  const vv = useGameState<Vovo>('cozinha', 'vovo')
  const [vista, setVista] = useState<Vista>('menu')
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState<{ id: string | null; r: RascunhoReceita } | null>(null)
  const [como, setComo] = useState(false)

  const familia = vv.state?.receitas ?? []
  const todas = useMemo(() => [...RECEITAS, ...familia], [familia])
  const geladeira = settings.fridge
  const recentes = useMemo(() => [...(ses.state?.recentes ?? []), ...(mas.state?.recentes ?? [])], [ses.state?.recentes, mas.state?.recentes])
  const updateS = ses.update
  const updateM = mas.update
  const dispatchS = useCallback((a: Acao) => updateS((prev) => (prev ? reduzir(prev, a, clockNow(), Math.random) : prev)), [updateS])
  const dispatchM = useCallback((a: AcaoMaster) => updateM((prev) => (prev ? reduzirMaster(prev, a, clockNow()) : prev)), [updateM])

  if (ses.state === undefined || mas.state === undefined || vv.state === undefined) return <Carregando />
  if (!me || !partner || snap.members.length < 2) return (
    <main className="page page-nonav"><TopBar back={() => nav('/')} /><p className="muted">A Cozinha às Cegas é para dois. Chame a outra pessoa com o código do casal.</p></main>
  )
  if (ses.state && ses.state.fase !== 'ocioso') return <SessaoView s={ses.state} meId={me.id} dispatch={dispatchS} update={updateS} receitas={todas} />
  if (mas.state && mas.state.fase !== 'ocioso' && mas.state.lados[me.id]) return <MasterView m={mas.state} meId={me.id} dispatch={dispatchM} />

  const players = snap.members.map((m) => m.id) as [string, string]
  const names = Object.fromEntries(snap.members.map((m) => [m.id, m.nickname]))
  const possiveis = Object.fromEntries((['qualquer', 'facil', 'medio', 'ousado', 'familia'] as Filtro[]).map((f) => [f, candidatas(todas, geladeira, { nivel: f }).length])) as Record<Filtro, number>

  const sortear = (nivel: Filtro, quem: 'sorteio' | 'eu' | 'par') => {
    if (geladeira.length < 5) { setErro('Sua geladeira está quase vazia. Marquem o que vocês têm em casa antes de sortear.'); return }
    const c = sortearReceita(todas, geladeira, Math.random, { nivel, recentes })
    if (!c) { setErro(geladeira.length < 5 ? 'Sua geladeira está quase vazia. Marque o que vocês têm em casa.' : 'Nenhuma receita desse nível cabe na sua geladeira. Marquem mais itens ou escolham outro nível.'); return }
    setErro(''); setVista('menu')
    const chef = quem === 'eu' ? me.id : quem === 'par' ? partner.id : sortearChef(players, Math.random)
    void updateS((prev) => novaSessao({ id: 'cz-' + uuid().slice(0, 8), players, names, chef, receita: c.receita, faltando: c.faltando, recentes: prev?.recentes ?? [], filtro: nivel, now: clockNow() }))
  }
  const criarMaster = () => {
    const x = geladeira.length < 5 ? null : sortearMaster(todas, geladeira, Math.random, recentes)
    if (!x) { setErro('Para o MasterChef, a geladeira precisa dar para pelo menos 2 receitas fáceis. Marquem mais itens.'); return }
    setErro(''); setVista('menu')
    void updateM((prev) => novoMaster({ id: 'mc-' + uuid().slice(0, 8), players, names, receitas: x.receitas, desafios: x.desafios, geladeira, recentes: prev?.recentes ?? [] }))
  }

  if (vista === 'geladeira') return <Geladeira voltar={() => setVista('menu')} />
  if (vista === 'sorteio') return <Sorteio voltar={() => { setErro(''); setVista('menu') }} temFamilia={familia.length > 0} onSortear={sortear} erro={erro} possiveis={possiveis} />
  if (vista === 'vovo-form' && editando) return (
    <VovoForm inicial={editando.r} onCancelar={() => { setEditando(null); setVista('vovo') }}
      onSalvar={(r) => { void vv.update((prev) => { const lista = prev?.receitas ?? []; const id = editando.id ?? 'vovo-' + uuid().slice(0, 8); const nova = montarReceita(r, id); return { receitas: editando.id ? lista.map((x) => (x.id === id ? nova : x)) : [...lista, nova] } }); setEditando(null); setVista('vovo') }} />
  )
  if (vista === 'vovo') return (
    <VovoLista vovo={familia} voltar={() => setVista('menu')} nova={() => { setEditando({ id: null, r: VAZIA }); setVista('vovo-form') }}
      editar={(r) => { setEditando({ id: r.id, r: { nome: r.nome, autoria: r.autoria ?? '', nivel: r.nivel, rendimento: r.rendimento, ingredientes: r.ingredientes, etapas: r.etapas } }); setVista('vovo-form') }}
      remover={(id) => void vv.update((prev) => ({ receitas: (prev?.receitas ?? []).filter((x) => x.id !== id) }))} />
  )
  if (vista === 'master') return (
    <main className="page page-nonav" data-testid="cz-master-setup">
      <TopBar title="MasterChef de Casal" back={() => { setErro(''); setVista('menu') }} />
      <p className="text-[1.05rem] leading-snug text-creme-dim">Cada um sorteia uma receita fácil e um desafio para a noite toda. Cozinham ao mesmo tempo, cada um no seu prato, e depois dão notas ao prato do outro.</p>
      <section className="panel mt-4 space-y-2 p-4 text-[0.98rem]">
        <p className="eyebrow">Como pontua</p>
        <p>Cada um dá 3 notas de 1 a 5 ao prato do outro.</p>
        <p>Quem recebeu a maior soma leva +10 Carinhos. Os dois ganham +5 por cozinhar.</p>
      </section>
      {erro && <p role="alert" className="mt-4 rounded-2xl bg-coral/15 px-4 py-3 text-[0.95rem] text-coral ring-1 ring-inset ring-coral/30">{erro}</p>}
      <button className="btn btn-primary mt-5 !min-h-[3.75rem]" data-testid="cz-master-ok" onClick={criarMaster}>Sortear receitas e desafios</button>
    </main>
  )

  return (
    <main className="page page-nonav" data-testid="cz-menu">
      <TopBar back={() => nav('/')} />
      <header className="mb-5 flex items-start gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl" style={{ background: ACENTO + '26', color: ACENTO }}><GameIcon id="cozinha" className="h-9 w-9" /></span>
        <div><p className="eyebrow" style={{ color: ACENTO }}>Jogo cooperativo</p><h1 className="h-serif text-[2.1rem] leading-[1.05]">Cozinha às Cegas</h1></div>
      </header>
      <p className="text-[1.05rem] leading-snug text-creme-dim">Um tem a receita. O outro tem as mãos. E só podem se falar do jeito que o sorteio mandar.</p>

      <button onClick={() => setVista('geladeira')} data-testid="cz-geladeira-abrir" className="panel mt-5 flex w-full items-center gap-4 p-4 text-left transition active:scale-[.99]">
        <span className="min-w-0 flex-1">
          <span className="eyebrow block">Sua geladeira</span>
          <span className="h-serif mt-0.5 block text-[1.3rem] leading-tight" data-testid="cz-menu-geladeira">{geladeira.length === 0 ? 'Marque o que tem em casa' : `${geladeira.length} itens em casa`}</span>
          <span className="mt-0.5 block text-sm text-creme-dim">{geladeira.length === 0 ? 'O sorteio só escolhe receitas que cabem nela.' : `${possiveis.qualquer} ${possiveis.qualquer === 1 ? 'receita possível' : 'receitas possíveis'}`}</span>
        </span>
        <Ic name="chevR" className="h-5 w-5 shrink-0 text-creme-mute" />
      </button>

      <div className="mt-4 space-y-2.5">
        <button className="btn btn-primary !min-h-[3.75rem] !text-[1.1rem]" data-testid="cz-sortear" onClick={() => { setErro(''); setVista('sorteio') }}>Sortear uma receita</button>
        <button className="btn btn-ghost" data-testid="cz-master" onClick={() => { setErro(''); setVista('master') }}>MasterChef de Casal</button>
        <button className="btn btn-ghost" data-testid="cz-vovo" onClick={() => setVista('vovo')}>Receita da Vovó{familia.length ? ` (${familia.length})` : ''}</button>
      </div>
      <button className="mx-auto mt-4 block min-h-[3rem] px-3 text-sm text-creme-dim underline-offset-4 hover:underline" data-testid="cz-como" onClick={() => setComo(true)}>Como funciona</button>

      <Sheet open={como} onClose={() => setComo(false)} label="Como funciona">
        <div className="max-h-[75vh] overflow-y-auto pr-1 text-[0.98rem] leading-snug">
          <h3 className="h-serif text-xl">Como funciona</h3>
          <ul className="mt-3 space-y-3 text-creme-dim">
            <li><b className="text-creme">Chef</b> vê a receita, mas não toca em nada. <b className="text-creme">Cozinheiro</b> cozinha e não vê a receita.</li>
            <li>A cada etapa sai uma <b className="text-creme">regra de comunicação</b>: só sim ou não, só emojis, sem nomes de ingredientes, mímica, rimas...</li>
            <li>Entre uma etapa e outra pode aparecer uma <b className="text-creme">carta de evento</b>, como "troquem de papel".</li>
            <li>Etapas com faca, fogo, óleo quente ou forno só recebem regras leves, e o jogo lembra da segurança. Em qualquer momento, "Parar a regra" deixa os dois falarem normalmente.</li>
            <li>No fim: foto do prato e 3 notas de cada um. Os Carinhos são a soma das 6 notas, para os dois.</li>
            <li>Ninguém cozinha de olhos vendados.</li>
          </ul>
        </div>
        <button className="btn btn-ghost mt-4" onClick={() => setComo(false)}>Entendi</button>
      </Sheet>
    </main>
  )
}
