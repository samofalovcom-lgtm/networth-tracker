import { formatShort, monthKey, monthLabel, snapNet } from '../lib/money'
import type { Snapshot } from '../lib/types'

interface Props { snapshots: Snapshot[]; onAddPast: () => void; onCopyCsv: () => void; onDelete: (s: Snapshot) => void }

export function History({ snapshots, onAddPast, onCopyCsv, onDelete }: Props) {
  const rows = [...snapshots].sort((a, b) => b.month.localeCompare(a.month))
  const now = monthKey()
  return (
    <section>
      <div className="wrap">
        <div className="head">
          <h2>История по месяцам</h2>
          <div className="btns">
            <button onClick={onAddPast}>Добавить прошлый месяц</button>
            <button onClick={onCopyCsv}>Копировать CSV</button>
          </div>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Месяц</th><th>Активы</th><th>Долги</th><th>Капитал</th><th>Изменение</th><th /></tr></thead>
            <tbody>
              {!rows.length && <tr><td colSpan={6} className="note">История появится после первого изменения балансов.</td></tr>}
              {rows.map((s, i) => {
                const prev = rows[i + 1]
                const d = prev ? snapNet(s) - snapNet(prev) : null
                return (
                  <tr key={s.month}>
                    <td>{monthLabel(s.month)}{s.month === now && <span className="note"> · сейчас</span>}{s.is_manual && <span className="note"> · вручную</span>}</td>
                    <td>{formatShort(s.assets)}</td>
                    <td>{formatShort(s.liabilities)}</td>
                    <td>{formatShort(snapNet(s))}</td>
                    <td className={d == null ? '' : d > 0 ? 'up' : d < 0 ? 'down' : ''}>{d == null ? '—' : `${d > 0 ? '+' : d < 0 ? '−' : ''}${formatShort(Math.abs(d))}`}</td>
                    <td><button className="ic" aria-label={`Удалить ${monthLabel(s.month)}`} onClick={() => onDelete(s)}>✕</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
