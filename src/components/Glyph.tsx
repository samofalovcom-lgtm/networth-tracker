import { Icon } from './Icon'
import { isIconName } from '../lib/icons'
import { inkOn, placeColor } from '../lib/palette'

/** A soft tinted tile with an emoji (or a built-in icon) — used for categories and place types. */
export function Glyph({ icon, color, size = 36, label }: { icon: string; color: string; size?: number; label?: string }) {
  return (
    <span
      className="glyph"
      style={{ width: size, height: size, background: `${color}1F`, color, fontSize: Math.round(size * 0.5) }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {isIconName(icon) ? <Icon name={icon} size={Math.round(size * 0.5)} /> : icon}
    </span>
  )
}

/** A place (bank, broker, exchange...) as a letter on its colour; grey with a pin when there is none. */
export function PlaceAvatar({ name, none, size = 40 }: { name: string; none?: boolean; size?: number }) {
  const bg = none ? '#E9E9EE' : placeColor(name)
  return (
    <span className="place-avatar" style={{ width: size, height: size, background: bg, color: none ? '#6B6B76' : inkOn(bg), fontSize: Math.round(size * 0.42) }} aria-hidden="true">
      {none ? <Icon name="pin" size={Math.round(size * 0.45)} /> : name.trim().charAt(0).toUpperCase()}
    </span>
  )
}
