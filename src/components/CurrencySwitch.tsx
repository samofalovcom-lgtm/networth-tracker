import { CURRENCY_SYMBOLS, DISPLAY_CURRENCIES } from '../lib/types'

/** One-click switch of the currency every total is shown in. */
export function CurrencySwitch({ base, canUse, onPick }: { base: string; canUse: (c: string) => boolean; onPick: (c: string) => void }) {
  return (
    <div className="seg cur-switch" role="group" aria-label="Показывать суммы в валюте">
      {DISPLAY_CURRENCIES.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={base === c}
          title={canUse(c) ? `Показать всё в ${c}` : `Сначала задайте курс ${c}`}
          onClick={() => onPick(c)}
        >
          <span aria-hidden="true">{CURRENCY_SYMBOLS[c]}</span>
          <span className="sr-only">{c}</span>
        </button>
      ))}
    </div>
  )
}
