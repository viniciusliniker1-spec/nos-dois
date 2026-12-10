import { beforeEach, describe, expect, it } from 'vitest'
import { LocalAdapter } from './LocalAdapter'
import { MemoryBlobStore } from './localBlobs'

class Mem implements Storage {
  private m = new Map<string, string>()
  get length() { return this.m.size }
  clear() { this.m.clear() }
  getItem(k: string) { return this.m.get(k) ?? null }
  key(i: number) { return [...this.m.keys()][i] ?? null }
  removeItem(k: string) { this.m.delete(k) }
  setItem(k: string, v: string) { this.m.set(k, String(v)) }
}

let ana: LocalAdapter, beto: LocalAdapter
beforeEach(async () => {
  const db = new Mem(), blobs = new MemoryBlobStore()
  ana = new LocalAdapter({ local: db, session: new Mem(), blobs, broadcast: false })
  beto = new LocalAdapter({ local: db, session: new Mem(), blobs, broadcast: false })
  const { code } = await ana.createCouple('Ana')
  await beto.joinCouple(code, 'Beto')
})
const ids = async (a: LocalAdapter) => new Promise<{ me: string; other: string }>((res) => {
  let un: (() => void) | null = null, done = false
  un = a.subscribeCouple((s) => { if (done) return; done = true; res({ me: s.members[0].id, other: s.members[1].id }); un?.() })
  if (done) un()
})

describe('estado compartilhado', () => {
  it('os dois leem e escrevem; função pura e merge', async () => {
    await ana.updateState('cozinha', '2026-12-10', { n: 1 })
    await beto.updateState<{ n: number; x?: number }>('cozinha', '2026-12-10', (p) => ({ ...p!, n: p!.n + 1, x: 5 }))
    let got: any = null
    ana.subscribeState('cozinha', '2026-12-10', (s) => (got = s))()
    expect(got).toEqual({ n: 2, x: 5 })
    expect((await ana.listStates('cozinha', '2026-12')).map((s) => s.key)).toEqual(['2026-12-10'])
  })
  it('rejeita chave com barra', async () => {
    await expect(ana.updateState('cozinha', 'a/b', { n: 1 })).rejects.toThrow()
  })
})

describe('segredos', () => {
  it('só revelam quando os dois enviaram', async () => {
    await ana.putSecret('bolao', 'k1', { palpite: 3 })
    expect(await ana.secretStatus('bolao', 'k1')).toHaveLength(1)
    expect(await beto.revealSecrets('bolao', 'k1')).toBe(false)
    expect(await beto.getRevealed('bolao', 'k1')).toEqual({})
    await beto.putSecret('bolao', 'k1', { palpite: 4 })
    expect(await ana.revealSecrets('bolao', 'k1')).toBe(true)
    expect(Object.values(await ana.getRevealed<{ palpite: number }>('bolao', 'k1')).map((v) => v.palpite).sort()).toEqual([3, 4])
    await expect(ana.putSecret('bolao', 'k1', { palpite: 9 })).rejects.toThrow()
  })
  it('revealAfter vencido revela mesmo com um só', async () => {
    await ana.putSecret('detetive', 'k', { a: 1 }, { revealAfter: new Date(Date.now() - 1000) })
    expect(await beto.revealSecrets('detetive', 'k')).toBe(true)
  })
  it('getMySecret devolve só o meu', async () => {
    await ana.putSecret('bolao', 'k2', { v: 'ana' })
    expect(await ana.getMySecret('bolao', 'k2')).toEqual({ v: 'ana' })
    expect(await beto.getMySecret('bolao', 'k2')).toBeNull()
  })
})

describe('fotos', () => {
  it('foto secreta fica trancada para o outro até a revelação', async () => {
    const foto = await ana.uploadPhoto('encontro', 'k', new Blob(['x'], { type: 'image/jpeg' }), { secret: true })
    expect(await ana.photoUrl(foto)).not.toBeNull()
    expect(await beto.photoUrl(foto)).toBeNull()
    await ana.putSecret('encontro', 'k', { ok: 1 })
    await beto.putSecret('encontro', 'k', { ok: 2 })
    await beto.revealSecrets('encontro', 'k')
    expect(await beto.photoUrl(foto)).not.toBeNull()
    expect((await beto.listPhotos('encontro', 'k')).length).toBe(1)
  })
})

describe('prompts usados', () => {
  it('acumula ids por tipo', async () => {
    await ana.markPromptsUsed('premise', ['p1', 'p2'])
    await beto.markPromptsUsed('premise', ['p2', 'p3'])
    await ana.markPromptsUsed('goal', ['g1'])
    expect([...(await ana.listUsedPrompts('premise'))].sort()).toEqual(['p1', 'p2', 'p3'])
    expect([...(await beto.listUsedPrompts('goal'))]).toEqual(['g1'])
  })
})

describe('loja de vales', () => {
  it('catálogo inicial, compra com saldo, uso e confirmação pelo outro', async () => {
    const { me, other } = await ids(ana)
    const cat = await ana.listVouchers()
    expect(cat.length).toBeGreaterThanOrEqual(6)
    const v = cat.find((x) => x.price === 15)!
    await expect(ana.buyVoucher(v.id)).rejects.toThrow() // sem saldo
    await ana.addTx({ id: 't1', member_id: me, amount: 20, reason: 'teste', game: 'narradores' })
    const item = await ana.buyVoucher(v.id)
    expect(item.redeemed_at).toBeNull()
    const red = await ana.redeemVoucher(item.id)
    expect(red.redeemed_at).toBeTruthy()
    await expect(ana.confirmVoucher(item.id)).rejects.toThrow() // o dono não confirma o próprio
    const done = await beto.confirmVoucher(item.id)
    expect(done.confirmed_at).toBeTruthy()
    expect(other).not.toBe(me)
    expect((await ana.listVoucherItems()).length).toBe(1)
  })
  it('cria vale novo', async () => {
    const v = await ana.createVoucher({ title: 'Sorvete', price: 10, icon: 'gift' })
    expect((await beto.listVouchers()).some((x) => x.id === v.id)).toBe(true)
  })
})

describe('ajustes', () => {
  it('salva fuso, cômodos e cidade para os dois', async () => {
    const s = await ana.getSettings()
    await ana.saveSettings({ ...s, timezone: 'America/Manaus', rooms: ['Sala'], city: 'Manaus' })
    const b = await beto.getSettings()
    expect([b.timezone, b.rooms, b.city]).toEqual(['America/Manaus', ['Sala'], 'Manaus'])
  })
})
