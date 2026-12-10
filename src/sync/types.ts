// Modelo de dados e interface única de sincronização (ver PLANO.md).

export interface Couple { id: string; code: string; created_at: string }
export interface Member { id: string; couple_id: string; nickname: string; color: string; joined_at: string }
export interface WalletTx {
  id: string; couple_id: string; member_id: string; amount: number
  reason: string; game: string; created_at: string
}
export interface Match {
  id: string; couple_id: string; game: GameId; winner_member_id: string | null
  data: Record<string, any>; created_at: string
}
export interface AlbumItem {
  id: string; couple_id: string; kind: 'conto' | 'foto'; title: string
  payload: Record<string, any>; created_at: string
}
export interface Settings { couple_id: string; notify_from: string; notify_to: string }

export type GameId = 'narradores'

/** Foto do casal inteira: membros + saldo (soma de wallet_tx). */
export interface CoupleSnapshot {
  couple: Couple | null
  members: Member[]
  txs: WalletTx[]
  balances: Record<string, number>
}

export type Unsub = () => void
export type NewTx = Omit<WalletTx, 'couple_id' | 'created_at' | 'id'> & { id?: string }
export type NewMatch = Omit<Match, 'couple_id' | 'created_at' | 'id'> & { id?: string }
export type NewAlbumItem = Omit<AlbumItem, 'couple_id' | 'created_at' | 'id'> & { id?: string }

export interface SyncAdapter {
  readonly mode: 'demo' | 'supabase'
  /** Resolve quando a identidade (e, no Supabase, a auth anônima) estiver pronta. */
  ready(): Promise<void>
  me(): Member | null
  createCouple(nickname: string): Promise<{ couple: Couple; code: string }>
  joinCouple(code: string, nickname: string): Promise<Couple>   // erro se cheio/inexistente
  leaveCouple(): Promise<void>
  updateNickname(nickname: string): Promise<void>
  subscribeCouple(cb: (snap: CoupleSnapshot) => void): Unsub     // members + saldo
  addTx(tx: NewTx): Promise<void>
  balance(memberId: string): number
  saveMatch(m: NewMatch): Promise<void>
  listMatches(): Promise<Match[]>
  addAlbumItem(i: NewAlbumItem): Promise<void>
  listAlbum(): Promise<AlbumItem[]>
  getSettings(): Promise<Settings>
  saveSettings(s: Partial<Omit<Settings, 'couple_id'>>): Promise<void>
  // Estado ao vivo genérico, reaproveitável pelos próximos jogos.
  subscribeSession<T = any>(game: GameId, cb: (state: T | null) => void): Unsub
  /** patch (merge raso) ou função pura (prev)=>next. Atômico (compare-and-swap). Retornar `prev` = sem mudança. */
  updateSession<T = any>(game: GameId, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null>
}

export class SyncError extends Error {
  constructor(public code: 'not_found' | 'full' | 'no_couple' | 'invalid' | 'network' | 'already', message: string) {
    super(message)
  }
}

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sem 0/O/1/I
export const MEMBER_COLORS = ['#f2a65a', '#ee7b6a']
export const DEFAULT_SETTINGS = { notify_from: '19:00', notify_to: '22:30' }

export function randomCode(len = 6): string {
  const a = new Uint32Array(len)
  crypto.getRandomValues(a)
  return Array.from(a, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join('')
}
export function normalizeCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '')
}
export function uuid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
}
