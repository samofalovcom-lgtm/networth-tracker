export type Kind = 'asset' | 'liability'

/** One place money is kept in (or owed to), with one amount: Сбербанк, Bybit, Сейф дома, Ипотека… */
export interface Account {
  id: string
  name: string
  kind: Kind
  category: string
  currency: string
  balance: number
  /** Used by older versions (account inside a bank); new places leave it empty */
  institution?: string | null
  /** Free-form labels, e.g. "подушка", "на квартиру" */
  tags?: string[]
  created_at?: string
  updated_at?: string
}

export interface Snapshot {
  /** First day of the month, YYYY-MM-01 */
  month: string
  assets: number
  liabilities: number
  currency: string
  is_manual: boolean
}

export interface Settings {
  base_currency: string
  /** Units of base currency per 1 unit of the key currency */
  rates: Record<string, number>
}

export const CATEGORIES: Record<Kind, string[]> = {
  asset: ['Наличные и карты', 'Вклады и счета', 'Инвестиции', 'Недвижимость', 'Транспорт', 'Криптовалюта', 'Прочее'],
  liability: ['Ипотека', 'Потребкредит', 'Кредитная карта', 'Автокредит', 'Долги людям', 'Прочее'],
}

export const CURRENCIES = ['RUB', 'USD', 'EUR', 'BTC', 'USDT', 'CNY', 'KZT', 'GBP', 'AED', 'TRY', 'GEL', 'AMD']

/** Currencies the whole app can be shown in with one click. */
export const DISPLAY_CURRENCIES = ['RUB', 'USD', 'EUR'] as const

/** Currencies always offered in the rates dialog. */
export const MAIN_CURRENCIES = ['RUB', 'USD', 'EUR', 'BTC']

export const CURRENCY_NAMES: Record<string, string> = {
  RUB: 'Рубли', USD: 'Доллары', EUR: 'Евро', BTC: 'Биткоин', USDT: 'USDT', CNY: 'Юани', KZT: 'Тенге',
  GBP: 'Фунты', AED: 'Дирхамы', TRY: 'Лиры', GEL: 'Лари', AMD: 'Драмы',
}

export const CURRENCY_SYMBOLS: Record<string, string> = { RUB: '₽', USD: '$', EUR: '€', BTC: '₿', USDT: '₮', CNY: '¥', KZT: '₸', GBP: '£', TRY: '₺', GEL: '₾', AMD: '֏' }

export const DEFAULT_SETTINGS: Settings = { base_currency: 'RUB', rates: { USD: 100, EUR: 107, USDT: 100 } }

export const BANK_SUGGESTIONS = [
  'Сбербанк', 'Т-Банк', 'Альфа-Банк', 'ВТБ', 'Газпромбанк', 'Райффайзенбанк', 'Озон Банк', 'Яндекс Банк',
  'Совкомбанк', 'МТС Банк', 'Почта Банк', 'Росбанк', 'Банк ДОМ.РФ', 'Открытие', 'Россельхозбанк', 'Финуслуги',
]

export const NO_CATEGORY = 'Без категории'

/** A user's own category of places: Банк, Брокер, Криптобиржа, Наличные, Недвижимость… */
export interface CategoryDef {
  name: string
  icon: string
  color: string
}

/**
 * The user's own lists. Version 2: one list of categories shared by assets and debts.
 * (Version 1 kept per-kind categories, place types and places; it is read once and upgraded.)
 */
export interface Catalog {
  version: 2
  categories: CategoryDef[]
}

/** The catalog as stored by older versions of the app. */
export interface LegacyCatalog {
  categories?: { name: string; kind?: Kind; icon: string; color: string }[]
  placeTypes?: { name: string; icon: string; color: string }[]
  places?: { name: string; type: string | null }[]
}

export const PALETTE = ['#06525C', '#0891B2', '#059669', '#D97706', '#DB2777', '#0E7490', '#2563EB', '#65A30D', '#EA580C', '#B45309', '#DF1B41', '#64748B']

export const DEFAULT_CATALOG: Catalog = {
  version: 2,
  categories: [
    { name: 'Банк', icon: '🏦', color: '#2563EB' },
    { name: 'Брокер', icon: '📊', color: '#059669' },
    { name: 'Криптобиржа', icon: '🪙', color: '#0E7490' },
    { name: 'Криптокошелёк', icon: '🔐', color: '#B45309' },
    { name: 'Наличные', icon: '💵', color: '#D97706' },
    { name: 'Недвижимость', icon: '🏠', color: '#DB2777' },
    { name: 'Транспорт', icon: '🚗', color: '#0891B2' },
    { name: 'Займы людям', icon: '🤝', color: '#65A30D' },
    { name: 'Ипотека', icon: '🏡', color: '#DF1B41' },
    { name: 'Кредит', icon: '💸', color: '#EA580C' },
    { name: 'Другое', icon: '📦', color: '#64748B' },
  ],
}
