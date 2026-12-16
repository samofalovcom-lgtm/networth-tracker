import { useState, type FormEvent } from 'react'
import { parseAmount, rebase } from '../lib/money'
import { CURRENCIES, CURRENCY_NAMES, CURRENCY_SYMBOLS, MAIN_CURRENCIES, type Account, type Settings } from '../lib/types'
import { Dialog } from './Dialog'

interface Props { open: boolean; settings: Settings; accounts: Account[]; onClose: () => void; onSave: (s: Settings) => void }

export function SettingsDialog(p: Props) {
  return (
    <Dialog open={p.open} onClose={p.onClose} title="Курсы валют">
      <SettingsForm {...p} />
    </Dialog>
  )
}

const str = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(+v.toPrecision(10))]))

function SettingsForm({ settings, accounts, onClose, onSave }: Props) {
  const [base, setBase] = useState(settings.base_currency)
  const [rates, setRates] = useState<Record<string, string>>(() => str(settings.rates))
  const [extra, setExtra] = useState('')

  const shown = [...new Set([...MAIN_CURRENCIES, ...accounts.map((a) => a.currency), ...Object.keys(rates)])].filter((c) => c !== base)
  const addable = CURRENCIES.filter((c) => c !== base && !shown.includes(c))
  const sym = CURRENCY_SYMBOLS[base] ?? base

  const parsed = (): Record<string, number> => {
    const out: Record<string, number> = {}
    for (const [k, v] of Object.entries(rates)) {
      const n = parseAmount(v)
      if (k !== base && n > 0) out[k] = n
    }
    return out
  }

  function changeBase(b: string) {
    // Keep the same rates, expressed against the new base currency.
    const r = rebase({ base_currency: base, rates: parsed() }, b)
    setRates(r ? str(r.rates) : {})
    setBase(b)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    onSave({ base_currency: base, rates: parsed() })
  }

  return (
    <form onSubmit={submit}>
      <label>Основная валюта — в ней считаются все итоги
        <select value={base} onChange={(e) => changeBase(e.target.value)}>
          {CURRENCIES.filter((c) => c !== 'BTC' && c !== 'USDT').map((c) => <option key={c} value={c}>{c} — {CURRENCY_NAMES[c] ?? c}</option>)}
        </select>
      </label>
      <p className="hint" style={{ margin: '12px 0 0' }}>Сколько {sym} стоит одна единица валюты. Курсы вы задаёте сами — обновляйте их, когда нужно.</p>
      <div className="rate-list">
        {shown.map((c) => {
          const n = parseAmount(rates[c] ?? '')
          const ok = n > 0
          return (
            <div className="rate-row" key={c}>
              <span className="cur-badge" aria-hidden="true">{CURRENCY_SYMBOLS[c] ?? c.charAt(0)}</span>
              <label className="rate-label" htmlFor={`rate-${c}`}>
                <b>1 {c}</b>
                <span className="hint">{CURRENCY_NAMES[c] ?? c}</span>
              </label>
              <div className="amount rate-input">
                <input
                  id={`rate-${c}`}
                  inputMode="decimal"
                  placeholder="курс"
                  value={rates[c] ?? ''}
                  aria-invalid={!!rates[c] && !ok}
                  aria-describedby={`rate-${c}-inv`}
                  onChange={(e) => setRates({ ...rates, [c]: e.target.value })}
                />
                <span>{base}</span>
              </div>
              <span className="hint rate-inv" id={`rate-${c}-inv`}>
                {ok ? `1 ${sym} = ${new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 4 }).format(1 / n)} ${CURRENCY_SYMBOLS[c] ?? c}` : accounts.some((a) => a.currency === c) ? <span className="neg">нужен курс</span> : 'не задан'}
              </span>
            </div>
          )
        })}
      </div>
      {addable.length > 0 && (
        <label style={{ maxWidth: 280 }}>Добавить валюту
          <select value={extra} onChange={(e) => { const c = e.target.value; setExtra(''); if (c) setRates({ ...rates, [c]: '' }) }}>
            <option value="">Выберите…</option>
            {addable.map((c) => <option key={c} value={c}>{c} — {CURRENCY_NAMES[c] ?? c}</option>)}
          </select>
        </label>
      )}
      <div className="actions end">
        <button type="button" onClick={onClose}>Отмена</button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  )
}
