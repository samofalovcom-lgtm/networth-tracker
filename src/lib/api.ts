import { supabase } from './supabase'
import type { Account, Settings, Snapshot } from './types'

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const ACCOUNT_COLS = 'id,name,kind,category,currency,balance,created_at,updated_at'
const SNAP_COLS = 'month,assets,liabilities,currency,is_manual'

export async function loadAll(): Promise<{ accounts: Account[]; snapshots: Snapshot[]; settings: Settings | null }> {
  const [a, s, st] = await Promise.all([
    supabase.from('accounts').select(ACCOUNT_COLS).order('created_at'),
    supabase.from('snapshots').select(SNAP_COLS).order('month'),
    supabase.from('user_settings').select('base_currency,rates').maybeSingle(),
  ])
  const num = <T extends object>(r: T, keys: (keyof T)[]) => {
    const o = { ...r }
    for (const k of keys) (o as Record<keyof T, unknown>)[k] = Number(o[k])
    return o
  }
  return {
    accounts: (check(a) ?? []).map((r) => num(r as Account, ['balance'])),
    snapshots: (check(s) ?? []).map((r) => num(r as Snapshot, ['assets', 'liabilities'])),
    settings: (check(st) as Settings | null) ?? null,
  }
}

export async function createAccount(a: Omit<Account, 'id'>): Promise<Account> {
  const row = check(await supabase.from('accounts').insert(a).select(ACCOUNT_COLS).single()) as Account
  return { ...row, balance: Number(row.balance) }
}

export async function updateAccount(id: string, patch: Partial<Omit<Account, 'id'>>): Promise<void> {
  check(await supabase.from('accounts').update(patch).eq('id', id))
}

export async function deleteAccount(id: string): Promise<void> {
  check(await supabase.from('accounts').delete().eq('id', id))
}

export async function restoreAccount(a: Account): Promise<void> {
  const { id, name, kind, category, currency, balance, created_at } = a
  check(await supabase.from('accounts').insert({ id, name, kind, category, currency, balance, created_at }))
}

export async function upsertSnapshot(s: Snapshot): Promise<void> {
  check(await supabase.from('snapshots').upsert(s, { onConflict: 'user_id,month' }))
}

export async function deleteSnapshot(month: string): Promise<void> {
  check(await supabase.from('snapshots').delete().eq('month', month))
}

export async function saveSettings(s: Settings): Promise<void> {
  check(await supabase.from('user_settings').upsert(s, { onConflict: 'user_id' }))
}
