import { useState } from 'react'
import { formatMoney, parseAmount, rateFor, toBase } from '../lib/money'
import type { Account, Kind, Settings } from '../lib/types'

interface Props {
  accounts: Account[]
  settings: Settings
  assets: number
  liabilities: number
  onAdd: () => void
  onSettings: () => void
  onEdit: (a: Account) => void
  onDelete: (a: Account) => void
  onBalance: (a: Account, balance: number) => void
  onDemo: () => void
}

function BalanceInput({ a, onBalance }: { a: Account; onBalance: Props['onBalance'] }) {
  const [v, setV] = useState(String(a.balance))
  const [prev, setPrev] = useState(a.balance)
  if (prev !== a.balance) {
    setPrev(a.balance)
    setV(String(a.balance))
  }
  const commit = () => {
    const n = parseAmount(v)
    if (Number.isNaN(n)) return setV(String(a.balance))
    if (n !== a.balance) onBalance(a, n)
  }
  return (
    <input
      aria-label={`Баланс: ${a.name}`}
      inputMode="decimal"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}

function List({ kind, p }: { kind: Kind; p: Props }) {
  const list = p.accounts.filter((a) => a.kind === kind).sort((x, y) => toBase(y, p.settings) - toBase(x, p.settings))
  if (!list.length) {
    if (kind === 'asset' && !p.accounts.length)
      return (
        <div className="empty">
          Добавьте первый счёт — карту, вклад, брокерский счёт или квартиру.
          <div className="btns" style={{ marginTop: 10 }}><button onClick={p.onDemo}>Заполнить примером</button></div>
        </div>
      )
    return <div className="empty">{kind === 'asset' ? 'Нет активов' : 'Нет долгов'}</div>
  }
  return (
    <>
      {list.map((a) => {
        const r = rateFor(a.currency, p.settings)
        return (
          <div className="acc" key={a.id}>
            <div className="nm">{a.name}<small>{a.category}</small></div>
            <div className="bal"><BalanceInput a={a} onBalance={p.onBalance} /><em>{a.currency}</em></div>
            <div className="btns">
              <button className="ic" aria-label={`Изменить ${a.name}`} onClick={() => p.onEdit(a)}>✎</button>
              <button className="ic" aria-label={`Удалить ${a.name}`} onClick={() => p.onDelete(a)}>✕</button>
            </div>
            {a.currency !== p.settings.base_currency && (
              <div className="conv">
                {r ? `≈ ${formatMoney(a.balance * r, p.settings.base_currency)}` : <span className="warn">Нет курса {a.currency} — задайте в «Валюта и курсы»</span>}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}

export function Accounts(p: Props) {
  const base = p.settings.base_currency
  return (
    <section>
      <div className="wrap">
        <div className="head">
          <h2>Счета</h2>
          <div className="btns">
            <button className="pri" onClick={p.onAdd}>Добавить счёт</button>
            <button onClick={p.onSettings}>Валюта и курсы</button>
          </div>
        </div>
        <div className="cols">
          <div>
            <div className="head"><span className="note">Активы</span><span className="num">{formatMoney(p.assets, base)}</span></div>
            <List kind="asset" p={p} />
          </div>
          <div>
            <div className="head"><span className="note">Долги</span><span className="num">{formatMoney(p.liabilities, base)}</span></div>
            <List kind="liability" p={p} />
          </div>
        </div>
      </div>
    </section>
  )
}
