import { useEffect, useState } from 'react'

export type Route =
  | { page: 'overview' }
  | { page: 'places'; category?: string | null }
  | { page: 'categories' }
  | { page: 'history' }

const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, '')
  const q = /^places\?category=(.*)$/.exec(h)
  if (q) return { page: 'places', category: decode(q[1]) }
  // "accounts" and "banks" are old names of this screen: keep old links working.
  if (/^(places|accounts|banks)(\/.*|\?.*)?$/.test(h)) return { page: 'places' }
  if (h === 'categories' || h === 'history') return { page: h }
  return { page: 'overview' }
}

export function hrefFor(r: Route): string {
  switch (r.page) {
    case 'places': return r.category == null ? '#places' : `#places?category=${encodeURIComponent(r.category)}`
    case 'overview': return '#'
    default: return `#${r.page}`
  }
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
