import { hrefFor, type Route } from '../hooks/useRoute'
import { Icon, type IconName } from './Icon'

type Page = 'overview' | 'accounts' | 'places' | 'categories' | 'history'
const ITEMS: { page: Page; label: string; short?: string; icon: IconName }[] = [
  { page: 'overview', label: 'Обзор', icon: 'dashboard' },
  { page: 'accounts', label: 'Счета', icon: 'wallet' },
  { page: 'places', label: 'Места', icon: 'pin' },
  { page: 'categories', label: 'Категории', short: 'Теги', icon: 'tags' },
  { page: 'history', label: 'История', icon: 'history' },
]

const activePage = (r: Route): Page => (r.page === 'place' ? 'places' : r.page)

export function SideNav({ route, email, counts, onLogout }: { route: Route; email?: string; counts: Partial<Record<Page, number>>; onLogout: () => void }) {
  return (
    <aside className="sidenav" aria-label="Разделы">
      <a className="brand" href="#"><span className="brand-mark"><Icon name="logo" /></span><span>Учёт капитала</span></a>
      <nav>
        {ITEMS.map((it) => (
          <a key={it.page} href={hrefFor({ page: it.page })} className="nav-item" aria-current={activePage(route) === it.page ? 'page' : undefined}>
            <Icon name={it.icon} />
            <span>{it.label}</span>
            {counts[it.page] != null && <span className="nav-count">{counts[it.page]}</span>}
          </a>
        ))}
      </nav>
      <div className="sidenav-foot">
        <span className="email" title={email}>{email}</span>
        <button className="ghost" onClick={onLogout}><Icon name="logout" />Выйти</button>
      </div>
    </aside>
  )
}

export function BottomNav({ route }: { route: Route }) {
  return (
    <nav className="bottomnav" aria-label="Разделы">
      {ITEMS.map((it) => (
        <a key={it.page} href={hrefFor({ page: it.page })} aria-current={activePage(route) === it.page ? 'page' : undefined}>
          <Icon name={it.icon} size={22} />
          <span>{it.short ?? it.label}</span>
        </a>
      ))}
    </nav>
  )
}
