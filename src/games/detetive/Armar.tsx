import { useState } from 'react'
import { useApp } from '../../platform/store'
import { Ic } from '../../platform/components/ui'
import CameraButton from '../../platform/components/CameraButton'
import { armarMisterio } from './acoes'
import { ALTURAS, CORES, REGRAS_SUTILEZA, sortearIdeia } from './content'
import type { Altura } from './content'
import type { DiaState } from './engine'
import type { Atualizar } from './hooks'
import { Aviso, Chip, Contagem, Passo } from './bits'
import { ACCENT, HORA_ARMAR_TXT } from './config'
import { prazosDoDia } from './engine'

/** Tela do Culpado antes das 20h: foto de antes, a mudança, foto de depois e o segredo. */
export default function Armar({ dia, atualizar, now, tz }: { dia: DiaState; atualizar: Atualizar; now: number; tz: string }) {
  const { adapter, settings, partner } = useApp()
  const [antes, setAntes] = useState<Blob | null>(null)
  const [depois, setDepois] = useState<Blob | null>(null)
  const [comodo, setComodo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [altura, setAltura] = useState<Altura | ''>('')
  const [cor, setCor] = useState('')
  const [ideia, setIdeia] = useState('')
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const pn = partner?.nickname ?? 'o outro'
  const completo = !!antes && !!depois && !!comodo && descricao.trim().length >= 3 && !!altura && !!cor

  const enviar = async () => {
    if (!completo || busy) return
    setBusy(true); setErro('')
    try {
      await armarMisterio(adapter, dia, { comodo, descricao, altura: altura as Altura, cor, antes: antes!, depois: depois! }, tz, atualizar)
    } catch {
      setErro('Não consegui guardar o mistério. Confira a internet e tente de novo.')
    } finally { setBusy(false) }
  }

  return (
    <div className="space-y-4" data-testid="armar">
      <Contagem ate={prazosDoDia(dia.dia, tz).armarAte} now={now} antes={`Você tem até as ${HORA_ARMAR_TXT}. Faltam`} />

      <section className="panel p-5" aria-label="Regras de sutileza" data-testid="regras-sutileza">
        <h3 className="flex items-center gap-2 text-[1.02rem] font-semibold"><Ic name="eye" className="h-5 w-5" />Regras de sutileza</h3>
        <ul className="mt-2.5 space-y-1.5 text-[0.92rem] leading-snug text-creme-dim">
          {REGRAS_SUTILEZA.map((r) => <li key={r} className="flex gap-2.5"><span className="mt-[0.5rem] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: ACCENT }} aria-hidden />{r}</li>)}
        </ul>
      </section>

      <Passo n={1} titulo="Foto de antes" feito={!!antes}>
        <p className="mb-3 text-[0.92rem] text-creme-dim">Fotografe o cantinho como está agora. {pn} só vê depois da revelação.</p>
        <div data-testid="foto-antes-campo"><CameraButton onChange={setAntes} label="Tirar a foto de antes" retakeLabel="Tirar de novo" /></div>
      </Passo>

      <Passo n={2} titulo="Faça a mudança">
        <p className="text-[0.92rem] leading-snug text-creme-dim">Mude um detalhe, bem pequeno, sem abrir gavetas. Sem ideia? Peça uma sugestão logo abaixo.</p>
        <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => setIdeia(sortearIdeia(Math.random, ideia))} data-testid="ideia-pedir">
          {ideia ? 'Outra ideia' : 'Preciso de uma ideia'}
        </button>
        {ideia && (
          <div className="rise mt-3 rounded-2xl p-4" style={{ background: ACCENT + '1f', boxShadow: `inset 0 0 0 1px ${ACCENT}55` }} data-testid="ideia">
            <p className="text-[1rem] leading-snug">{ideia}</p>
            <button type="button" className="mt-2 min-h-[3rem] text-[0.92rem] font-semibold underline underline-offset-4" style={{ color: ACCENT }} onClick={() => setDescricao(ideia.replace(/\.$/, ''))} data-testid="ideia-usar">Usar como descrição</button>
          </div>
        )}
      </Passo>

      <Passo n={3} titulo="Foto de depois" feito={!!depois}>
        <p className="mb-3 text-[0.92rem] text-creme-dim">Mesmo ângulo, mesma luz, com a mudança feita.</p>
        <div data-testid="foto-depois-campo"><CameraButton onChange={setDepois} label="Tirar a foto de depois" retakeLabel="Tirar de novo" /></div>
      </Passo>

      <Passo n={4} titulo="Conte o segredo" feito={completo}>
        <div className="space-y-5">
          <fieldset>
            <legend className="eyebrow mb-2">Em que cômodo</legend>
            <div role="radiogroup" aria-label="Cômodo" className="flex flex-wrap gap-2" data-testid="comodos">
              {settings.rooms.map((r) => <Chip key={r} ativo={comodo === r} onClick={() => setComodo(r)} testid="comodo" className={comodo === r ? '' : 'bg-white/[.06] ring-white/10'}>{r}</Chip>)}
            </div>
          </fieldset>
          <label className="block">
            <span className="eyebrow">O que você mudou</span>
            <textarea className="input mt-2 min-h-[5.5rem] py-3" maxLength={140} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: virei o porta-retrato para a parede" data-testid="descricao" />
            <span className="mt-1 block text-right text-xs text-creme-mute">{descricao.length}/140</span>
          </label>
          <fieldset>
            <legend className="eyebrow mb-2">Altura</legend>
            <div role="radiogroup" aria-label="Altura" className="grid gap-2">
              {ALTURAS.map((a) => (
                <button key={a.id} type="button" role="radio" aria-checked={altura === a.id} data-testid={`altura-${a.id}`} onClick={() => setAltura(a.id)}
                  className={`flex min-h-[3.5rem] items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left ring-1 ring-inset transition active:scale-[.99] ${altura === a.id ? 'text-vinho-950' : 'bg-white/[.06] text-creme ring-white/10'}`}
                  style={altura === a.id ? { background: ACCENT, ['--tw-ring-color' as string]: ACCENT } : undefined}>
                  <span><span className="block text-[0.98rem] font-semibold">{a.nome}</span><span className={`block text-[0.8rem] ${altura === a.id ? 'text-vinho-900' : 'text-creme-mute'}`}>{a.dica}</span></span>
                  {altura === a.id && <Ic name="check" className="h-5 w-5 shrink-0" />}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="eyebrow mb-2">Cor principal do que mudou</legend>
            <div role="radiogroup" aria-label="Cor" className="grid grid-cols-4 gap-2">
              {CORES.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={cor === c.id} data-testid={`cor-${c.id}`} onClick={() => setCor(c.id)}
                  className={`flex min-h-[4.25rem] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-2 text-[0.72rem] leading-tight ring-1 ring-inset transition active:scale-[.97] ${cor === c.id ? 'bg-white/15 text-creme ring-2' : 'bg-white/[.05] text-creme-dim ring-white/10'}`}
                  style={cor === c.id ? { ['--tw-ring-color' as string]: ACCENT } : undefined}>
                  <span className="grid h-7 w-7 place-items-center rounded-full ring-1 ring-white/30" style={{ background: c.hex }}>{cor === c.id && <Ic name="check" className="h-4 w-4" />}</span>
                  <span className="text-center">{c.nome}</span>
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </Passo>

      {erro && <Aviso tom="destaque"><span role="alert">{erro}</span></Aviso>}
      <button className="btn btn-primary" disabled={!completo || busy} onClick={enviar} data-testid="armar-enviar">
        <Ic name="lock" className="h-5 w-5" />{busy ? 'Guardando o mistério…' : 'Armar o mistério'}
      </button>
      {!completo && <p className="-mt-2 text-center text-[0.82rem] text-creme-mute">Faltam: {[!antes && 'foto de antes', !depois && 'foto de depois', !comodo && 'cômodo', descricao.trim().length < 3 && 'o que mudou', !altura && 'altura', !cor && 'cor'].filter(Boolean).join(', ')}.</p>}
    </div>
  )
}
