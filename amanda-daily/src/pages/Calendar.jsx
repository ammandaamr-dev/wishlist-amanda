import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/Icons.jsx'
import { DayTasks } from '../components/TaskList.jsx'
import { useStore } from '../lib/store.js'
import { instancesBetween } from '../lib/recur.js'
import { monthGrid, MONTHS, WD_LETTER, WD_SHORT, dayNum, fmtLong, fromYmd } from '../lib/dates.js'

export default function Calendar({ selected, setSelected, today, onOpen, onAdd }) {
  const { tasks, occ, categories, prefs } = useStore()
  const ws = prefs?.week_start ?? 1
  const [ym, setYm] = useState(() => { const d = fromYmd(selected); return { y: d.getUTCFullYear(), m: d.getUTCMonth() } })
  const [hidden, setHidden] = useState(() => new Set())
  useEffect(() => { document.title = 'Calendário · Amanda Daily' }, [])
  useEffect(() => { const d = fromYmd(selected); setYm((c) => (c.y === d.getUTCFullYear() && c.m === d.getUTCMonth() ? c : { y: d.getUTCFullYear(), m: d.getUTCMonth() })) }, [selected])

  const grid = useMemo(() => monthGrid(ym.y, ym.m, ws), [ym, ws])
  const byDay = useMemo(() => {
    const map = {}
    for (const i of instancesBetween(Object.values(tasks), occ, grid[0].date, grid[grid.length - 1].date)) {
      const k = i.category_id || 'none'
      if (hidden.has(k)) continue
      ;(map[i.date] ||= []).push(i)
    }
    return map
  }, [tasks, occ, grid, hidden])
  const cats = Object.values(categories).sort((a, b) => a.position - b.position)

  const shift = (n) => {
    const m = ym.m + n, y = ym.y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12
    setYm({ y, m: mm })
    const day = Math.min(dayNum(selected), new Date(Date.UTC(y, mm + 1, 0)).getUTCDate())
    setSelected(`${y}-${String(mm + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }
  const toggle = (k) => setHidden((h) => { const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n })
  const order = Array.from({ length: 7 }, (_, i) => (i + ws) % 7)

  function onKey(e) {
    const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!k) return
    e.preventDefault()
    const d = new Date(fromYmd(selected)); d.setUTCDate(d.getUTCDate() + k)
    const s = d.toISOString().slice(0, 10)
    setSelected(s)
    requestAnimationFrame(() => document.querySelector(`[data-date="${s}"]`)?.focus())
  }

  return (
    <div className="page cal-page">
      <header className="page-head">
        <p className="eyebrow">Calendário</p>
        <h1 className="display cap">{MONTHS[ym.m]} <span className="year tnum">{ym.y}</span></h1>
      </header>
      <div className="cal-layout">
        <section className="cal-card" aria-label={`${MONTHS[ym.m]} de ${ym.y}`}>
          <div className="cal-nav">
            <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => shift(-1)}><Icon name="left" /></button>
            <p className="cal-title cap" aria-live="polite">{MONTHS[ym.m]} {ym.y}</p>
            <button type="button" className="icon-btn" aria-label="Próximo mês" onClick={() => shift(1)}><Icon name="right" /></button>
            <button type="button" className="btn soft sm" onClick={() => setSelected(today)} disabled={selected === today}>Hoje</button>
          </div>
          <div className="cal-grid" role="grid" aria-readonly="true" onKeyDown={onKey}>
            <div role="row" className="cal-row head">
              {order.map((d) => <span role="columnheader" key={d} className="cal-wd"><abbr title={WD_SHORT[d]}>{WD_LETTER[d]}</abbr></span>)}
            </div>
            {Array.from({ length: grid.length / 7 }, (_, r) => (
              <div role="row" className="cal-row" key={r}>
                {grid.slice(r * 7, r * 7 + 7).map(({ date, inMonth }) => {
                  const items = byDay[date] || []
                  const colors = [...new Set(items.map((i) => categories[i.category_id]?.color || '#C9C2B8'))]
                  const sel = date === selected
                  const done = items.length > 0 && items.every((i) => i.done)
                  return (
                    <span role="gridcell" key={date} aria-selected={sel}>
                      <button type="button" data-date={date} tabIndex={sel ? 0 : -1}
                        className={`cal-day ${inMonth ? '' : 'out'} ${sel ? 'sel' : ''} ${date === today ? 'today' : ''}`}
                        onClick={() => setSelected(date)}
                        aria-label={`${fmtLong(date)}${date === today ? ', hoje' : ''}${items.length ? `, ${items.length} ${items.length === 1 ? 'tarefa' : 'tarefas'}` : ''}${done ? ', tudo concluído' : ''}`}>
                        <span className="tnum">{dayNum(date)}</span>
                        <span className="cal-dots" aria-hidden="true">
                          {colors.slice(0, 4).map((c) => <i key={c} style={{ background: c }} />)}
                        </span>
                      </button>
                    </span>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="legend" role="group" aria-label="Legenda e filtro de categorias">
            {cats.map((c) => (
              <button key={c.id} type="button" className={`legend-item ${hidden.has(c.id) ? 'off' : ''}`} aria-pressed={!hidden.has(c.id)} onClick={() => toggle(c.id)}>
                <span className="dot" style={{ background: c.color }} />{c.name}
              </button>
            ))}
            <button type="button" className={`legend-item ${hidden.has('none') ? 'off' : ''}`} aria-pressed={!hidden.has('none')} onClick={() => toggle('none')}>
              <span className="dot" style={{ background: '#C9C2B8' }} />Sem categoria
            </button>
          </div>
        </section>
        <section className="cal-day-panel" aria-live="polite">
          <div className="panel-head">
            <h2 className="h3">{fmtLong(selected).replace(/^./, (c) => c.toUpperCase())}</h2>
            <button type="button" className="btn dark sm" onClick={onAdd}><Icon name="plus" size={18} />Tarefa</button>
          </div>
          <DayTasks date={selected} onOpen={onOpen} onAdd={onAdd} compact emptyText="Nada marcado neste dia" />
        </section>
      </div>
    </div>
  )
}
