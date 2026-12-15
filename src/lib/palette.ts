import { CATEGORIES, type Kind } from './types'
// Categorical colours for allocation; every use also shows a text label and %.
const COLORS = ['#60A5FA', '#34D399', '#A78BFA', '#FBBF24', '#22D3EE', '#F472B6', '#94A3B8']
const LIAB = ['#F87171', '#FB923C', '#FBBF24', '#F472B6', '#C084FC', '#94A3B8']

export function categoryColor(kind: Kind, cat: string): string {
  const list = CATEGORIES[kind]
  const i = list.indexOf(cat)
  const pal = kind === 'asset' ? COLORS : LIAB
  return pal[(i < 0 ? list.length - 1 : i) % pal.length]
}
