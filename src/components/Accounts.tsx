import { useState } from 'react'
import { formatMoney, parseAmount, rateFor, toBase } from '../lib/money'
import { categoryColor } from '../lib/palette'
import type { Account, Kind, Settings } from '../lib/types'
import { Icon } from './Icon'

interface Props {
  accounts: Account[]
  settings: Settings
  assets: number
  liabilities: number
  onAdd: (kind: Kind) => void
  onSettings: () => void
  onEdit: (a: Account) => void
  onDelete: (a: Account) => void
  onBalance: (a: Account, balance: number) => void
  onDemo: () => void
  demoBusy: boolean
}

function Amount({ a, onBalance }: { a: Account; onBalance: Props['onBalance'] }) {
  const [v, setV] = useState(String(a.balance))
  const [prev, setPrev] = useState(a.balance)
  const [bad, setBad] = useState(false)
  if (prev !== a.balance) {
    setPrev(a.balance)
    setV(String(a.balance))
  }
  const commit = () => {
    const n = parseAmount(v)
    if (Number.isNaN(n)) {
      setBad(false)
      return setV(String(a.balance))
    }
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

export function Accounts(p: Props) {
  const [tab, setTab] = useState<Kind>('asset')
  const base = p.settings.base_currency
  const count = (k: Kind) => p.accounts.filter((a) => a.kind === k).length
  const list = p.accounts.filter((a) => a.kind === tab).sort((x, y) => toBase(y, p.settings) - toBase(x, p.settings))
  const total = tab === 'asset' ? p.assets : p.liabilities

  return (
    <section className="card span-8" aria-labelledby="acc-h">
      <div className="card-head">
        <div>
          <h2 id="acc-h">Счета</h2>
          <p className="muted small">Меняйте баланс прямо в строке — итоги пересчитаются сами</p>
        </div>
        <div className="actions">
          <button className="ghost" onClick={p.onSettings}><Icon name="exchange" /><span className="label-hide">Валюта и курсы</span></button>
          <button className="primary" onClick={() => p.onAdd(tab)}><Icon name="plus" />Добавить</button>
        </div>
      </div>

      {!p.accounts.length ? (
        <div className="empty">
          <div className="empty-ic"><Icon name="wallet" size={26} /></div>
          <h3>Пока нет ни одного счёта</h3>
          <p style={{ margin: 0 }}>Добавьте карту, вклад, брокерский счёт или квартиру — и ипотеку, если она есть.</p>
          <div className="actions">
            <button className="primary" onClick={() => p.onAdd('asset')}><Icon name="plus" />Добавить счёт</button>
            <button onClick={p.onDemo} disabled={p.demoBusy}><Icon name="sparkles" />{p.demoBusy ? 'Заполняю…' : 'Заполнить примером'}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="seg" role="tablist" aria-label="Тип счетов" style={{ marginBottom: 8 }}>
            <button role="tab" aria-selected={tab === 'asset'} onClick={() => setTab('asset')}>Активы<span className="count">{count('asset')}</span></button>
            <button role="tab" aria-selected={tab === 'liability'} onClick={() => setTab('liability')}>Долги<span className="count">{count('liability')}</span></button>
          </div>
          <div className="acc-list" role="tabpanel">
            {!list.length && (
              <div className="empty" style={{ padding: '24px 0' }}>
                {tab === 'asset' ? 'Активов пока нет.' : 'Долгов нет — отлично.'}{' '}
                <button className="link" onClick={() => p.onAdd(tab)}>Добавить {tab === 'asset' ? 'актив' : 'долг'}</button>
              </div>
            )}
            {list.map((a) => {
              const r = rateFor(a.currency, p.settings)
              return (
                <div className="acc" key={a.id}>
                  <div className="avatar" style={{ background: categoryColor(a.kind, a.category) }} aria-hidden="true">{a.name.trim().charAt(0).toUpperCase()}</div>
                  <div className="acc-body">
                    <div className="acc-name">{a.name}</div>
                    <div className="acc-meta">
                      {a.category}
                      {a.currency !== base && (r ? <> · <span className="num">≈ {formatMoney(a.balance * r, base)}</span></> : <> · <span className="warn">нет курса {a.currency}</span></>)}
                    </div>
                  </div>
                  <Amount a={a} onBalance={p.onBalance} />
                  <div className="acc-actions">
                    <button className="icon-btn" aria-label={`Изменить «${a.name}»`} title="Изменить" onClick={() => p.onEdit(a)}><Icon name="pencil" /></button>
                    <button className="icon-btn danger" aria-label={`Удалить «${a.name}»`} title="Удалить" onClick={() => p.onDelete(a)}><Icon name="trash" /></button>
                  </div>
                </div>
              )
            })}
          </div>
          {list.length > 0 && (
            <div className="list-total"><span>Итого {tab === 'asset' ? 'активов' : 'долгов'}</span><span className="num">{formatMoney(total, base)}</span></div>
          )}
        </>
      )}
    </section>
  )
}
