import { EMOJI_CHOICES } from '../lib/catalog'
import { PALETTE } from '../lib/types'

/** The last visible character the user typed (an emoji may be several code points). */
function lastGrapheme(s: string): string {
  const parts = [...new Intl.Segmenter('ru', { granularity: 'grapheme' }).segment(s.trim())]
  return parts.length ? parts[parts.length - 1].segment : ''
}

/** Pick an emoji from the grid, or type/paste any other one. */
export function EmojiPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="picker">
      <legend>Иконка</legend>
      <div className="emoji-grid">
        {EMOJI_CHOICES.map((e) => (
          <button type="button" key={e} aria-pressed={value === e} aria-label={`Иконка ${e}`} onClick={() => onChange(e)}>{e}</button>
        ))}
      </div>
      <label className="inline-label">Или свой эмодзи
        <input value={value} onChange={(e) => onChange(lastGrapheme(e.target.value))} maxLength={8} style={{ width: 80 }} />
      </label>
    </fieldset>
  )
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="picker">
      <legend>Цвет</legend>
      <div className="swatches">
        {PALETTE.map((c) => (
          <button type="button" key={c} aria-pressed={value === c} aria-label={`Цвет ${c}`} style={{ background: c }} onClick={() => onChange(c)} />
        ))}
      </div>
    </fieldset>
  )
}
