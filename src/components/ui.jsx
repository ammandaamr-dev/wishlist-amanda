import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { IX } from './Icons.jsx'

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((text, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2)
    setItems((l) => [...l.slice(-2), { id, text, kind }])
    setTimeout(() => setItems((l) => l.map((t) => (t.id === id ? { ...t, out: true } : t))), 2600)
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 2850)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast ${t.kind === 'err' ? 'err' : ''} ${t.out ? 'out' : ''}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  )
}

/* ---------- fechamento animado + Esc + trava de rolagem ---------- */
function useClosable(onClose, ms) {
  const [closing, setClosing] = useState(false)
  const close = useCallback(() => { setClosing(true); setTimeout(onClose, ms) }, [onClose, ms])
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [close])
  return [closing, close]
}

export function Sheet({ onClose, label, children }) {
  const [closing, close] = useClosable(onClose, 230)
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])
  return (
    <>
      <div className={`scrim ${closing ? 'closing' : ''}`} onClick={close} />
      <div className={`sheet ${closing ? 'closing' : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        <div className="grab" />
        <button className="btn soft icon close-x" onClick={close} aria-label="Fechar"><IX /></button>
        {typeof children === 'function' ? children(close) : children}
      </div>
    </>
  )
}

export function Dialog({ onClose, title, children }) {
  const [closing, close] = useClosable(onClose, 150)
  const ref = useRef(null)
  useEffect(() => { ref.current?.querySelector('button, input')?.focus() }, [])
  return (
    <>
      <div className={`scrim top ${closing ? 'closing' : ''}`} onClick={close} />
      <div className={`dialog ${closing ? 'closing' : ''}`} role="alertdialog" aria-modal="true" aria-label={title} ref={ref}>
        <h3>{title}</h3>
        {typeof children === 'function' ? children(close) : children}
      </div>
    </>
  )
}

export const Spinner = () => <span className="spinner" aria-hidden="true" />

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok
    } catch { return false }
  }
}
