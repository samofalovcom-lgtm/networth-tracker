import { useState, type FormEvent } from 'react'
import { hrefFor } from '../hooks/useRoute'
import { formatMoney, toBase } from '../lib/money'
import { bankColor, inkOn } from '../lib/palette'
import { groupByBank } from '../lib/banks'
import { NO_BANK, type Account, type Settings } from '../lib/types'
import { AccountRows, type RowHandlers } from './AccountRows'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

function BankAvatar({ name, none, size = 44 }: { name: string; none?: boolean; size?: number }) {
  const bg = none ? '#E2E8F0' : bankColor(name)
  return (
    <span className="bank-avatar" style={{ background: bg, color: none ? '#475569' : inkOn(bg), width: size, height: size }} aria-hidden="true">
      {none ? <Icon name="wallet" size={size / 2.2} /> : name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

const plural = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'счёт' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'счёта' : 'счетов'}`

function MigrationNotice() {
  return (
    <div className="notice warnbox span-12" role="note">
      <b>Чтобы указывать банк у счёта, обновите базу данных.</b> В Supabase откройте SQL Editor и выполните:
      <pre>alter table public.accounts add column if not exists institution text;</pre>
      Затем обновите эту страницу.
    </div>
  )
}

export function BanksPage({ accounts, settings, assetsTotal, hasInstitution, onAdd }: { accounts: Account[]; settings: Settings; assetsTotal: number; hasInstitution: boolean; onAdd: (bank: string | null) => void }) {
  const groups = groupByBank(accounts, settings)
  const base = settings.base_currency
  return (
    <>
      <div className="page-head span-12">
        <div>
          <h1>Банки</h1>
          <p className="muted">Счета, сгруппированные по банкам и организациям</p>
        </div>
        <button className="primary" onClick={() => onAdd(null)}><Icon name="plus" />Добавить счёт</button>
      </div>
      {!hasInstitution && <MigrationNotice />}
      {!groups.length ? (
        <section className="card span-12">
          <div className="empty">
            <div className="empty-ic"><Icon name="bank" size={26} /></div>
            <h3>Банков пока нет</h3>
            <p style={{ margin: 0 }}>Добавьте счёт и укажите банк — он появится здесь.</p>
            <div className="actions"><button className="primary" onClick={() => onAdd(null)}><Icon name="plus" />Добавить счёт</button></div>
          </div>
        </section>
      ) : (
        <ul className="bank-grid span-12">
          {groups.map((g) => {
            const share = assetsTotal > 0 ? Math.round((g.assets / assetsTotal) * 100) : 0
            return (
              <li key={g.name}>
                <a className="card bank-card" href={hrefFor({ page: 'bank', name: g.key ?? '' })}>
                  <div className="bank-top">
                    <BankAvatar name={g.name} none={g.key == null} />
                    <div className="bank-title">
                      <b>{g.name}</b>
                      <span className="muted small">{plural(g.accounts.length)}</span>
                    </div>
                    <Icon name="chevron" />
                  </div>
                  <div className={`bank-net num ${g.net < 0 ? 'neg' : ''}`}>{formatMoney(g.net, base)}</div>
                  <div className="bank-split small">
                    {g.assets > 0 && <span><span className="dot" style={{ background: 'var(--primary)' }} />{formatMoney(g.assets, base)}</span>}
                    {g.liabilities > 0 && <span className="neg"><span className="dot" style={{ background: 'var(--neg)' }} />−{formatMoney(g.liabilities, base)}</span>}
                  </div>
                  <div className="share">
                    <div className="split-bar"><i style={{ width: `${share}%`, background: g.key == null ? '#94A3B8' : bankColor(g.name) }} /></div>
                    <span className="muted small">{share}% активов</span>
                  </div>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export function BankPage({
  name, accounts, settings, netTotal, onAdd, onRename, ...h
}: { name: string; accounts: Account[]; settings: Settings; netTotal: number; onAdd: (bank: string | null) => void; onRename: (from: string | null, to: string | null) => void } & RowHandlers) {
  const key = name || null
  const g = groupByBank(accounts, settings).find((x) => x.key === key)
  const base = settings.base_currency
  const display = key ?? NO_BANK
  const [renaming, setRenaming] = useState(false)
  const [newName, setNewName] = useState(display)

  function rename(e: FormEvent) {
    e.preventDefault()
    const to = newName.trim() || null
    onRename(key, to)
    setRenaming(false)
    window.location.replace(hrefFor({ page: 'bank', name: to ?? '' }))
  }

  const assets = (g?.accounts ?? []).filter((a) => a.kind === 'asset').sort((x, y) => toBase(y, settings) - toBase(x, settings))
  const debts = (g?.accounts ?? []).filter((a) => a.kind === 'liability').sort((x, y) => toBase(y, settings) - toBase(x, settings))

  return (
    <>
      <nav className="crumbs span-12" aria-label="Навигационная цепочка">
        <a href={hrefFor({ page: 'banks' })}><Icon name="back" size={16} />Банки</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{display}</span>
      </nav>
      <div className="page-head span-12">
        <div className="bank-head">
          <BankAvatar name={display} none={key == null} size={56} />
          <div>
            <h1>{display}</h1>
            <p className="muted">{g ? plural(g.accounts.length) : 'Нет счетов'}</p>
          </div>
        </div>
        <div className="actions">
          {key != null && <button onClick={() => { setNewName(display); setRenaming(true) }}><Icon name="pencil" />Переименовать</button>}
          <button className="primary" onClick={() => onAdd(key)}><Icon name="plus" />Добавить счёт</button>
        </div>
      </div>

      {!g ? (
        <section className="card span-12">
          <div className="empty">
            <h3>В этом банке больше нет счетов</h3>
            <div className="actions"><a className="btn" href={hrefFor({ page: 'banks' })}>Ко всем банкам</a></div>
          </div>
        </section>
      ) : (
        <>
          <div className="card stat span-third"><div className="stat-top"><span>Итого в банке</span></div><div className={`stat-val ${g.net < 0 ? 'neg' : ''}`}>{formatMoney(g.net, base)}</div><div className="stat-sub">{netTotal > 0 && g.net > 0 ? `${Math.round((g.net / netTotal) * 100)}% капитала` : ' '}</div></div>
          <div className="card stat span-third"><div className="stat-top"><span>Активы</span><span className="stat-ic"><Icon name="wallet" size={16} /></span></div><div className="stat-val">{formatMoney(g.assets, base)}</div><div className="stat-sub">{plural(assets.length)}</div></div>
          <div className="card stat span-third"><div className="stat-top"><span>Долги</span><span className="stat-ic neg"><Icon name="card" size={16} /></span></div><div className={`stat-val ${g.liabilities ? 'neg' : ''}`}>{formatMoney(g.liabilities, base)}</div><div className="stat-sub">{plural(debts.length)}</div></div>

          {assets.length > 0 && (
            <section className="card span-12" aria-labelledby="ba-h">
              <div className="card-head"><h2 id="ba-h">Активы</h2><span className="num">{formatMoney(g.assets, base)}</span></div>
              <AccountRows list={assets} settings={settings} {...h} />
            </section>
          )}
          {debts.length > 0 && (
            <section className="card span-12" aria-labelledby="bd-h">
              <div className="card-head"><h2 id="bd-h">Долги</h2><span className="num neg">{formatMoney(g.liabilities, base)}</span></div>
              <AccountRows list={debts} settings={settings} {...h} />
            </section>
          )}
        </>
      )}

      <Dialog open={renaming} onClose={() => setRenaming(false)} title="Переименовать банк">
        <form onSubmit={rename}>
          <label>Название<input value={newName} maxLength={60} onChange={(e) => setNewName(e.target.value)} required /></label>
          <p className="hint" style={{ marginTop: 8 }}>Название поменяется у всех счетов этого банка. Если ввести название другого банка, счета объединятся.</p>
          <div className="actions end">
            <button type="button" onClick={() => setRenaming(false)}>Отмена</button>
            <button className="primary">Сохранить</button>
          </div>
        </form>
      </Dialog>
    </>
  )
}
