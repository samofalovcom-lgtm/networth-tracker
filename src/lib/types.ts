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

export const NO_BANK = 'Без банка'
