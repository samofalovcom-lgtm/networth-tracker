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

const DECIMALS: Record<string, number> = { BTC: 8, USDT: 2 }

export function formatMoney(v: number, currency: string): string {
  if (currency === 'BTC' || currency === 'USDT') {
    const a = Math.abs(v)
    const digits = currency === 'BTC' ? (a >= 1 ? 4 : a >= 0.001 ? 6 : 8) : 0
    const n = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(v)
    return currency === 'BTC' ? `${n} ₿` : `${n} USDT`
  }
  try {
    return new Intl.NumberFormat('ru-RU', { style: 'currency', currency, maximumFractionDigits: 0 }).format(v)
  } catch {
    return `${Math.round(v).toLocaleString('ru-RU')} ${currency}`
  }
}

/** Decimal places worth keeping for an amount in this currency. */
export const decimalsFor = (currency: string) => DECIMALS[currency] ?? 2

/** Converts an amount between two currencies with the user's rates; undefined if a rate is missing. */
export function convert(amount: number, from: string, to: string, s: Settings): number | undefined {
  if (from === to) return amount
  const rf = rateFor(from, s), rt = rateFor(to, s)
  return rf && rt ? (amount * rf) / rt : undefined
}

/**
 * Same rates expressed against another base currency, so the whole app can be
 * shown in that currency. Returns null when the new base has no rate yet.
 */
export function rebase(s: Settings, newBase: string): Settings | null {
  if (newBase === s.base_currency) return s
  const pivot = rateFor(newBase, s)
  if (!pivot) return null
  const rates: Record<string, number> = {}
  for (const c of new Set([...Object.keys(s.rates), s.base_currency])) {
    if (c === newBase) continue
    const r = rateFor(c, s)
    if (r) rates[c] = r / pivot
  }
  return { base_currency: newBase, rates }
}

/** A snapshot's totals in the current base currency (at today's rates if saved in another one). */
export function snapInBase(snap: Snapshot, s: Settings): Snapshot {
  if (snap.currency === s.base_currency) return snap
  const k = convert(1, snap.currency, s.base_currency, s)
  if (k == null) return snap
  return { ...snap, assets: snap.assets * k, liabilities: snap.liabilities * k, currency: s.base_currency }
}

export interface CurrencyHolding {
  currency: string
  assets: number
  liabilities: number
  net: number
  /** net in base currency, undefined without a rate */
  netBase?: number
  assetsBase?: number
  accounts: number
}

/** What is actually held in each currency, in that currency and in the base one. */
export function byCurrency(accounts: Account[], s: Settings): CurrencyHolding[] {
  const map = new Map<string, CurrencyHolding>()
  for (const a of accounts) {
    const h = map.get(a.currency) ?? { currency: a.currency, assets: 0, liabilities: 0, net: 0, accounts: 0 }
    if (a.kind === 'asset') h.assets += a.balance
    else h.liabilities += a.balance
    h.accounts++
    map.set(a.currency, h)
  }
  return [...map.values()]
    .map((h) => {
      const r = rateFor(h.currency, s)
      const net = h.assets - h.liabilities
      return { ...h, net, netBase: r ? net * r : undefined, assetsBase: r ? h.assets * r : undefined }
    })
    .sort((x, y) => (y.assetsBase ?? 0) - (x.assetsBase ?? 0))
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
