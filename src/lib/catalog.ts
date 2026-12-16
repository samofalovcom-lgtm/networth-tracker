import { BANK_SUGGESTIONS, DEFAULT_CATALOG, PALETTE, type Account, type Catalog, type CategoryDef, type Kind, type PlaceDef, type PlaceTypeDef } from './types'

/** Emoji offered when the user picks an icon for a category or a place type (any emoji can be typed too). */
export const EMOJI_CHOICES = [
  '💳', '💵', '💶', '💷', '💴', '🪙', '💰', '🏦', '🐷', '📈', '📊', '💼', '🔐', '🗝️', '💎', '🥇',
  '🏠', '🏡', '🏢', '🏬', '🏗️', '🚗', '🚙', '🏍️', '⛵', '✈️', '📱', '💻', '⌚', '🎨', '📚', '🎓',
  '👶', '👨‍👩‍👧', '🤝', '👥', '❤️', '🛡️', '🎁', '🌍', '🇷🇺', '🇺🇸', '🇪🇺', '📍', '📦', '🧾', '💸', '⚡',
]

const clean = (s: string) => s.trim().replace(/\s+/g, ' ')
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function hashColor(name: string): string {
  let h = 0
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

/** The first palette colour not used yet (cycles once all are taken). */
export function nextColor(used: string[]): string {
  return PALETTE.find((c) => !used.includes(c)) ?? PALETTE[used.length % PALETTE.length]
}

/** A sensible type for a place by its name, if the type exists in the catalog. */
export function guessPlaceType(name: string, types: PlaceTypeDef[]): string | null {
  const n = name.trim().toLowerCase()
  const rules: [string, RegExp][] = [
    ['Криптобиржа', /binance|bybit|okx|bitget|kucoin|htx|mexc|gate|coinbase|kraken|garantex|бирж/],
    ['Криптокошелёк', /ledger|trezor|metamask|tonkeeper|trust ?wallet|tangem|exodus|холодн/],
    ['Брокер', /инвест|брокер|бкс|bcs|финам|interactive|ibkr|freedom|фридом|атон|цифра/],
    ['Наличные', /налич|сейф|дома|кошел|конверт|копилк/],
    ['Банк', /банк|bank|сбер|втб|тинькофф/],
  ]
  let type: string | null = BANK_SUGGESTIONS.some((b) => same(b, n)) ? 'Банк' : null
  if (!type) for (const [t, re] of rules) if (re.test(n)) { type = t; break }
  return type && types.some((t) => t.name === type) ? type : null
}

function dedupe<T>(list: T[], key: (x: T) => string): T[] {
  const seen = new Set<string>()
  return list.filter((x) => {
    const k = key(x).toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/**
 * The user's catalog made complete: defaults when nothing is stored yet, plus every
 * category, place and type the accounts already use, so nothing is ever "unknown".
 */
export function normalizeCatalog(stored: Partial<Catalog> | null | undefined, accounts: Account[]): Catalog {
  const has = (k: keyof Catalog) => !!stored && Array.isArray(stored[k])
  const categories = dedupe([...(has('categories') ? stored!.categories! : DEFAULT_CATALOG.categories)], (c) => `${c.kind}:${c.name}`)
  const placeTypes = dedupe([...(has('placeTypes') ? stored!.placeTypes! : DEFAULT_CATALOG.placeTypes)], (t) => t.name)
  const places = dedupe([...(has('places') ? stored!.places! : [])], (p) => p.name)

  for (const a of accounts) {
    if (!categories.some((c) => c.kind === a.kind && c.name === a.category)) {
      const used = categories.filter((c) => c.kind === a.kind).map((c) => c.color)
      categories.push({ name: a.category, kind: a.kind, icon: a.kind === 'asset' ? '📦' : '🧾', color: nextColor(used) })
    }
    const inst = a.institution?.trim()
    if (inst && !places.some((p) => p.name === inst)) places.push({ name: inst, type: guessPlaceType(inst, placeTypes) })
  }
  for (const p of places) {
    if (p.type && !placeTypes.some((t) => t.name === p.type)) placeTypes.push({ name: p.type, icon: '📍', color: nextColor(placeTypes.map((t) => t.color)) })
  }
  return { categories, placeTypes, places }
}

export function categoryDef(cat: Catalog, kind: Kind, name: string): CategoryDef {
  return cat.categories.find((c) => c.kind === kind && c.name === name) ?? { name, kind, icon: kind === 'asset' ? '📦' : '🧾', color: hashColor(name) }
}

export function placeDef(cat: Catalog, name: string | null | undefined): PlaceDef | null {
  if (!name?.trim()) return null
  return cat.places.find((p) => p.name === name.trim()) ?? { name: name.trim(), type: null }
}

export function placeTypeDef(cat: Catalog, name: string | null | undefined): PlaceTypeDef | null {
  if (!name) return null
  return cat.placeTypes.find((t) => t.name === name) ?? { name, icon: '📍', color: hashColor(name) }
}

/** Type of the place an account is kept in, or null. */
export function accountPlaceType(cat: Catalog, a: Account): string | null {
  return placeDef(cat, a.institution)?.type ?? null
}

/** Tags cleaned up: trimmed, no "#", no duplicates, at most 20. */
export function cleanTags(tags: string[]): string[] {
  return dedupe(tags.map((t) => clean(t).replace(/^#+/, '').trim().slice(0, 30)).filter(Boolean), (t) => t).slice(0, 20)
}

/** All tags in use with how many accounts carry each, most used first. */
export function tagCounts(accounts: Account[]): { tag: string; count: number }[] {
  const m = new Map<string, number>()
  for (const a of accounts) for (const t of a.tags ?? []) m.set(t, (m.get(t) ?? 0) + 1)
  return [...m.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ru'))
}

export { clean as cleanName, same as sameName }
