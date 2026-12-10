import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js'
import { MEMBER_COLORS, SyncError, checkKey, normalizeCode, normalizeSettings, uuid } from './types'
import type {
  AlbumItem, Couple, CoupleSnapshot, GameId, Match, Member, NewAlbumItem, NewMatch, NewTx, Photo, PromptKind,
  SecretsView, SessionGameId, Settings, SyncAdapter, Unsub, Voucher, VoucherItem, WalletTx,
} from './types'

// jogo -> tabela de estado ao vivo antigo (só o Dois Narradores; os demais usam game_state)
const SESSION_TABLE: Record<SessionGameId, string> = { narradores: 'narr_sessions' }
const BUCKET = 'fotos'

/** Produção: Postgres + Realtime. Auth anônima (sem login). NÃO testado contra um projeto real nesta entrega. */
export class SupabaseAdapter implements SyncAdapter {
  readonly mode = 'supabase' as const
  private sb: SupabaseClient
  private uid: string | null = null
  private member: Member | null = null
  private snap: CoupleSnapshot = { couple: null, members: [], txs: [], balances: {} }
  private readyP: Promise<void>

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } })
    this.readyP = this.init()
  }

  private async init() {
    let { data } = await this.sb.auth.getSession()
    if (!data.session) {
      const r = await this.sb.auth.signInAnonymously()
      if (r.error) throw new SyncError('network', 'Não consegui entrar no servidor: ' + r.error.message)
      data = { session: r.data.session }
    }
    this.uid = data.session!.user.id
    await this.refreshSnapshot()
  }
  ready() { return this.readyP }
  private listeners = new Set<(snap: CoupleSnapshot) => void>()
  private async pushSnapshot() { const s = await this.refreshSnapshot(); this.listeners.forEach((l) => l(s)) }
  me() { return this.member }

  private fail(e: { message?: string } | null | undefined): never {
    const msg = e?.message ?? 'erro'
    if (/not_found/.test(msg)) throw new SyncError('not_found', 'Não achei nenhum casal com esse código.')
    if (/full/.test(msg)) throw new SyncError('full', 'Esse casal já está completo.')
    if (/already_revealed/.test(msg)) throw new SyncError('already', 'Isso já foi revelado.')
    if (/insufficient/.test(msg)) throw new SyncError('invalid', 'Você não tem Carinhos suficientes para este vale.')
    if (/voucher_/.test(msg)) throw new SyncError('invalid', 'Não foi possível usar este vale agora.')
    if (/already/.test(msg)) throw new SyncError('already', 'Você já está em um casal.')
    throw new SyncError('network', msg)
  }
  private cid(): string {
    if (!this.member) throw new SyncError('no_couple', 'Você ainda não está em um casal.')
    return this.member.couple_id
  }

  // ---- snapshot
  private async refreshSnapshot(): Promise<CoupleSnapshot> {
    const { data: ms } = await this.sb.from('members').select('*').order('joined_at')
    const members = (ms ?? []) as Member[]
    this.member = members.find((m) => m.id === this.uid) ?? null
    if (!this.member) {
      this.snap = { couple: null, members: [], txs: [], balances: {} }
      return this.snap
    }
    const [{ data: c }, { data: t }] = await Promise.all([
      this.sb.from('couples').select('*').eq('id', this.member.couple_id).single(),
      this.sb.from('wallet_tx').select('*').order('created_at'),
    ])
    const txs = (t ?? []) as WalletTx[]
    const balances: Record<string, number> = {}
    members.forEach((m) => (balances[m.id] = 0))
    txs.forEach((x) => (balances[x.member_id] = (balances[x.member_id] ?? 0) + x.amount))
    this.snap = { couple: (c as Couple) ?? null, members, txs, balances }
    return this.snap
  }

  // ---- casal
  async createCouple(nickname: string) {
    await this.ready()
    if (!nickname.trim()) throw new SyncError('invalid', 'Escolha um apelido.')
    const { data, error } = await this.sb.rpc('create_couple', { p_nickname: nickname.trim(), p_color: MEMBER_COLORS[0] })
    if (error) this.fail(error)
    await this.pushSnapshot()
    const couple = data as Couple
    return { couple, code: couple.code }
  }
  async joinCouple(code: string, nickname: string) {
    await this.ready()
    if (!nickname.trim()) throw new SyncError('invalid', 'Escolha um apelido.')
    const { data, error } = await this.sb.rpc('join_couple', { p_code: normalizeCode(code), p_nickname: nickname.trim(), p_color: MEMBER_COLORS[1] })
    if (error) this.fail(error)
    await this.pushSnapshot()
    return data as Couple
  }
  async leaveCouple() {
    const { error } = await this.sb.rpc('leave_couple')
    if (error) this.fail(error)
    this.member = null
    await this.pushSnapshot()
  }
  async updateNickname(nickname: string) {
    if (!nickname.trim()) throw new SyncError('invalid', 'Escolha um apelido.')
    const { error } = await this.sb.from('members').update({ nickname: nickname.trim() }).eq('id', this.uid!)
    if (error) this.fail(error)
    await this.pushSnapshot()
  }

  subscribeCouple(cb: (snap: CoupleSnapshot) => void): Unsub {
    let ch: RealtimeChannel | null = null
    let dead = false
    const pull = async () => { const s = await this.refreshSnapshot(); if (!dead) cb(s) }
    const listener = (s: CoupleSnapshot) => { if (!dead) cb(s) }
    this.listeners.add(listener)
    this.ready().then(async () => {
      if (dead) return
      await pull()
      // Sem filtro de coluna: o RLS já limita ao casal do usuário.
      ch = this.sb.channel('couple-' + uuid())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, pull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'wallet_tx' }, pull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, pull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'album_items' }, pull)
        .subscribe((status) => { if (status === 'SUBSCRIBED') void pull() })
    }).catch(() => {})
    return () => { dead = true; this.listeners.delete(listener); if (ch) this.sb.removeChannel(ch) }
  }
  balance(memberId: string) { return this.snap.balances[memberId] ?? 0 }

  // ---- carteira / partidas / álbum (inserts idempotentes por id)
  async addTx(tx: NewTx) {
    const row = { ...tx, id: tx.id ?? uuid(), couple_id: this.cid() }
    const { error } = await this.sb.from('wallet_tx').upsert(row, { onConflict: 'id', ignoreDuplicates: true })
    if (error) this.fail(error)
  }
  async saveMatch(m: NewMatch) {
    const row = { ...m, id: m.id ?? uuid(), couple_id: this.cid() }
    const { error } = await this.sb.from('matches').upsert(row, { onConflict: 'id', ignoreDuplicates: true })
    if (error) this.fail(error)
  }
  async listMatches() {
    const { data, error } = await this.sb.from('matches').select('*').order('created_at', { ascending: false })
    if (error) this.fail(error)
    return (data ?? []) as Match[]
  }
  async addAlbumItem(i: NewAlbumItem) {
    const row = { ...i, id: i.id ?? uuid(), couple_id: this.cid() }
    const { error } = await this.sb.from('album_items').upsert(row, { onConflict: 'id', ignoreDuplicates: true })
    if (error) this.fail(error)
  }
  async listAlbum() {
    const { data, error } = await this.sb.from('album_items').select('*').order('created_at', { ascending: false })
    if (error) this.fail(error)
    return (data ?? []) as AlbumItem[]
  }

  // ---- ajustes
  async getSettings(): Promise<Settings> {
    const cid = this.cid()
    const { data } = await this.sb.from('settings').select('*').eq('couple_id', cid).maybeSingle()
    return normalizeSettings({ ...(data as Partial<Settings> | null), couple_id: cid })
  }
  async saveSettings(s: Partial<Omit<Settings, 'couple_id'>>) {
    const cid = this.cid()
    const cur = await this.getSettings()
    const { error } = await this.sb.from('settings').upsert(normalizeSettings({ ...cur, ...s, couple_id: cid }))
    if (error) this.fail(error)
  }
  subscribeSettings(cb: (s: Settings) => void): Unsub {
    return this.watch('settings', undefined, async () => { cb(await this.getSettings()) })
  }

  /** Canal Realtime que chama `pull` agora, a cada mudança da tabela e ao (re)conectar. RLS já filtra pelo casal. */
  private watch(table: string, filter: string | undefined, pull: () => Promise<void>, onEvent?: (p: any) => boolean): Unsub {
    let ch: RealtimeChannel | null = null
    let dead = false
    const safe = () => { if (!dead) pull().catch(() => {}) }
    this.ready().then(() => {
      if (dead || !this.member) return
      safe()
      ch = this.sb.channel(`${table}-${uuid()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, (p: any) => { if (!dead && !(onEvent && onEvent(p))) safe() })
        .subscribe((status) => { if (status === 'SUBSCRIBED') safe() })
    }).catch(() => {})
    return () => { dead = true; if (ch) this.sb.removeChannel(ch) }
  }

  /** Compare-and-swap em `rev` (mesmo esquema do narr_sessions). `match` identifica a linha. */
  private async cas<T>(table: string, match: Record<string, string>, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null> {
    const cid = this.cid()
    for (let attempt = 0; attempt < 8; attempt++) {
      let q = this.sb.from(table).select('state, rev').eq('couple_id', cid)
      for (const [k, v] of Object.entries(match)) q = q.eq(k, v)
      const { data: row, error } = await q.maybeSingle()
      if (error) this.fail(error)
      const prev = (row?.state ?? null) as T | null
      const next = typeof patch === 'function' ? patch(prev) : ({ ...(prev ?? {}), ...patch } as T)
      if (next === prev) return prev
      if (!row) {
        const { error: e } = await this.sb.from(table).insert({ couple_id: cid, ...match, state: next, rev: 1 })
        if (!e) return next
        continue // alguém criou antes: tenta de novo
      }
      let u = this.sb.from(table).update({ state: next, rev: row.rev + 1, updated_at: new Date().toISOString() }).eq('couple_id', cid)
      for (const [k, v] of Object.entries(match)) u = u.eq(k, v)
      const { data: upd, error: e2 } = await u.eq('rev', row.rev).select('rev')
      if (e2) this.fail(e2)
      if (upd && upd.length) return next
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 80))
    }
    throw new SyncError('network', 'Conflito de sincronização. Tente de novo.')
  }

  // ---- estado ao vivo (Dois Narradores)
  subscribeSession<T>(game: SessionGameId, cb: (state: T | null) => void): Unsub {
    const table = SESSION_TABLE[game]
    return this.watch(table, undefined, async () => {
      const { data } = await this.sb.from(table).select('state').eq('couple_id', this.cid()).maybeSingle()
      cb((data?.state as T) ?? null)
    }, (p) => { const st = p?.new?.state; if (st) { cb(st as T); return true } return false }) // caminho rápido: usa o próprio evento
  }
  async updateSession<T>(game: SessionGameId, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null> {
    return this.cas<T>(SESSION_TABLE[game], {}, patch)
  }

  // ---- estado compartilhado genérico (game_state)
  subscribeState<T>(game: GameId, key: string, cb: (state: T | null) => void): Unsub {
    checkKey(key)
    return this.watch('game_state', `game=eq.${game}`, async () => {
      const { data } = await this.sb.from('game_state').select('state').eq('couple_id', this.cid()).eq('game', game).eq('key', key).maybeSingle()
      cb((data?.state as T) ?? null)
    })
  }
  async updateState<T>(game: GameId, key: string, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null> {
    checkKey(key)
    return this.cas<T>('game_state', { game, key }, patch)
  }
  async listStates<T>(game: GameId, keyPrefix = ''): Promise<{ key: string; state: T }[]> {
    let q = this.sb.from('game_state').select('key, state').eq('couple_id', this.cid()).eq('game', game).order('key')
    if (keyPrefix) q = q.like('key', keyPrefix.replace(/[%_\\]/g, (c) => '\\' + c) + '%')
    const { data, error } = await q
    if (error) this.fail(error)
    return (data ?? []).map((r: any) => ({ key: r.key as string, state: r.state as T }))
  }

  // ---- segredos (RLS: o parceiro só lê depois de `revealed`)
  async putSecret(game: GameId, key: string, payload: any, opts?: { revealAfter?: Date }) {
    checkKey(key)
    const row = {
      couple_id: this.cid(), game, key, member_id: this.uid!, payload,
      reveal_after: opts?.revealAfter ? opts.revealAfter.toISOString() : null, revealed: false,
    }
    const { error } = await this.sb.from('secrets').upsert(row, { onConflict: 'couple_id,game,key,member_id' })
    if (error) {
      // a policy só deixa escrever enquanto revealed = false
      if (/row-level security/i.test(error.message)) throw new SyncError('already', 'Isso já foi revelado.')
      this.fail(error)
    }
  }
  async getMySecret<T>(game: GameId, key: string): Promise<T | null> {
    const { data, error } = await this.sb.from('secrets').select('payload').eq('couple_id', this.cid()).eq('game', game).eq('key', key).eq('member_id', this.uid!).maybeSingle()
    if (error) this.fail(error)
    return (data?.payload ?? null) as T | null
  }
  async secretStatus(game: GameId, key: string): Promise<string[]> {
    const { data, error } = await this.sb.rpc('secret_status', { p_game: game, p_key: key })
    if (error) this.fail(error)
    return (data ?? []) as string[]
  }
  async revealSecrets(game: GameId, key: string): Promise<boolean> {
    const { data, error } = await this.sb.rpc('reveal_secrets', { p_game: game, p_key: key })
    if (error) this.fail(error)
    return !!data
  }
  async getRevealed<T>(game: GameId, key: string): Promise<Record<string, T>> {
    const { data, error } = await this.sb.from('secrets').select('member_id, payload').eq('couple_id', this.cid()).eq('game', game).eq('key', key).eq('revealed', true)
    if (error) this.fail(error)
    return Object.fromEntries((data ?? []).map((r: any) => [r.member_id as string, r.payload as T]))
  }
  subscribeSecrets<T>(game: GameId, key: string, cb: (v: SecretsView<T>) => void): Unsub {
    checkKey(key)
    return this.watch('secrets', `game=eq.${game}`, async () => {
      const [sent, rows] = await Promise.all([
        this.secretStatus(game, key),
        this.sb.from('secrets').select('member_id, payload, revealed').eq('couple_id', this.cid()).eq('game', game).eq('key', key),
      ])
      const list = (rows.data ?? []) as { member_id: string; payload: T; revealed: boolean }[]
      const revealed = list.some((r) => r.revealed)
      cb({
        sent, revealed,
        mine: list.find((r) => r.member_id === this.uid)?.payload ?? null,
        all: revealed ? Object.fromEntries(list.map((r) => [r.member_id, r.payload])) : {},
      })
    })
  }

  // ---- fotos (bucket privado `fotos`, caminho {couple_id}/{game}/{key}/{id}.jpg)
  async uploadPhoto(game: GameId, key: string, blob: Blob, opts: { secret?: boolean } = {}): Promise<Photo> {
    checkKey(key)
    const cid = this.cid()
    const id = uuid()
    const path = `${cid}/${game}/${key}/${id}.jpg`
    const up = await this.sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false })
    if (up.error) this.fail(up.error)
    const row = { id, couple_id: cid, game, key, owner_id: this.uid!, path, secret: !!opts.secret }
    const { data, error } = await this.sb.from('photos').insert(row).select('*').single()
    if (error) {
      void this.sb.storage.from(BUCKET).remove([path])
      this.fail(error)
    }
    return data as Photo
  }
  async listPhotos(game?: GameId, key?: string): Promise<Photo[]> {
    let q = this.sb.from('photos').select('*').eq('couple_id', this.cid()).order('created_at', { ascending: false })
    if (game) q = q.eq('game', game)
    if (key !== undefined) q = q.eq('key', key)
    const { data, error } = await q
    if (error) this.fail(error)
    return (data ?? []) as Photo[]
  }
  private signed = new Map<string, { url: string; exp: number }>()
  async photoUrl(photo: Photo): Promise<string | null> {
    const hit = this.signed.get(photo.path)
    if (hit && hit.exp > Date.now()) return hit.url
    const { data, error } = await this.sb.storage.from(BUCKET).createSignedUrl(photo.path, 3600)
    if (error || !data?.signedUrl) return null // trancada (RLS do Storage) ou ainda não disponível
    this.signed.set(photo.path, { url: data.signedUrl, exp: Date.now() + 50 * 60 * 1000 })
    return data.signedUrl
  }
  subscribePhotos(cb: () => void): Unsub {
    const a = this.watch('photos', undefined, async () => cb())
    const b = this.watch('secrets', undefined, async () => cb()) // revelar um segredo destranca fotos
    return () => { a(); b() }
  }

  // ---- prompts usados
  async markPromptsUsed(kind: PromptKind, ids: string[]) {
    if (!ids.length) return
    const cid = this.cid()
    const rows = ids.map((prompt_id) => ({ couple_id: cid, kind, prompt_id }))
    const { error } = await this.sb.from('used_prompts').upsert(rows, { onConflict: 'couple_id,kind,prompt_id', ignoreDuplicates: true })
    if (error) this.fail(error)
  }
  async listUsedPrompts(kind: PromptKind): Promise<Set<string>> {
    const out = new Set<string>()
    for (let from = 0; ; from += 1000) { // PostgREST devolve no máximo 1000 linhas por vez
      const { data, error } = await this.sb.from('used_prompts').select('prompt_id').eq('couple_id', this.cid()).eq('kind', kind).order('used_at').range(from, from + 999)
      if (error) this.fail(error)
      for (const r of data ?? []) out.add((r as any).prompt_id)
      if (!data || data.length < 1000) break
    }
    return out
  }

  // ---- loja de vales (compra, uso e confirmação passam por funções no banco: atômicas e com regras)
  private seeded = false
  async listVouchers(): Promise<Voucher[]> {
    if (!this.seeded) {
      const { error: e } = await this.sb.rpc('seed_vouchers')
      if (e) this.fail(e)
      this.seeded = true
    }
    const { data, error } = await this.sb.from('vouchers').select('*').eq('couple_id', this.cid()).order('custom').order('price')
    if (error) this.fail(error)
    return (data ?? []) as Voucher[]
  }
  async createVoucher(v: { title: string; price: number; icon?: string }): Promise<Voucher> {
    const title = v.title.trim()
    if (!title || title.length > 60) throw new SyncError('invalid', 'Dê um nome curto ao vale.')
    if (!Number.isInteger(v.price) || v.price < 1 || v.price > 1000) throw new SyncError('invalid', 'O preço vai de 1 a 1000 Carinhos.')
    const row = { id: uuid(), couple_id: this.cid(), title, price: v.price, icon: v.icon || 'gift', created_by: this.uid!, custom: true }
    const { data, error } = await this.sb.from('vouchers').insert(row).select('*').single()
    if (error) this.fail(error)
    return data as Voucher
  }
  async buyVoucher(voucherId: string): Promise<VoucherItem> {
    const { data, error } = await this.sb.rpc('buy_voucher', { p_voucher_id: voucherId, p_item_id: uuid() })
    if (error) this.fail(error)
    await this.pushSnapshot() // saldo mudou
    return data as VoucherItem
  }
  async redeemVoucher(itemId: string): Promise<VoucherItem> {
    const { data, error } = await this.sb.rpc('redeem_voucher', { p_item_id: itemId })
    if (error) this.fail(error)
    return data as VoucherItem
  }
  async confirmVoucher(itemId: string): Promise<VoucherItem> {
    const { data, error } = await this.sb.rpc('confirm_voucher', { p_item_id: itemId })
    if (error) this.fail(error)
    return data as VoucherItem
  }
  async listVoucherItems(): Promise<VoucherItem[]> {
    const { data, error } = await this.sb.from('voucher_items').select('*').eq('couple_id', this.cid()).order('bought_at', { ascending: false })
    if (error) this.fail(error)
    return (data ?? []) as VoucherItem[]
  }
  subscribeVouchers(cb: () => void): Unsub {
    const a = this.watch('voucher_items', undefined, async () => cb())
    const b = this.watch('vouchers', undefined, async () => cb())
    return () => { a(); b() }
  }
}
