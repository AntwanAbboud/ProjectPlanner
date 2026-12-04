import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { parseHash, toHash, type Filters, type View } from '../domain/filters'

type Nav = { view: View; filters: Filters; go: (view: View, filters: Filters, opts?: { replace?: boolean }) => void }

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

function subscribe(cb: () => void) {
  listeners.add(cb)
  window.addEventListener('hashchange', cb)
  window.addEventListener('popstate', cb)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('hashchange', cb)
    window.removeEventListener('popstate', cb)
  }
}

function go(view: View, filters: Filters, opts?: { replace?: boolean }) {
  const url = toHash(view, filters) || window.location.pathname + window.location.search
  if (opts?.replace) window.history.replaceState(null, '', url)
  else window.history.pushState(null, '', url)
  notify()
}

const NavContext = createContext<Nav | null>(null)

export function NavProvider({ children }: { children: ReactNode }) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const value = useMemo(() => ({ ...parseHash(hash), go }), [hash])
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>
}

export function useNav(): Nav {
  const nav = useContext(NavContext)
  if (!nav) throw new Error('useNav must be used inside NavProvider')
  return nav
}
