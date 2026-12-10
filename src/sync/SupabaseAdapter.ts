import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js'
import { DEFAULT_SETTINGS, MEMBER_COLORS, SyncError, normalizeCode, uuid } from './types'
import type {
  AlbumItem, Couple, CoupleSnapshot, GameId, Match, Member, NewAlbumItem, NewMatch, NewTx,
  Settings, SyncAdapter, Unsub, WalletTx,
} from './types'

// game -> tabela de estado ao vivo (um jogo novo = uma linha aqui + uma tabela no schema.sql)
const SESSION_TABLE: Record<GameId, string> = { narradores: 'narr_sessions' }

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
    return (data as Settings) ?? { couple_id: cid, ...DEFAULT_SETTINGS }
  }
  async saveSettings(s: Partial<Omit<Settings, 'couple_id'>>) {
    const cid = this.cid()
    const cur = await this.getSettings()
    const { error } = await this.sb.from('settings').upsert({ ...cur, ...s, couple_id: cid })
    if (error) this.fail(error)
  }

  // ---- estado ao vivo
  subscribeSession<T>(game: GameId, cb: (state: T | null) => void): Unsub {
    const table = SESSION_TABLE[game]
    let ch: RealtimeChannel | null = null
    let dead = false
    const pull = async () => {
      const { data } = await this.sb.from(table).select('state').eq('couple_id', this.cid()).maybeSingle()
      if (!dead) cb((data?.state as T) ?? null)
    }
    this.ready().then(async () => {
      if (dead || !this.member) return
      await pull()
      ch = this.sb.channel(`${table}-${uuid()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, (p: any) => {
          const st = p.new?.state
          if (!dead) { if (st) cb(st as T); else void pull() }
        })
        // ao conectar (ou reconectar), busca de novo: cobre o que mudou antes da conexão
        .subscribe((status) => { if (status === 'SUBSCRIBED') void pull() })
    }).catch(() => {})
    return () => { dead = true; if (ch) this.sb.removeChannel(ch) }
  }

  async updateSession<T>(game: GameId, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null> {
    const table = SESSION_TABLE[game]
    const cid = this.cid()
    for (let attempt = 0; attempt < 8; attempt++) {
      const { data: row, error } = await this.sb.from(table).select('state, rev').eq('couple_id', cid).maybeSingle()
      if (error) this.fail(error)
      const prev = (row?.state ?? null) as T | null
      const next = typeof patch === 'function' ? patch(prev) : ({ ...(prev ?? {}), ...patch } as T)
      if (next === prev) return prev
      if (!row) {
        const { error: e } = await this.sb.from(table).insert({ couple_id: cid, state: next, rev: 1 })
        if (!e) return next
        continue // alguém criou antes: tenta de novo
      }
      // compare-and-swap em `rev`
      const { data: upd, error: e2 } = await this.sb.from(table)
        .update({ state: next, rev: row.rev + 1, updated_at: new Date().toISOString() })
        .eq('couple_id', cid).eq('rev', row.rev).select('rev')
      if (e2) this.fail(e2)
      if (upd && upd.length) return next
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 80))
    }
    throw new SyncError('network', 'Conflito de sincronização. Tente de novo.')
  }
}
