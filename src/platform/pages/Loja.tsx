import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApp } from '../store'
import { Dot, Sheet, TopBar, VoucherIcon, fmtDate } from '../components/ui'
import { VOUCHER_ICONS } from '../../sync'
import type { Voucher, VoucherItem } from '../../sync'

export default function Loja() {
  const { adapter, snap, me, partner } = useApp()
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [items, setItems] = useState<VoucherItem[]>([])
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [buy, setBuy] = useState<Voucher | null>(null)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('20')
  const [icon, setIcon] = useState<string>('gift')

  const refresh = useCallback(async () => {
    try {
      const [v, i] = await Promise.all([adapter.listVouchers(), adapter.listVoucherItems()])
      setVouchers(v); setItems(i)
    } catch { /* offline: mantém o que tem */ }
  }, [adapter])
  useEffect(() => adapter.subscribeVouchers(() => { void refresh() }), [adapter, refresh])
  useEffect(() => { void refresh() }, [refresh, snap.balances])

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2200) }
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setErr(''); setBusy(true)
    try { await fn(); await refresh(); flash(ok) } catch (e) { setErr(e instanceof Error ? e.message : 'Algo deu errado.') } finally { setBusy(false) }
  }

  const byId = useMemo(() => new Map(vouchers.map((v) => [v.id, v])), [vouchers])
  const balance = me ? snap.balances[me.id] ?? 0 : 0
  const nameOf = (id: string) => snap.members.find((m) => m.id === id)
  const toConfirm = items.filter((i) => i.owner_id !== me?.id && i.redeemed_at && !i.confirmed_at)
  const mine = items.filter((i) => i.owner_id === me?.id && !i.confirmed_at)
  const history = items.filter((i) => i.confirmed_at)
  const theirs = items.filter((i) => i.owner_id !== me?.id && !i.confirmed_at && !i.redeemed_at)

  return (
    <main className="page">
      <TopBar title="Loja de vales" right={<span className="h-serif text-2xl text-ambar" data-testid="loja-saldo" aria-label={`${balance} Carinhos`}>{balance}<span className="ml-1 font-sans text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-creme-mute">Carinhos</span></span>} />
      <p className="muted -mt-2 mb-5 text-[0.98rem] leading-snug">Troque Carinhos por favores. Compre, peça para usar e o outro confirma quando cumprir.</p>

      {toConfirm.length > 0 && (
        <section className="mb-6" aria-label="Pedem a sua confirmação">
          <h2 className="eyebrow mb-2 text-ambar">Esperando a sua confirmação</h2>
          <ul className="space-y-2" data-testid="vales-confirmar">
            {toConfirm.map((i) => {
              const v = byId.get(i.voucher_id)
              return (
                <li key={i.id} className="rounded-2xl bg-ambar/15 p-4 ring-1 ring-inset ring-ambar/40" data-testid="vale-para-confirmar">
                  <p className="text-sm text-creme-dim">{nameOf(i.owner_id)?.nickname ?? 'O outro'} quer usar</p>
                  <p className="h-serif mt-0.5 text-xl leading-snug">{v?.title ?? 'um vale'}</p>
                  <button className="btn btn-primary btn-sm mt-3 w-full" disabled={busy} data-testid="vale-cumprido" onClick={() => run(() => adapter.confirmVoucher(i.id), 'Marcado como cumprido')}>Cumprido</button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section aria-label="Catálogo">
        <h2 className="eyebrow mb-2">Catálogo</h2>
        <ul className="space-y-2.5" data-testid="catalogo">
          {vouchers.map((v) => {
            const falta = v.price - balance
            return (
              <li key={v.id} className="panel flex items-center gap-3.5 p-3.5" data-testid="vale-catalogo">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ambar/15 text-ambar"><VoucherIcon name={v.icon} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug">{v.title}</p>
                  <p className="text-sm text-creme-mute">{v.price} Carinhos{v.custom && v.created_by ? ` · criado por ${nameOf(v.created_by)?.nickname ?? '…'}` : ''}</p>
                </div>
                <button className="btn btn-ghost btn-sm shrink-0 !px-4" disabled={busy || falta > 0} data-testid="vale-comprar" onClick={() => setBuy(v)} aria-label={falta > 0 ? `${v.title}: faltam ${falta} Carinhos` : `Comprar ${v.title}`}>
                  {falta > 0 ? `Faltam ${falta}` : 'Comprar'}
                </button>
              </li>
            )
          })}
        </ul>
        <button className="btn btn-ghost mt-3" data-testid="vale-criar" onClick={() => { setErr(''); setCreating(true) }}>Criar um vale nosso</button>
      </section>

      <section className="mt-8" aria-label="Meus vales">
        <h2 className="eyebrow mb-2">Meus vales</h2>
        {mine.length === 0 ? <p className="muted text-[0.98rem]">Você ainda não tem vales guardados.</p> : (
          <ul className="space-y-2.5" data-testid="meus-vales">
            {mine.map((i) => {
              const v = byId.get(i.voucher_id)
              return (
                <li key={i.id} className="panel p-3.5" data-testid="meu-vale">
                  <div className="flex items-center gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/[.07] text-ambar-soft"><VoucherIcon name={v?.icon ?? 'gift'} className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug">{v?.title ?? 'Vale'}</p>
                      <p className="text-sm text-creme-mute">{i.redeemed_at ? `Pedido enviado. Esperando ${partner?.nickname ?? 'o outro'} confirmar.` : `Comprado em ${fmtDate(i.bought_at)}`}</p>
                    </div>
                    {!i.redeemed_at && <button className="btn btn-primary btn-sm shrink-0 !px-5" disabled={busy} data-testid="vale-usar" onClick={() => run(() => adapter.redeemVoucher(i.id), `Pedido enviado para ${partner?.nickname ?? 'o outro'}`)}>Usar</button>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {theirs.length > 0 && (
        <section className="mt-8" aria-label="Vales do outro">
          <h2 className="eyebrow mb-2">Guardados por {partner?.nickname ?? 'o outro'}</h2>
          <ul className="divide-y divide-white/[.07]">
            {theirs.map((i) => (<li key={i.id} className="flex items-center gap-2 py-3 text-[0.95rem] text-creme-dim"><Dot color={partner?.color ?? '#999'} size={8} />{byId.get(i.voucher_id)?.title ?? 'Vale'}</li>))}
          </ul>
        </section>
      )}

      {history.length > 0 && (
        <section className="mt-8" aria-label="Já cumpridos">
          <h2 className="eyebrow mb-2">Já cumpridos</h2>
          <ul className="divide-y divide-white/[.07]" data-testid="vales-cumpridos">
            {history.map((i) => (
              <li key={i.id} className="flex items-baseline justify-between gap-3 py-3">
                <span className="flex items-center gap-2"><Dot color={nameOf(i.owner_id)?.color ?? '#999'} size={8} />{byId.get(i.voucher_id)?.title ?? 'Vale'}</span>
                <span className="text-sm text-creme-mute">{fmtDate(i.confirmed_at!)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {err && <p role="alert" className="mt-4 text-center text-sm text-coral">{err}</p>}
      {msg && <p role="status" data-testid="loja-aviso" className="fixed inset-x-0 bottom-24 z-30 mx-auto w-fit max-w-[90%] rounded-full bg-ambar px-4 py-2 text-center text-sm font-semibold text-vinho-950">{msg}</p>}

      <Sheet open={!!buy} onClose={() => setBuy(null)} label="Comprar vale">
        {buy && (
          <div>
            <p className="eyebrow">Comprar vale</p>
            <h2 className="h-serif mt-1 text-2xl leading-snug">{buy.title}</h2>
            <p className="muted mt-2">Custa {buy.price} Carinhos. Você fica com {balance - buy.price}.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => setBuy(null)}>Agora não</button>
              <button className="btn btn-primary" disabled={busy} data-testid="vale-confirmar-compra" onClick={() => { const v = buy; setBuy(null); void run(() => adapter.buyVoucher(v.id), 'Vale comprado') }}>Comprar</button>
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={creating} onClose={() => setCreating(false)} label="Criar vale">
        <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await adapter.createVoucher({ title, price: Number(price), icon }); setCreating(false); setTitle(''); setPrice('20') }, 'Vale criado') }}>
          <p className="eyebrow">Novo vale</p>
          <label className="mt-3 block"><span className="text-sm text-creme-dim">O que vale?</span>
            <input className="input mt-1" data-testid="vale-titulo" value={title} maxLength={60} placeholder="Ex.: Um jantar à luz de velas" onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="mt-3 block"><span className="text-sm text-creme-dim">Preço em Carinhos</span>
            <input className="input mt-1" data-testid="vale-preco" type="number" inputMode="numeric" min={1} max={1000} value={price} onChange={(e) => setPrice(e.target.value)} /></label>
          <p className="mt-3 text-sm text-creme-dim">Ícone</p>
          <div className="mt-1 grid grid-cols-5 gap-2">
            {VOUCHER_ICONS.map((n) => (
              <button type="button" key={n} aria-label={n} aria-pressed={icon === n} onClick={() => setIcon(n)} className={`grid h-12 place-items-center rounded-2xl ring-1 ring-inset transition ${icon === n ? 'bg-ambar text-vinho-950 ring-ambar' : 'bg-white/[.06] text-creme ring-white/10'}`}><VoucherIcon name={n} className="h-5 w-5" /></button>
            ))}
          </div>
          {err && <p role="alert" className="mt-3 text-sm text-coral">{err}</p>}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()} data-testid="vale-salvar">Criar</button>
          </div>
        </form>
      </Sheet>
    </main>
  )
}
