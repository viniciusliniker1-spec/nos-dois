import {
  CODE_ALPHABET, DEFAULT_SETTINGS, DEFAULT_VOUCHERS, MEMBER_COLORS, SyncError, checkKey, normalizeCode, normalizeSettings, randomCode, uuid,
} from './types'
import type {
  AlbumItem, Couple, CoupleSnapshot, GameId, Match, Member, NewAlbumItem, NewMatch, NewTx, Photo, PromptKind,
  SecretsView, SessionGameId, Settings, SyncAdapter, Unsub, Voucher, VoucherItem, WalletTx,
} from './types'
import { IdbBlobStore } from './localBlobs'
import type { BlobStore } from './localBlobs'
import { now as clockNow, nowISO } from '../lib/clock'

/**
 * Modo demo: "banco" em localStorage compartilhado entre abas + BroadcastChannel.
 * Duas abas do mesmo navegador = dois celulares. A identidade (deviceId) fica em
 * sessionStorage (por aba), senão as duas abas seriam a mesma pessoa.
 * Fotos: IndexedDB. Segredos: só a UI esconde (no Supabase é o RLS que impede a leitura).
 * O relógio é o de lib/clock.ts (aceita deslocamento para o E2E).
 */
interface StateRow { couple_id: string; game: string; key: string; state: any; rev: number; updated_at: string }
interface SecretRow { couple_id: string; game: string; key: string; member_id: string; payload: any; reveal_after: string | null; revealed: boolean; created_at: string }
interface UsedRow { couple_id: string; kind: string; prompt_id: string; used_at: string }
interface DB {
  couples: Couple[]; members: Member[]; txs: WalletTx[]; matches: Match[]
  album: AlbumItem[]; settings: Settings[]; sessions: { couple_id: string; game: string; state: any; updated_at: string }[]
  states: StateRow[]; secrets: SecretRow[]; photos: Photo[]; used: UsedRow[]; vouchers: Voucher[]; items: VoucherItem[]
}
const DB_KEY = 'nd:db'
const DEVICE_KEY = 'nd:device'
const empty = (): DB => ({
  couples: [], members: [], txs: [], matches: [], album: [], settings: [], sessions: [],
  states: [], secrets: [], photos: [], used: [], vouchers: [], items: [],
})

export interface LocalAdapterOpts { local?: Storage; session?: Storage; blobs?: BlobStore; broadcast?: boolean }

export class LocalAdapter implements SyncAdapter {
  readonly mode = 'demo' as const
  private bc: BroadcastChannel | null = null
  private listeners = new Set<() => void>()
  private deviceId: string
  private ls: Storage
  private ss: Storage
  private blobs: BlobStore
  private urls = new Map<string, string>()

  constructor(opts: LocalAdapterOpts = {}) {
    this.ls = opts.local ?? localStorage
    this.ss = opts.session ?? sessionStorage
    this.blobs = opts.blobs ?? new IdbBlobStore()
    let id = this.ss.getItem(DEVICE_KEY)
    if (!id) { id = uuid(); this.ss.setItem(DEVICE_KEY, id) }
    this.deviceId = id
    if (opts.broadcast !== false) {
      try {
        this.bc = new BroadcastChannel('nd:sync')
        this.bc.onmessage = () => this.emit()
      } catch { /* sem BroadcastChannel: cai no evento storage */ }
    }
    if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === DB_KEY) this.emit() })
  }

  // ---- infra
  private read(): DB { try { return { ...empty(), ...JSON.parse(this.ls.getItem(DB_KEY) || '{}') } } catch { return empty() } }
  /** Lê, aplica `fn` e só grava (e avisa) se algo mudou. */
  private mutate<R>(fn: (db: DB) => R): R {
    const db = this.read()
    const before = JSON.stringify(db)
    const r = fn(db)
    const after = JSON.stringify(db)
    if (after !== before) { this.ls.setItem(DB_KEY, after); this.bc?.postMessage(1); this.emit() }
    return r
  }
  private emit() { this.listeners.forEach((l) => l()) }
  private now() { return nowISO() }
  private myMember(db = this.read()): Member | undefined { return db.members.find((m) => m.id === this.deviceId) }
  private coupleId(db = this.read()): string {
    const m = this.myMember(db)
    if (!m) throw new SyncError('no_couple', 'Você ainda não está em um casal.')
    return m.couple_id
  }
  private meId(db = this.read()): string { this.coupleId(db); return this.deviceId }
  /** Registra `fire` como ouvinte, dispara já e só repassa quando o resultado muda. */
  private watch<V>(compute: () => V, cb: (v: V) => void): Unsub {
    let last: string | undefined
    const fire = () => {
      let v: V
      try { v = compute() } catch { return }
      const key = JSON.stringify(v)
      if (key !== last) { last = key; cb(v) }
    }
    this.listeners.add(fire)
    fire()
    return () => this.listeners.delete(fire)
  }

  async ready() { /* nada a esperar */ }
  me(): Member | null { return this.myMember() ?? null }

  // ---- casal
  async createCouple(nickname: string) {
    const nick = nickname.trim()
    if (!nick) throw new SyncError('invalid', 'Escolha um apelido.')
    return this.mutate((db) => {
      if (this.myMember(db)) throw new SyncError('already', 'Você já está em um casal.')
      let code = randomCode()
      while (db.couples.some((c) => c.code === code)) code = randomCode()
      const couple: Couple = { id: uuid(), code, created_at: this.now() }
      db.couples.push(couple)
      db.members.push({ id: this.deviceId, couple_id: couple.id, nickname: nick, color: MEMBER_COLORS[0], joined_at: this.now() })
      db.settings.push({ couple_id: couple.id, ...DEFAULT_SETTINGS })
      return { couple, code }
    })
  }

  async joinCouple(code: string, nickname: string) {
    const nick = nickname.trim()
    if (!nick) throw new SyncError('invalid', 'Escolha um apelido.')
    const c = normalizeCode(code)
    return this.mutate((db) => {
      if (this.myMember(db)) throw new SyncError('already', 'Você já está em um casal.')
      if (c.length !== 6 || [...c].some((ch) => !CODE_ALPHABET.includes(ch))) throw new SyncError('invalid', 'O código tem 6 letras ou números.')
      const couple = db.couples.find((x) => x.code === c)
      if (!couple) throw new SyncError('not_found', 'Não achei nenhum casal com esse código.')
      const members = db.members.filter((m) => m.couple_id === couple.id)
      if (members.length >= 2) throw new SyncError('full', 'Esse casal já está completo.')
      db.members.push({ id: this.deviceId, couple_id: couple.id, nickname: nick, color: MEMBER_COLORS[members.length], joined_at: this.now() })
      return couple
    })
  }

  async leaveCouple() {
    const gone: string[] = []
    this.mutate((db) => {
      const m = this.myMember(db)
      if (!m) return
      db.members = db.members.filter((x) => x.id !== m.id)
      if (!db.members.some((x) => x.couple_id === m.couple_id)) {
        const id = m.couple_id
        gone.push(...db.photos.filter((x) => x.couple_id === id).map((x) => x.path))
        db.couples = db.couples.filter((c) => c.id !== id)
        for (const k of ['txs', 'matches', 'album', 'settings', 'sessions', 'states', 'secrets', 'photos', 'used', 'vouchers', 'items'] as const) {
          (db as any)[k] = (db as any)[k].filter((x: any) => x.couple_id !== id)
        }
      }
    })
    for (const p of gone) void this.blobs.remove(p).catch(() => {})
    this.ss.removeItem(DEVICE_KEY)
    this.deviceId = uuid(); this.ss.setItem(DEVICE_KEY, this.deviceId)
  }

  async updateNickname(nickname: string) {
    const nick = nickname.trim()
    if (!nick) throw new SyncError('invalid', 'Escolha um apelido.')
    this.mutate((db) => { const m = this.myMember(db); if (m) m.nickname = nick })
  }

  private snapshot(): CoupleSnapshot {
    const db = this.read()
    const me = this.myMember(db)
    if (!me) return { couple: null, members: [], txs: [], balances: {} }
    const members = db.members.filter((m) => m.couple_id === me.couple_id).sort((a, b) => a.joined_at.localeCompare(b.joined_at))
    const txs = db.txs.filter((t) => t.couple_id === me.couple_id)
    const balances: Record<string, number> = {}
    members.forEach((m) => (balances[m.id] = 0))
    txs.forEach((t) => (balances[t.member_id] = (balances[t.member_id] ?? 0) + t.amount))
    return { couple: db.couples.find((c) => c.id === me.couple_id) ?? null, members, txs, balances }
  }

  subscribeCouple(cb: (snap: CoupleSnapshot) => void): Unsub {
    // Também avisa quando partidas/álbum mudam (a store recarrega as duas listas a cada aviso).
    return this.watch(() => { const db = this.read(); const cid = this.myMember(db)?.couple_id; return { snap: this.snapshot(), v: [db.matches, db.album].map((l) => l.filter((x) => x.couple_id === cid).length) } }, (x) => cb(x.snap))
  }
  balance(memberId: string) { return this.snapshot().balances[memberId] ?? 0 }

  // ---- carteira / partidas / álbum
  async addTx(tx: NewTx) {
    this.mutate((db) => {
      const id = tx.id ?? uuid()
      if (db.txs.some((t) => t.id === id)) return // idempotente
      db.txs.push({ ...tx, id, couple_id: this.coupleId(db), created_at: this.now() })
    })
  }
  async saveMatch(m: NewMatch) {
    this.mutate((db) => {
      const id = m.id ?? uuid()
      if (db.matches.some((x) => x.id === id)) return
      db.matches.push({ ...m, id, couple_id: this.coupleId(db), created_at: this.now() })
    })
  }
  async listMatches() {
    const db = this.read(); const cid = this.myMember(db)?.couple_id
    return db.matches.filter((m) => m.couple_id === cid).sort((a, b) => b.created_at.localeCompare(a.created_at))
  }
  async addAlbumItem(i: NewAlbumItem) {
    this.mutate((db) => {
      const id = i.id ?? uuid()
      if (db.album.some((x) => x.id === id)) return
      db.album.push({ ...i, id, couple_id: this.coupleId(db), created_at: this.now() })
    })
  }
  async listAlbum() {
    const db = this.read(); const cid = this.myMember(db)?.couple_id
    return db.album.filter((m) => m.couple_id === cid).sort((a, b) => b.created_at.localeCompare(a.created_at))
  }

  // ---- ajustes
  private settingsOf(db: DB): Settings {
    const cid = this.coupleId(db)
    return normalizeSettings(db.settings.find((s) => s.couple_id === cid) ?? { couple_id: cid })
  }
  async getSettings(): Promise<Settings> { return this.settingsOf(this.read()) }
  async saveSettings(s: Partial<Omit<Settings, 'couple_id'>>) {
    this.mutate((db) => {
      const cid = this.coupleId(db)
      const merged = normalizeSettings({ ...this.settingsOf(db), ...s, couple_id: cid })
      const i = db.settings.findIndex((x) => x.couple_id === cid)
      if (i >= 0) db.settings[i] = merged; else db.settings.push(merged)
    })
  }
  subscribeSettings(cb: (s: Settings) => void): Unsub { return this.watch(() => this.settingsOf(this.read()), cb) }

  // ---- estado ao vivo (Dois Narradores)
  subscribeSession<T>(game: SessionGameId, cb: (state: T | null) => void): Unsub {
    return this.watch(() => {
      const db = this.read(); const cid = this.myMember(db)?.couple_id
      return (db.sessions.find((s) => s.couple_id === cid && s.game === game)?.state ?? null) as T | null
    }, cb)
  }

  async updateSession<T>(game: SessionGameId, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null> {
    // localStorage é síncrono: ler-modificar-escrever dentro de uma única chamada é atômico o bastante entre abas.
    return this.mutate((db) => {
      const cid = this.coupleId(db)
      let row = db.sessions.find((s) => s.couple_id === cid && s.game === game)
      const prev = (row?.state ?? null) as T | null
      const next = typeof patch === 'function' ? patch(prev) : ({ ...(prev ?? {}), ...patch } as T)
      if (next === prev) return prev
      if (row) { row.state = next; row.updated_at = this.now() }
      else { row = { couple_id: cid, game, state: next, updated_at: this.now() }; db.sessions.push(row) }
      return next
    })
  }

  // ---- estado compartilhado genérico
  subscribeState<T>(game: GameId, key: string, cb: (state: T | null) => void): Unsub {
    checkKey(key)
    return this.watch(() => {
      const db = this.read(); const cid = this.myMember(db)?.couple_id
      return (db.states.find((s) => s.couple_id === cid && s.game === game && s.key === key)?.state ?? null) as T | null
    }, cb)
  }
  async updateState<T>(game: GameId, key: string, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null> {
    checkKey(key)
    return this.mutate((db) => {
      const cid = this.coupleId(db)
      let row = db.states.find((s) => s.couple_id === cid && s.game === game && s.key === key)
      const prev = (row?.state ?? null) as T | null
      const next = typeof patch === 'function' ? patch(prev) : ({ ...(prev ?? {}), ...patch } as T)
      if (next === prev) return prev
      if (row) { row.state = next; row.rev += 1; row.updated_at = this.now() }
      else { row = { couple_id: cid, game, key, state: next, rev: 1, updated_at: this.now() }; db.states.push(row) }
      return next
    })
  }
  async listStates<T>(game: GameId, keyPrefix = ''): Promise<{ key: string; state: T }[]> {
    const db = this.read(); const cid = this.coupleId(db)
    return db.states
      .filter((s) => s.couple_id === cid && s.game === game && s.key.startsWith(keyPrefix))
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((s) => ({ key: s.key, state: s.state as T }))
  }

  // ---- segredos
  private secretRows(db: DB, game: string, key: string): SecretRow[] {
    const cid = this.coupleId(db)
    return db.secrets.filter((s) => s.couple_id === cid && s.game === game && s.key === key)
  }
  async putSecret(game: GameId, key: string, payload: any, opts?: { revealAfter?: Date }) {
    checkKey(key)
    this.mutate((db) => {
      const me = this.meId(db)
      const rows = this.secretRows(db, game, key)
      if (rows.some((r) => r.revealed)) throw new SyncError('already', 'Isso já foi revelado.')
      const reveal_after = opts?.revealAfter ? opts.revealAfter.toISOString() : null
      const mine = rows.find((r) => r.member_id === me)
      if (mine) { mine.payload = payload; mine.reveal_after = reveal_after }
      else db.secrets.push({ couple_id: this.coupleId(db), game, key, member_id: me, payload, reveal_after, revealed: false, created_at: this.now() })
    })
  }
  async getMySecret<T>(game: GameId, key: string): Promise<T | null> {
    const db = this.read(); const me = this.meId(db)
    return (this.secretRows(db, game, key).find((r) => r.member_id === me)?.payload ?? null) as T | null
  }
  async secretStatus(game: GameId, key: string): Promise<string[]> {
    return this.secretRows(this.read(), game, key).map((r) => r.member_id)
  }
  async revealSecrets(game: GameId, key: string): Promise<boolean> {
    return this.mutate((db) => {
      const rows = this.secretRows(db, game, key)
      if (!rows.length) return false
      if (rows.some((r) => r.revealed)) return true
      const due = rows.some((r) => r.reveal_after && clockNow() >= Date.parse(r.reveal_after))
      if (new Set(rows.map((r) => r.member_id)).size >= 2 || due) { rows.forEach((r) => (r.revealed = true)); return true }
      return false
    })
  }
  async getRevealed<T>(game: GameId, key: string): Promise<Record<string, T>> {
    const rows = this.secretRows(this.read(), game, key)
    if (!rows.some((r) => r.revealed)) return {}
    return Object.fromEntries(rows.map((r) => [r.member_id, r.payload as T]))
  }
  subscribeSecrets<T>(game: GameId, key: string, cb: (v: SecretsView<T>) => void): Unsub {
    checkKey(key)
    return this.watch<SecretsView<T>>(() => {
      const db = this.read(); const me = this.meId(db)
      const rows = this.secretRows(db, game, key)
      const revealed = rows.some((r) => r.revealed)
      return {
        sent: rows.map((r) => r.member_id), revealed,
        mine: (rows.find((r) => r.member_id === me)?.payload ?? null) as T | null,
        all: revealed ? Object.fromEntries(rows.map((r) => [r.member_id, r.payload as T])) : {},
      }
    }, cb)
  }

  // ---- fotos
  async uploadPhoto(game: GameId, key: string, blob: Blob, opts: { secret?: boolean } = {}): Promise<Photo> {
    checkKey(key)
    const db0 = this.read(); const cid = this.coupleId(db0)
    const id = uuid()
    const photo: Photo = { id, couple_id: cid, game, key, owner_id: this.deviceId, path: `${cid}/${game}/${key}/${id}.jpg`, secret: !!opts.secret, created_at: this.now() }
    await this.blobs.put(photo.path, blob)
    this.mutate((db) => { db.photos.push(photo) })
    return photo
  }
  async listPhotos(game?: GameId, key?: string): Promise<Photo[]> {
    const db = this.read(); const cid = this.coupleId(db)
    return db.photos
      .filter((p) => p.couple_id === cid && (!game || p.game === game) && (key === undefined || p.key === key))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }
  async photoUrl(photo: Photo): Promise<string | null> {
    const db = this.read()
    if (photo.secret && photo.owner_id !== this.deviceId && !this.secretRows(db, photo.game, photo.key).some((r) => r.revealed)) return null
    const hit = this.urls.get(photo.path)
    if (hit) return hit
    const blob = await this.blobs.get(photo.path)
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    this.urls.set(photo.path, url)
    return url
  }
  subscribePhotos(cb: () => void): Unsub {
    return this.watch(() => { const db = this.read(); return [db.photos.length, db.secrets.filter((s) => s.revealed).length] }, () => cb())
  }

  // ---- prompts usados
  async markPromptsUsed(kind: PromptKind, ids: string[]) {
    this.mutate((db) => {
      const cid = this.coupleId(db)
      for (const prompt_id of ids) {
        if (!db.used.some((u) => u.couple_id === cid && u.kind === kind && u.prompt_id === prompt_id)) db.used.push({ couple_id: cid, kind, prompt_id, used_at: this.now() })
      }
    })
  }
  async listUsedPrompts(kind: PromptKind): Promise<Set<string>> {
    const db = this.read(); const cid = this.coupleId(db)
    return new Set(db.used.filter((u) => u.couple_id === cid && u.kind === kind).map((u) => u.prompt_id))
  }

  // ---- loja de vales
  private seedVouchers(db: DB, cid: string) {
    for (const d of DEFAULT_VOUCHERS) {
      const id = `${cid}:std:${d.slug}`
      if (!db.vouchers.some((v) => v.id === id)) db.vouchers.push({ id, couple_id: cid, title: d.title, price: d.price, icon: d.icon, created_by: null, custom: false })
    }
  }
  async listVouchers(): Promise<Voucher[]> {
    return this.mutate((db) => {
      const cid = this.coupleId(db)
      this.seedVouchers(db, cid)
      const order = DEFAULT_VOUCHERS.map((d) => `${cid}:std:${d.slug}`)
      return db.vouchers.filter((v) => v.couple_id === cid).sort((a, b) => {
        const ia = order.indexOf(a.id), ib = order.indexOf(b.id)
        if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
        return a.id.localeCompare(b.id)
      })
    })
  }
  async createVoucher(v: { title: string; price: number; icon?: string }): Promise<Voucher> {
    const title = v.title.trim()
    if (!title || title.length > 60) throw new SyncError('invalid', 'Dê um nome curto ao vale.')
    if (!Number.isInteger(v.price) || v.price < 1 || v.price > 1000) throw new SyncError('invalid', 'O preço vai de 1 a 1000 Carinhos.')
    return this.mutate((db) => {
      const cid = this.coupleId(db)
      const row: Voucher = { id: uuid(), couple_id: cid, title, price: v.price, icon: v.icon || 'gift', created_by: this.deviceId, custom: true }
      db.vouchers.push(row)
      return row
    })
  }
  async buyVoucher(voucherId: string): Promise<VoucherItem> {
    return this.mutate((db) => {
      const cid = this.coupleId(db)
      this.seedVouchers(db, cid)
      const v = db.vouchers.find((x) => x.id === voucherId && x.couple_id === cid)
      if (!v) throw new SyncError('not_found', 'Esse vale não existe.')
      const bal = db.txs.filter((t) => t.couple_id === cid && t.member_id === this.deviceId).reduce((a, t) => a + t.amount, 0)
      if (bal < v.price) throw new SyncError('invalid', `Faltam ${v.price - bal} Carinhos para este vale.`)
      const item: VoucherItem = { id: uuid(), couple_id: cid, voucher_id: v.id, owner_id: this.deviceId, bought_at: this.now(), redeemed_at: null, confirmed_at: null }
      db.items.push(item)
      db.txs.push({ id: `vale:${item.id}`, couple_id: cid, member_id: this.deviceId, amount: -v.price, reason: `Vale: ${v.title}`, game: 'vales', created_at: this.now() })
      return item
    })
  }
  async redeemVoucher(itemId: string): Promise<VoucherItem> {
    return this.mutate((db) => {
      const cid = this.coupleId(db)
      const it = db.items.find((x) => x.id === itemId && x.couple_id === cid)
      if (!it) throw new SyncError('not_found', 'Esse vale não existe.')
      if (it.owner_id !== this.deviceId) throw new SyncError('invalid', 'Só quem comprou pode usar o vale.')
      if (!it.redeemed_at) it.redeemed_at = this.now()
      return { ...it }
    })
  }
  async confirmVoucher(itemId: string): Promise<VoucherItem> {
    return this.mutate((db) => {
      const cid = this.coupleId(db)
      const it = db.items.find((x) => x.id === itemId && x.couple_id === cid)
      if (!it) throw new SyncError('not_found', 'Esse vale não existe.')
      if (it.owner_id === this.deviceId) throw new SyncError('invalid', 'Quem confirma é o outro.')
      if (!it.redeemed_at) throw new SyncError('invalid', 'Ainda não pediram para usar este vale.')
      if (!it.confirmed_at) it.confirmed_at = this.now()
      return { ...it }
    })
  }
  async listVoucherItems(): Promise<VoucherItem[]> {
    const db = this.read(); const cid = this.coupleId(db)
    return db.items.filter((x) => x.couple_id === cid).sort((a, b) => b.bought_at.localeCompare(a.bought_at))
  }
  subscribeVouchers(cb: () => void): Unsub {
    return this.watch(() => { const db = this.read(); return [db.vouchers.length, db.items] }, () => cb())
  }
}
