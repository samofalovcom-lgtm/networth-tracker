import { formatShort, monthKey, monthLabel, snapNet } from '../lib/money'
import type { Snapshot } from '../lib/types'
import { Icon } from './Icon'

interface Props { snapshots: Snapshot[]; onAddPast: () => void; onCopyCsv: () => void; onDelete: (s: Snapshot) => void }

export function History({ snapshots, onAddPast, onCopyCsv, onDelete }: Props) {
  const rows = [...snapshots].sort((a, b) => b.month.localeCompare(a.month))
  const now = monthKey()
  return (
    <section className="card span-12" aria-labelledby="hist-h">
      <div className="card-head">
        <div>
          <h2 id="hist-h">История по месяцам</h2>
          <p className="muted small">Итоги на конец каждого месяца в основной валюте</p>
        </div>
        <div className="actions">
          <button onClick={onAddPast}><Icon name="calendarPlus" /><span className="label-hide">Добавить прошлый месяц</span></button>
          <button onClick={onCopyCsv}><Icon name="copy" /><span className="label-hide">Копировать CSV</span></button>
        </div>
      </div>
      {!rows.length ? (
        <p className="muted" style={{ margin: 0 }}>История появится после первого изменения балансов. Прошлые месяцы можно внести вручную.</p>
      ) : (
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">Месяц</th><th scope="col">Активы</th><th scope="col">Долги</th><th scope="col">Капитал</th><th scope="col">Изменение</th><th scope="col"><span className="sr-only">Действия</span></th></tr></thead>
            <tbody>
              {rows.map((s, i) => {
                const prev = rows[i + 1]
                const d = prev ? snapNet(s) - snapNet(prev) : null
                return (
                  <tr key={s.month}>
                    <td>{monthLabel(s.month)}{s.month === now && <span className="tag now">сейчас</span>}{s.is_manual && <span className="tag">вручную</span>}</td>
                    <td>{formatShort(s.assets)}</td>
                    <td>{formatShort(s.liabilities)}</td>
                    <td><b style={{ fontWeight: 600 }}>{formatShort(snapNet(s))}</b></td>
                    <td>
                      {d == null ? <span className="muted">—</span> : (
                        <span className={`delta ${d > 0 ? 'pos' : d < 0 ? 'neg' : 'muted'}`}>
                          <Icon name={d > 0 ? 'up' : d < 0 ? 'down' : 'minus'} size={14} />
                          {d > 0 ? '+' : d < 0 ? '−' : ''}{formatShort(Math.abs(d))}
                        </span>
                      )}
                    </td>
                    <td><button className="icon-btn danger" aria-label={`Удалить ${monthLabel(s.month)} из истории`} title="Удалить" onClick={() => onDelete(s)}><Icon name="trash" size={16} /></button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
