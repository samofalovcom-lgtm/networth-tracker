import type { Account, Settings, Snapshot } from './types'

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']

/** Parses "1 234,56" or "1234.56"; returns NaN for anything else. */
export function parseAmount(input: string): number {
  const s = String(input).replace(/[\s ]/g, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN
  return Number(s)
}

/** First day of the date's local month as YYYY-MM-01. */
export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-')
  return `${MONTHS[Number(m) - 1]} ${y}`
}

export function rateFor(currency: string, s: Settings): number | undefined {
  if (currency === s.base_currency) return 1
  const r = s.rates[currency]
  return r && r > 0 ? r : undefined
}

export function toBase(a: Pick<Account, 'balance' | 'currency'>, s: Settings): number {
  const r = rateFor(a.currency, s)
  return r ? a.balance * r : 0
}

export interface Totals {
  assets: number
  liabilities: number
  net: number
  byCategory: { asset: Record<string, number>; liability: Record<string, number> }
  missingRates: string[]
}

export function totals(accounts: Account[], s: Settings): Totals {
  const t: Totals = { assets: 0, liabilities: 0, net: 0, byCategory: { asset: {}, liability: {} }, missingRates: [] }
  const missing = new Set<string>()
  for (const a of accounts) {
    if (!rateFor(a.currency, s)) missing.add(a.currency)
    const v = toBase(a, s)
    if (a.kind === 'asset') t.assets += v
    else t.liabilities += v
    t.byCategory[a.kind][a.category] = (t.byCategory[a.kind][a.category] ?? 0) + v
  }
  t.net = t.assets - t.liabilities
  t.missingRates = [...missing]
  return t
}

export const snapNet = (s: Snapshot) => s.assets - s.liabilities

/** Net worth change vs the latest snapshot strictly before `month`, or vs the latest at/before `onOrBefore`. */
export function changeSince(snaps: Snapshot[], net: number, opts: { before?: string; onOrBefore?: string }): number | null {
  const sorted = [...snaps].sort((a, b) => a.month.localeCompare(b.month))
  const pick = opts.before
    ? sorted.filter((s) => s.month < opts.before!).pop()
    : sorted.filter((s) => s.month <= opts.onOrBefore!).pop()
  return pick ? net - snapNet(pick) : null
}

export function formatMoney(v: number, currency: string): string {
  const code = currency === 'USDT' ? 'USD' : currency
  try {
    const out = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: code, maximumFractionDigits: 0 }).format(v)
    return currency === 'USDT' ? out.replace('$', 'USDT') : out
  } catch {
    return `${Math.round(v).toLocaleString('ru-RU')} ${currency}`
  }
}

export function formatShort(v: number): string {
  const a = Math.abs(v)
  const out = a >= 1e9 ? `${(v / 1e9).toFixed(1)} млрд` : a >= 1e6 ? `${(v / 1e6).toFixed(1)} млн` : a >= 1e3 ? `${Math.round(v / 1e3)} тыс` : `${Math.round(v)}`
  return out.replace('.', ',')
}

export function formatSigned(v: number, currency: string): string {
  const sign = v > 0 ? '+' : v < 0 ? '−' : ''
  return sign + formatMoney(Math.abs(v), currency)
}

export function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((r) => r.map((v) => (/[",;\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(','))
    .join('\n')
}
