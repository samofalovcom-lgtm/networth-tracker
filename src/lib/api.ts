import { supabase } from './supabase'
import type { Account, Catalog, LegacyCatalog, Settings, Snapshot } from './types'

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

/**
 * Which optional columns the database has. Older databases (migrations not run yet)
 * keep working: missing columns are simply not read or written.
 */
export const schema = { institution: true, tags: true, catalog: true }
export type Schema = typeof schema

const BASE_COLS = 'id,name,kind,category,currency,balance,created_at,updated_at'
const cols = () => BASE_COLS + (schema.institution ? ',institution' : '') + (schema.tags ? ',tags' : '')

/** Drop fields the database cannot store yet. */
function fit<T extends object>(o: T): T {
  const r = { ...o } as Record<string, unknown>
  if (!schema.institution) delete r.institution
  if (!schema.tags) delete r.tags
  return r as T
}

const missing = (e: { message: string; code?: string } | null, col: string) =>
  !!e && (e.code === '42703' || e.code === 'PGRST204') && e.message.includes(col)
const SNAP_COLS = 'month,assets,liabilities,currency,is_manual'

async function selectAccounts() {
  for (let i = 0; i < 3; i++) {
    const res = await supabase.from('accounts').select(cols()).order('created_at')
    if (schema.tags && missing(res.error, 'tags')) { schema.tags = false; continue }
    if (schema.institution && missing(res.error, 'institution')) { schema.institution = false; continue }
    return res
  }
  return supabase.from('accounts').select(cols()).order('created_at')
}

async function selectSettings() {
  const res = await supabase.from('user_settings').select('base_currency,rates,catalog').maybeSingle()
  if (missing(res.error, 'catalog')) {
    schema.catalog = false
    return supabase.from('user_settings').select('base_currency,rates').maybeSingle()
  }
  return res
}

export async function loadAll(): Promise<{ accounts: Account[]; snapshots: Snapshot[]; settings: Settings | null; catalog: Catalog | LegacyCatalog | null; schema: Schema }> {
  Object.assign(schema, { institution: true, tags: true, catalog: true })
  const [a, s, st] = await Promise.all([selectAccounts(), supabase.from('snapshots').select(SNAP_COLS).order('month'), selectSettings()])
  const num = <T extends object>(r: T, keys: (keyof T)[]) => {
    const o = { ...r }
    for (const k of keys) (o as Record<keyof T, unknown>)[k] = Number(o[k])
    return o
  }
  const row = check(st) as (Settings & { catalog?: Catalog | LegacyCatalog }) | null
  const catalog = row?.catalog && Object.keys(row.catalog).length ? row.catalog : null
  return {
    accounts: ((check(a) ?? []) as unknown as Account[]).map((r) => ({ ...num(r, ['balance']), tags: r.tags ?? [] })),
    snapshots: (check(s) ?? []).map((r) => num(r as Snapshot, ['assets', 'liabilities'])),
    settings: row ? { base_currency: row.base_currency, rates: row.rates } : null,
    catalog,
    schema: { ...schema },
  }
}

export async function createAccount(a: Omit<Account, 'id'>): Promise<Account> {
  const row = check(await supabase.from('accounts').insert(fit(a)).select(cols()).single()) as unknown as Account
  return { ...row, balance: Number(row.balance), tags: row.tags ?? [] }
}

export async function updateAccount(id: string, patch: Partial<Omit<Account, 'id'>>): Promise<void> {
  check(await supabase.from('accounts').update(fit(patch)).eq('id', id))
}

export async function deleteAccount(id: string): Promise<void> {
  check(await supabase.from('accounts').delete().eq('id', id))
}

export async function restoreAccount(a: Account): Promise<void> {
  const { id, name, kind, category, currency, balance, created_at, institution, tags } = a
  check(await supabase.from('accounts').insert(fit({ id, name, kind, category, currency, balance, created_at, institution, tags })))
}

export async function upsertSnapshot(s: Snapshot): Promise<void> {
  check(await supabase.from('snapshots').upsert(s, { onConflict: 'user_id,month' }))
}

export async function deleteSnapshot(month: string): Promise<void> {
  check(await supabase.from('snapshots').delete().eq('month', month))
}

export async function saveSettings(s: Settings): Promise<void> {
  check(await supabase.from('user_settings').upsert({ base_currency: s.base_currency, rates: s.rates }, { onConflict: 'user_id' }))
}

export async function saveCatalog(c: Catalog): Promise<void> {
  check(await supabase.from('user_settings').upsert({ catalog: c }, { onConflict: 'user_id' }))
}

/** Change one field from a value to another on every matching account (rename / merge / clear). */
export async function moveAccounts(field: 'institution' | 'category', from: string | null, to: string | null, kind?: Account['kind']): Promise<void> {
  if (field === 'institution' && !schema.institution) return
  let q = supabase.from('accounts').update({ [field]: to })
  q = from == null ? q.is(field, null) : q.eq(field, from)
  if (kind) q = q.eq('kind', kind)
  check(await q)
}
