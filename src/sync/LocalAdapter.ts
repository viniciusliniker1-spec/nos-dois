import {
  CODE_ALPHABET, DEFAULT_SETTINGS, MEMBER_COLORS, SyncError, normalizeCode, randomCode, uuid,
} from './types'
import type {
  AlbumItem, Couple, CoupleSnapshot, GameId, Match, Member, NewAlbumItem, NewMatch, NewTx,
  Settings, SyncAdapter, Unsub, WalletTx,
} from './types'

/**
 * Modo demo: "banco" em localStorage compartilhado entre abas + BroadcastChannel.
 * Duas abas do mesmo navegador = dois celulares. A identidade (deviceId) fica em
 * sessionStorage (por aba), senão as duas abas seriam a mesma pessoa.
 */
interface DB {
  couples: Couple[]; members: Member[]; txs: WalletTx[]; matches: Match[]
  album: AlbumItem[]; settings: Settings[]; sessions: { couple_id: string; game: string; state: any; updated_at: string }[]
}
const DB_KEY = 'nd:db'
const DEVICE_KEY = 'nd:device'
const empty = (): DB => ({ couples: [], members: [], txs: [], matches: [], album: [], settings: [], sessions: [] })

export class LocalAdapter implements SyncAdapter {
  readonly mode = 'demo' as const
  private bc: BroadcastChannel | null = null
  private listeners = new Set<() => void>()
  private deviceId: string

  constructor() {
    let id = sessionStorage.getItem(DEVICE_KEY)
    if (!id) { id = uuid(); sessionStorage.setItem(DEVICE_KEY, id) }
    this.deviceId = id
    try {
      this.bc = new BroadcastChannel('nd:sync')
      this.bc.onmessage = () => this.emit()
    } catch { /* sem BroadcastChannel: cai no evento storage */ }
    window.addEventListener('storage', (e) => { if (e.key === DB_KEY) this.emit() })
  }

  // ---- infra
  private read(): DB { try { return { ...empty(), ...JSON.parse(localStorage.getItem(DB_KEY) || '{}') } } catch { return empty() } }
  private write(db: DB) { localStorage.setItem(DB_KEY, JSON.stringify(db)); this.bc?.postMessage(1); this.emit() }
  private mutate<R>(fn: (db: DB) => R): R { const db = this.read(); const r = fn(db); this.write(db); return r }
  private emit() { this.listeners.forEach((l) => l()) }
  private now() { return new Date().toISOString() }
  private myMember(db = this.read()): Member | undefined { return db.members.find((m) => m.id === this.deviceId) }
  private coupleId(db = this.read()): string {
    const m = this.myMember(db)
    if (!m) throw new SyncError('no_couple', 'Você ainda não está em um casal.')
    return m.couple_id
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
    this.mutate((db) => {
      const m = this.myMember(db)
      if (!m) return
      db.members = db.members.filter((x) => x.id !== m.id)
      if (!db.members.some((x) => x.couple_id === m.couple_id)) {
        const id = m.couple_id
        db.couples = db.couples.filter((c) => c.id !== id)
        db.txs = db.txs.filter((x) => x.couple_id !== id)
        db.matches = db.matches.filter((x) => x.couple_id !== id)
        db.album = db.album.filter((x) => x.couple_id !== id)
        db.settings = db.settings.filter((x) => x.couple_id !== id)
        db.sessions = db.sessions.filter((x) => x.couple_id !== id)
      }
    })
    sessionStorage.removeItem(DEVICE_KEY)
    this.deviceId = uuid(); sessionStorage.setItem(DEVICE_KEY, this.deviceId)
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
    let last = ''
    const fire = () => {
      const s = this.snapshot()
      const key = JSON.stringify(s)
      if (key !== last) { last = key; cb(s) }
    }
    this.listeners.add(fire)
    fire()
    return () => this.listeners.delete(fire)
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
  async getSettings(): Promise<Settings> {
    const db = this.read(); const cid = this.coupleId(db)
    return db.settings.find((s) => s.couple_id === cid) ?? { couple_id: cid, ...DEFAULT_SETTINGS }
  }
  async saveSettings(s: Partial<Omit<Settings, 'couple_id'>>) {
    this.mutate((db) => {
      const cid = this.coupleId(db)
      const cur = db.settings.find((x) => x.couple_id === cid)
      if (cur) Object.assign(cur, s); else db.settings.push({ couple_id: cid, ...DEFAULT_SETTINGS, ...s })
    })
  }

  // ---- estado ao vivo
  subscribeSession<T>(game: GameId, cb: (state: T | null) => void): Unsub {
    let last: string | undefined
    const fire = () => {
      const db = this.read(); const cid = this.myMember(db)?.couple_id
      const st = db.sessions.find((s) => s.couple_id === cid && s.game === game)?.state ?? null
      const key = JSON.stringify(st)
      if (key !== last) { last = key; cb(st) }
    }
    this.listeners.add(fire)
    fire()
    return () => this.listeners.delete(fire)
  }

  async updateSession<T>(game: GameId, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null> {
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
}
