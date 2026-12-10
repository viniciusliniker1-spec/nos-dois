// Gráfico de calibração: eixo x = certeza que a pessoa disse ter; eixo y = % que realmente acertou naquela faixa.
// Quem está na diagonal pontilhada sabe o quanto sabe. Acima = modesto; abaixo = confiante demais.
// Cores categóricas validadas (scripts/validate_palette.js, modo escuro): #338ced e #e76624. A identidade nunca depende só da cor: formas diferentes (círculo, losango) + legenda + tabela.
import { useState } from 'react'
import { BINS } from './engine'
import type { CalBin } from './engine'

export const SERIE = ['#338ced', '#e76624'] as const
const W = 340, H = 270, L = 40, R = 14, T = 14, B = 46
const x = (p: number) => L + ((p - 50) / 50) * (W - L - R)
const y = (r: number) => T + (1 - r / 100) * (H - T - B)

interface Serie { nome: string; bins: CalBin[] }

function Marca({ cx, cy, i, vazio }: { cx: number; cy: number; i: number; vazio: boolean }) {
  const c = SERIE[i]
  const common = { fill: vazio ? '#2b1624' : c, stroke: vazio ? c : '#2b1624', strokeWidth: vazio ? 2 : 2 }
  return i === 0 ? <circle cx={cx} cy={cy} r={6} {...common} /> : <path d={`M${cx} ${cy - 8}L${cx + 7.5} ${cy}L${cx} ${cy + 8}L${cx - 7.5} ${cy}Z`} {...common} />
}

export function LegendaMarca({ i }: { i: number }) {
  return <svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden><Marca cx={0} cy={0} i={i} vazio={false} /></svg>
}

export default function Calibracao({ series }: { series: [Serie, Serie] }) {
  const [sel, setSel] = useState<number | null>(null)
  const total = series.reduce((s, x) => s + x.bins.reduce((a, b) => a + b.n, 0), 0)
  const bandas = BINS.map(([lo, hi], i) => ({ lo, hi, x0: x(lo), x1: x(i === BINS.length - 1 ? 100 : hi + 1) }))
  return (
    <figure data-testid="grafico-calibracao" aria-label="Gráfico de calibração dos dois" className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Calibração: certeza dita contra porcentagem de acertos, por faixa. ${total} respostas no total.`}>
        {bandas.map((b, i) => <rect key={i} x={b.x0} y={T} width={b.x1 - b.x0} height={H - T - B} fill={sel === i ? 'rgba(229,140,163,.16)' : i % 2 ? 'rgba(255,255,255,.035)' : 'transparent'} />)}
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,.09)" strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#cdbfae">{v}%</text>
          </g>
        ))}
        {bandas.map((b, i) => <text key={i} x={(b.x0 + b.x1) / 2} y={H - B + 18} textAnchor="middle" fontSize={11} fill="#cdbfae">{b.lo}–{b.hi}</text>)}
        <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize={11} fill="#9c8c86">Certeza que você disse ter (%)</text>
        <line x1={x(50)} y1={y(50)} x2={x(100)} y2={y(100)} stroke="#f7ecdc" strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="4 4" />
        <text x={x(50) + 6} y={y(50) - 8} fontSize={10.5} fill="#cdbfae">ideal</text>
        {series.map((s, i) => {
          const pts = s.bins.map((b) => (b.n ? { cx: x(b.meanP!), cy: y(b.rate!), b } : null)).filter(Boolean) as { cx: number; cy: number; b: CalBin }[]
          return (
            <g key={i}>
              {pts.length > 1 && <polyline points={pts.map((p) => `${p.cx},${p.cy}`).join(' ')} fill="none" stroke={SERIE[i]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} />}
              {pts.map((p) => <Marca key={p.b.lo} cx={p.cx} cy={p.cy} i={i} vazio={p.b.n < 3} />)}
            </g>
          )
        })}
        {bandas.map((b, i) => (
          <rect key={i} x={b.x0} y={T} width={b.x1 - b.x0} height={H - T - B + 24} fill="transparent" style={{ cursor: 'pointer', outline: 'none' }} tabIndex={0} role="button" aria-label={`Faixa ${b.lo} a ${b.hi}`} data-testid={`faixa-${b.lo}`}
            onClick={() => setSel(sel === i ? null : i)} onMouseEnter={() => setSel(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSel(sel === i ? null : i) }} />
        ))}
      </svg>
      <figcaption className="mt-2 text-[0.8rem] leading-snug text-creme-mute">
        Pontos vazados têm menos de 3 respostas. Na linha pontilhada, a certeza bate com os acertos; abaixo dela, confiança demais.
      </figcaption>
      <div className="mt-2 min-h-[3.25rem] rounded-2xl bg-white/[.05] px-4 py-3 text-[0.88rem] ring-1 ring-inset ring-white/[.07]" data-testid="faixa-detalhe" aria-live="polite">
        {sel === null ? <span className="text-creme-mute">Toque numa faixa para ver os números.</span> : (
          <>
            <b className="text-creme">Faixa {BINS[sel][0]}–{BINS[sel][1]}%</b>
            {series.map((s, i) => { const b = s.bins[sel]; return <span key={i} className="mt-1 flex items-center gap-2 text-creme-dim"><LegendaMarca i={i} />{s.nome}: {b.n ? `${b.hits} de ${b.n} (${Math.round(b.rate!)}%)` : 'sem respostas'}</span> })}
          </>
        )}
      </div>
      <details className="mt-3" data-testid="calibracao-tabela">
        <summary className="flex min-h-[3rem] cursor-pointer items-center text-[0.88rem] font-semibold text-creme-dim">Ver em tabela</summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[0.85rem]">
            <thead><tr className="text-creme-mute"><th className="py-1 pr-2 font-medium">Faixa</th>{series.map((s) => <th key={s.nome} className="py-1 pr-2 font-medium">{s.nome}</th>)}</tr></thead>
            <tbody>
              {BINS.map(([lo, hi], i) => (
                <tr key={lo} className="border-t border-white/[.07]"><td className="py-1.5 pr-2 tabular-nums">{lo}–{hi}%</td>
                  {series.map((s) => { const b = s.bins[i]; return <td key={s.nome} className="py-1.5 pr-2 tabular-nums text-creme-dim">{b.n ? `${b.hits}/${b.n} (${Math.round(b.rate!)}%)` : '-'}</td> })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
