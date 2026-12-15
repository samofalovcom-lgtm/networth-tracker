import { useState } from 'react'
import { formatMoney, toBase } from '../lib/money'
import type { Kind, Settings, Account } from '../lib/types'
import { AccountRows, type RowHandlers } from './AccountRows'
import { Icon } from './Icon'

interface Props extends RowHandlers {
  accounts: Account[]
  settings: Settings
  assets: number
  liabilities: number
  onAdd: (kind: Kind) => void
  onSettings: () => void
  onDemo: () => void
  demoBusy: boolean
  wide?: boolean
}

export function Accounts(p: Props) {
  const [tab, setTab] = useState<Kind>('asset')
  const [q, setQ] = useState('')
  const base = p.settings.base_currency
  const count = (k: Kind) => p.accounts.filter((a) => a.kind === k).length
  const needle = q.trim().toLowerCase()
  const list = p.accounts
    .filter((a) => a.kind === tab)
    .filter((a) => !needle || [a.name, a.category, a.institution ?? ''].some((s) => s.toLowerCase().includes(needle)))
    .sort((x, y) => toBase(y, p.settings) - toBase(x, p.settings))
  const total = tab === 'asset' ? p.assets : p.liabilities

  return (
    <section className={`card ${p.wide ? 'span-12' : 'span-8'}`} aria-labelledby="acc-h">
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
          <div className="toolbar">
            <div className="seg" role="tablist" aria-label="Тип счетов">
              <button role="tab" aria-selected={tab === 'asset'} onClick={() => setTab('asset')}>Активы<span className="count">{count('asset')}</span></button>
              <button role="tab" aria-selected={tab === 'liability'} onClick={() => setTab('liability')}>Долги<span className="count">{count('liability')}</span></button>
            </div>
            {p.wide && (
              <input className="search" type="search" placeholder="Поиск по названию, банку, категории" aria-label="Поиск счетов" value={q} onChange={(e) => setQ(e.target.value)} />
            )}
          </div>
          <div role="tabpanel">
            {!list.length && (
              <div className="empty" style={{ padding: '24px 0' }}>
                {needle ? 'Ничего не найдено.' : tab === 'asset' ? 'Активов пока нет.' : 'Долгов нет — отлично.'}{' '}
                {!needle && <button className="link" onClick={() => p.onAdd(tab)}>Добавить {tab === 'asset' ? 'актив' : 'долг'}</button>}
              </div>
            )}
            <AccountRows list={list} settings={p.settings} showBank onEdit={p.onEdit} onDelete={p.onDelete} onBalance={p.onBalance} />
          </div>
          {list.length > 0 && !needle && (
            <div className="list-total"><span>Итого {tab === 'asset' ? 'активов' : 'долгов'}</span><span className="num">{formatMoney(total, base)}</span></div>
          )}
        </>
      )}
    </section>
  )
}
