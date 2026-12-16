import { useEffect, useState } from 'react'

export type Route =
  | { page: 'overview' }
  | { page: 'accounts' }
  | { page: 'places'; type?: string | null }
  | { page: 'place'; name: string }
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
  // "banks" is the old name of "places": keep old links working.
  const m = /^(?:places|banks)\/(.*)$/.exec(h)
  if (m) return { page: 'place', name: decode(m[1]) }
  const q = /^(?:places|banks)(?:\?type=(.*))?$/.exec(h)
  if (q) return { page: 'places', type: q[1] == null ? null : decode(q[1]) }
  if (h === 'accounts' || h === 'categories' || h === 'history') return { page: h }
  return { page: 'overview' }
}

export function hrefFor(r: Route): string {
  switch (r.page) {
    case 'place': return `#places/${encodeURIComponent(r.name)}`
    case 'places': return r.type == null ? '#places' : `#places?type=${encodeURIComponent(r.type)}`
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
