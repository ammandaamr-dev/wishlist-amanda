import { useEffect, useRef } from 'react'
import { Icon } from '../components/Icons.jsx'
import { DayTasks, useDay } from '../components/TaskList.jsx'
import { useStore } from '../lib/store.js'
import { instancesBetween } from '../lib/recur.js'
import { weekOf, addDays, WD_SHORT, dayNum, fmtLong, MONTHS, fromYmd, nowMinutesIn } from '../lib/dates.js'

function greeting(tz) {
  const m = nowMinutesIn(tz)
  if (m < 300) return 'Boa noite'
  if (m < 720) return 'Bom dia'
  if (m < 1080) return 'Boa tarde'
  return 'Boa noite'
}

export function Progress({ date, today }) {
  const list = useDay(date)
  const done = list.filter((i) => i.done).length
  const total = list.length
  const pct = total ? Math.round((done / total) * 100) : 0
  const label = date === today ? 'Progresso de hoje' : 'Progresso do dia'
  return (
    <section className="progress-card" aria-label={label}>
      <div className="progress-top">
        <div>
          <p className="progress-label">{label}</p>
          <p className="progress-count tnum"><strong>{done}</strong> de {total} {total === 1 ? 'tarefa' : 'tarefas'}</p>
        </div>
        <p className="progress-pct tnum" aria-hidden="true">{pct}<span>%</span></p>
      </div>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${pct}% concluído`}>
        <span style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
    </section>
  )
}

export function WeekStrip({ selected, onSelect, today, weekStart }) {
  const { tasks, occ, categories } = useStore()
  const days = weekOf(selected, weekStart)
  const inst = instancesBetween(Object.values(tasks), occ, days[0], days[6])
  const ref = useRef(null)
  const d0 = fromYmd(days[0]), d6 = fromYmd(days[6])
  const cap = (x) => x[0].toUpperCase() + x.slice(1)
  const range = d0.getUTCMonth() === d6.getUTCMonth() ? `${cap(MONTHS[d0.getUTCMonth()])} ${d0.getUTCFullYear()}` : `${cap(MONTHS[d0.getUTCMonth()].slice(0, 3))} – ${cap(MONTHS[d6.getUTCMonth()].slice(0, 3))} ${d6.getUTCFullYear()}`

  function onKey(e) {
    const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!k) return
    e.preventDefault(); onSelect(addDays(selected, k))
    requestAnimationFrame(() => ref.current?.querySelector('[aria-selected="true"]')?.focus())
  }
  return (
    <section className="week" aria-label="Semana">
      <div className="week-head">
        <p className="week-range">{range}</p>
        <div className="week-nav">
          {selected !== today && <button type="button" className="btn soft sm" onClick={() => onSelect(today)}>Hoje</button>}
          <button type="button" className="icon-btn" aria-label="Semana anterior" onClick={() => onSelect(addDays(selected, -7))}><Icon name="left" /></button>
          <button type="button" className="icon-btn" aria-label="Próxima semana" onClick={() => onSelect(addDays(selected, 7))}><Icon name="right" /></button>
        </div>
      </div>
      <div className="week-days" role="tablist" aria-label="Dias da semana" ref={ref} onKeyDown={onKey}>
        {days.map((d) => {
          const dayInst = inst.filter((i) => i.date === d)
          const colors = [...new Set(dayInst.map((i) => categories[i.category_id]?.color || '#C9C2B8'))].slice(0, 4)
          const sel = d === selected
          return (
            <button key={d} type="button" role="tab" aria-selected={sel} tabIndex={sel ? 0 : -1}
              className={`wday ${sel ? 'sel' : ''} ${d === today ? 'today' : ''}`} onClick={() => onSelect(d)}
              aria-label={`${fmtLong(d)}${d === today ? ' (hoje)' : ''}, ${dayInst.length} ${dayInst.length === 1 ? 'tarefa' : 'tarefas'}`}>
              <span className="wday-name">{WD_SHORT[fromYmd(d).getUTCDay()]}</span>
              <span className="wday-num tnum">{dayNum(d)}</span>
              <span className="wday-dots" aria-hidden="true">{colors.map((c) => <i key={c} style={{ background: c }} />)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default function Today({ selected, setSelected, today, onOpen, onAdd }) {
  const { prefs } = useStore()
  const tz = prefs?.timezone || 'America/Cuiaba'
  useEffect(() => { document.title = 'Meu dia · Amanda Daily' }, [])
  return (
    <div className="page today-page">
      <header className="page-head">
        <p className="eyebrow">{greeting(tz)}, Amanda</p>
        <h1 className="display">{selected === today ? 'Meu dia' : fmtLong(selected).split(',')[0].replace(/^./, (c) => c.toUpperCase())}</h1>
        <p className="date-line">{fmtLong(selected).replace(/^./, (c) => c.toUpperCase())}{selected !== today && <span className="pill">não é hoje</span>}</p>
      </header>
      <div className="today-grid">
        <div className="today-side">
          <Progress date={selected} today={today} />
          <WeekStrip selected={selected} onSelect={setSelected} today={today} weekStart={prefs?.week_start ?? 1} />
        </div>
        <DayTasks date={selected} onOpen={onOpen} onAdd={onAdd} emptyText={selected === today ? 'Seu dia está livre' : 'Nenhuma tarefa neste dia'} />
      </div>
    </div>
  )
}
