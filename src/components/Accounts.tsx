import { useState, type ReactNode } from 'react'
import { accountPlaceType, categoryDef, placeTypeDef, tagCounts } from '../lib/catalog'
import { groupAccounts, type Group } from '../lib/groups'
import { formatMoney, toBase } from '../lib/money'
import { NO_PLACE, NO_TYPE, type Account, type Catalog, type Kind, type Settings } from '../lib/types'
import { AccountRows, type RowHandlers } from './AccountRows'
import { Glyph, PlaceAvatar } from './Glyph'
import { placeColor } from '../lib/palette'
import { Icon } from './Icon'

export type GroupBy = 'category' | 'place' | 'type' | 'tag' | 'currency' | 'none'
const GROUPS: { v: GroupBy; label: string }[] = [
  { v: 'category', label: 'Категории' },
  { v: 'place', label: 'Места' },
  { v: 'type', label: 'Типы мест' },
  { v: 'tag', label: 'Теги' },
  { v: 'currency', label: 'Валюты' },
  { v: 'none', label: 'Без групп' },
]

interface Props extends RowHandlers {
  accounts: Account[]
  catalog: Catalog
  settings: Settings
  assets: number
  liabilities: number
  onAdd: (kind: Kind) => void
  onSettings: () => void
  onDemo: () => void
  demoBusy: boolean
  wide?: boolean
}

const savedGroup = (): GroupBy => {
  const v = localStorage.getItem('nw-group') as GroupBy | null
  return v && GROUPS.some((g) => g.v === v) ? v : 'category'
}

export function Accounts(p: Props) {
  const [tab, setTab] = useState<Kind>('asset')
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [groupBy, setGroupByState] = useState<GroupBy>(p.wide ? savedGroup : 'none')
  const setGroupBy = (g: GroupBy) => { setGroupByState(g); localStorage.setItem('nw-group', g) }
  const base = p.settings.base_currency
  const count = (k: Kind) => p.accounts.filter((a) => a.kind === k).length
  const needle = q.trim().toLowerCase()
  const list = p.accounts
    .filter((a) => a.kind === tab)
    .filter((a) => !tag || a.tags?.includes(tag))
    .filter((a) => !needle || [a.name, a.category, a.institution ?? '', accountPlaceType(p.catalog, a) ?? '', ...(a.tags ?? [])].some((s) => s.toLowerCase().includes(needle)))
    .sort((x, y) => toBase(y, p.settings) - toBase(x, p.settings))
  const total = tab === 'asset' ? p.assets : p.liabilities
  const tags = tagCounts(p.accounts.filter((a) => a.kind === tab))
  const filtered = !!needle || !!tag

  const groups: Group[] =
    groupBy === 'category' ? groupAccounts(list, p.settings, (a) => a.category, 'Без категории')
    : groupBy === 'place' ? groupAccounts(list, p.settings, (a) => a.institution ?? null, NO_PLACE)
    : groupBy === 'type' ? groupAccounts(list, p.settings, (a) => accountPlaceType(p.catalog, a), NO_TYPE)
    : groupBy === 'tag' ? groupAccounts(list, p.settings, (a) => a.tags ?? [], 'Без тегов')
    : groupBy === 'currency' ? groupAccounts(list, p.settings, (a) => a.currency, '—')
    : []

  const groupIcon = (g: Group): ReactNode => {
    if (groupBy === 'category') { const d = categoryDef(p.catalog, tab, g.name); return <Glyph icon={d.icon} color={d.color} size={32} /> }
    if (groupBy === 'type') { const d = placeTypeDef(p.catalog, g.key); return d ? <Glyph icon={d.icon} color={d.color} size={32} /> : <Glyph icon="📍" color="#64748B" size={32} /> }
    if (groupBy === 'place') return <PlaceAvatar name={g.name} none={g.key == null} size={32} />
    if (groupBy === 'tag') return <span className="group-hash" aria-hidden="true">#</span>
    return <span className="group-cur" aria-hidden="true">{g.name}</span>
  }
  const groupColor = (g: Group): string => {
    if (groupBy === 'category') return categoryDef(p.catalog, tab, g.name).color
    if (groupBy === 'type') return placeTypeDef(p.catalog, g.key)?.color ?? '#64748B'
    if (groupBy === 'place') return g.key ? placeColor(g.name) : '#64748B'
    return '#635BFF'
  }
  const rows = (l: Account[]) => (
    <AccountRows list={l} settings={p.settings} catalog={p.catalog} showPlace={groupBy !== 'place'} showCategory={groupBy !== 'category'} onTag={(t) => setTag(t)} onEdit={p.onEdit} onDelete={p.onDelete} onBalance={p.onBalance} />
  )

  return (
    <section className={`card ${p.wide ? 'span-12' : 'span-8'}`} aria-labelledby="acc-h">
      <div className="card-head">
        <div>
          <h2 id="acc-h">Счета</h2>
          <p className="muted small">Меняйте баланс прямо в строке — итоги пересчитаются сами</p>
        </div>
        <div className="actions">
          <button className="ghost" onClick={p.onSettings}><Icon name="exchange" /><span className="label-hide">Курсы валют</span></button>
          <button className="primary" onClick={() => p.onAdd(tab)}><Icon name="plus" />Добавить</button>
        </div>
      </div>

      {!p.accounts.length ? (
        <div className="empty">
          <div className="empty-ic"><Icon name="wallet" size={26} /></div>
          <h3>Пока нет ни одного счёта</h3>
          <p style={{ margin: 0 }}>Добавьте карту, вклад, брокерский счёт, крипту или наличные — и долги, если они есть.</p>
          <div className="actions">
            <button className="primary" onClick={() => p.onAdd('asset')}><Icon name="plus" />Добавить счёт</button>
            <button onClick={p.onDemo} disabled={p.demoBusy}><Icon name="sparkles" />{p.demoBusy ? 'Заполняю…' : 'Заполнить примером'}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <div className="seg" role="tablist" aria-label="Тип счетов">
              <button role="tab" aria-selected={tab === 'asset'} onClick={() => { setTab('asset'); setTag(null) }}>Активы<span className="count">{count('asset')}</span></button>
              <button role="tab" aria-selected={tab === 'liability'} onClick={() => { setTab('liability'); setTag(null) }}>Долги<span className="count">{count('liability')}</span></button>
            </div>
            {p.wide && (
              <>
                <label className="inline-label">Группировать
                  <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)}>
                    {GROUPS.map((g) => <option key={g.v} value={g.v}>{g.label}</option>)}
                  </select>
                </label>
                <input className="search" type="search" placeholder="Поиск: название, место, категория, тег" aria-label="Поиск счетов" value={q} onChange={(e) => setQ(e.target.value)} />
              </>
            )}
          </div>
          {p.wide && tags.length > 0 && (
            <div className="chips" role="group" aria-label="Фильтр по тегу">
              <button className="chip" aria-pressed={!tag} onClick={() => setTag(null)}>Все</button>
              {tags.map((t) => (
                <button key={t.tag} className="chip" aria-pressed={tag === t.tag} onClick={() => setTag(tag === t.tag ? null : t.tag)}>#{t.tag}<span className="count">{t.count}</span></button>
              ))}
            </div>
          )}
          <div role="tabpanel">
            {!list.length && (
              <div className="empty" style={{ padding: '24px 0' }}>
                {filtered ? 'Ничего не найдено.' : tab === 'asset' ? 'Активов пока нет.' : 'Долгов нет — отлично.'}{' '}
                {!filtered && <button className="link" onClick={() => p.onAdd(tab)}>Добавить {tab === 'asset' ? 'актив' : 'долг'}</button>}
              </div>
            )}
            {groupBy === 'none' || !p.wide
              ? rows(list)
              : <div className="acc-groups">{groups.map((g) => {
                  const sum = tab === 'asset' ? g.assets : g.liabilities
                  const share = total > 0 ? Math.round((sum / total) * 100) : 0
                  const color = groupColor(g)
                  return (
                    <section className="acc-group" key={g.name} style={{ ['--accent' as string]: color }} aria-label={g.name}>
                      <header className="acc-group-head">
                        {groupIcon(g)}
                        <div className="acc-group-title">
                          <b>{g.name}</b>
                          <span className="muted small">{g.accounts.length} · {share}% {tab === 'asset' ? 'активов' : 'долгов'}</span>
                        </div>
                        <div className="acc-group-sum">
                          <span className={`num ${tab === 'liability' ? 'neg' : ''}`}>{formatMoney(sum, base)}</span>
                          <span className="group-share" aria-hidden="true"><i style={{ width: `${Math.max(share, 2)}%` }} /></span>
                        </div>
                      </header>
                      {rows(g.accounts)}
                    </section>
                  )
                })}</div>}
          </div>
          {list.length > 0 && !filtered && (
            <div className="list-total"><span>Итого {tab === 'asset' ? 'активов' : 'долгов'}</span><span className="num">{formatMoney(total, base)}</span></div>
          )}
          {groupBy === 'tag' && filtered === false && list.some((a) => (a.tags?.length ?? 0) > 1) && (
            <p className="hint">Счёт с несколькими тегами показан в каждой группе, итог посчитан один раз.</p>
          )}
        </>
      )}
    </section>
  )
}
