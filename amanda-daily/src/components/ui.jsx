import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icons.jsx'

// ---------- Painel inferior (celular) / janela central (computador) ----------
export function Sheet({ open, onClose, title, children, footer, labelledBy, size }) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const panel = useRef(null)
  const lastFocus = useRef(null)

  useEffect(() => {
    if (open) {
      lastFocus.current = document.activeElement
      setMounted(true)
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(id)
    }
    setShown(false)
    const t = setTimeout(() => setMounted(false), 240)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!mounted || !open) return
    const el = panel.current
    const f = el?.querySelector('[data-autofocus]') || el
    f?.focus({ preventScroll: true })
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose?.() }
      if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null)
        if (!items.length) return
        const first = items[0], last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('locked')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('locked')
      if (lastFocus.current?.isConnected) lastFocus.current.focus({ preventScroll: true })
    }
  }, [mounted, open])

  if (!mounted) return null
  const titleId = labelledBy || 'sheet-title-' + (title || '').replace(/\W+/g, '-')
  return createPortal(
    <div className={`sheet-root ${shown ? 'is-open' : ''}`}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet ${size || ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={panel} tabIndex={-1}>
        <div className="sheet-grip" aria-hidden="true" />
        {title && (
          <header className="sheet-head">
            <h2 id={titleId} className="h3">{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar"><Icon name="x" /></button>
          </header>
        )}
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

// ---------- Pergunta com opções explícitas ----------
// options: [{ label, value, tone }] ; Cancelar sempre existe e não altera nada.
export function useChoice() {
  const [q, setQ] = useState(null)
  const ask = useCallback((title, message, options) => new Promise((resolve) => setQ({ title, message, options, resolve })), [])
  const close = (v) => { q?.resolve(v); setQ(null) }
  const node = (
    <Sheet open={!!q} onClose={() => close(null)} title={q?.title} size="small">
      {q?.message && <p className="muted" style={{ marginTop: 0 }}>{q.message}</p>}
      <div className="choice-list">
        {q?.options.map((o, i) => (
          <button key={o.value} type="button" className={`btn block ${o.tone || 'soft'}`} data-autofocus={i === 0 ? '' : undefined} onClick={() => close(o.value)}>
            {o.label}
          </button>
        ))}
        <button type="button" className="btn block ghost" onClick={() => close(null)}>Cancelar</button>
      </div>
    </Sheet>
  )
  return [ask, node]
}

// ---------- Avisos rápidos ----------
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [t, setT] = useState(null)
  const timer = useRef(null)
  const show = useCallback((msg, action) => {
    clearTimeout(timer.current)
    setT({ msg, action, id: Date.now() })
    timer.current = setTimeout(() => setT(null), action ? 5000 : 2600)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-zone" role="status" aria-live="polite">
        {t && (
          <div className="toast" key={t.id}>
            <span>{t.msg}</span>
            {t.action && <button type="button" onClick={() => { t.action.run(); setT(null) }}>{t.action.label}</button>}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  )
}

export function Field({ label, hint, error, children, id }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      {label && <label className="field-label" htmlFor={id}>{label}</label>}
      {children}
      {error ? <p className="field-error" id={id + '-err'}>{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  )
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
