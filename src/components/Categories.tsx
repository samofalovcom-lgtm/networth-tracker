import { useState, type FormEvent } from 'react'
import { cleanName, cleanTags, nextColor, tagCounts } from '../lib/catalog'
import { plural } from '../lib/groups'
import { formatMoney, toBase } from '../lib/money'
import type { Account, Catalog, CategoryDef, Settings } from '../lib/types'
import { Dialog } from './Dialog'
import { Glyph } from './Glyph'
import { Icon } from './Icon'
import { MigrationNotice } from './Notices'
import { ColorPicker, EmojiPicker } from './Pickers'

type Editing = { what: 'category'; item: CategoryDef | null } | { what: 'tag'; item: string } | null

interface Props {
  accounts: Account[]
  catalog: Catalog
  settings: Settings
  migrate: boolean
  onSaveCatalog: (c: Catalog) => void
  onRenameCategory: (from: string, to: string, def: Partial<CategoryDef>) => void
  onRenameTag: (from: string, to: string | null) => void
  onOpenCategory: (name: string) => void
  notify: (text: string) => void
}

export function CategoriesPage(p: Props) {
  const [editing, setEditing] = useState<Editing>(null)
  const base = p.settings.base_currency
  const net = (l: Account[]) => l.reduce((t, a) => t + (a.kind === 'asset' ? 1 : -1) * toBase(a, p.settings), 0)
  const tags = tagCounts(p.accounts)

  return (
    <>
      <div className="page-head span-12">
        <div>
          <h1>Категории и теги</h1>
          <p className="muted">Ваша структура. Всё, что создадите здесь или в окне места, потом можно выбрать для новых мест.</p>
        </div>
      </div>
      {p.migrate && <MigrationNotice />}

      <section className="card span-7" aria-labelledby="cat-h">
        <div className="card-head">
          <div>
            <h2 id="cat-h">Категории</h2>
            <p className="muted small">Что это за место: банк, брокер, биржа, наличные, недвижимость…</p>
          </div>
          <button className="primary" onClick={() => setEditing({ what: 'category', item: null })}><Icon name="plus" />Категория</button>
        </div>
        <ul className="cat-list">
          {p.catalog.categories.map((c) => {
            const used = p.accounts.filter((a) => a.category === c.name)
            return (
              <li key={c.name}>
                <Glyph icon={c.icon} color={c.color} size={36} />
                <button className="cat-name" onClick={() => used.length ? p.onOpenCategory(c.name) : setEditing({ what: 'category', item: c })}>
                  <b>{c.name}</b><span className="muted small">{used.length ? plural(used.length) : 'пока пусто'}</span>
                </button>
                <span className={`num ${net(used) < 0 ? 'neg' : ''}`}>{used.length ? formatMoney(net(used), base) : ''}</span>
                <button className="icon-btn" aria-label={`Изменить категорию «${c.name}»`} onClick={() => setEditing({ what: 'category', item: c })}><Icon name="pencil" /></button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="card span-5" aria-labelledby="tg-h">
        <div className="card-head">
          <div>
            <h2 id="tg-h">Теги</h2>
            <p className="muted small">Метки поверх категорий: «подушка», «на квартиру», «семья». У места может быть несколько тегов, добавляются в окне места.</p>
          </div>
        </div>
        {!tags.length ? (
          <p className="muted" style={{ margin: 0 }}>Тегов пока нет. Откройте любое место и добавьте тег — он появится здесь и в подсказках.</p>
        ) : (
          <ul className="tag-cloud">
            {tags.map((t) => {
              const list = p.accounts.filter((a) => a.tags?.includes(t.tag))
              return (
                <li key={t.tag}>
                  <button className="tag-card" onClick={() => setEditing({ what: 'tag', item: t.tag })} aria-label={`Изменить тег ${t.tag}`}>
                    <b>#{t.tag}</b>
                    <span className="num">{formatMoney(net(list), base)}</span>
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
  const isNew = editing?.what === 'category' && editing.item == null
  const startName = !editing ? '' : editing.what === 'tag' ? editing.item : editing.item?.name ?? ''
  const [name, setName] = useState(startName)
  const [icon, setIcon] = useState(editing?.what === 'category' ? editing.item?.icon ?? '📦' : '')
  const [color, setColor] = useState(editing?.what === 'category' ? editing.item?.color ?? nextColor(catalog.categories.map((x) => x.color)) : '')
  const [moveTo, setMoveTo] = useState('')
  const [err, setErr] = useState('')

  if (!editing) return <Dialog open={false} onClose={onClose} title="">{null}</Dialog>

  const used = editing.what === 'category' ? accounts.filter((a) => a.category === startName).length : accounts.filter((a) => a.tags?.includes(startName)).length
  const title = editing.what === 'tag' ? 'Тег' : isNew ? 'Новая категория' : 'Категория'

  function save(e: FormEvent) {
    e.preventDefault()
    const n = editing!.what === 'tag' ? cleanTags([name])[0] ?? '' : cleanName(name)
    if (!n) return setErr('Введите название')
    if (editing!.what === 'category') {
      const clash = catalog.categories.find((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== startName)
      if (isNew) {
        if (clash) return setErr('Такая категория уже есть')
        onSaveCatalog({ ...catalog, categories: [...catalog.categories, { name: n, icon, color }] })
        notify(`Категория «${n}» добавлена`)
      } else {
        onRenameCategory(startName, clash ? clash.name : n, { icon, color })
        notify(clash ? `Категории объединены в «${clash.name}»` : 'Категория сохранена')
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
        if (!moveTo) return setErr('Выберите, куда перенести места')
        onRenameCategory(startName, moveTo, {})
      } else {
        onSaveCatalog({ ...catalog, categories: catalog.categories.filter((c) => c.name !== startName) })
      }
      notify(`Категория «${startName}» удалена`)
    } else {
      onRenameTag(startName, null)
      notify(`Тег «${startName}» убран со всех мест`)
    }
    onClose()
  }

  return (
    <Dialog open onClose={onClose} title={title}>
      <form onSubmit={save}>
        {editing.what === 'category' && (
          <div className="edit-preview"><Glyph icon={icon || '📦'} color={color} size={48} /><b>{name || 'Название'}</b></div>
        )}
        <label>Название<input autoFocus value={name} maxLength={editing.what === 'tag' ? 30 : 40} onChange={(e) => setName(e.target.value)} required /></label>
        {editing.what === 'category' && (
          <>
            <EmojiPicker value={icon} onChange={setIcon} />
            <ColorPicker value={color} onChange={setColor} />
            {!isNew && <p className="hint">Если ввести название, которое уже есть, категории объединятся.</p>}
          </>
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
                  {catalog.categories.filter((c) => c.name !== startName).map((c) => <option key={c.name} value={c.name}>{c.icon} {c.name}</option>)}
                </select>
              </label>
            )}
            <button type="button" className="danger-btn" onClick={remove}>
              <Icon name="trash" />
              {editing.what === 'category' ? 'Удалить категорию' : `Убрать тег со всех мест (${used})`}
            </button>
          </div>
        )}
      </form>
    </Dialog>
  )
}
