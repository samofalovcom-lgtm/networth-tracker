import { CATEGORIES, type Kind } from './types'
import type { IconName } from '../components/Icon'
// Categorical colours for allocation; every use also shows a text label and %.
const COLORS = ['#635BFF', '#0891B2', '#059669', '#D97706', '#DB2777', '#7C3AED', '#64748B']
const LIAB = ['#DF1B41', '#EA580C', '#D97706', '#DB2777', '#9333EA', '#64748B']

export function categoryColor(kind: Kind, cat: string): string {
  const list = CATEGORIES[kind]
  const i = list.indexOf(cat)
  const pal = kind === 'asset' ? COLORS : LIAB
  return pal[(i < 0 ? list.length - 1 : i) % pal.length]
}

const BANK = ['#2563EB', '#059669', '#7C3AED', '#D97706', '#0891B2', '#DB2777', '#4F46E5', '#65A30D', '#475569']
const KNOWN: Record<string, string> = {
  'сбербанк': '#21A038', 'сбер': '#21A038', 'т-банк': '#FFDD2D', 'тинькофф': '#FFDD2D', 'альфа-банк': '#EF3124',
  'втб': '#0A2896', 'газпромбанк': '#00468C', 'райффайзенбанк': '#FEE600', 'озон банк': '#005BFF',
  'яндекс банк': '#FC3F1D', 'совкомбанк': '#E4002B', 'мтс банк': '#E30611', 'почта банк': '#2A3D9A', 'росбанк': '#E2001A',
}

/** Stable colour for a bank name (brand-like colour for well-known banks). */
export function bankColor(name: string): string {
  const k = name.trim().toLowerCase()
  if (KNOWN[k]) return KNOWN[k]
  let h = 0
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return BANK[h % BANK.length]
}

/** Dark or light text for a given background, by perceived luminance. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#0F172A' : '#FFFFFF'
}

const CATEGORY_ICONS: Record<string, IconName> = {
  'Наличные и карты': 'card', 'Вклады и счета': 'piggy', 'Инвестиции': 'up', 'Недвижимость': 'house',
  'Транспорт': 'car', 'Криптовалюта': 'bitcoin', 'Ипотека': 'house', 'Потребкредит': 'handCoins',
  'Кредитная карта': 'card', 'Автокредит': 'car', 'Долги людям': 'users',
}

/** Icon for an account: by category, bitcoin for BTC accounts, a box or receipt for "Прочее". */
export function categoryIcon(kind: Kind, category: string, currency?: string): IconName {
  if (currency === 'BTC' || currency === 'USDT') return 'bitcoin'
  return CATEGORY_ICONS[category] ?? (kind === 'asset' ? 'box' : 'receipt')
}
