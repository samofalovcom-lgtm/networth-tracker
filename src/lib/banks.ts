import { toBase } from './money'
import { NO_BANK, type Account, type Settings } from './types'

export interface BankGroup {
  key: string | null
  name: string
  accounts: Account[]
  assets: number
  liabilities: number
  net: number
}

export function groupByBank(accounts: Account[], s: Settings): BankGroup[] {
  const map = new Map<string | null, Account[]>()
  for (const a of accounts) {
    const k = a.institution?.trim() || null
    map.set(k, [...(map.get(k) ?? []), a])
  }
  return [...map.entries()]
    .map(([key, list]) => {
      const assets = list.filter((a) => a.kind === 'asset').reduce((t, a) => t + toBase(a, s), 0)
      const liabilities = list.filter((a) => a.kind === 'liability').reduce((t, a) => t + toBase(a, s), 0)
      return { key, name: key ?? NO_BANK, accounts: list, assets, liabilities, net: assets - liabilities }
    })
    .sort((a, b) => (a.key == null ? 1 : b.key == null ? -1 : b.assets + b.liabilities - (a.assets + a.liabilities)))
}

