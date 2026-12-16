import { useId, useState, type KeyboardEvent } from 'react'
import { cleanTags } from '../lib/catalog'
import { Icon } from './Icon'

/** Tags as removable chips; type and press Enter or comma, or tap a tag used before. */
export function TagInput({ value, onChange, known }: { value: string[]; onChange: (t: string[]) => void; known: string[] }) {
  const [text, setText] = useState('')
  const id = useId()
  const add = (t: string) => {
    const next = cleanTags([...value, ...t.split(',')])
    onChange(next)
    setText('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && text.trim()) {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }
  const suggestions = known.filter((k) => !value.includes(k) && (!text.trim() || k.toLowerCase().includes(text.trim().toLowerCase()))).slice(0, 12)
  return (
    <div className="tag-field">
      <label htmlFor={id}>Теги <span className="hint">— необязательно, например «подушка», «на квартиру»</span></label>
      <div className="tag-box" onClick={() => document.getElementById(id)?.focus()}>
        {value.map((t) => (
          <span className="tag" key={t}>
            #{t}
            <button type="button" aria-label={`Убрать тег ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}><Icon name="x" size={12} /></button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => text.trim() && add(text)}
          placeholder={value.length ? '' : 'Введите тег и нажмите Enter'}
          autoComplete="off"
          maxLength={30}
        />
      </div>
      {suggestions.length > 0 && (
        <div className="tag-suggest" aria-label="Ранее использованные теги">
          {suggestions.map((t) => (
            <button type="button" className="tag ghost-tag" key={t} onClick={() => add(t)}>+ #{t}</button>
          ))}
        </div>
      )}
    </div>
  )
}
