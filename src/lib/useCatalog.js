import { useCallback, useEffect, useRef, useState } from 'react'
import { cachedPublic, fetchPublic } from './api.js'

// Carrega o catálogo ao abrir e sempre que a pessoa volta para a aba.
export function useCatalog() {
  const cached = useRef(cachedPublic())
  const [state, setState] = useState({ data: cached.current, loading: true, error: null, stale: false })
  const busy = useRef(false)

  const refresh = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setState((s) => ({ ...s, loading: !s.data }))
    try {
      const data = await fetchPublic()
      setState({ data, loading: false, error: null, stale: false })
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e, stale: Boolean(s.data) }))
    } finally { busy.current = false }
  }, [])

  useEffect(() => {
    refresh()
    const vis = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', refresh)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', refresh); window.removeEventListener('pageshow', refresh) }
  }, [refresh])

  const markReserved = useCallback((id, reserved) => {
    setState((s) => s.data ? { ...s, data: { ...s.data, gifts: s.data.gifts.map((g) => (g.id === id ? { ...g, reserved } : g)) } } : s)
  }, [])

  return { ...state, refresh, markReserved }
}
