import { useState, type FormEvent } from 'react'
import { parseAmount } from '../lib/money'
import { CURRENCIES, type Account, type Settings } from '../lib/types'
import { Dialog } from './Dialog'

interface Props { open: boolean; settings: Settings; accounts: Account[]; onClose: () => void; onSave: (s: Settings) => void }

export function SettingsDialog(p: Props) {
  return (
    <Dialog open={p.open} onClose={p.onClose} title="Валюта и курсы">
      <SettingsForm {...p} />
    </Dialog>
  )
}

function SettingsForm({ settings, accounts, onClose, onSave }: Props) {
  const [base, setBase] = useState(settings.base_currency)
  const [rates, setRates] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(settings.rates).map(([k, v]) => [k, String(v)])),
  )
  const used = [...new Set([...accounts.map((a) => a.currency), ...Object.keys(settings.rates)])].filter((c) => c !== base)

  function changeBase(b: string) {
    setBase(b)
    if (b !== settings.base_currency) setRates({})
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const out: Record<string, number> = {}
    for (const [k, v] of Object.entries(rates)) {
      const n = parseAmount(v)
      if (k !== base && n > 0) out[k] = n
    }
    onSave({ base_currency: base, rates: out })
  }

  return (
    <form onSubmit={submit}>
      <label>Основная валюта
        <select value={base} onChange={(e) => changeBase(e.target.value)}>
          {CURRENCIES.filter((c) => c !== 'USDT').map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <p className="muted small" style={{ margin: "8px 0 0" }}>{used.length ? `Сколько ${base} стоит одна единица валюты:` : 'Все счета в основной валюте — курсы не нужны.'}</p>
      <div className="rates">
        {used.map((c) => (
          <label key={c}>1 {c} =
            <input inputMode="decimal" placeholder={base} value={rates[c] ?? ''} onChange={(e) => setRates({ ...rates, [c]: e.target.value })} />
          </label>
        ))}
      </div>
      <div className="actions end">
        <button type="button" onClick={onClose}>Отмена</button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  )
}
