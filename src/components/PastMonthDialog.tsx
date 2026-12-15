import { useState, type FormEvent } from 'react'
import { monthKey, parseAmount } from '../lib/money'
import type { Snapshot } from '../lib/types'
import { Dialog } from './Dialog'

interface Props { open: boolean; currency: string; onClose: () => void; onSave: (s: Snapshot) => void }

export function PastMonthDialog(p: Props) {
  return (
    <Dialog open={p.open} onClose={p.onClose} title="Прошлый месяц">
      <PastForm {...p} />
    </Dialog>
  )
}

function PastForm({ currency, onClose, onSave }: Props) {
  const prev = new Date()
  prev.setDate(1)
  prev.setMonth(prev.getMonth() - 1)
  const [month, setMonth] = useState(monthKey(prev).slice(0, 7))
  const [assets, setAssets] = useState('')
  const [liab, setLiab] = useState('0')
  const [err, setErr] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const a = parseAmount(assets), l = parseAmount(liab || '0')
    if (!/^\d{4}-\d{2}$/.test(month)) return setErr('Выберите месяц')
    if (Number.isNaN(a) || Number.isNaN(l) || a < 0 || l < 0) return setErr('Суммы должны быть неотрицательными числами')
    onSave({ month: `${month}-01`, assets: Math.round(a), liabilities: Math.round(l), currency, is_manual: true })
  }

  return (
    <form onSubmit={submit}>
      <p className="muted small" style={{ margin: "8px 0 0" }}>Внесите итоги прошлых месяцев в {currency}, чтобы график начинался раньше.</p>
      <label>Месяц<input type="month" required max={monthKey().slice(0, 7)} value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      <div className="two">
        <label>Активы<input inputMode="decimal" required value={assets} onChange={(e) => setAssets(e.target.value)} /></label>
        <label>Долги<input inputMode="decimal" value={liab} onChange={(e) => setLiab(e.target.value)} /></label>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="actions end">
        <button type="button" onClick={onClose}>Отмена</button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  )
}
