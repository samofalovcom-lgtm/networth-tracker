import { useEffect, useState } from 'react'

export type Route =
  | { page: 'overview' }
  | { page: 'accounts' }
  | { page: 'banks' }
  | { page: 'bank'; name: string }
  | { page: 'history' }

function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, '')
  if (h.startsWith('banks/')) {
    try {
      return { page: 'bank', name: decodeURIComponent(h.slice(6)) }
    } catch {
      return { page: 'banks' }
    }
  }
  if (h === 'accounts' || h === 'banks' || h === 'history') return { page: h }
  return { page: 'overview' }
}

export function hrefFor(r: Route): string {
  return r.page === 'bank' ? `#banks/${encodeURIComponent(r.name)}` : r.page === 'overview' ? '#' : `#${r.page}`
}

/** Hash routing, so every screen has its own link and Back works (GitHub Pages friendly). */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parse(window.location.hash))
      window.scrollTo({ top: 0 })
      document.getElementById('main')?.focus({ preventScroll: true })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
