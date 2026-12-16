export type Kind = 'asset' | 'liability'

export interface Account {
  id: string
  name: string
  kind: Kind
  category: string
  currency: string
  balance: number
  /** Bank or other institution; null when not set */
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

export const NO_PLACE = 'Без места'
export const NO_TYPE = 'Без типа'

/** A user's own category of accounts (what the money is). */
export interface CategoryDef {
  name: string
  kind: Kind
  icon: string
  color: string
}

/** A kind of place money is kept in: bank, broker, crypto exchange, cash... */
export interface PlaceTypeDef {
  name: string
  icon: string
  color: string
}

/** A concrete place: Сбербанк, Т-Инвестиции, Binance, сейф дома... */
export interface PlaceDef {
  name: string
  type: string | null
}

export interface Catalog {
  categories: CategoryDef[]
  placeTypes: PlaceTypeDef[]
  places: PlaceDef[]
}

export const PALETTE = ['#635BFF', '#0891B2', '#059669', '#D97706', '#DB2777', '#7C3AED', '#2563EB', '#65A30D', '#EA580C', '#9333EA', '#DF1B41', '#64748B']

export const DEFAULT_CATALOG: Catalog = {
  categories: [
    { name: 'Наличные и карты', kind: 'asset', icon: '💳', color: '#635BFF' },
    { name: 'Вклады и счета', kind: 'asset', icon: '🏦', color: '#0891B2' },
    { name: 'Инвестиции', kind: 'asset', icon: '📈', color: '#059669' },
    { name: 'Недвижимость', kind: 'asset', icon: '🏠', color: '#D97706' },
    { name: 'Транспорт', kind: 'asset', icon: '🚗', color: '#DB2777' },
    { name: 'Криптовалюта', kind: 'asset', icon: '🪙', color: '#7C3AED' },
    { name: 'Прочее', kind: 'asset', icon: '📦', color: '#64748B' },
    { name: 'Ипотека', kind: 'liability', icon: '🏡', color: '#DF1B41' },
    { name: 'Потребкредит', kind: 'liability', icon: '💸', color: '#EA580C' },
    { name: 'Кредитная карта', kind: 'liability', icon: '💳', color: '#D97706' },
    { name: 'Автокредит', kind: 'liability', icon: '🚙', color: '#DB2777' },
    { name: 'Долги людям', kind: 'liability', icon: '🤝', color: '#9333EA' },
    { name: 'Прочее', kind: 'liability', icon: '🧾', color: '#64748B' },
  ],
  placeTypes: [
    { name: 'Банк', icon: '🏦', color: '#2563EB' },
    { name: 'Брокер', icon: '📊', color: '#059669' },
    { name: 'Криптобиржа', icon: '🪙', color: '#7C3AED' },
    { name: 'Криптокошелёк', icon: '🔐', color: '#9333EA' },
    { name: 'Наличные', icon: '💵', color: '#D97706' },
    { name: 'Имущество', icon: '🏠', color: '#DB2777' },
    { name: 'Люди', icon: '👥', color: '#0891B2' },
  ],
  places: [],
}
