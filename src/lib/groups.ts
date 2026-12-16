import { toBase } from './money'
import type { Account, Settings } from './types'

export interface Group {
  key: string | null
  name: string
  accounts: Account[]
  assets: number
  liabilities: number
  net: number
}

/**
 * Places grouped by any key: a category, a tag or a currency.
 * A key function may return several keys (a place with two tags is in both groups)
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

/** "1 место", "3 места", "7 мест" (any word forms can be passed). */
export const plural = (n: number, one = 'место', few = 'места', many = 'мест') =>
  `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many}`

/** Tags and the catalog need the newer database columns. */
export function needsMigration(schema: { tags: boolean; catalog: boolean }) {
  return !schema.tags || !schema.catalog
}
