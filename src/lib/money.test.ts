import { describe, expect, it } from 'vitest'
import { changeSince, monthKey, parseAmount, toCsv, totals } from './money'
import type { Account, Settings } from './types'

const s: Settings = { base_currency: 'RUB', rates: { USD: 100 } }
const acc = (p: Partial<Account>): Account => ({ id: 'x', name: 'n', kind: 'asset', category: 'c', currency: 'RUB', balance: 0, ...p })

describe('parseAmount', () => {
  it('accepts spaces and commas', () => {
    expect(parseAmount('1 234,5')).toBe(1234.5)
    expect(parseAmount('-10')).toBe(-10)
  })
  it('rejects junk', () => {
    expect(parseAmount('12abc')).toBeNaN()
    expect(parseAmount('')).toBeNaN()
  })
})

describe('totals', () => {
  it('converts currencies and subtracts liabilities', () => {
    const t = totals([acc({ balance: 1000 }), acc({ balance: 10, currency: 'USD' }), acc({ kind: 'liability', balance: 500 })], s)
    expect(t.assets).toBe(2000)
    expect(t.liabilities).toBe(500)
    expect(t.net).toBe(1500)
  })
  it('reports currencies with no rate and leaves them out', () => {
    const t = totals([acc({ balance: 5, currency: 'EUR' })], s)
    expect(t.assets).toBe(0)
    expect(t.missingRates).toEqual(['EUR'])
  })
})

describe('changeSince', () => {
  const snaps = [
    { month: '2026-10-01', assets: 100, liabilities: 0, currency: 'RUB', is_manual: false },
    { month: '2026-11-01', assets: 150, liabilities: 10, currency: 'RUB', is_manual: false },
    { month: '2026-12-01', assets: 200, liabilities: 10, currency: 'RUB', is_manual: false },
  ]
  it('compares with the previous month', () => {
    expect(changeSince(snaps, 190, { before: '2026-12-01' })).toBe(50)
  })
  it('returns null with no earlier data', () => {
    expect(changeSince(snaps, 190, { onOrBefore: '2025-12-01' })).toBeNull()
  })
})

it('monthKey uses local date', () => {
  expect(monthKey(new Date(2026, 0, 31, 23, 30))).toBe('2026-01-01')
})

it('toCsv quotes when needed', () => {
  expect(toCsv([['a,b', 1]])).toBe('"a,b",1')
})

import { groupByBank } from './banks'
it('groups accounts by bank, with no-bank last', () => {
  const g = groupByBank(
    [
      acc({ id: '1', balance: 100, institution: 'Сбербанк' }),
      acc({ id: '2', balance: 50, institution: null }),
      acc({ id: '3', kind: 'liability', balance: 30, institution: 'Сбербанк' }),
      acc({ id: '4', balance: 10, institution: ' Т-Банк ' }),
    ],
    s,
  )
  expect(g.map((x) => x.name)).toEqual(['Сбербанк', 'Т-Банк', 'Без банка'])
  expect(g[0].net).toBe(70)
})
