// Peças de interface compartilhadas da Cozinha às Cegas.
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Ic } from '../../platform/components/ui'
import { AVISO_GERAL, AVISO_POR_PERIGO, textoRegra, REGRA_POR_ID } from './regras'
import type { RegraSorteada } from './regras'
import { GRUPOS_EMOJI } from './emojis'
import { fmtMinSeg } from './engine'
import { NIVEL_NOME, PERIGO_NOME } from './tipos'
import type { Nivel, Perigo } from './tipos'

export const ACENTO = '#ea8a62'

export function Chip({ children, cor = ACENTO, className = '' }: { children: ReactNode; cor?: string; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.72rem] font-semibold uppercase tracking-[0.1em] ${className}`} style={{ background: cor + '24', color: cor }}>{children}</span>
}
export const NivelChip = ({ nivel }: { nivel: Nivel }) => <Chip cor={nivel === 'facil' ? '#8fbfae' : nivel === 'medio' ? '#e3c05a' : '#ee7b6a'}>{NIVEL_NOME[nivel]}</Chip>

/** Aviso de segurança de uma etapa com perigo. */
export function AvisoPerigo({ perigo, forte = false }: { perigo: Perigo; forte?: boolean }) {
  return (
    <div className={`rounded-2xl px-4 py-3 ring-1 ring-inset ${forte ? 'bg-coral/20 ring-coral/50' : 'bg-coral/12 ring-coral/30'}`} data-testid="cz-aviso-seguranca" role="note">
      <p className="flex items-center gap-2 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-coral">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4 3 20h18zM12 10v4.500M12 17.200h.01" /></svg>
        Etapa com atenção: {PERIGO_NOME[perigo].toLowerCase()}
      </p>
      <p className="mt-1.5 text-[0.95rem] leading-snug text-creme">{AVISO_POR_PERIGO[perigo]}</p>
      <p className="mt-1.5 text-[0.85rem] leading-snug text-creme-dim">{AVISO_GERAL}</p>
    </div>
  )
}

/** Cronômetro grande de uma etapa. `restante` em ms (negativo = passou do tempo). */
export function Cronometro({ restante, rotulo = 'Tempo desta etapa' }: { restante: number | null; rotulo?: string }) {
  if (restante === null) return <div className="panel px-4 py-3 text-center text-sm text-creme-mute" data-testid="cz-timer">O tempo começa quando a etapa começar</div>
  const passou = restante < 0
  const perto = !passou && restante <= 60000
  const cor = passou ? '#ee7b6a' : perto ? '#f2a65a' : '#f7ecdc'
  return (
    <div className="panel flex items-center justify-between gap-3 px-4 py-3" data-testid="cz-timer" data-estado={passou ? 'passou' : perto ? 'perto' : 'ok'}>
      <div>
        <p className="eyebrow">{rotulo}</p>
        <p className="mt-0.5 text-[0.82rem] text-creme-dim">{passou ? 'Passou do tempo previsto. Sem pânico, termine com calma.' : perto ? 'Falta pouco para o tempo previsto.' : 'Tempo previsto, com uma folga.'}</p>
      </div>
      <p className="h-serif tabular-nums text-[2.4rem] leading-none" style={{ color: cor }} data-testid="cz-timer-valor">{passou ? '+' : ''}{fmtMinSeg(Math.abs(restante))}</p>
    </div>
  )
}

/** Painel da regra de comunicação da etapa. */
export function PainelRegra({ regra, quem, restanteRegra, parada, titulo = 'Regra desta etapa' }: { regra: RegraSorteada | null; quem: 'chef' | 'cook'; restanteRegra?: number | null; parada: boolean; titulo?: string }) {
  if (parada) return (
    <div className="panel px-4 py-4" data-testid="cz-regra-parada">
      <p className="eyebrow">{titulo}</p>
      <p className="mt-1.5 text-[1.05rem] text-creme-dim">Regra encerrada. Falem normalmente.</p>
    </div>
  )
  if (!regra) return (
    <div className="panel px-4 py-4" data-testid="cz-regra-livre">
      <p className="eyebrow">{titulo}</p>
      <p className="mt-1.5 text-[1.05rem]">Sem regra. Conversem do jeito que quiserem.</p>
    </div>
  )
  const r = REGRA_POR_ID[regra.id]
  const acabou = restanteRegra === 0
  return (
    <div className="rounded-xl3 px-4 py-4 ring-1 ring-inset" style={{ background: ACENTO + '1c', ['--tw-ring-color' as string]: ACENTO + '66' }} data-testid="cz-regra">
      <p className="eyebrow" style={{ color: ACENTO }}>{titulo}</p>
      <p className="h-serif mt-1 text-[1.5rem] leading-tight" data-testid="cz-regra-titulo">{r?.titulo}</p>
      <p className="mt-2 text-[1.08rem] leading-snug text-creme" data-testid="cz-regra-texto">{textoRegra(regra, quem)}</p>
      {regra.v && <p className="mt-2 text-sm font-semibold" style={{ color: ACENTO }}>Sorteado: {regra.v}</p>}
      {restanteRegra != null && (
        <p className="mt-2 rounded-xl bg-black/20 px-3 py-2 text-sm text-creme-dim" data-testid="cz-regra-prazo">
          {acabou ? 'O prazo da regra acabou: podem falar normalmente.' : `Vale por mais ${fmtMinSeg(restanteRegra)}.`}
        </p>
      )}
    </div>
  )
}

/** Teclado de emojis de cozinha do Chef. */
export function Teclado({ onEmoji, onVoltar, onLimpar, mensagem }: { onEmoji: (e: string) => void; onVoltar: () => void; onLimpar: () => void; mensagem: string[] }) {
  const [g, setG] = useState(0)
  return (
    <div className="panel p-3" data-testid="cz-teclado">
      <p className="eyebrow mb-2">Teclado de emojis</p>
      <div className="mb-2 flex min-h-[3.25rem] items-center gap-1 overflow-x-auto rounded-2xl bg-black/25 px-3 text-[1.9rem] leading-none" data-testid="cz-teclado-mensagem" aria-label="Mensagem enviada">
        {mensagem.length ? mensagem.map((e, i) => <span key={i}>{e}</span>) : <span className="text-sm text-creme-mute">Toque nos emojis para falar</span>}
      </div>
      <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {GRUPOS_EMOJI.map((x, i) => (
          <button key={x.nome} role="tab" aria-selected={g === i} onClick={() => setG(i)} className={`min-h-[2.75rem] shrink-0 rounded-full px-4 text-[0.88rem] font-semibold ${g === i ? 'text-vinho-950' : 'bg-white/[.07] text-creme-dim'}`} style={g === i ? { background: ACENTO } : undefined}>{x.nome}</button>
        ))}
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {GRUPOS_EMOJI[g].itens.map((e) => (
          <button key={e} onClick={() => onEmoji(e)} data-testid={`cz-emoji-${e}`} className="grid min-h-[3.2rem] place-items-center rounded-2xl bg-white/[.06] text-[1.75rem] leading-none active:scale-95 active:bg-white/15" aria-label={`Emoji ${e}`}>{e}</button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className="btn btn-ghost btn-sm !w-full" onClick={onVoltar} data-testid="cz-emoji-voltar">Apagar um</button>
        <button className="btn btn-ghost btn-sm !w-full" onClick={onLimpar} data-testid="cz-emoji-limpar">Limpar tudo</button>
      </div>
    </div>
  )
}

/** Mensagem de emojis recebida pelo Cozinheiro. */
export function EmojisRecebidos({ emojis, grande = false }: { emojis: string[]; grande?: boolean }) {
  return (
    <div className="panel px-4 py-4" data-testid="cz-emojis-recebidos">
      <p className="eyebrow">O Chef disse</p>
      <div className={`mt-2 flex min-h-[4.5rem] flex-wrap items-center gap-2 leading-none ${grande ? 'text-[3.4rem]' : 'text-[2.4rem]'}`} aria-live="polite">
        {emojis.length ? emojis.map((e, i) => <span key={i}>{e}</span>) : <span className="text-base text-creme-mute">Nada ainda. Olhe para o Chef ou pergunte.</span>}
      </div>
    </div>
  )
}

/** Uma linha de 1 a 5 com botões grandes. */
export function Nota({ rotulo, valor, onChange, id, ajuda }: { rotulo: string; valor: number; onChange: (n: number) => void; id: string; ajuda?: string }) {
  return (
    <div>
      <p className="text-[1.02rem] font-medium">{rotulo}</p>
      {ajuda && <p className="text-sm text-creme-mute">{ajuda}</p>}
      <div className="mt-2 grid grid-cols-5 gap-2" role="radiogroup" aria-label={rotulo}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={valor === n} onClick={() => onChange(n)} data-testid={`cz-nota-${id}-${n}`}
            className={`min-h-[3.5rem] rounded-2xl text-[1.3rem] font-semibold transition active:scale-95 ${valor === n ? 'text-vinho-950' : 'bg-white/[.07] text-creme ring-1 ring-inset ring-white/10'}`}
            style={valor === n ? { background: ACENTO } : undefined}>{n}</button>
        ))}
      </div>
    </div>
  )
}

export function Progresso({ atual, total }: { atual: number; total: number }) {
  return (
    <div className="flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={atual} aria-label={`Etapa ${atual} de ${total}`}>
      {Array.from({ length: total }, (_, i) => <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < atual ? ACENTO : 'rgba(255,255,255,.12)' }} />)}
    </div>
  )
}

export function Voltar({ onClick, children = 'Voltar' }: { onClick: () => void; children?: ReactNode }) {
  return <button className="mt-4 flex min-h-[3rem] w-full items-center justify-center gap-1 text-[0.95rem] text-creme-dim" onClick={onClick}><Ic name="back" className="h-4 w-4" />{children}</button>
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')} min` : ''}` : `${m} min`)
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
