import { useState, type FormEvent } from 'react'
import { cleanName, guessPlaceType, nextColor, tagCounts } from '../lib/catalog'
import { convert, decimalsFor, formatMoney, parseAmount } from '../lib/money'
import { BANK_SUGGESTIONS, CURRENCIES, type Account, type Catalog, type Kind, type Settings } from '../lib/types'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { EmojiPicker } from './Pickers'
import { TagInput } from './TagInput'

const NEW = '__new__'
const NONE = '__none__'

interface Props {
  open: boolean
  account: Account | null
  initialKind?: Kind
  initialPlace?: string | null
  accounts: Account[]
  catalog: Catalog
  showPlace: boolean
  showTags: boolean
  baseCurrency: string
  settings: Settings
  onClose: () => void
  /** `catalog` is set when the user created a new category, place or place type here. */
  onSave: (a: Omit<Account, 'id'>, catalog: Catalog | null) => void
  /** Shown for an existing account. */
  onDelete?: (a: Account) => void
}

export function AccountDialog(p: Props) {
  return (
    <Dialog open={p.open} onClose={p.onClose} title={p.account ? 'Изменить счёт' : p.initialKind === 'liability' ? 'Новый долг' : 'Новый счёт'}>
      <AccountForm key={p.account?.id ?? `new-${p.initialKind}-${p.initialPlace ?? ''}`} {...p} />
    </Dialog>
  )
}

function AccountForm({ account, initialKind, initialPlace, accounts, catalog, showPlace, showTags, baseCurrency, settings, onClose, onSave, onDelete }: Props) {
  const startKind = account?.kind ?? initialKind ?? 'asset'
  const catsOf = (k: Kind) => catalog.categories.filter((c) => c.kind === k)
  const [kind, setKind] = useState<Kind>(startKind)
  const [name, setName] = useState(account?.name ?? '')
  const [category, setCategory] = useState(account?.category ?? catsOf(startKind)[0]?.name ?? NEW)
  const [newCat, setNewCat] = useState({ name: '', icon: startKind === 'asset' ? '📦' : '🧾' })
  const [place, setPlace] = useState(account ? account.institution ?? '' : initialPlace ?? '')
  const [placeType, setPlaceType] = useState<string>('')
  const [newType, setNewType] = useState({ name: '', icon: '📍' })
  const [tags, setTags] = useState<string[]>(account?.tags ?? [])
  const [balance, setBalance] = useState(account ? String(account.balance) : '')
  const [currency, setCurrency] = useState(account?.currency ?? baseCurrency)
  const [reconvert, setReconvert] = useState(true)
  const [err, setErr] = useState('')

  const placeName = cleanName(place)
  const knownPlace = catalog.places.find((x) => x.name.toLowerCase() === placeName.toLowerCase())
  const isNewPlace = !!placeName && !knownPlace
  const typeValue = placeType || (isNewPlace ? guessPlaceType(placeName, catalog.placeTypes) ?? NONE : NONE)

  const currencyChanged = !!account && currency !== account.currency
  const raw = parseAmount(balance)
  const conv = currencyChanged && !Number.isNaN(raw) ? convert(raw, account!.currency, currency, settings) : undefined
  const converted = conv == null ? undefined : Number(conv.toFixed(decimalsFor(currency)))

  const switchKind = (k: Kind) => {
    setKind(k)
    if (!catsOf(k).some((c) => c.name === category)) setCategory(catsOf(k)[0]?.name ?? NEW)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    let b = parseAmount(balance)
    if (!name.trim()) return setErr('Введите название')
    if (Number.isNaN(b)) return setErr('Введите сумму числом, например 125 000 или 99,50')
    let next: Catalog | null = null
    let cat = category
    if (category === NEW) {
      cat = cleanName(newCat.name)
      if (!cat) return setErr('Введите название новой категории')
      const existing = catsOf(kind).find((c) => c.name.toLowerCase() === cat.toLowerCase())
      if (existing) cat = existing.name
      else next = { ...catalog, categories: [...catalog.categories, { name: cat, kind, icon: newCat.icon || '📦', color: nextColor(catsOf(kind).map((c) => c.color)) }] }
    }
    let inst: string | null = placeName || null
    if (knownPlace) inst = knownPlace.name
    if (showPlace && isNewPlace) {
      const base = next ?? catalog
      let type: string | null = typeValue === NONE ? null : typeValue
      let placeTypes = base.placeTypes
      if (typeValue === NEW) {
        type = cleanName(newType.name)
        if (!type) return setErr('Введите название нового типа места')
        const ex = placeTypes.find((t) => t.name.toLowerCase() === type!.toLowerCase())
        if (ex) type = ex.name
        else placeTypes = [...placeTypes, { name: type, icon: newType.icon || '📍', color: nextColor(placeTypes.map((t) => t.color)) }]
      }
      next = { ...base, placeTypes, places: [...base.places, { name: placeName, type }] }
    }
    if (account && currencyChanged && reconvert && converted != null) b = converted
    onSave(
      {
        name: name.trim(), kind, category: cat, currency, balance: b,
        ...(showPlace ? { institution: inst } : {}),
        ...(showTags ? { tags } : {}),
      },
      next,
    )
  }

  const placeOptions = [...new Set([...catalog.places.map((x) => x.name), ...BANK_SUGGESTIONS])]

  return (
    <form onSubmit={submit}>
      <div className="seg full" aria-label="Тип счёта">
        <button type="button" aria-pressed={kind === 'asset'} onClick={() => switchKind('asset')}>Актив</button>
        <button type="button" aria-pressed={kind === 'liability'} onClick={() => switchKind('liability')}>Долг</button>
      </div>
      <label>Название<input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'asset' ? 'Например, Накопительный счёт' : 'Например, Ипотека'} /></label>

      <label>Категория
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {catsOf(kind).map((c) => <option key={c.name} value={c.name}>{c.icon} {c.name}</option>)}
          <option value={NEW}>＋ Новая категория…</option>
        </select>
      </label>
      {category === NEW && (
        <div className="subform">
          <label>Название категории<input autoFocus maxLength={40} value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder={kind === 'asset' ? 'Например, Золото или Бизнес' : 'Например, Рассрочка'} /></label>
          <EmojiPicker value={newCat.icon} onChange={(icon) => setNewCat({ ...newCat, icon })} />
        </div>
      )}

      {showPlace && (
        <>
          <label>Где хранится <span className="hint">— банк, брокер, биржа, кошелёк, сейф…</span>
            <input list="place-options" maxLength={60} value={place} onChange={(e) => { setPlace(e.target.value); setPlaceType('') }} placeholder="Например, Сбербанк, Т-Инвестиции, Binance, Дома" autoComplete="off" />
            <datalist id="place-options">{placeOptions.map((b) => <option key={b} value={b} />)}</datalist>
          </label>
          {knownPlace && (
            <p className="hint" style={{ marginTop: -6 }}>
              {knownPlace.type ? <>{catalog.placeTypes.find((t) => t.name === knownPlace.type)?.icon} {knownPlace.type}</> : 'Тип места не задан'}
            </p>
          )}
          {isNewPlace && (
            <div className="subform">
              <label>Новое место «{placeName}». Это…
                <select value={typeValue} onChange={(e) => setPlaceType(e.target.value)}>
                  {catalog.placeTypes.map((t) => <option key={t.name} value={t.name}>{t.icon} {t.name}</option>)}
                  <option value={NONE}>Без типа</option>
                  <option value={NEW}>＋ Новый тип…</option>
                </select>
              </label>
              {typeValue === NEW && (
                <>
                  <label>Название типа<input maxLength={40} value={newType.name} onChange={(e) => setNewType({ ...newType, name: e.target.value })} placeholder="Например, Ячейка в банке или P2P" /></label>
                  <EmojiPicker value={newType.icon} onChange={(icon) => setNewType({ ...newType, icon })} />
                </>
              )}
            </div>
          )}
        </>
      )}

      <div className="two">
        <label>{kind === 'asset' ? 'Баланс' : 'Остаток долга'}<input inputMode="decimal" required value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" /></label>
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
              ? <>Пересчитать баланс по курсу: <b className="num">{formatMoney(raw, account!.currency)}</b> → <b className="num">{formatMoney(converted, currency)}</b></>
              : `Нет курса для пересчёта ${account!.currency} → ${currency}: задайте его в «Курсы валют» или введите баланс вручную`}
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
