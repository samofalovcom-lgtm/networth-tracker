import { useState } from 'react'
import { formatMoney, parseAmount, rateFor } from '../lib/money'
import { categoryDef, placeDef, placeTypeDef } from '../lib/catalog'
import type { Account, Catalog, Settings } from '../lib/types'
import { Glyph } from './Glyph'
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

/** Account rows with inline balance editing; `showPlace` adds where the account is kept to the meta line. */
export function AccountRows({ list, settings, catalog, showPlace, showCategory = true, onTag, ...h }: { list: Account[]; settings: Settings; catalog: Catalog; showPlace?: boolean; showCategory?: boolean; onTag?: (t: string) => void } & RowHandlers) {
  const base = settings.base_currency
  return (
    <div className="acc-list">
      {list.map((a) => {
        const r = rateFor(a.currency, settings)
        const def = categoryDef(catalog, a.kind, a.category)
        const pl = showPlace ? placeDef(catalog, a.institution) : null
        const pt = placeTypeDef(catalog, pl?.type)
        const meta = [showCategory ? a.category : null, pl ? `${pt ? pt.icon + ' ' : ''}${pl.name}` : null].filter(Boolean).join(' · ')
        return (
          <div className="acc" key={a.id}>
            <Glyph icon={def.icon} color={def.color} size={40} />
            <div className="acc-body">
              <div className="acc-name">{a.name}</div>
              <div className="acc-meta">
                {meta}
                {a.currency !== base && (r ? <>{meta && ' · '}<span className="num">≈ {formatMoney(a.balance * r, base)}</span></> : <>{meta && ' · '}<span className="warn">нет курса {a.currency}</span></>)}
              </div>
              {!!a.tags?.length && (
                <div className="acc-tags">
                  {a.tags.map((t) => onTag
                    ? <button key={t} type="button" className="tag small-tag" onClick={() => onTag(t)} aria-label={`Показать счета с тегом ${t}`}>#{t}</button>
                    : <span key={t} className="tag small-tag">#{t}</span>)}
                </div>
              )}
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
