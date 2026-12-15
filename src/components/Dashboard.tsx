import { useCallback, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { usePortfolio } from '../hooks/usePortfolio'
import { changeSince, formatMoney, formatSigned, monthKey, toCsv } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Account, Kind, Snapshot } from '../lib/types'
import { AccountDialog } from './AccountDialog'
import { Accounts } from './Accounts'
import { Allocation } from './Allocation'
import { History } from './History'
import { Icon, type IconName } from './Icon'
import { NetChart } from './NetChart'
import { PastMonthDialog } from './PastMonthDialog'
import { SettingsDialog } from './SettingsDialog'
import { Toast, type ToastMsg } from './Toast'

const DEMO: Omit<Account, 'id'>[] = [
  { name: 'Зарплатная карта', kind: 'asset', category: 'Наличные и карты', currency: 'RUB', balance: 185000 },
  { name: 'Накопительный счёт', kind: 'asset', category: 'Вклады и счета', currency: 'RUB', balance: 920000 },
  { name: 'Брокерский счёт', kind: 'asset', category: 'Инвестиции', currency: 'RUB', balance: 1340000 },
  { name: 'Долларовые сбережения', kind: 'asset', category: 'Вклады и счета', currency: 'USD', balance: 6500 },
  { name: 'Квартира', kind: 'asset', category: 'Недвижимость', currency: 'RUB', balance: 9800000 },
  { name: 'Ипотека', kind: 'liability', category: 'Ипотека', currency: 'RUB', balance: 5200000 },
  { name: 'Кредитная карта', kind: 'liability', category: 'Кредитная карта', currency: 'RUB', balance: 42000 },
]

function Delta({ v, cur, label }: { v: number | null; cur: string; label: string }) {
  if (v == null) return <span className="badge">{label}: нет данных</span>
  const cls = v > 0 ? 'pos' : v < 0 ? 'neg' : ''
  return (
    <span className={`badge ${cls}`}>
      <Icon name={v > 0 ? 'up' : v < 0 ? 'down' : 'minus'} size={14} />
      <span className="num">{formatSigned(v, cur)}</span> {label}
    </span>
  )
}

function Stat({ icon, tone, label, value, sub }: { icon: IconName; tone?: 'pos' | 'neg'; label: string; value: string; sub: string }) {
  return (
    <div className="card stat span-3">
      <div className="stat-top"><span>{label}</span><span className={`stat-ic ${tone ?? ''}`}><Icon name={icon} size={16} /></span></div>
      <div className={`stat-val ${tone ?? ''}`}>{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  )
}

export function Dashboard({ session }: { session: Session }) {
  const p = usePortfolio(session.user.id)
  const base = p.settings.base_currency
  const [accDlg, setAccDlg] = useState<{ open: boolean; account: Account | null; kind: Kind }>({ open: false, account: null, kind: 'asset' })
  const [setOpen, setSetOpen] = useState(false)
  const [pastOpen, setPastOpen] = useState(false)
  const [demoBusy, setDemoBusy] = useState(false)
  const [toast, setToast] = useState<ToastMsg | null>(null)
  const show = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo })
  const hideToast = useCallback(() => setToast(null), [])

  const now = monthKey()
  const yearAgo = new Date()
  yearAgo.setFullYear(yearAgo.getFullYear() - 1)
  const dMonth = changeSince(p.snapshots, p.totals.net, { before: now })
  const dYear = changeSince(p.snapshots, p.totals.net, { onOrBefore: monthKey(yearAgo) })
  const { assets, liabilities, net } = p.totals
  const debtRatio = assets > 0 ? Math.round((liabilities / assets) * 100) : 0
  const sumSplit = assets + liabilities

  async function demo() {
    setDemoBusy(true)
    try {
      if (!p.settings.rates.USD && base !== 'USD') await p.updateSettings({ ...p.settings, rates: { ...p.settings.rates, USD: 100 } })
      for (const a of DEMO) await p.addAccount(a)
      const d = new Date()
      for (let i = 12; i >= 1; i--) {
        const m = monthKey(new Date(d.getFullYear(), d.getMonth() - i, 1))
        const k = 12 - i
        await p.putSnapshot({ month: m, assets: Math.round(10_600_000 + k * 190_000 + Math.sin(k) * 150_000), liabilities: Math.round(5_850_000 - k * 50_000), currency: base, is_manual: true })
      }
      show('Добавлен пример — меняйте и удаляйте счета как нужно')
    } finally {
      setDemoBusy(false)
    }
  }

  async function copyCsv() {
    const csv = toCsv([
      ['Месяц', 'Активы', 'Долги', 'Капитал', 'Валюта'],
      ...[...p.snapshots].sort((a, b) => a.month.localeCompare(b.month)).map((s) => [s.month.slice(0, 7), s.assets, s.liabilities, s.assets - s.liabilities, s.currency]),
      [],
      ['Счёт', 'Тип', 'Категория', 'Баланс', 'Валюта'],
      ...p.accounts.map((a) => [a.name, a.kind === 'asset' ? 'Актив' : 'Долг', a.category, a.balance, a.currency]),
    ])
    try {
      await navigator.clipboard.writeText(csv)
      show('CSV скопирован — вставьте в Excel или Google Таблицы')
    } catch {
      show('Браузер не дал доступ к буферу обмена')
    }
  }

  const topbar = (
    <header className="topbar">
      <div className="container">
        <div className="brand"><span className="brand-mark"><Icon name="logo" /></span><span>Учёт капитала</span></div>
        <div className="user">
          {p.status === 'ready' && <span className={`status ${p.saving ? 'busy' : ''}`} role="status">{p.saving ? 'Сохранение…' : 'Сохранено'}</span>}
          <span className="email" title={session.user.email}>{session.user.email}</span>
          <button className="ghost" onClick={() => supabase.auth.signOut()}><Icon name="logout" /><span className="label-hide">Выйти</span></button>
        </div>
      </div>
    </header>
  )

  if (p.status === 'loading')
    return (
      <>
        {topbar}
        <main className="container grid" id="main" aria-busy="true">
          <div className="skeleton span-12" style={{ height: 340 }} />
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton span-3" style={{ height: 120 }} />)}
          <div className="skeleton span-8" style={{ height: 360 }} />
          <div className="skeleton span-4" style={{ height: 360 }} />
          <span className="sr-only">Загрузка данных…</span>
        </main>
      </>
    )

  if (p.status === 'error')
    return (
      <>
        {topbar}
        <main className="center-screen container" id="main">
          <div>
            <p className="notice bad" role="alert">Не удалось загрузить данные: {p.error}</p>
            <button className="primary" style={{ marginTop: 16 }} onClick={p.reload}>Повторить</button>
          </div>
        </main>
      </>
    )

  return (
    <>
      <a className="skip" href="#main">К содержимому</a>
      {topbar}
      <main className="container grid" id="main">
        {p.error && (
          <p className="notice bad span-12" role="alert" style={{ margin: 0 }}>
            {p.error} <button className="link" onClick={p.clearError}>Скрыть</button>
          </p>
        )}

        <section className="card span-12" aria-labelledby="net-h">
          <div className="hero">
            <div className="hero-main">
              <div>
                <h1 id="net-h" className="eyebrow" style={{ fontSize: 14, fontWeight: 500 }}>Чистый капитал</h1>
                <div className={`big ${net < 0 ? 'neg' : ''}`} title={formatMoney(net, base)}>{formatMoney(net, base)}</div>
                <div className="badges">
                  <Delta v={dMonth} cur={base} label="за месяц" />
                  <Delta v={dYear} cur={base} label="за год" />
                </div>
                {p.totals.missingRates.length > 0 && (
                  <p className="error" role="alert">Не учтены счета без курса: {p.totals.missingRates.join(', ')}. <button className="link" onClick={() => setSetOpen(true)}>Задать курс</button></p>
                )}
              </div>
              <div className="split">
                <div className="split-bar" role="img" aria-label={`Активы ${formatMoney(assets, base)}, долги ${formatMoney(liabilities, base)}`}>
                  <i style={{ width: `${sumSplit ? (assets / sumSplit) * 100 : 50}%`, background: 'var(--primary)' }} />
                  <i style={{ width: `${sumSplit ? (liabilities / sumSplit) * 100 : 50}%`, background: 'var(--neg)' }} />
                </div>
                <div className="split-legend">
                  <span><span className="dot" style={{ background: 'var(--primary)' }} />Активы <b className="num">{formatMoney(assets, base)}</b></span>
                  <span><span className="dot" style={{ background: 'var(--neg)' }} />Долги <b className="num">{formatMoney(liabilities, base)}</b></span>
                </div>
              </div>
            </div>
            <NetChart snapshots={p.snapshots} currency={base} />
          </div>
        </section>

        <Stat icon="wallet" label="Активы" value={formatMoney(assets, base)} sub={`${p.accounts.filter((a) => a.kind === 'asset').length} счетов`} />
        <Stat icon="card" tone="neg" label="Долги" value={formatMoney(liabilities, base)} sub={assets > 0 ? `${debtRatio}% от активов` : 'нет активов'} />
        <Stat icon={dMonth != null && dMonth < 0 ? 'down' : 'up'} tone={dMonth == null ? undefined : dMonth >= 0 ? 'pos' : 'neg'} label="За месяц" value={dMonth == null ? '—' : formatSigned(dMonth, base)} sub="к прошлому месяцу" />
        <Stat icon={dYear != null && dYear < 0 ? 'down' : 'up'} tone={dYear == null ? undefined : dYear >= 0 ? 'pos' : 'neg'} label="За 12 месяцев" value={dYear == null ? '—' : formatSigned(dYear, base)} sub="к тому же месяцу год назад" />

        <Accounts
          accounts={p.accounts}
          settings={p.settings}
          assets={assets}
          liabilities={liabilities}
          onAdd={(kind) => setAccDlg({ open: true, account: null, kind })}
          onSettings={() => setSetOpen(true)}
          onEdit={(a) => setAccDlg({ open: true, account: a, kind: a.kind })}
          onDelete={(a) => { p.removeAccount(a); show(`«${a.name}» удалён`, () => p.restoreAccount(a)) }}
          onBalance={(a, balance) => p.editAccount(a.id, { balance })}
          onDemo={demo}
          demoBusy={demoBusy}
        />

        <Allocation byCategory={p.totals.byCategory} assets={assets} liabilities={liabilities} />

        <History
          snapshots={p.snapshots}
          onAddPast={() => setPastOpen(true)}
          onCopyCsv={copyCsv}
          onDelete={(s: Snapshot) => { p.removeSnapshot(s.month); show('Месяц удалён из истории', () => p.putSnapshot(s)) }}
        />
      </main>
      <footer className="container">Данные защищены: каждый пользователь видит только свои записи.</footer>

      <AccountDialog
        open={accDlg.open}
        account={accDlg.account}
        initialKind={accDlg.kind}
        baseCurrency={base}
        onClose={() => setAccDlg((d) => ({ ...d, open: false, account: null }))}
        onSave={(a) => {
          if (accDlg.account) p.editAccount(accDlg.account.id, a)
          else p.addAccount(a)
          setAccDlg((d) => ({ ...d, open: false, account: null }))
        }}
      />
      <SettingsDialog open={setOpen} settings={p.settings} accounts={p.accounts} onClose={() => setSetOpen(false)} onSave={(s) => { p.updateSettings(s); setSetOpen(false) }} />
      <PastMonthDialog open={pastOpen} currency={base} onClose={() => setPastOpen(false)} onSave={(s) => { p.putSnapshot(s); setPastOpen(false) }} />
      <Toast key={toast?.id} msg={toast} onDone={hideToast} />
    </>
  )
}
