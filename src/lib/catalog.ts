import { BANK_SUGGESTIONS, DEFAULT_CATALOG, PALETTE, type Account, type Catalog, type CategoryDef, type LegacyCatalog } from './types'

/** Emoji offered when the user picks an icon for a category (any emoji can be typed too). */
export const EMOJI_CHOICES = [
  '🏦', '📊', '📈', '🪙', '🔐', '💵', '💶', '💷', '💴', '💳', '💰', '🐷', '💼', '💎', '🥇', '🗝️',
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

/** A sensible category for a place by its name, if that category exists. */
export function guessCategory(name: string, cats: CategoryDef[]): string | null {
  const n = name.trim().toLowerCase()
  if (!n) return null
  const rules: [string, RegExp][] = [
    ['Криптобиржа', /binance|bybit|okx|bitget|kucoin|htx|mexc|gate|coinbase|kraken|garantex|бирж/],
    ['Криптокошелёк', /ledger|trezor|metamask|tonkeeper|trust ?wallet|tangem|exodus|холодн/],
    ['Брокер', /инвест|брокер|бкс|bcs|финам|interactive|ibkr|freedom|фридом|атон|цифра/],
    ['Ипотека', /ипотек/],
    ['Кредит', /кредит|рассрочк|заём|займ(?!ы людям)/],
    ['Наличные', /налич|сейф|дома|кошел|конверт|копилк/],
    ['Недвижимость', /квартир|дом$|дача|участок|апартамент|недвиж/],
    ['Транспорт', /машин|авто|мотоцикл|car/],
    ['Банк', /банк|bank|сбер|втб|тинькофф/],
  ]
  let cat: string | null = BANK_SUGGESTIONS.some((b) => same(b, n)) ? 'Банк' : null
  if (!cat) for (const [c, re] of rules) if (re.test(n)) { cat = c; break }
  return cat && cats.some((c) => c.name === cat) ? cat : null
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
 * The user's catalog made complete: defaults when nothing is stored yet (an older catalog's
 * place types are kept), plus every category the places already use.
 */
export function normalizeCatalog(stored: Partial<Catalog> | LegacyCatalog | null | undefined, accounts: Account[]): Catalog {
  let categories: CategoryDef[]
  if (stored && (stored as Catalog).version === 2 && Array.isArray(stored.categories)) {
    categories = [...(stored as Catalog).categories]
  } else {
    const legacy = (stored ?? {}) as LegacyCatalog
    categories = [...DEFAULT_CATALOG.categories, ...(legacy.placeTypes ?? []).map(({ name, icon, color }) => ({ name, icon, color }))]
  }
  categories = dedupe(categories, (c) => c.name)
  for (const a of accounts) {
    if (a.category && !categories.some((c) => c.name === a.category)) {
      const legacy = ((stored ?? {}) as LegacyCatalog).categories?.find((c) => c.name === a.category)
      categories.push({ name: a.category, icon: legacy?.icon ?? '📦', color: legacy?.color ?? nextColor(categories.map((c) => c.color)) })
    }
  }
  return { version: 2, categories }
}

export function categoryDef(cat: Catalog, name: string | null | undefined): CategoryDef {
  const n = name ?? ''
  return cat.categories.find((c) => c.name === n) ?? { name: n, icon: '📦', color: hashColor(n || '?') }
}

/** Tags cleaned up: trimmed, no "#", no duplicates, at most 20. */
export function cleanTags(tags: string[]): string[] {
  return dedupe(tags.map((t) => clean(t).replace(/^#+/, '').trim().slice(0, 30)).filter(Boolean), (t) => t).slice(0, 20)
}

/** All tags in use with how many places carry each, most used first. */
export function tagCounts(accounts: Account[]): { tag: string; count: number }[] {
  const m = new Map<string, number>()
  for (const a of accounts) for (const t of a.tags ?? []) m.set(t, (m.get(t) ?? 0) + 1)
  return [...m.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ru'))
}

export interface MergePlan {
  /** Rows that stay, with their new values. */
  keep: { id: string; patch: Pick<Account, 'name' | 'category' | 'balance' | 'tags' | 'institution'> }[]
  /** Rows folded into another one. */
  remove: Account[]
}

/**
 * Older versions kept several accounts inside one bank. Fold them into one place per
 * bank, side (asset / debt) and currency: one sum, the bank's name, its type as category.
 */
export function planMergeIntoPlaces(accounts: Account[], stored: LegacyCatalog | null, cats: CategoryDef[]): MergePlan {
  const groups = new Map<string, Account[]>()
  for (const a of accounts) {
    const inst = a.institution?.trim()
    if (!inst) continue
    const k = `${inst.toLowerCase()}|${a.kind}|${a.currency}`
    groups.set(k, [...(groups.get(k) ?? []), a])
  }
  const plan: MergePlan = { keep: [], remove: [] }
  for (const list of groups.values()) {
    const [first, ...rest] = list
    const inst = first.institution!.trim()
    const type = stored?.places?.find((p) => same(p.name, inst))?.type
    const debtCat = first.kind === 'liability' && list.every((a) => a.category === first.category) && cats.some((c) => c.name === first.category) ? first.category : null
    const category = debtCat ?? (type && cats.some((c) => c.name === type) ? type : null) ?? guessCategory(inst, cats) ?? (list.length === 1 ? first.category : 'Другое')
    const balance = Math.round(list.reduce((t, a) => t + a.balance, 0) * 1e8) / 1e8
    plan.keep.push({ id: first.id, patch: { name: inst, category, balance, tags: cleanTags(list.flatMap((a) => a.tags ?? [])), institution: null } })
    plan.remove.push(...rest)
  }
  return plan
}

export { clean as cleanName, same as sameName }
