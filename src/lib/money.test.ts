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

import { groupAccounts } from './groups'
import { cleanTags, guessCategory, normalizeCatalog, planMergeIntoPlaces, tagCounts } from './catalog'
import { DEFAULT_CATALOG } from './types'
it('groups places by category, empty key last', () => {
  const g = groupAccounts([acc({ id: '1', balance: 100, category: 'Банк' }), acc({ id: '2', balance: 50, category: '' }), acc({ id: '3', kind: 'liability', balance: 30, category: 'Банк' })], s, (a) => a.category, 'Без категории')
  expect(g.map((x) => x.name)).toEqual(['Банк', 'Без категории'])
  expect(g[0].net).toBe(70)
})

it('groups by tags: a place is in every tag it has, untagged last', () => {
  const g = groupAccounts([acc({ id: '1', balance: 10, tags: ['a', 'b'] }), acc({ id: '2', balance: 5, tags: ['b'] }), acc({ id: '3', balance: 1 })], s, (a) => a.tags ?? [], 'Без тегов')
  expect(g.map((x) => [x.name, x.assets])).toEqual([['b', 15], ['a', 10], ['Без тегов', 1]])
})

describe('catalog', () => {
  it('starts from defaults and adds categories places already use', () => {
    const c = normalizeCatalog(null, [acc({ category: 'Золото' })])
    expect(c.categories[0].name).toBe('Банк')
    expect(c.categories.some((x) => x.name === 'Золото')).toBe(true)
  })
  it('keeps a stored v2 list and upgrades an old one (its place types become categories)', () => {
    expect(normalizeCatalog({ version: 2, categories: [{ name: 'X', icon: '📦', color: '#000' }] }, []).categories.map((c) => c.name)).toEqual(['X'])
    const up = normalizeCatalog({ placeTypes: [{ name: 'P2P', icon: '🔁', color: '#111' }], places: [] }, [])
    expect(up.categories.some((c) => c.name === 'P2P' && c.icon === '🔁')).toBe(true)
  })
  it('guesses a category from the name', () => {
    const c = DEFAULT_CATALOG.categories
    expect(guessCategory('Т-Инвестиции', c)).toBe('Брокер')
    expect(guessCategory('Bybit', c)).toBe('Криптобиржа')
    expect(guessCategory('Сейф дома', c)).toBe('Наличные')
    expect(guessCategory('Озон Банк', c)).toBe('Банк')
    expect(guessCategory('Ипотека Сбер', c)).toBe('Ипотека')
    expect(guessCategory('Вася', c)).toBeNull()
  })
  it('cleans and counts tags', () => {
    expect(cleanTags([' #подушка ', 'подушка', '', 'на  квартиру'])).toEqual(['подушка', 'на квартиру'])
    expect(tagCounts([acc({ tags: ['x', 'y'] }), acc({ tags: ['y'] })])).toEqual([{ tag: 'y', count: 2 }, { tag: 'x', count: 1 }])
  })
  it('folds old accounts into one place per bank, side and currency', () => {
    const cats = DEFAULT_CATALOG.categories
    const plan = planMergeIntoPlaces(
      [
        acc({ id: '1', balance: 100, institution: 'Сбербанк', category: 'Вклады', tags: ['a'] }),
        acc({ id: '2', balance: 50, institution: 'Сбербанк', category: 'Карты', tags: ['b'] }),
        acc({ id: '3', balance: 7, institution: 'Сбербанк', currency: 'USD' }),
        acc({ id: '4', kind: 'liability', balance: 30, institution: 'Сбербанк', category: 'Ипотека' }),
        acc({ id: '5', balance: 9, category: 'Недвижимость' }),
      ],
      null,
      cats,
    )
    expect(plan.keep.map((k) => [k.id, k.patch.name, k.patch.category, k.patch.balance])).toEqual([
      ['1', 'Сбербанк', 'Банк', 150], ['3', 'Сбербанк', 'Банк', 7], ['4', 'Сбербанк', 'Ипотека', 30],
    ])
    expect(plan.keep[0].patch.tags).toEqual(['a', 'b'])
    expect(plan.remove.map((r) => r.id)).toEqual(['2'])
  })
})

import { byCurrency, convert, rebase, snapInBase } from './money'
describe('currencies', () => {
  const st: Settings = { base_currency: 'RUB', rates: { USD: 100, EUR: 110, BTC: 9_000_000 } }
  it('converts between any two currencies', () => {
    expect(convert(10, 'USD', 'RUB', st)).toBe(1000)
    expect(convert(1100, 'RUB', 'EUR', st)).toBe(10)
    expect(convert(1, 'BTC', 'USD', st)).toBe(90_000)
    expect(convert(1, 'GBP', 'RUB', st)).toBeUndefined()
  })
  it('rebases rates to another currency and back', () => {
    const usd = rebase(st, 'USD')!
    expect(usd.base_currency).toBe('USD')
    expect(usd.rates.RUB).toBeCloseTo(0.01)
    expect(usd.rates.EUR).toBeCloseTo(1.1)
    expect(usd.rates.BTC).toBeCloseTo(90_000)
    expect(usd.rates.USD).toBeUndefined()
    const back = rebase(usd, 'RUB')!
    expect(back.rates.USD).toBeCloseTo(100)
    expect(rebase(st, 'GBP')).toBeNull()
  })
  it('shows old snapshots in the current base', () => {
    const s2 = snapInBase({ month: '2026-01-01', assets: 1000, liabilities: 100, currency: 'USD', is_manual: false }, st)
    expect(s2.assets).toBe(100_000)
    expect(s2.currency).toBe('RUB')
  })
  it('sums holdings per currency', () => {
    const h = byCurrency([acc({ balance: 500, currency: 'USD' }), acc({ balance: 100, currency: 'USD', kind: 'liability' }), acc({ balance: 1000 })], st)
    expect(h[0]).toMatchObject({ currency: 'USD', net: 400, netBase: 40_000, accounts: 2 })
  })
})
