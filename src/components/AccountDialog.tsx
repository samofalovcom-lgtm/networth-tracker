import { useState, type FormEvent } from 'react'
import { cleanName, guessCategory, nextColor, tagCounts } from '../lib/catalog'
import { convert, decimalsFor, formatMoney, parseAmount } from '../lib/money'
import { BANK_SUGGESTIONS, CURRENCIES, type Account, type Catalog, type Kind, type Settings } from '../lib/types'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { EmojiPicker } from './Pickers'
import { TagInput } from './TagInput'

const NEW = '__new__'

interface Props {
  open: boolean
  account: Account | null
  initialKind?: Kind
  initialCategory?: string | null
  accounts: Account[]
  catalog: Catalog
  showTags: boolean
  baseCurrency: string
  settings: Settings
  onClose: () => void
  /** `catalog` is set when the user created a new category here. */
  onSave: (a: Omit<Account, 'id'>, catalog: Catalog | null) => void
  /** Shown for an existing place. */
  onDelete?: (a: Account) => void
}

export function AccountDialog(p: Props) {
  return (
    <Dialog open={p.open} onClose={p.onClose} title={p.account ? p.account.name : p.initialKind === 'liability' ? 'Новый долг' : 'Новое место'}>
      <PlaceForm key={p.account?.id ?? `new-${p.initialKind}-${p.initialCategory ?? ''}`} {...p} />
    </Dialog>
  )
}

function PlaceForm({ account, initialKind, initialCategory, accounts, catalog, showTags, baseCurrency, settings, onClose, onSave, onDelete }: Props) {
  const [kind, setKind] = useState<Kind>(account?.kind ?? initialKind ?? 'asset')
  const [name, setName] = useState(account?.name ?? '')
  // '' = not chosen yet: follow the guess from the name
  const [category, setCategory] = useState(account?.category ?? initialCategory ?? '')
  const [newCat, setNewCat] = useState({ name: '', icon: '📦' })
  const [tags, setTags] = useState<string[]>(account?.tags ?? [])
  const [balance, setBalance] = useState(account ? String(account.balance) : '')
  const [currency, setCurrency] = useState(account?.currency ?? baseCurrency)
  const [reconvert, setReconvert] = useState(true)
  const [err, setErr] = useState('')

  const guessed = guessCategory(name, catalog.categories)
  const fallback = kind === 'liability' ? 'Кредит' : 'Другое'
  const catValue = category || guessed || (catalog.categories.some((c) => c.name === fallback) ? fallback : catalog.categories[0]?.name ?? NEW)

  const currencyChanged = !!account && currency !== account.currency
  const raw = parseAmount(balance)
  const conv = currencyChanged && !Number.isNaN(raw) ? convert(raw, account!.currency, currency, settings) : undefined
  const converted = conv == null ? undefined : Number(conv.toFixed(decimalsFor(currency)))

  function submit(e: FormEvent) {
    e.preventDefault()
    let b = parseAmount(balance)
    if (!cleanName(name)) return setErr('Введите название места')
    if (Number.isNaN(b)) return setErr('Введите сумму числом, например 125 000 или 99,50')
    let next: Catalog | null = null
    let cat = catValue
    if (catValue === NEW) {
      cat = cleanName(newCat.name)
      if (!cat) return setErr('Введите название новой категории')
      const existing = catalog.categories.find((c) => c.name.toLowerCase() === cat.toLowerCase())
      if (existing) cat = existing.name
      else next = { ...catalog, categories: [...catalog.categories, { name: cat, icon: newCat.icon || '📦', color: nextColor(catalog.categories.map((c) => c.color)) }] }
    }
    if (account && currencyChanged && reconvert && converted != null) b = converted
    onSave({ name: cleanName(name), kind, category: cat, currency, balance: b, institution: null, ...(showTags ? { tags } : {}) }, next)
  }

  const suggestions = [...new Set([...accounts.map((a) => a.name), ...BANK_SUGGESTIONS, 'Сейф дома', 'Кошелёк', 'Bybit', 'Binance', 'Т-Инвестиции'])]

  return (
    <form onSubmit={submit}>
      <div className="seg full" aria-label="Деньги или долг">
        <button type="button" aria-pressed={kind === 'asset'} onClick={() => setKind('asset')}>Мои деньги</button>
        <button type="button" aria-pressed={kind === 'liability'} onClick={() => setKind('liability')}>Мой долг</button>
      </div>
      <label>{kind === 'asset' ? 'Где лежат деньги' : 'Кому или где долг'}
        <input required list="place-options" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'asset' ? 'Например, Сбербанк, Bybit, Сейф дома' : 'Например, Ипотека Сбербанк'} autoComplete="off" />
        <datalist id="place-options">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
      </label>

      <label>Категория
        <select value={catValue} onChange={(e) => setCategory(e.target.value)}>
          {catalog.categories.map((c) => <option key={c.name} value={c.name}>{c.icon} {c.name}</option>)}
          <option value={NEW}>＋ Новая категория…</option>
        </select>
      </label>
      {!category && guessed && <p className="hint" style={{ margin: '4px 0 0' }}>Подобрано по названию — можно поменять</p>}
      {catValue === NEW && (
        <div className="subform">
          <label>Название категории<input autoFocus maxLength={40} value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="Например, Золото, Бизнес, P2P" /></label>
          <EmojiPicker value={newCat.icon} onChange={(icon) => setNewCat({ ...newCat, icon })} />
        </div>
      )}

      <div className="two">
        <label>{kind === 'asset' ? 'Сколько там всего' : 'Сколько осталось отдать'}<input inputMode="decimal" required value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" /></label>
        <label>Валюта
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      {currencyChanged && (
        <label className="check">
          <input type="checkbox" checked={reconvert && converted != null} disabled={converted == null} onChange={(e) => setReconvert(e.target.checked)} />
          <span>
            {converted != null
              ? <>Пересчитать сумму по курсу: <b className="num">{formatMoney(raw, account!.currency)}</b> → <b className="num">{formatMoney(converted, currency)}</b></>
              : `Нет курса для пересчёта ${account!.currency} → ${currency}: задайте его в «Курсы валют» или введите сумму вручную`}
          </span>
        </label>
      )}

      {showTags && <TagInput value={tags} onChange={setTags} known={tagCounts(accounts).map((t) => t.tag)} />}

      {err && <p className="error" role="alert">{err}</p>}
      <div className="actions end">
        {account && onDelete && <button type="button" className="danger-btn" style={{ marginRight: 'auto' }} onClick={() => onDelete(account)}><Icon name="trash" />Удалить</button>}
        <button type="button" onClick={onClose}>Отмена</button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  )
}
