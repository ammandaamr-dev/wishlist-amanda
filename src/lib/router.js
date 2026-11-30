import { useEffect, useState } from 'react'

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '') // '' ou '/wishlist-amanda'

export function currentPath() {
  let p = location.pathname
  if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length)
  return p.replace(/\/+$/, '') || '/'
}
export const href = (p) => BASE + p
export function go(p, { replace = false } = {}) {
  const url = href(p)
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url)
  window.dispatchEvent(new Event('wl-nav'))
  if (!replace) window.scrollTo({ top: 0 })
}
export function useRoute() {
  const [r, setR] = useState(() => ({ path: currentPath(), search: location.search }))
  useEffect(() => {
    const on = () => setR({ path: currentPath(), search: location.search })
    window.addEventListener('popstate', on); window.addEventListener('wl-nav', on)
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('wl-nav', on) }
  }, [])
  return r
}
export function linkProps(p) {
  return {
    href: href(p),
    onClick: (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
      e.preventDefault(); go(p)
    },
  }
}
export const publicUrl = () => location.origin + BASE + '/'
