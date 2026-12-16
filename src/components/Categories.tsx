import { useState, type FormEvent } from 'react'
import { hrefFor } from '../hooks/useRoute'
import { accountPlaceType, cleanName, cleanTags, nextColor, tagCounts } from '../lib/catalog'
import { formatMoney, toBase } from '../lib/money'
import type { Account, Catalog, CategoryDef, Kind, PlaceTypeDef, Settings } from '../lib/types'
import { Dialog } from './Dialog'
import { Glyph } from './Glyph'
import { Icon } from './Icon'
import { ColorPicker, EmojiPicker } from './Pickers'
import { MigrationNotice } from './Places'
import { plural } from '../lib/groups'

type Editing =
  | { what: 'category'; kind: Kind; item: CategoryDef | null }
  | { what: 'type'; item: PlaceTypeDef | null }
  | { what: 'tag'; item: string }
  | null

interface Props {
  accounts: Account[]
  catalog: Catalog
  settings: Settings
  migrate: boolean
  onSaveCatalog: (c: Catalog) => void
  onRenameCategory: (kind: Kind, from: string, to: string, def: Partial<CategoryDef>) => void
  onRenameTag: (from: string, to: string | null) => void
  notify: (text: string) => void
}

export function CategoriesPage(p: Props) {
  const [kind, setKind] = useState<Kind>('asset')
  const [editing, setEditing] = useState<Editing>(null)
  const base = p.settings.base_currency
  const sumOf = (l: Account[]) => l.reduce((t, a) => t + toBase(a, p.settings), 0)
  const cats = p.catalog.categories.filter((c) => c.kind === kind)
  const tags = tagCounts(p.accounts)

  return (
    <>
      <div className="page-head span-12">
        <div>
          <h1>Категории и теги</h1>
          <p className="muted">Своя структура: категории счетов, типы мест и теги. Всё, что вы создадите, потом можно выбрать для новых счетов и мест.</p>
        </div>
      </div>
      {p.migrate && <MigrationNotice />}

      <section className="card span-7" aria-labelledby="cat-h">
        <div className="card-head">
          <div>
            <h2 id="cat-h">Категории счетов</h2>
            <p className="muted small">Что это за деньги: вклад, акции, золото, бизнес…</p>
          </div>
          <button className="primary" onClick={() => setEditing({ what: 'category', kind, item: null })}><Icon name="plus" />Категория</button>
        </div>
        <div className="seg" role="tablist" aria-label="Активы или долги">
          <button role="tab" aria-selected={kind === 'asset'} onClick={() => setKind('asset')}>Активы<span className="count">{p.catalog.categories.filter((c) => c.kind === 'asset').length}</span></button>
          <button role="tab" aria-selected={kind === 'liability'} onClick={() => setKind('liability')}>Долги<span className="count">{p.catalog.categories.filter((c) => c.kind === 'liability').length}</span></button>
        </div>
        <ul className="cat-list">
          {cats.map((c) => {
            const used = p.accounts.filter((a) => a.kind === kind && a.category === c.name)
            return (
              <li key={c.name}>
                <Glyph icon={c.icon} color={c.color} size={36} />
                <span className="cat-name"><b>{c.name}</b><span className="muted small">{used.length ? plural(used.length) : 'не используется'}</span></span>
                <span className="num">{used.length ? formatMoney(sumOf(used), base) : ''}</span>
                <button className="icon-btn" aria-label={`Изменить категорию «${c.name}»`} onClick={() => setEditing({ what: 'category', kind, item: c })}><Icon name="pencil" /></button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="card span-5" aria-labelledby="pt-h">
        <div className="card-head">
          <div>
            <h2 id="pt-h">Типы мест</h2>
            <p className="muted small">Где лежат деньги: банк, брокер, биржа, сейф…</p>
          </div>
          <button className="primary" onClick={() => setEditing({ what: 'type', item: null })}><Icon name="plus" />Тип</button>
        </div>
        <ul className="cat-list">
          {p.catalog.placeTypes.map((t) => {
            const places = p.catalog.places.filter((x) => x.type === t.name)
            const used = p.accounts.filter((a) => accountPlaceType(p.catalog, a) === t.name)
            return (
              <li key={t.name}>
                <Glyph icon={t.icon} color={t.color} size={36} />
                <a className="cat-name" href={hrefFor({ page: 'places', type: t.name })}><b>{t.name}</b><span className="muted small">{places.length ? plural(places.length, 'место', 'места', 'мест') : 'мест пока нет'}</span></a>
                <span className="num">{used.length ? formatMoney(sumOf(used.filter((a) => a.kind === 'asset')) - sumOf(used.filter((a) => a.kind === 'liability')), base) : ''}</span>
                <button className="icon-btn" aria-label={`Изменить тип «${t.name}»`} onClick={() => setEditing({ what: 'type', item: t })}><Icon name="pencil" /></button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="card span-12" aria-labelledby="tg-h">
        <div className="card-head">
          <div>
            <h2 id="tg-h">Теги</h2>
            <p className="muted small">Свободные метки поверх категорий: «подушка», «на квартиру», «семья», «долгосрочно». У счёта может быть несколько тегов. Добавляются в окне счёта.</p>
          </div>
        </div>
        {!tags.length ? (
          <p className="muted" style={{ margin: 0 }}>Тегов пока нет. Откройте любой счёт и добавьте тег — он появится здесь и в подсказках.</p>
        ) : (
          <ul className="tag-cloud">
            {tags.map((t) => {
              const list = p.accounts.filter((a) => a.tags?.includes(t.tag))
              const net = sumOf(list.filter((a) => a.kind === 'asset')) - sumOf(list.filter((a) => a.kind === 'liability'))
              return (
                <li key={t.tag}>
                  <button className="tag-card" onClick={() => setEditing({ what: 'tag', item: t.tag })} aria-label={`Изменить тег ${t.tag}`}>
                    <b>#{t.tag}</b>
                    <span className="num">{formatMoney(net, base)}</span>
                    <span className="muted small">{plural(t.count)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <EditDialog key={JSON.stringify(editing)} editing={editing} {...p} onClose={() => setEditing(null)} />
    </>
  )
}

function EditDialog({ editing, accounts, catalog, onSaveCatalog, onRenameCategory, onRenameTag, notify, onClose }: Props & { editing: Editing; onClose: () => void }) {
  const isNew = !!editing && editing.what !== 'tag' && editing.item == null
  const startName = !editing ? '' : editing.what === 'tag' ? editing.item : editing.item?.name ?? ''
  const kindList = editing?.what === 'category' ? catalog.categories.filter((c) => c.kind === editing.kind) : []
  const [name, setName] = useState(startName)
  const [icon, setIcon] = useState(editing && editing.what !== 'tag' ? editing.item?.icon ?? '📦' : '')
  const [color, setColor] = useState(
    editing && editing.what !== 'tag'
      ? editing.item?.color ?? nextColor((editing.what === 'category' ? kindList : catalog.placeTypes).map((x) => x.color))
      : '',
  )
  const [moveTo, setMoveTo] = useState('')
  const [err, setErr] = useState('')

  if (!editing) return <Dialog open={false} onClose={onClose} title="">{null}</Dialog>

  const used =
    editing.what === 'category' ? accounts.filter((a) => a.kind === editing.kind && a.category === startName).length
    : editing.what === 'type' ? catalog.places.filter((x) => x.type === startName).length
    : accounts.filter((a) => a.tags?.includes(startName)).length
  const title =
    editing.what === 'category' ? (isNew ? `Новая категория ${editing.kind === 'asset' ? 'активов' : 'долгов'}` : 'Категория')
    : editing.what === 'type' ? (isNew ? 'Новый тип места' : 'Тип места') : 'Тег'

  function save(e: FormEvent) {
    e.preventDefault()
    const n = editing!.what === 'tag' ? cleanTags([name])[0] ?? '' : cleanName(name)
    if (!n) return setErr('Введите название')
    if (editing!.what === 'category') {
      const k = editing!.kind
      const clash = kindList.find((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== startName)
      if (isNew) {
        if (clash) return setErr('Такая категория уже есть')
        onSaveCatalog({ ...catalog, categories: [...catalog.categories, { name: n, kind: k, icon, color }] })
        notify(`Категория «${n}» добавлена`)
      } else {
        onRenameCategory(k, startName, clash ? clash.name : n, { icon, color })
        notify(clash ? `Категории объединены в «${clash.name}»` : 'Категория сохранена')
      }
    } else if (editing!.what === 'type') {
      const clash = catalog.placeTypes.find((t) => t.name.toLowerCase() === n.toLowerCase() && t.name !== startName)
      if (isNew) {
        if (clash) return setErr('Такой тип уже есть')
        onSaveCatalog({ ...catalog, placeTypes: [...catalog.placeTypes, { name: n, icon, color }] })
        notify(`Тип «${n}» добавлен`)
      } else {
        const to = clash ? clash.name : n
        const placeTypes = clash
          ? catalog.placeTypes.filter((t) => t.name !== startName)
          : catalog.placeTypes.map((t) => (t.name === startName ? { name: n, icon, color } : t))
        onSaveCatalog({ ...catalog, placeTypes, places: catalog.places.map((x) => (x.type === startName ? { ...x, type: to } : x)) })
        notify(clash ? `Типы объединены в «${to}»` : 'Тип сохранён')
      }
    } else {
      if (n !== startName) onRenameTag(startName, n)
      notify('Тег сохранён')
    }
    onClose()
  }

  function remove() {
    if (editing!.what === 'category') {
      if (used) {
        if (!moveTo) return setErr('Выберите, куда перенести счета')
        onRenameCategory(editing!.kind, startName, moveTo, {})
      } else {
        onSaveCatalog({ ...catalog, categories: catalog.categories.filter((c) => !(c.kind === editing!.kind && c.name === startName)) })
      }
      notify(`Категория «${startName}» удалена`)
    } else if (editing!.what === 'type') {
      onSaveCatalog({ ...catalog, placeTypes: catalog.placeTypes.filter((t) => t.name !== startName), places: catalog.places.map((x) => (x.type === startName ? { ...x, type: null } : x)) })
      notify(`Тип «${startName}» удалён`)
    } else {
      onRenameTag(startName, null)
      notify(`Тег «${startName}» убран со всех счетов`)
    }
    onClose()
  }

  return (
    <Dialog open onClose={onClose} title={title}>
      <form onSubmit={save}>
        {editing.what !== 'tag' && (
          <div className="edit-preview"><Glyph icon={icon || '📦'} color={color} size={48} /><b>{name || 'Название'}</b></div>
        )}
        <label>Название<input autoFocus value={name} maxLength={editing.what === 'tag' ? 30 : 40} onChange={(e) => setName(e.target.value)} required /></label>
        {editing.what !== 'tag' && (
          <>
            <EmojiPicker value={icon} onChange={setIcon} />
            <ColorPicker value={color} onChange={setColor} />
          </>
        )}
        {!isNew && editing.what !== 'tag' && (
          <p className="hint">Если ввести название, которое уже есть, они объединятся.</p>
        )}
        {err && <p className="error" role="alert">{err}</p>}
        <div className="actions end">
          <button type="button" onClick={onClose}>Отмена</button>
          <button className="primary">Сохранить</button>
        </div>
        {!isNew && (
          <div className="danger-zone">
            {editing.what === 'category' && used > 0 && (
              <label>Перед удалением перенести {plural(used)} в
                <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                  <option value="">Выберите категорию…</option>
                  {kindList.filter((c) => c.name !== startName).map((c) => <option key={c.name} value={c.name}>{c.icon} {c.name}</option>)}
                </select>
              </label>
            )}
            <button type="button" className="danger-btn" onClick={remove}>
              <Icon name="trash" />
              {editing.what === 'category' ? 'Удалить категорию' : editing.what === 'type' ? `Удалить тип${used ? ` (у ${plural(used, 'места', 'мест', 'мест')} тип сбросится)` : ''}` : `Убрать тег со всех счетов (${used})`}
            </button>
          </div>
        )}
      </form>
    </Dialog>
  )
}
