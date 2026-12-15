import { supabase } from './supabase'
import type { Account, Settings, Snapshot } from './types'

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const BASE_COLS = 'id,name,kind,category,currency,balance,created_at,updated_at'
/** Set to false when the database has no accounts.institution column yet. */
export let hasInstitution = true
const cols = () => (hasInstitution ? BASE_COLS + ',institution' : BASE_COLS)

function withoutInstitution<T extends object>(o: T): T {
  if (hasInstitution || !('institution' in o)) return o
  const { institution: _drop, ...rest } = o as T & { institution?: unknown }
  void _drop
  return rest as T
}

const isMissingColumn = (e: { message: string; code?: string } | null) =>
  !!e && (e.code === '42703' || e.code === 'PGRST204' || /institution/.test(e.message))
const SNAP_COLS = 'month,assets,liabilities,currency,is_manual'

export async function loadAll(): Promise<{ accounts: Account[]; snapshots: Snapshot[]; settings: Settings | null; hasInstitution: boolean }> {
  hasInstitution = true
  let accRes = await supabase.from('accounts').select(cols()).order('created_at')
  if (isMissingColumn(accRes.error)) {
    hasInstitution = false
    accRes = await supabase.from('accounts').select(cols()).order('created_at')
  }
  const a = accRes
  const [s, st] = await Promise.all([
    supabase.from('snapshots').select(SNAP_COLS).order('month'),
    supabase.from('user_settings').select('base_currency,rates').maybeSingle(),
  ])
  const num = <T extends object>(r: T, keys: (keyof T)[]) => {
    const o = { ...r }
    for (const k of keys) (o as Record<keyof T, unknown>)[k] = Number(o[k])
    return o
  }
  return {
    accounts: ((check(a) ?? []) as unknown as Account[]).map((r) => num(r, ['balance'])),
    snapshots: (check(s) ?? []).map((r) => num(r as Snapshot, ['assets', 'liabilities'])),
    settings: (check(st) as Settings | null) ?? null,
    hasInstitution,
  }
}

export async function createAccount(a: Omit<Account, 'id'>): Promise<Account> {
  const row = check(await supabase.from('accounts').insert(withoutInstitution(a)).select(cols()).single()) as unknown as Account
  return { ...row, balance: Number(row.balance) }
}

export async function updateAccount(id: string, patch: Partial<Omit<Account, 'id'>>): Promise<void> {
  check(await supabase.from('accounts').update(withoutInstitution(patch)).eq('id', id))
}

export async function deleteAccount(id: string): Promise<void> {
  check(await supabase.from('accounts').delete().eq('id', id))
}

export async function restoreAccount(a: Account): Promise<void> {
  const { id, name, kind, category, currency, balance, created_at, institution } = a
  check(await supabase.from('accounts').insert(withoutInstitution({ id, name, kind, category, currency, balance, created_at, institution })))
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

export async function renameInstitution(from: string | null, to: string | null): Promise<void> {
  const q = supabase.from('accounts').update({ institution: to })
  check(await (from == null ? q.is('institution', null) : q.eq('institution', from)))
}
