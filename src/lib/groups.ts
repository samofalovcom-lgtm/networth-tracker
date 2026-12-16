import { toBase } from './money'
import { NO_PLACE, type Account, type Catalog, type Settings } from './types'

export interface Group {
  key: string | null
  name: string
  accounts: Account[]
  assets: number
  liabilities: number
  net: number
}

/**
 * Accounts grouped by any key: a place, a category, a place type, a tag or a currency.
 * A key function may return several keys (an account with two tags is in both groups)
 * or none (null), which collects into one "empty" group shown last.
 */
export function groupAccounts(
  accounts: Account[],
  s: Settings,
  keyOf: (a: Account) => string | null | string[],
  emptyName: string,
): Group[] {
  const map = new Map<string | null, Account[]>()
  for (const a of accounts) {
    const k = keyOf(a)
    const keys = Array.isArray(k) ? (k.length ? k : [null]) : [k?.trim() || null]
    for (const key of keys) map.set(key, [...(map.get(key) ?? []), a])
  }
  return [...map.entries()]
    .map(([key, list]) => {
      const assets = list.filter((a) => a.kind === 'asset').reduce((t, a) => t + toBase(a, s), 0)
      const liabilities = list.filter((a) => a.kind === 'liability').reduce((t, a) => t + toBase(a, s), 0)
      return { key, name: key ?? emptyName, accounts: list, assets, liabilities, net: assets - liabilities }
    })
    .sort((a, b) => (a.key == null ? 1 : b.key == null ? -1 : b.assets + b.liabilities - (a.assets + a.liabilities)))
}

/** Accounts by the place they are kept in. */
export const groupByPlace = (accounts: Account[], s: Settings, emptyName = 'Без места') =>
  groupAccounts(accounts, s, (a) => a.institution ?? null, emptyName)

export const plural = (n: number, one = 'счёт', few = 'счёта', many = 'счетов') =>
  `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many}`

/** Every place: from the catalog (even with no accounts yet) and from accounts, plus "no place". */
export function allPlaces(accounts: Account[], catalog: Catalog, s: Settings): Group[] {
  const groups = groupByPlace(accounts, s, NO_PLACE)
  for (const p of catalog.places) {
    if (!groups.some((g) => g.key === p.name)) groups.push({ key: p.name, name: p.name, accounts: [], assets: 0, liabilities: 0, net: 0 })
  }
  const none = groups.filter((g) => g.key == null)
  return [...groups.filter((g) => g.key != null), ...none]
}

export function needsMigration(schema: { institution: boolean; tags: boolean; catalog: boolean }) {
  return !schema.institution || !schema.tags || !schema.catalog
}

