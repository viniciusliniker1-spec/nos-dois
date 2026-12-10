import { useRef } from 'react'
import { MAX_P, MIN_P, certezaLabel, clampP, fmtPts, pointsFor } from './engine'

export const ACC = '#e58ca3'
const PAD = 24
const MARCAS = [50, 60, 70, 80, 90, 99]
const pct = (p: number) => (p - MIN_P) / (MAX_P - MIN_P)
const pos = (p: number) => `calc(${PAD}px + (100% - ${PAD * 2}px) * ${pct(p)})`

/** Controle de certeza (50 a 99%): arrastar, tocar numa marca ou usar os botões de ajuste fino. */
export default function CertezaSlider({ value, onChange, yes }: { value: number; onChange: (p: number) => void; yes: boolean | undefined }) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef(false)
  const fromX = (x: number) => {
    const r = ref.current!.getBoundingClientRect()
    return clampP(MIN_P + ((x - r.left - PAD) / (r.width - PAD * 2)) * (MAX_P - MIN_P))
  }
  const right = pointsFor(value, true), wrong = pointsFor(value, false)
  const quem = yes === undefined ? 'da sua resposta' : yes ? 'de que vai acontecer' : 'de que não vai acontecer'
  return (
    <div data-testid="certeza-controle">
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Menos 1 ponto percentual" data-testid="certeza-menos" onClick={() => onChange(clampP(value - 1))} className="grid h-12 w-12 place-items-center rounded-full bg-white/[.06] text-2xl text-creme-dim ring-1 ring-inset ring-white/10 active:scale-95">&minus;</button>
        <div className="text-center">
          <p className="h-serif text-[2.8rem] leading-none tabular-nums" style={{ color: ACC }} data-testid="certeza-valor" aria-live="polite">{value}<span className="text-[1.6rem]">%</span></p>
          <p className="mt-1 text-[0.95rem] text-creme-dim">{certezaLabel(value)}</p>
        </div>
        <button type="button" aria-label="Mais 1 ponto percentual" data-testid="certeza-mais" onClick={() => onChange(clampP(value + 1))} className="grid h-12 w-12 place-items-center rounded-full bg-white/[.06] text-2xl text-creme-dim ring-1 ring-inset ring-white/10 active:scale-95">+</button>
      </div>
      <p className="text-center text-[0.8rem] text-creme-mute">Certeza {quem}</p>

      <div
        ref={ref} role="slider" tabIndex={0} aria-label="Grau de certeza" aria-valuemin={MIN_P} aria-valuemax={MAX_P} aria-valuenow={value} aria-valuetext={`${value}%, ${certezaLabel(value)}`}
        data-testid="certeza"
        className="relative mt-1 h-12 touch-none select-none outline-none"
        onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); onChange(fromX(e.clientX)) }}
        onPointerMove={(e) => { if (drag.current) onChange(fromX(e.clientX)) }}
        onPointerUp={() => { drag.current = false }} onPointerCancel={() => { drag.current = false }}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'PageUp' ? 10 : e.key === 'PageDown' ? -10 : 0
          if (d) { e.preventDefault(); onChange(clampP(value + d)) }
        }}
      >
        <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-white/[.09]" style={{ left: PAD, right: PAD }} />
        <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full" style={{ left: PAD, width: `calc((100% - ${PAD * 2}px) * ${pct(value)})`, background: `linear-gradient(90deg, ${ACC}55, ${ACC})` }} />
        {MARCAS.map((m) => <span key={m} className="absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-vinho-900/70" style={{ left: pos(m) }} />)}
        <span className="absolute top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full bg-creme shadow-suave ring-4" style={{ left: pos(value), boxShadow: `0 0 0 4px ${ACC}66, 0 6px 14px rgba(0,0,0,.5)` }} />
      </div>
      <div className="relative -mt-1 h-11">
        {MARCAS.map((m) => (
          <button key={m} type="button" data-testid={`marca-${m}`} onClick={() => onChange(m)} aria-label={`${m} por cento`} aria-pressed={value === m}
            className={`absolute top-0 grid h-12 w-12 -translate-x-1/2 place-items-center text-[0.85rem] font-semibold tabular-nums ${value === m ? 'text-creme' : 'text-creme-mute'}`} style={{ left: pos(m) }}>{m}</button>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-2 gap-2 text-center text-[0.92rem]" data-testid="certeza-pontos">
        <p className="rounded-2xl bg-white/[.05] px-3 py-1.5 ring-1 ring-inset ring-white/[.07]"><span className="block text-[0.72rem] uppercase tracking-wider text-creme-mute">Se acertar</span><b className="tabular-nums text-creme">{fmtPts(right)}</b></p>
        <p className="rounded-2xl bg-white/[.05] px-3 py-1.5 ring-1 ring-inset ring-white/[.07]"><span className="block text-[0.72rem] uppercase tracking-wider text-creme-mute">Se errar</span><b className="tabular-nums text-creme">{fmtPts(wrong)}</b></p>
      </div>
    </div>
  )
}
