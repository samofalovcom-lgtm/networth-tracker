import { useCallback, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { usePortfolio } from '../hooks/usePortfolio'
import { hrefFor, useRoute } from '../hooks/useRoute'
import { changeSince, formatMoney, formatSigned, monthKey, rebase, snapInBase, toCsv } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Account, Kind, Snapshot } from '../lib/types'
import { AccountDialog } from './AccountDialog'
import { BankPage, BanksPage } from './Banks'
import { groupByBank } from '../lib/banks'
import { BottomNav, SideNav } from './Nav'
import { bankColor, inkOn } from '../lib/palette'
import { Accounts } from './Accounts'
import { Allocation } from './Allocation'
import { History } from './History'
import { Icon, type IconName } from './Icon'
import { NetChart } from './NetChart'
import { PastMonthDialog } from './PastMonthDialog'
import { SettingsDialog } from './SettingsDialog'
import { Toast, type ToastMsg } from './Toast'
import { CurrencySwitch } from './CurrencySwitch'
import { Currencies } from './Currencies'

const DEMO: Omit<Account, 'id'>[] = [
  { name: 'Зарплатная карта', kind: 'asset', category: 'Наличные и карты', currency: 'RUB', balance: 185000, institution: 'Т-Банк' },
  { name: 'Накопительный счёт', kind: 'asset', category: 'Вклады и счета', currency: 'RUB', balance: 920000, institution: 'Сбербанк' },
  { name: 'Брокерский счёт', kind: 'asset', category: 'Инвестиции', currency: 'RUB', balance: 1340000, institution: 'Т-Банк' },
  { name: 'Долларовые сбережения', kind: 'asset', category: 'Вклады и счета', currency: 'USD', balance: 6500, institution: 'Альфа-Банк' },
  { name: 'Квартира', kind: 'asset', category: 'Недвижимость', currency: 'RUB', balance: 9800000 },
  { name: 'Ипотека', kind: 'liability', category: 'Ипотека', currency: 'RUB', balance: 5200000, institution: 'Сбербанк' },
  { name: 'Кредитная карта', kind: 'liability', category: 'Кредитная карта', currency: 'RUB', balance: 42000, institution: 'Альфа-Банк' },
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
  const route = useRoute()
  const [accDlg, setAccDlg] = useState<{ open: boolean; account: Account | null; kind: Kind; bank?: string | null }>({ open: false, account: null, kind: 'asset' })
  const [setOpen, setSetOpen] = useState(false)
  const [pastOpen, setPastOpen] = useState(false)
  const [demoBusy, setDemoBusy] = useState(false)
  const [toast, setToast] = useState<ToastMsg | null>(null)
  const show = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo })
  const hideToast = useCallback(() => setToast(null), [])

  const now = monthKey()
  const yearAgo = new Date()
  yearAgo.setFullYear(yearAgo.getFullYear() - 1)
  const snaps = p.snapshots.map((s) => snapInBase(s, p.settings))
  const dMonth = changeSince(snaps, p.totals.net, { before: now })
  const dYear = changeSince(snaps, p.totals.net, { onOrBefore: monthKey(yearAgo) })
  const { assets, liabilities, net } = p.totals
  const debtRatio = assets > 0 ? Math.round((liabilities / assets) * 100) : 0
  const sumSplit = assets + liabilities

  async function demo() {
    setDemoBusy(true)
    try {
      if (!p.settings.rates.USD && base !== 'USD') await p.updateSettings({ ...p.settings, rates: { ...p.settings.rates, USD: 100 } })
      for (const a of DEMO) await p.addAccount(p.hasInstitution ? a : { ...a, institution: undefined })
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

  const logout = () => supabase.auth.signOut()
  function switchCurrency(c: string) {
    if (c === base) return
    const next = rebase(p.settings, c)
    if (!next) {
      setSetOpen(true)
      show(`Сначала задайте курс ${c}`)
      return
    }
    p.updateSettings(next)
    show(`Все суммы теперь в ${c}`)
  }
  const groups = groupByBank(p.accounts, p.settings)
  const statusChip = p.status === 'ready' && <span className={`status ${p.saving ? 'busy' : ''}`} role="status">{p.saving ? 'Сохранение…' : 'Сохранено'}</span>
  const rowHandlers = {
    onEdit: (a: Account) => setAccDlg({ open: true, account: a, kind: a.kind }),
    onDelete: (a: Account) => { p.removeAccount(a); show(`«${a.name}» удалён`, () => p.restoreAccount(a)) },
    onBalance: (a: Account, balance: number) => p.editAccount(a.id, { balance }),
  }
  const addAccount = (kind: Kind = 'asset', bank?: string | null) => setAccDlg({ open: true, account: null, kind, bank })

  const shell = (content: ReactNode, busy = false) => (
    <div className="app">
      <a className="skip" href="#main">К содержимому</a>
      <SideNav route={route} email={session.user.email} counts={{ accounts: p.accounts.length || undefined, banks: groups.filter((g) => g.key).length || undefined }} onLogout={logout} />
      <div className="app-main">
        <header className="topbar">
          <div className="container">
            <a className="brand mobile-only" href="#"><span className="brand-mark"><Icon name="logo" /></span><span>Учёт капитала</span></a>
            <span className="desktop-only" />
            <div className="user">
              {p.status === 'ready' && <CurrencySwitch base={base} canUse={(c) => !!rebase(p.settings, c)} onPick={switchCurrency} />}
              {statusChip}
              <button className="ghost mobile-only" onClick={logout} aria-label="Выйти"><Icon name="logout" /></button>
            </div>
          </div>
        </header>
        <main className="container grid" id="main" tabIndex={-1} aria-busy={busy}>
          {content}
        </main>
      </div>
      <BottomNav route={route} />
    </div>
  )

  if (p.status === 'loading')
    return shell(
      <>
        <div className="skeleton span-12" style={{ height: 340 }} />
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton span-3" style={{ height: 120 }} />)}
        <div className="skeleton span-8" style={{ height: 360 }} />
        <div className="skeleton span-4" style={{ height: 360 }} />
        <span className="sr-only">Загрузка данных…</span>
      </>,
      true,
    )

  if (p.status === 'error')
    return shell(
      <div className="span-12 center-screen">
        <div>
          <p className="notice bad" role="alert">Не удалось загрузить данные: {p.error}</p>
          <button className="primary" style={{ marginTop: 16 }} onClick={p.reload}>Повторить</button>
        </div>
      </div>,
    )

  const errorBar = p.error && (
    <p className="notice bad span-12" role="alert" style={{ margin: 0 }}>
      {p.error} <button className="link" onClick={p.clearError}>Скрыть</button>
    </p>
  )

  const hero = (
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
        <NetChart snapshots={snaps} currency={base} />
      </div>
    </section>
  )

  const stats = (
    <>
      <Stat icon="wallet" label="Активы" value={formatMoney(assets, base)} sub={`${p.accounts.filter((a) => a.kind === 'asset').length} счетов`} />
      <Stat icon="card" tone="neg" label="Долги" value={formatMoney(liabilities, base)} sub={assets > 0 ? `${debtRatio}% от активов` : 'нет активов'} />
      <Stat icon={dMonth != null && dMonth < 0 ? 'down' : 'up'} tone={dMonth == null ? undefined : dMonth >= 0 ? 'pos' : 'neg'} label="За месяц" value={dMonth == null ? '—' : formatSigned(dMonth, base)} sub="к прошлому месяцу" />
      <Stat icon={dYear != null && dYear < 0 ? 'down' : 'up'} tone={dYear == null ? undefined : dYear >= 0 ? 'pos' : 'neg'} label="За 12 месяцев" value={dYear == null ? '—' : formatSigned(dYear, base)} sub="к тому же месяцу год назад" />
    </>
  )

  const accountsCard = (wide: boolean) => (
    <Accounts
      wide={wide}
      accounts={p.accounts}
      settings={p.settings}
      assets={assets}
      liabilities={liabilities}
      onAdd={(kind) => addAccount(kind)}
      onSettings={() => setSetOpen(true)}
      onDemo={demo}
      demoBusy={demoBusy}
      {...rowHandlers}
    />
  )

  const banksSummary = (
    <section className="card span-8" aria-labelledby="bs-h">
      <div className="card-head">
        <div>
          <h2 id="bs-h">Банки</h2>
          <p className="muted small">Где лежат деньги и где долги</p>
        </div>
        <a className="btn ghost" href={hrefFor({ page: 'banks' })}>Все банки<Icon name="chevron" size={16} /></a>
      </div>
      {!groups.length ? (
        <div className="empty" style={{ padding: '16px 0' }}>
          Пока пусто. <button className="link" onClick={() => addAccount()}>Добавить счёт</button>
          {p.accounts.length === 0 && <> или <button className="link" onClick={demo} disabled={demoBusy}>заполнить примером</button></>}
        </div>
      ) : (
        <ul className="bank-rows">
          {groups.slice(0, 6).map((g) => {
            const bg = g.key ? bankColor(g.name) : '#E2E8F0'
            return (
              <li key={g.name}>
                <a href={hrefFor({ page: 'bank', name: g.key ?? '' })}>
                  <span className="bank-avatar" style={{ background: bg, color: g.key ? inkOn(bg) : '#475569', width: 36, height: 36 }} aria-hidden="true">{g.key ? g.name.charAt(0).toUpperCase() : <Icon name="wallet" size={16} />}</span>
                  <span className="bank-row-name"><b>{g.name}</b><span className="muted small">{g.accounts.length} сч.</span></span>
                  <span className={`num ${g.net < 0 ? 'neg' : ''}`}>{formatMoney(g.net, base)}</span>
                  <Icon name="chevron" size={16} />
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )

  let page: ReactNode
  switch (route.page) {
    case 'accounts':
      page = (
        <>
          <div className="page-head span-12"><div><h1>Счета</h1><p className="muted">Все активы и долги, поиск по названию, банку и категории</p></div></div>
          {accountsCard(true)}
        </>
      )
      break
    case 'banks':
      page = <BanksPage accounts={p.accounts} settings={p.settings} assetsTotal={assets} hasInstitution={p.hasInstitution} onAdd={(b) => addAccount('asset', b)} />
      break
    case 'bank':
      page = (
        <BankPage
          name={route.name}
          accounts={p.accounts}
          settings={p.settings}
          netTotal={net}
          onAdd={(b) => addAccount('asset', b)}
          onRename={(from, to) => { p.renameInstitution(from, to); show(to ? `Банк переименован в «${to}»` : 'Название банка убрано') }}
          {...rowHandlers}
        />
      )
      break
    case 'history':
      page = (
        <>
          <div className="page-head span-12"><div><h1>История</h1><p className="muted">Как менялся капитал по месяцам</p></div></div>
          <section className="card span-12"><NetChart snapshots={snaps} currency={base} /></section>
          <History
            snapshots={snaps}
            onAddPast={() => setPastOpen(true)}
            onCopyCsv={copyCsv}
            onDelete={(s: Snapshot) => { const orig = p.snapshots.find((x) => x.month === s.month) ?? s; p.removeSnapshot(s.month); show('Месяц удалён из истории', () => p.putSnapshot(orig)) }}
          />
        </>
      )
      break
    default:
      page = (
        <>
          {hero}
          {stats}
          {p.accounts.length ? banksSummary : accountsCard(false)}
          <Allocation byCategory={p.totals.byCategory} assets={assets} liabilities={liabilities} />
          <Currencies accounts={p.accounts} settings={p.settings} assetsTotal={assets} onRates={() => setSetOpen(true)} />
        </>
      )
  }

  return (
    <>
      {shell(<>{errorBar}{page}</>)}

      <AccountDialog
        open={accDlg.open}
        account={accDlg.account}
        initialKind={accDlg.kind}
        initialBank={accDlg.bank}
        banks={groups.map((g) => g.key).filter((k): k is string => !!k)}
        showBank={p.hasInstitution}
        baseCurrency={base}
        settings={p.settings}
        onClose={() => setAccDlg((d) => ({ ...d, open: false, account: null, bank: undefined }))}
        onSave={(a) => {
          if (accDlg.account) p.editAccount(accDlg.account.id, a)
          else p.addAccount(a)
          setAccDlg((d) => ({ ...d, open: false, account: null, bank: undefined }))
        }}
      />
      <SettingsDialog open={setOpen} settings={p.settings} accounts={p.accounts} onClose={() => setSetOpen(false)} onSave={(s) => { p.updateSettings(s); setSetOpen(false) }} />
      <PastMonthDialog open={pastOpen} currency={base} onClose={() => setPastOpen(false)} onSave={(s) => { p.putSnapshot(s); setPastOpen(false) }} />
      <Toast key={toast?.id} msg={toast} onDone={hideToast} />
    </>
  )
}
