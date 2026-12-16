import { useState, type FormEvent } from 'react'
import { hrefFor } from '../hooks/useRoute'
import { cleanName, guessPlaceType, nextColor, placeDef, placeTypeDef } from '../lib/catalog'
import { allPlaces, plural, type Group } from '../lib/groups'
import { formatMoney, toBase } from '../lib/money'
import { NO_PLACE, NO_TYPE, type Account, type Catalog, type Settings } from '../lib/types'
import { AccountRows, type RowHandlers } from './AccountRows'
import { Dialog } from './Dialog'
import { Glyph, PlaceAvatar } from './Glyph'
import { Icon } from './Icon'
import { EmojiPicker } from './Pickers'

const NEW = '__new__'
const NONE = '__none__'

export function MigrationNotice() {
  return (
    <div className="notice warnbox span-12" role="note">
      <b>Чтобы сохранять места, типы, свои категории и теги, обновите базу данных.</b> В Supabase откройте SQL Editor, вставьте и выполните:
      <pre>{`alter table public.accounts add column if not exists institution text;
alter table public.accounts add column if not exists tags text[] not null default '{}';
alter table public.user_settings add column if not exists catalog jsonb not null default '{}'::jsonb;
notify pgrst, 'reload schema';`}</pre>
      Затем обновите эту страницу. До этого изменения справочника хранятся только в этом браузере.
    </div>
  )
}

function PlaceCard({ g, catalog, base, assetsTotal }: { g: Group; catalog: Catalog; base: string; assetsTotal: number }) {
  const share = assetsTotal > 0 ? Math.round((g.assets / assetsTotal) * 100) : 0
  const type = placeTypeDef(catalog, placeDef(catalog, g.key)?.type)
  return (
    <li>
      <a className="card place-card" href={hrefFor({ page: 'place', name: g.key ?? '' })}>
        <div className="place-top">
          <PlaceAvatar name={g.name} none={g.key == null} />
          <div className="place-title">
            <b>{g.name}</b>
            <span className="muted small">{type ? `${type.icon} ${type.name}` : g.key ? NO_TYPE : 'Счета без места'} · {plural(g.accounts.length)}</span>
          </div>
          <Icon name="chevron" />
        </div>
        <div className={`place-net num ${g.net < 0 ? 'neg' : ''}`}>{formatMoney(g.net, base)}</div>
        <div className="place-foot small">
          {g.liabilities > 0 ? <span className="neg">долг −{formatMoney(g.liabilities, base)}</span> : <span className="muted">{g.accounts.length ? 'без долгов' : 'пока пусто'}</span>}
          <span className="muted">{share}% активов</span>
        </div>
      </a>
    </li>
  )
}

export function PlacesPage({
  accounts, catalog, settings, assetsTotal, migrate, typeFilter, onAdd, onCreatePlace,
}: {
  accounts: Account[]; catalog: Catalog; settings: Settings; assetsTotal: number; migrate: boolean; typeFilter: string | null
  onAdd: (place: string | null) => void; onCreatePlace: (name: string, type: string | null, catalog: Catalog) => void
}) {
  const base = settings.base_currency
  const places = allPlaces(accounts, catalog, settings)
  const typeOf = (g: Group) => (g.key == null ? null : placeDef(catalog, g.key)?.type ?? null)
  const [adding, setAdding] = useState(false)

  // Sections: one per type that has places (catalog order), then untyped places, then "no place".
  const typeNames = catalog.placeTypes.map((t) => t.name).filter((n) => places.some((g) => typeOf(g) === n))
  const sections = [
    ...typeNames.map((n) => ({ key: n as string | null, title: n, list: places.filter((g) => typeOf(g) === n) })),
    { key: null, title: NO_TYPE, list: places.filter((g) => g.key != null && typeOf(g) == null) },
    { key: '', title: 'Без места', list: places.filter((g) => g.key == null) },
  ].filter((s) => s.list.length)
  const shown = typeFilter == null ? sections : sections.filter((s) => (typeFilter === '' ? s.key == null && s.title === NO_TYPE : s.key === typeFilter))
  const sum = (l: Group[]) => l.reduce((t, g) => t + g.net, 0)
  const realPlaces = places.filter((g) => g.key != null).length

  return (
    <>
      <div className="page-head span-12">
        <div>
          <h1>Места</h1>
          <p className="muted">Банки, брокеры, криптобиржи, кошельки, наличные — где угодно лежат ваши деньги</p>
        </div>
        <div className="actions">
          <button onClick={() => setAdding(true)}><Icon name="pin" />Новое место</button>
          <button className="primary" onClick={() => onAdd(null)}><Icon name="plus" />Добавить счёт</button>
        </div>
      </div>
      {migrate && <MigrationNotice />}

      {!realPlaces && !accounts.length ? (
        <section className="card span-12">
          <div className="empty">
            <div className="empty-ic"><Icon name="pin" size={26} /></div>
            <h3>Мест пока нет</h3>
            <p style={{ margin: 0 }}>Добавьте место — банк, брокера, биржу или «Сейф дома» — или укажите его у счёта.</p>
            <div className="actions"><button className="primary" onClick={() => setAdding(true)}><Icon name="plus" />Новое место</button></div>
          </div>
        </section>
      ) : (
        <>
          <nav className="chips span-12" aria-label="Фильтр по типу места">
            <a className="chip" href={hrefFor({ page: 'places' })} aria-current={typeFilter == null ? 'true' : undefined}>Все<span className="count">{realPlaces}</span></a>
            {sections.filter((s) => s.key !== '').map((s) => {
              const t = placeTypeDef(catalog, s.key)
              return (
                <a key={s.title} className="chip" href={hrefFor({ page: 'places', type: s.key ?? '' })} aria-current={(typeFilter ?? undefined) === (s.key ?? '') ? 'true' : undefined}>
                  {t && <span aria-hidden="true">{t.icon}</span>}{s.title}<span className="count">{s.list.length}</span>
                </a>
              )
            })}
          </nav>
          {shown.map((s) => {
            const t = s.key ? placeTypeDef(catalog, s.key) : null
            return (
              <section className="span-12 place-section" key={s.title} aria-label={s.title}>
                <div className="section-head">
                  {t ? <Glyph icon={t.icon} color={t.color} size={32} /> : <Glyph icon={s.key === '' ? '🗂️' : '📍'} color="#64748B" size={32} />}
                  <h2>{s.title}</h2>
                  <span className="muted small">{s.key === '' ? plural(s.list[0].accounts.length) : plural(s.list.length, 'место', 'места', 'мест')}</span>
                  <span className={`num section-sum ${sum(s.list) < 0 ? 'neg' : ''}`}>{formatMoney(sum(s.list), base)}</span>
                </div>
                <ul className="place-grid">
                  {s.list.map((g) => <PlaceCard key={g.name} g={g} catalog={catalog} base={base} assetsTotal={assetsTotal} />)}
                </ul>
              </section>
            )
          })}
          {!shown.length && <p className="muted span-12">Таких мест нет. <a href={hrefFor({ page: 'places' })}>Показать все</a></p>}
        </>
      )}
      <PlaceDialog open={adding} title="Новое место" catalog={catalog} onClose={() => setAdding(false)} onSave={(name, type, c) => { onCreatePlace(name, type, c); setAdding(false) }} />
    </>
  )
}

/** Create or edit a place: name and type (with an option to make a new type). */
export function PlaceDialog({ open, title, catalog, initial, onClose, onSave }: {
  open: boolean; title: string; catalog: Catalog; initial?: { name: string; type: string | null }
  onClose: () => void; onSave: (name: string, type: string | null, catalog: Catalog) => void
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <PlaceForm key={`${open}-${initial?.name ?? ''}`} catalog={catalog} initial={initial} onClose={onClose} onSave={onSave} />
    </Dialog>
  )
}

function PlaceForm({ catalog, initial, onClose, onSave }: { catalog: Catalog; initial?: { name: string; type: string | null }; onClose: () => void; onSave: (name: string, type: string | null, catalog: Catalog) => void }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [type, setType] = useState<string>(initial ? initial.type ?? NONE : '')
  const [nt, setNt] = useState({ name: '', icon: '📍' })
  const [err, setErr] = useState('')
  const guessed = guessPlaceType(name, catalog.placeTypes)
  const value = type || guessed || NONE
  const merging = initial && cleanName(name) !== initial.name && catalog.places.some((p) => p.name.toLowerCase() === cleanName(name).toLowerCase())

  function submit(e: FormEvent) {
    e.preventDefault()
    const n = cleanName(name)
    if (!n) return setErr('Введите название')
    let t: string | null = value === NONE ? null : value
    let c = catalog
    if (value === NEW) {
      t = cleanName(nt.name)
      if (!t) return setErr('Введите название нового типа')
      const ex = catalog.placeTypes.find((x) => x.name.toLowerCase() === t!.toLowerCase())
      if (ex) t = ex.name
      else c = { ...catalog, placeTypes: [...catalog.placeTypes, { name: t, icon: nt.icon || '📍', color: nextColor(catalog.placeTypes.map((x) => x.color)) }] }
    }
    onSave(n, t, c)
  }

  return (
    <form onSubmit={submit}>
      <label>Название<input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Например, Т-Инвестиции, Bybit, Сейф дома" required /></label>
      <label>Тип места
        <select value={value} onChange={(e) => setType(e.target.value)}>
          {catalog.placeTypes.map((t) => <option key={t.name} value={t.name}>{t.icon} {t.name}</option>)}
          <option value={NONE}>Без типа</option>
          <option value={NEW}>＋ Новый тип…</option>
        </select>
      </label>
      {value === NEW && (
        <div className="subform">
          <label>Название типа<input maxLength={40} value={nt.name} onChange={(e) => setNt({ ...nt, name: e.target.value })} placeholder="Например, P2P, Ячейка, Фонд" /></label>
          <EmojiPicker value={nt.icon} onChange={(icon) => setNt({ ...nt, icon })} />
        </div>
      )}
      {merging && <p className="hint">Место с таким названием уже есть — счета объединятся в одно место.</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="actions end">
        <button type="button" onClick={onClose}>Отмена</button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  )
}

export function PlacePage({
  name, accounts, catalog, settings, netTotal, onAdd, onSave, onDeletePlace, ...h
}: {
  name: string; accounts: Account[]; catalog: Catalog; settings: Settings; netTotal: number
  onAdd: (place: string | null) => void
  onSave: (from: string | null, to: string | null, type: string | null, catalog: Catalog) => void
  onDeletePlace: (name: string) => void
} & RowHandlers) {
  const key = name || null
  const g = allPlaces(accounts, catalog, settings).find((x) => x.key === key)
  const base = settings.base_currency
  const display = key ?? NO_PLACE
  const def = placeDef(catalog, key)
  const type = placeTypeDef(catalog, def?.type)
  const [editing, setEditing] = useState(false)

  const list = g?.accounts ?? []
  const assets = list.filter((a) => a.kind === 'asset').sort((x, y) => toBase(y, settings) - toBase(x, settings))
  const debts = list.filter((a) => a.kind === 'liability').sort((x, y) => toBase(y, settings) - toBase(x, settings))

  return (
    <>
      <nav className="crumbs span-12" aria-label="Навигационная цепочка">
        <a href={hrefFor({ page: 'places' })}><Icon name="back" size={16} />Места</a>
        {type && <><span aria-hidden="true">/</span><a href={hrefFor({ page: 'places', type: type.name })}>{type.name}</a></>}
        <span aria-hidden="true">/</span>
        <span aria-current="page">{display}</span>
      </nav>
      <div className="page-head span-12">
        <div className="place-head">
          <PlaceAvatar name={display} none={key == null} size={56} />
          <div>
            <h1>{display}</h1>
            <p className="muted">{key ? (type ? `${type.icon} ${type.name}` : NO_TYPE) : 'Счета, у которых не указано место'} · {plural(list.length)}</p>
          </div>
        </div>
        <div className="actions">
          {key != null && <button onClick={() => setEditing(true)}><Icon name="pencil" />Изменить</button>}
          {key != null && !list.length && <button className="danger-btn" onClick={() => { onDeletePlace(key); window.location.replace(hrefFor({ page: 'places' })) }}><Icon name="trash" />Удалить место</button>}
          <button className="primary" onClick={() => onAdd(key)}><Icon name="plus" />Добавить счёт</button>
        </div>
      </div>

      {!g ? (
        <section className="card span-12">
          <div className="empty">
            <h3>Такого места нет</h3>
            <div className="actions"><a className="btn" href={hrefFor({ page: 'places' })}>Ко всем местам</a></div>
          </div>
        </section>
      ) : (
        <>
          <div className="card stat span-third"><div className="stat-top"><span>Итого</span></div><div className={`stat-val ${g.net < 0 ? 'neg' : ''}`}>{formatMoney(g.net, base)}</div><div className="stat-sub">{netTotal > 0 && g.net > 0 ? `${Math.round((g.net / netTotal) * 100)}% капитала` : ' '}</div></div>
          <div className="card stat span-third"><div className="stat-top"><span>Активы</span><span className="stat-ic"><Icon name="wallet" size={16} /></span></div><div className="stat-val">{formatMoney(g.assets, base)}</div><div className="stat-sub">{plural(assets.length)}</div></div>
          <div className="card stat span-third"><div className="stat-top"><span>Долги</span><span className="stat-ic neg"><Icon name="card" size={16} /></span></div><div className={`stat-val ${g.liabilities ? 'neg' : ''}`}>{formatMoney(g.liabilities, base)}</div><div className="stat-sub">{plural(debts.length)}</div></div>

          {!list.length && (
            <section className="card span-12"><div className="empty" style={{ padding: '20px 0' }}>Здесь пока нет счетов. <button className="link" onClick={() => onAdd(key)}>Добавить счёт</button></div></section>
          )}
          {assets.length > 0 && (
            <section className="card span-12" aria-labelledby="pa-h">
              <div className="card-head"><h2 id="pa-h">Активы</h2><span className="num">{formatMoney(g.assets, base)}</span></div>
              <AccountRows list={assets} settings={settings} catalog={catalog} {...h} />
            </section>
          )}
          {debts.length > 0 && (
            <section className="card span-12" aria-labelledby="pd-h">
              <div className="card-head"><h2 id="pd-h">Долги</h2><span className="num neg">{formatMoney(g.liabilities, base)}</span></div>
              <AccountRows list={debts} settings={settings} catalog={catalog} {...h} />
            </section>
          )}
        </>
      )}

      {key != null && (
        <PlaceDialog
          open={editing}
          title="Изменить место"
          catalog={catalog}
          initial={{ name: key, type: def?.type ?? null }}
          onClose={() => setEditing(false)}
          onSave={(to, t, c) => {
            onSave(key, to, t, c)
            setEditing(false)
            if (to !== key) window.location.replace(hrefFor({ page: 'place', name: to }))
          }}
        />
      )}
    </>
  )
}
