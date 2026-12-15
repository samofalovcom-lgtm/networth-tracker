import { formatShort } from '../lib/money'

function Rows({ data, total, empty }: { data: Record<string, number>; total: number; empty: string }) {
  const rows = Object.entries(data).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  if (!rows.length) return <div className="empty">{empty}</div>
  return (
    <>
      {rows.map(([cat, v]) => {
        const pct = total ? (v / total) * 100 : 0
        return (
          <div className="row" key={cat}>
            <span>{cat}</span>
            <div className="bar"><i style={{ width: `${pct.toFixed(1)}%` }} /></div>
            <span className="num">{formatShort(v)} · {Math.round(pct)}%</span>
          </div>
        )
      })}
    </>
  )
}

export function Allocation({ byCategory, assets, liabilities }: { byCategory: { asset: Record<string, number>; liability: Record<string, number> }; assets: number; liabilities: number }) {
  return (
    <section>
      <div className="wrap">
        <h2>Из чего состоит</h2>
        <div className="alloc">
          <div><div className="note">Активы по категориям</div><Rows data={byCategory.asset} total={assets} empty="Пока нет активов" /></div>
          <div className="l"><div className="note">Долги по категориям</div><Rows data={byCategory.liability} total={liabilities} empty="Долгов нет — отлично" /></div>
        </div>
      </div>
    </section>
  )
}
