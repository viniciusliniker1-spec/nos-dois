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
export interface Settings {
  couple_id: string; notify_from: string; notify_to: string
  /** Fuso IANA do casal (ex.: America/Sao_Paulo). Toda regra de "até as 22h" usa este fuso. */
  timezone: string
  /** Cômodos da casa (Detetive da Casa). */
  rooms: string[]
  /** Ids canônicos dos ingredientes que o casal tem em casa (Cozinha às Cegas). */
  fridge: string[]
  /** Cidade do casal (Encontro às Cegas Cruzado). */
  city: string
}

export const GAME_IDS = ['narradores', 'detetive', 'leilao', 'bolao', 'cozinha', 'encontro'] as const
export type GameId = typeof GAME_IDS[number]
/** Jogos que usam a tabela `narr_sessions` (estado ao vivo antigo). Os demais usam `game_state`. */
export type SessionGameId = 'narradores'

/** Foto guardada (Supabase Storage em produção, IndexedDB no demo). Caminho: {couple_id}/{game}/{key}/{id}.jpg */
export interface Photo {
  id: string; couple_id: string; game: GameId; key: string; owner_id: string
  path: string; secret: boolean; created_at: string
}

/** Vale da loja. `icon` é o nome de um ícone SVG do app (nunca emoji). */
export interface Voucher {
  id: string; couple_id: string; title: string; price: number; icon: string
  created_by: string | null; custom: boolean
}
export interface VoucherItem {
  id: string; couple_id: string; voucher_id: string; owner_id: string
  bought_at: string; redeemed_at: string | null; confirmed_at: string | null
}

/** O que a pessoa enxerga de um segredo (ver SyncAdapter.subscribeSecrets). */
export interface SecretsView<T = any> {
  /** member_ids que já enviaram (sem payload). */
  sent: string[]
  revealed: boolean
  /** O que EU enviei (sempre legível para mim). */
  mine: T | null
  /** Payload de cada um, só depois da revelação; vazio antes. */
  all: Record<string, T>
}

export type PromptKind = 'premise' | 'goal'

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
  /** Avisa quando os ajustes do casal mudam (inclusive pelo outro aparelho). */
  subscribeSettings(cb: (s: Settings) => void): Unsub

  // Estado ao vivo do Dois Narradores (tabela narr_sessions). Os outros jogos usam subscribeState/updateState.
  subscribeSession<T = any>(game: SessionGameId, cb: (state: T | null) => void): Unsub
  /** patch (merge raso) ou função pura (prev)=>next. Atômico (compare-and-swap). Retornar `prev` = sem mudança. */
  updateSession<T = any>(game: SessionGameId, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null>

  // ---- estado compartilhado genérico (tabela game_state): os dois leem e escrevem.
  // `key` identifica a instância (ex.: '2026-12-10', '2026-W51'); não pode conter '/'.
  subscribeState<T = any>(game: GameId, key: string, cb: (state: T | null) => void): Unsub
  /** patch (merge raso) ou função pura (prev)=>next. Atômico (compare-and-swap por `rev`). Retornar `prev` = sem mudança. */
  updateState<T = any>(game: GameId, key: string, patch: Partial<T> | ((prev: T | null) => T | null)): Promise<T | null>
  /** Todos os estados do jogo cuja chave começa por `keyPrefix` ('' = todos), ordenados pela chave. */
  listStates<T = any>(game: GameId, keyPrefix?: string): Promise<{ key: string; state: T }[]>

  // ---- segredos de verdade: o parceiro NÃO consegue ler antes da revelação (RLS no Supabase; no demo, só a UI esconde).
  /** Grava/substitui o MEU segredo. Erro ('already') se aquela chave já foi revelada. */
  putSecret(game: GameId, key: string, payload: any, opts?: { revealAfter?: Date }): Promise<void>
  getMySecret<T = any>(game: GameId, key: string): Promise<T | null>
  /** member_ids que já enviaram (sem payload): para "Beto já enviou". */
  secretStatus(game: GameId, key: string): Promise<string[]>
  /** Revela se os 2 já enviaram OU se passou `revealAfter` de alguma linha. Devolve true se está revelado (agora ou antes). */
  revealSecrets(game: GameId, key: string): Promise<boolean>
  /** Payload de cada um por member_id; vazio se ainda não revelado. */
  getRevealed<T = any>(game: GameId, key: string): Promise<Record<string, T>>
  /** Chama `cb` agora e a cada mudança (envio do outro, revelação). */
  subscribeSecrets<T = any>(game: GameId, key: string, cb: (v: SecretsView<T>) => void): Unsub

  // ---- fotos
  /** `blob` já deve vir comprimido (lib/image.ts). `secret`: o parceiro só vê depois que o segredo `game/key` for revelado. */
  uploadPhoto(game: GameId, key: string, blob: Blob, opts?: { secret?: boolean }): Promise<Photo>
  listPhotos(game?: GameId, key?: string): Promise<Photo[]>
  /** URL para mostrar a foto; `null` se ainda está trancada para mim. */
  photoUrl(photo: Photo): Promise<string | null>
  subscribePhotos(cb: () => void): Unsub

  // ---- prompts usados (Dois Narradores nunca repete enunciado)
  markPromptsUsed(kind: PromptKind, ids: string[]): Promise<void>
  listUsedPrompts(kind: PromptKind): Promise<Set<string>>

  // ---- loja de vales
  listVouchers(): Promise<Voucher[]>
  createVoucher(v: { title: string; price: number; icon?: string }): Promise<Voucher>
  /** Debita `price` Carinhos do saldo (erro 'invalid' se faltar saldo) e põe o vale em "Meus vales". */
  buyVoucher(voucherId: string): Promise<VoucherItem>
  /** O dono do vale pede para usar. */
  redeemVoucher(itemId: string): Promise<VoucherItem>
  /** O OUTRO confirma "cumprido". */
  confirmVoucher(itemId: string): Promise<VoucherItem>
  listVoucherItems(): Promise<VoucherItem[]>
  subscribeVouchers(cb: () => void): Unsub
}

export class SyncError extends Error {
  constructor(public code: 'not_found' | 'full' | 'no_couple' | 'invalid' | 'network' | 'already', message: string) {
    super(message)
  }
}

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sem 0/O/1/I
export const MEMBER_COLORS = ['#f2a65a', '#ee7b6a']
export const DEFAULT_TIMEZONE = 'America/Sao_Paulo'
export const DEFAULT_ROOMS = ['Sala', 'Cozinha', 'Quarto', 'Banheiro', 'Escritório', 'Varanda']
export const DEFAULT_SETTINGS = {
  notify_from: '19:00', notify_to: '22:30',
  timezone: DEFAULT_TIMEZONE, rooms: DEFAULT_ROOMS, fridge: [] as string[], city: '',
}
/** Completa colunas que faltam (casal antigo) e corrige tipos. */
export function normalizeSettings(raw: Partial<Settings> & { couple_id: string }): Settings {
  const arr = (v: unknown, d: string[]) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') as string[] : d)
  return {
    couple_id: raw.couple_id,
    notify_from: raw.notify_from || DEFAULT_SETTINGS.notify_from,
    notify_to: raw.notify_to || DEFAULT_SETTINGS.notify_to,
    timezone: raw.timezone || DEFAULT_TIMEZONE,
    rooms: arr(raw.rooms, DEFAULT_ROOMS),
    fridge: arr(raw.fridge, []),
    city: raw.city ?? '',
  }
}

/** Catálogo inicial da loja de vales (ids reais: `${couple_id}:std:<slug>`). */
export const DEFAULT_VOUCHERS: { slug: string; title: string; price: number; icon: string }[] = [
  { slug: 'filme', title: 'Escolho o filme', price: 15, icon: 'film' },
  { slug: 'cafe', title: 'Café na cama', price: 25, icon: 'cup' },
  { slug: 'massagem', title: 'Massagem de 15 min', price: 30, icon: 'hands' },
  { slug: 'folga', title: 'Folga total do sábado', price: 80, icon: 'sun' },
  { slug: 'louca', title: 'Eu lavo a louça hoje', price: 20, icon: 'dish' },
  { slug: 'restaurante', title: 'Escolho o restaurante', price: 35, icon: 'fork' },
]
export const VOUCHER_ICONS = ['film', 'cup', 'hands', 'sun', 'dish', 'fork', 'gift', 'heart', 'star', 'moon'] as const

/** Chaves viram caminho de arquivo e de Storage: nada de '/'. */
export function checkKey(key: string): string {
  if (!key || key.includes('/') || key.length > 80) throw new SyncError('invalid', 'Chave inválida: ' + key)
  return key
}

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
