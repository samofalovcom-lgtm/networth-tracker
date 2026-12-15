import { useState, type FormEvent } from 'react'
import { parseAmount } from '../lib/money'
import { BANK_SUGGESTIONS, CATEGORIES, CURRENCIES, type Account, type Kind } from '../lib/types'
import { Dialog } from './Dialog'

interface Props {
  open: boolean
  account: Account | null
  initialKind?: Kind
  initialBank?: string | null
  banks: string[]
  showBank: boolean
  baseCurrency: string
  onClose: () => void
  onSave: (a: Omit<Account, 'id'>) => void
}

export function AccountDialog(p: Props) {
  return (
    <Dialog open={p.open} onClose={p.onClose} title={p.account ? 'Изменить счёт' : p.initialKind === 'liability' ? 'Новый долг' : 'Новый счёт'}>
      <AccountForm key={p.account?.id ?? `new-${p.initialKind}-${p.initialBank ?? ''}`} {...p} />
    </Dialog>
  )
}

function AccountForm({ account, initialKind, initialBank, banks, showBank, baseCurrency, onClose, onSave }: Props) {
  const [bank, setBank] = useState(account ? account.institution ?? '' : initialBank ?? '')
  const [kind, setKind] = useState<Kind>(account?.kind ?? initialKind ?? 'asset')
  const [name, setName] = useState(account?.name ?? '')
  const [category, setCategory] = useState(account?.category ?? CATEGORIES[account?.kind ?? initialKind ?? 'asset'][0])
  const [balance, setBalance] = useState(account ? String(account.balance) : '')
  const [currency, setCurrency] = useState(account?.currency ?? baseCurrency)
  const [err, setErr] = useState('')

  const switchKind = (k: Kind) => {
    setKind(k)
    if (!CATEGORIES[k].includes(category)) setCategory(CATEGORIES[k][0])
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const b = parseAmount(balance)
    if (Number.isNaN(b)) return setErr('Введите сумму числом, например 125 000 или 99,50')
    if (!name.trim()) return setErr('Введите название')
    onSave({ name: name.trim(), kind, category, currency, balance: b, ...(showBank ? { institution: bank.trim() || null } : {}) })
  }

  return (
    <form onSubmit={submit}>
      <div className="seg full" aria-label="Тип счёта">
        <button type="button" aria-pressed={kind === 'asset'} onClick={() => switchKind('asset')}>Актив</button>
        <button type="button" aria-pressed={kind === 'liability'} onClick={() => switchKind('liability')}>Долг</button>
      </div>
      <label>Название<input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Например, Вклад в банке" /></label>
      {showBank && (
        <label>Банк или организация <span className="hint">— необязательно</span>
          <input list="bank-options" maxLength={60} value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Например, Сбербанк" autoComplete="off" />
          <datalist id="bank-options">
            {[...new Set([...banks, ...BANK_SUGGESTIONS])].map((b) => <option key={b} value={b} />)}
          </datalist>
        </label>
      )}
      <label>Категория
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES[kind].map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <div className="two">
        <label>{kind === 'asset' ? 'Баланс' : 'Остаток долга'}<input inputMode="decimal" required value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" /></label>
        <label>Валюта
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="actions end">
        <button type="button" onClick={onClose}>Отмена</button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  )
}
