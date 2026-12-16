import { useState } from 'react'
import { formatMoney, parseAmount, rateFor } from '../lib/money'
import { categoryColor, categoryIcon } from '../lib/palette'
import type { Account, Settings } from '../lib/types'
import { Icon } from './Icon'

export interface RowHandlers {
  onEdit: (a: Account) => void
  onDelete: (a: Account) => void
  onBalance: (a: Account, balance: number) => void
}

function Amount({ a, onBalance }: { a: Account; onBalance: RowHandlers['onBalance'] }) {
  const [v, setV] = useState(String(a.balance))
  const [prev, setPrev] = useState(a.balance)
  const [bad, setBad] = useState(false)
  if (prev !== a.balance) {
    setPrev(a.balance)
    setV(String(a.balance))
  }
  const commit = () => {
    const n = parseAmount(v)
    setBad(false)
    if (Number.isNaN(n)) return setV(String(a.balance))
    if (n !== a.balance) onBalance(a, n)
  }
  return (
    <div className="amount">
      <input
        aria-label={`Баланс счёта «${a.name}», ${a.currency}`}
        inputMode="decimal"
        value={v}
        aria-invalid={bad}
        onChange={(e) => { setV(e.target.value); setBad(Number.isNaN(parseAmount(e.target.value))) }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') { setV(String(a.balance)); setBad(false) }
        }}
      />
      <span>{a.currency}</span>
    </div>
  )
}

/** Account rows with inline balance editing; `showBank` adds the bank name to the meta line. */
export function AccountRows({ list, settings, showBank, ...h }: { list: Account[]; settings: Settings; showBank?: boolean } & RowHandlers) {
  const base = settings.base_currency
  return (
    <div className="acc-list">
      {list.map((a) => {
        const r = rateFor(a.currency, settings)
        const meta = [a.category, showBank && a.institution ? a.institution : null].filter(Boolean).join(' · ')
        return (
          <div className="acc" key={a.id}>
            <div className="avatar" style={{ color: categoryColor(a.kind, a.category), background: `${categoryColor(a.kind, a.category)}1A` }} aria-hidden="true">
              <Icon name={categoryIcon(a.kind, a.category, a.currency)} size={18} />
            </div>
            <div className="acc-body">
              <div className="acc-name">{a.name}</div>
              <div className="acc-meta">
                {meta}
                {a.currency !== base && (r ? <> · <span className="num">≈ {formatMoney(a.balance * r, base)}</span></> : <> · <span className="warn">нет курса {a.currency}</span></>)}
              </div>
            </div>
            <Amount a={a} onBalance={h.onBalance} />
            <div className="acc-actions">
              <button className="icon-btn" aria-label={`Изменить «${a.name}»`} title="Изменить" onClick={() => h.onEdit(a)}><Icon name="pencil" /></button>
              <button className="icon-btn danger" aria-label={`Удалить «${a.name}»`} title="Удалить" onClick={() => h.onDelete(a)}><Icon name="trash" /></button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
