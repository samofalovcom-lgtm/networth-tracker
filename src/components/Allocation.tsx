import { formatShort } from '../lib/money'
import { categoryColor } from '../lib/palette'
import type { Kind } from '../lib/types'

function Block({ kind, title, data, total, empty }: { kind: Kind; title: string; data: Record<string, number>; total: number; empty: string }) {
  const rows = Object.entries(data).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  return (
    <div className="alloc-block">
      <div className="alloc-title"><span>{title}</span><b>{formatShort(total)}</b></div>
      {!rows.length ? (
        <p className="muted small" style={{ margin: 0 }}>{empty}</p>
      ) : (
        <>
          <div className="split-bar" role="img" aria-label={rows.map(([c, v]) => `${c} ${Math.round((v / total) * 100)}%`).join(', ')}>
            {rows.map(([c, v]) => <i key={c} style={{ width: `${(v / total) * 100}%`, background: categoryColor(kind, c) }} />)}
          </div>
          <ul className="legend">
            {rows.map(([c, v]) => (
              <li key={c}>
                <span><span className="dot" style={{ background: categoryColor(kind, c) }} />{c}</span>
                <span className="num small">{formatShort(v)}</span>
                <span className="pct">{Math.round((v / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export function Allocation({ byCategory, assets, liabilities }: { byCategory: { asset: Record<string, number>; liability: Record<string, number> }; assets: number; liabilities: number }) {
  return (
    <section className="card span-4" aria-labelledby="alloc-h">
      <div className="card-head"><h2 id="alloc-h">Структура</h2></div>
      <Block kind="asset" title="Активы" data={byCategory.asset} total={assets} empty="Пока нет активов" />
      <Block kind="liability" title="Долги" data={byCategory.liability} total={liabilities} empty="Долгов нет — отлично" />
    </section>
  )
}
