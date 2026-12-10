import { LocalAdapter } from './LocalAdapter'
import { SupabaseAdapter } from './SupabaseAdapter'
import type { SyncAdapter } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Supabase se as duas variáveis existirem; senão modo demo (localStorage + BroadcastChannel). */
export const adapter: SyncAdapter = url && key ? new SupabaseAdapter(url, key) : new LocalAdapter()
export const isDemo = adapter.mode === 'demo'
export * from './types'
