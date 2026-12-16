import { useState } from 'react'
import { categoryDef } from '../lib/catalog'
import { groupAccounts } from '../lib/groups'
import { formatShort } from '../lib/money'
import { placeColor } from '../lib/palette'
import { NO_CATEGORY, type Account, type Catalog, type Kind, type Settings } from '../lib/types'

type By = 'category' | 'place'
interface Row { name: string; value: number; color: string; icon?: string }

function Block({ title, rows, total, empty }: { title: string; rows: Row[]; total: number; empty: string }) {
  const list = rows.filter((r) => r.value > 0)
  return (
    <div className="alloc-block">
      <div className="alloc-title"><span>{title}</span><b>{formatShort(total)}</b></div>
      {!list.length ? (
        <p className="muted small" style={{ margin: 0 }}>{empty}</p>
      ) : (
        <>
          <div className="split-bar" role="img" aria-label={list.map((r) => `${r.name} ${Math.round((r.value / total) * 100)}%`).join(', ')}>
            {list.map((r) => <i key={r.name} style={{ width: `${(r.value / total) * 100}%`, background: r.color }} />)}
          </div>
          <ul className="legend">
            {list.map((r) => (
              <li key={r.name}>
                <span>{r.icon ? <span className="legend-ic" aria-hidden="true">{r.icon}</span> : <span className="dot" style={{ background: r.color }} />}{r.name}</span>
                <span className="num small">{formatShort(r.value)}</span>
                <span className="pct">{Math.round((r.value / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** Where the money is: by category or by place. */
export function Allocation({ accounts, catalog, settings, assets, liabilities }: { accounts: Account[]; catalog: Catalog; settings: Settings; assets: number; liabilities: number }) {
  const [by, setBy] = useState<By>('category')
  const rows = (kind: Kind): Row[] => {
    const list = accounts.filter((a) => a.kind === kind)
    const pick = (v: { assets: number; liabilities: number }) => (kind === 'asset' ? v.assets : v.liabilities)
    if (by === 'category')
      return groupAccounts(list, settings, (a) => a.category, NO_CATEGORY)
        .map((g) => { const d = categoryDef(catalog, g.name); return { name: g.name, value: pick(g), color: d.color, icon: d.icon } })
        .sort((a, b) => b.value - a.value)
    return groupAccounts(list, settings, (a) => a.name, '—').map((g) => ({ name: g.name, value: pick(g), color: placeColor(g.name) }))
  }
  return (
    <section className="card span-4" aria-labelledby="alloc-h">
      <div className="card-head"><h2 id="alloc-h">Структура</h2></div>
      <div className="seg full" role="tablist" aria-label="Разрез структуры">
        <button role="tab" aria-selected={by === 'category'} onClick={() => setBy('category')}>По категориям</button>
        <button role="tab" aria-selected={by === 'place'} onClick={() => setBy('place')}>По местам</button>
      </div>
      <Block title="Деньги" rows={rows('asset')} total={assets} empty="Пока пусто" />
      <Block title="Долги" rows={rows('liability')} total={liabilities} empty="Долгов нет — отлично" />
    </section>
  )
}
