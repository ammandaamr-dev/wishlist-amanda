import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/Icons.jsx'
import { Sheet, useToast } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { instancesBetween, sortInstances } from '../lib/recur.js'
import { reschedule, toggleDone } from '../lib/actions.js'
import { weekOf, addDays, WD_SHORT, dayNum, fmtShort, fmtRelative, fromYmd, hhmm } from '../lib/dates.js'

const pct = (d, t) => (t ? Math.round((d / t) * 100) : 0)

export default function History({ today, onOpen }) {
  const { tasks, occ, categories, prefs } = useStore()
  const toast = useToast()
  const ws = prefs?.week_start ?? 1
  const [anchor, setAnchor] = useState(today)
  const [moving, setMoving] = useState(null)
  const [newDate, setNewDate] = useState(today)
  useEffect(() => { document.title = 'Histórico · Amanda Daily' }, [])

  const days = weekOf(anchor, ws)
  const all = useMemo(() => instancesBetween(Object.values(tasks), occ, days[0], days[6]), [tasks, occ, days[0]])
  const past = all.filter((i) => i.date <= today)
  const wDone = past.filter((i) => i.done).length
  const perDay = days.map((d) => { const l = all.filter((i) => i.date === d); return { d, total: l.length, done: l.filter((i) => i.done).length } })
  const shown = days.filter((d) => d <= today).reverse()
  const isCurrent = days.includes(today)

  return (
    <div className="page hist-page">
      <header className="page-head">
        <p className="eyebrow">Histórico e progresso</p>
        <h1 className="display">Histórico</h1>
      </header>

      <section className="week-summary" aria-label="Resumo da semana">
        <div className="panel-head">
          <p className="week-range">{fmtShort(days[0])} – {fmtShort(days[6])}</p>
          <div className="week-nav">
            {!isCurrent && <button type="button" className="btn soft sm" onClick={() => setAnchor(today)}>Esta semana</button>}
            <button type="button" className="icon-btn" aria-label="Semana anterior" onClick={() => setAnchor(addDays(anchor, -7))}><Icon name="left" /></button>
            <button type="button" className="icon-btn" aria-label="Próxima semana" disabled={isCurrent} onClick={() => setAnchor(addDays(anchor, 7))}><Icon name="right" /></button>
          </div>
        </div>
        <div className="summary-stats">
          <div><p className="stat tnum">{pct(wDone, past.length)}<span>%</span></p><p className="stat-label">concluído na semana</p></div>
          <div><p className="stat tnum">{wDone}</p><p className="stat-label">feitas</p></div>
          <div><p className="stat tnum">{past.length - wDone}</p><p className="stat-label">pendentes</p></div>
        </div>
        <ol className="bars" aria-label="Conclusão por dia">
          {perDay.map(({ d, total, done }) => (
            <li key={d} className={`${d === today ? 'today' : ''} ${d > today ? 'future' : ''}`}>
              <span className="bar-v" aria-hidden="true"><i style={{ transform: `scaleY(${d > today ? 0 : pct(done, total) / 100})` }} /></span>
              <span className="bar-l">{WD_SHORT[fromYmd(d).getUTCDay()]} <b className="tnum">{dayNum(d)}</b></span>
              <span className="sr-only">{d > today ? 'dia futuro' : `${done} de ${total} concluídas (${pct(done, total)}%)`}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="hist-days" aria-label="Dias">
        {shown.map((d) => {
          const list = sortInstances(all.filter((i) => i.date === d))
          const done = list.filter((i) => i.done).length
          return (
            <article key={d} className="hist-day">
              <header>
                <h2 className="h3">{fmtRelative(d, today)}</h2>
                <p className="muted tnum small">{list.length ? `${done} de ${list.length} · ${pct(done, list.length)}%` : 'Sem tarefas'}</p>
              </header>
              {list.length > 0 && (
                <ul className="hist-list">
                  {list.map((i) => {
                    const c = categories[i.category_id]
                    return (
                      <li key={i.key} className={i.done ? 'ok' : 'pending'}>
                        <button type="button" className={`mini-check ${i.done ? 'on' : ''}`} role="checkbox" aria-checked={i.done} aria-label={i.done ? `Desmarcar ${i.title}` : `Concluir ${i.title}`} onClick={() => toggleDone(i)}>
                          <Icon name="check" size={14} stroke={3} />
                        </button>
                        <span className="dot" style={{ background: c?.color || '#C9C2B8' }} aria-hidden="true" />
                        <button type="button" className="hist-title" onClick={() => onOpen(i)}>{i.title}{i.time && <span className="muted tnum"> · {hhmm(i.time)}</span>}</button>
                        {!i.done && d < today && i.task.repeat === 'none' && (
                          <button type="button" className="btn soft xs" onClick={() => { setMoving(i); setNewDate(today) }}>Reagendar</button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </article>
          )
        })}
      </section>

      <Sheet open={!!moving} onClose={() => setMoving(null)} title="Reagendar tarefa" size="small"
        footer={<>
          <button type="button" className="btn ghost" onClick={() => setMoving(null)}>Cancelar</button>
          <button type="button" className="btn dark" disabled={!newDate} onClick={() => { reschedule(moving, newDate); toast(`Movida para ${fmtShort(newDate)}`); setMoving(null) }}>Reagendar</button>
        </>}>
        <p className="muted" style={{ marginTop: 0 }}>"{moving?.title}" estava em {moving && fmtShort(moving.date)}.</p>
        <div className="chips">
          <button type="button" className={`chip ${newDate === today ? 'on' : ''}`} onClick={() => setNewDate(today)}>Hoje</button>
          <button type="button" className={`chip ${newDate === addDays(today, 1) ? 'on' : ''}`} onClick={() => setNewDate(addDays(today, 1))}>Amanhã</button>
        </div>
        <label className="field-label" htmlFor="rs-date" style={{ marginTop: 14, display: 'block' }}>Outra data</label>
        <input id="rs-date" type="date" className="input" value={newDate} onChange={(e) => setNewDate(e.target.value)} data-autofocus="" />
      </Sheet>
    </div>
  )
}
