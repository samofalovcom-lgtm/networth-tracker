import { useCallback, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { usePortfolio } from '../hooks/usePortfolio'
import { changeSince, formatMoney, formatSigned, monthKey, toCsv } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Account, Snapshot } from '../lib/types'
import { AccountDialog } from './AccountDialog'
import { Accounts } from './Accounts'
import { Allocation } from './Allocation'
import { History } from './History'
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

export function Dashboard({ session }: { session: Session }) {
  const p = usePortfolio(session.user.id)
  const base = p.settings.base_currency
  const [accDlg, setAccDlg] = useState<{ open: boolean; account: Account | null }>({ open: false, account: null })
  const [setOpen, setSetOpen] = useState(false)
  const [pastOpen, setPastOpen] = useState(false)
  const [toast, setToast] = useState<ToastMsg | null>(null)
  const show = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo })
  const hideToast = useCallback(() => setToast(null), [])

  const now = monthKey()
  const yearAgo = new Date()
  yearAgo.setFullYear(yearAgo.getFullYear() - 1)
  const dMonth = changeSince(p.snapshots, p.totals.net, { before: now })
  const dYear = changeSince(p.snapshots, p.totals.net, { onOrBefore: monthKey(yearAgo) })
  const delta = (v: number | null) => (v == null ? <strong>—</strong> : <strong className={v > 0 ? 'up' : v < 0 ? 'down' : ''}>{formatSigned(v, base)}</strong>)

  async function demo() {
    if (!p.settings.rates.USD && base !== 'USD') await p.updateSettings({ ...p.settings, rates: { ...p.settings.rates, USD: 100 } })
    for (const a of DEMO) await p.addAccount(a)
    const d = new Date()
    for (let i = 12; i >= 1; i--) {
      const m = monthKey(new Date(d.getFullYear(), d.getMonth() - i, 1))
      const k = 12 - i
      await p.putSnapshot({ month: m, assets: Math.round(10_600_000 + k * 190_000 + Math.sin(k) * 150_000), liabilities: Math.round(5_850_000 - k * 50_000), currency: base, is_manual: true })
    }
    show('Добавлен пример — меняйте и удаляйте счета как нужно')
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

  if (p.status === 'loading') return <main className="wrap center note">Загрузка данных…</main>
  if (p.status === 'error')
    return (
      <main className="wrap center">
        <p className="warn">Не удалось загрузить данные: {p.error}</p>
        <button onClick={p.reload}>Повторить</button>
      </main>
    )

  return (
    <>
      <header className="wrap top">
        <b>Учёт капитала</b>
        <span className="note">
          {p.saving ? 'Сохранение…' : 'Сохранено'} · {session.user.email}{' '}
          <button className="link" onClick={() => supabase.auth.signOut()}>Выйти</button>
        </span>
      </header>
      {p.error && <div className="wrap"><p className="warn" role="alert">{p.error} <button className="link" onClick={p.clearError}>Скрыть</button></p></div>}

      <section>
        <div className="wrap hero">
          <div>
            <div className="note">Чистый капитал</div>
            <div className="big">{formatMoney(p.totals.net, base)}</div>
            <div className="kpis">
              <div><span>Активы</span><strong>{formatMoney(p.totals.assets, base)}</strong></div>
              <div><span>Долги</span><strong>{formatMoney(p.totals.liabilities, base)}</strong></div>
              <div><span>За месяц</span>{delta(dMonth)}</div>
              <div><span>За 12 месяцев</span>{delta(dYear)}</div>
            </div>
            {p.totals.missingRates.length > 0 && <p className="warn">Не учтены счета без курса: {p.totals.missingRates.join(', ')}</p>}
          </div>
          <div><NetChart snapshots={p.snapshots} currency={base} /></div>
        </div>
      </section>

      <Allocation byCategory={p.totals.byCategory} assets={p.totals.assets} liabilities={p.totals.liabilities} />

      <Accounts
        accounts={p.accounts}
        settings={p.settings}
        assets={p.totals.assets}
        liabilities={p.totals.liabilities}
        onAdd={() => setAccDlg({ open: true, account: null })}
        onSettings={() => setSetOpen(true)}
        onEdit={(a) => setAccDlg({ open: true, account: a })}
        onDelete={(a) => { p.removeAccount(a); show(`«${a.name}» удалён`, () => p.restoreAccount(a)) }}
        onBalance={(a, balance) => p.editAccount(a.id, { balance })}
        onDemo={demo}
      />

      <History
        snapshots={p.snapshots}
        onAddPast={() => setPastOpen(true)}
        onCopyCsv={copyCsv}
        onDelete={(s: Snapshot) => { p.removeSnapshot(s.month); show('Месяц удалён из истории', () => p.putSnapshot(s)) }}
      />

      <footer className="wrap note">Данные хранятся в вашей базе Supabase и защищены политиками доступа: каждый пользователь видит только свои записи.</footer>

      <AccountDialog
        open={accDlg.open}
        account={accDlg.account}
        baseCurrency={base}
        onClose={() => setAccDlg({ open: false, account: null })}
        onSave={(a) => {
          if (accDlg.account) p.editAccount(accDlg.account.id, a)
          else p.addAccount(a)
          setAccDlg({ open: false, account: null })
        }}
      />
      <SettingsDialog open={setOpen} settings={p.settings} accounts={p.accounts} onClose={() => setSetOpen(false)} onSave={(s) => { p.updateSettings(s); setSetOpen(false) }} />
      <PastMonthDialog open={pastOpen} currency={base} onClose={() => setPastOpen(false)} onSave={(s) => { p.putSnapshot(s); setPastOpen(false) }} />
      <Toast key={toast?.id} msg={toast} onDone={hideToast} />
    </>
  )
}
