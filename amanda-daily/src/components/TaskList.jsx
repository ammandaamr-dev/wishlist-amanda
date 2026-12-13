import { useMemo, useState } from 'react'
import { Icon } from './Icons.jsx'
import { useStore } from '../lib/store.js'
import { toggleDone, reorder } from '../lib/actions.js'
import { instancesBetween, sortInstances, describeRepeat } from '../lib/recur.js'
import { hhmm } from '../lib/dates.js'
import { inkOn, NEUTRAL } from '../lib/colors.js'
import { Segmented } from './ui.jsx'

export function useDay(date) {
  const { tasks, occ } = useStore()
  return useMemo(() => sortInstances(instancesBetween(Object.values(tasks), occ, date, date)), [tasks, occ, date])
}

export function TaskCard({ inst, cat, onOpen, arrange, onMove, canUp, canDown }) {
  const color = cat?.color || NEUTRAL
  const ink = inkOn(color)
  return (
    <li className={`task ${inst.done ? 'is-done' : ''}`} style={{ '--c': color, '--ink': ink }}>
      <button type="button" className="task-main" onClick={() => onOpen(inst)} aria-label={`${inst.title}${inst.time ? ', às ' + hhmm(inst.time) : ''}${inst.done ? ', concluída' : ''}. Abrir para editar`}>
        <span className="task-meta">
          {inst.time ? <span className="task-time tnum">{hhmm(inst.time)}</span> : <span className="task-time muted-ink">Sem horário</span>}
          {inst.task.repeat !== 'none' && <span className="task-rep" title={describeRepeat(inst.task)}><Icon name="repeat" size={14} stroke={2} />{describeRepeat(inst.task)}</span>}
          {inst.task.reminder_min != null && inst.time && <Icon name="bell" size={14} stroke={2} title="Com lembrete" />}
        </span>
        <span className="task-title">{inst.title}</span>
        {cat && <span className="task-cat"><Icon name={cat.icon} size={14} stroke={2} />{cat.name}</span>}
      </button>
      {arrange ? (
        <span className="task-move">
          <button type="button" className="icon-btn sm" disabled={!canUp} onClick={() => onMove(-1)} aria-label={`Subir ${inst.title}`}><Icon name="up" size={18} /></button>
          <button type="button" className="icon-btn sm" disabled={!canDown} onClick={() => onMove(1)} aria-label={`Descer ${inst.title}`}><Icon name="down" size={18} /></button>
        </span>
      ) : (
        <button type="button" className="check" role="checkbox" aria-checked={inst.done}
          aria-label={inst.done ? `Desmarcar ${inst.title}` : `Concluir ${inst.title}`} onClick={() => toggleDone(inst)}>
          <Icon name="check" size={20} stroke={2.6} />
        </button>
      )}
    </li>
  )
}

export function DayTasks({ date, onOpen, onAdd, compact, emptyText }) {
  const { categories } = useStore()
  const all = useDay(date)
  const [cat, setCat] = useState('all')
  const [st, setSt] = useState('all')
  const [arrange, setArrange] = useState(false)
  const cats = Object.values(categories).sort((a, b) => a.position - b.position)

  const list = all.filter((i) => (cat === 'all' || (cat === 'none' ? !i.category_id : i.category_id === cat)) && (st === 'all' || (st === 'done' ? i.done : !i.done)))
  const untimed = list.filter((i) => !i.time)
  const filtered = cat !== 'all' || st !== 'all'

  function move(inst, dir) {
    const order = untimed.map((i) => i.task)
    const idx = order.findIndex((t) => t.id === inst.task.id)
    const j = idx + dir
    if (j < 0 || j >= order.length) return
    ;[order[idx], order[j]] = [order[j], order[idx]]
    reorder(order)
  }

  return (
    <section className="day-tasks" aria-label="Tarefas do dia">
      {all.length > 0 && (
        <div className="filters">
          <div className="chips scroll-chips" role="group" aria-label="Filtrar por categoria">
            <button type="button" className={`chip ${cat === 'all' ? 'on' : ''}`} aria-pressed={cat === 'all'} onClick={() => setCat('all')}>Todas</button>
            {cats.map((c) => (
              <button key={c.id} type="button" className={`chip ${cat === c.id ? 'on' : ''}`} aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? 'all' : c.id)}>
                <span className="dot" style={{ background: c.color }} />{c.name}
              </button>
            ))}
          </div>
          <div className="filter-row">
            <Segmented label="Status" value={st} onChange={setSt} options={[{ value: 'all', label: 'Todas' }, { value: 'todo', label: 'Pendentes' }, { value: 'done', label: 'Concluídas' }]} />
            {untimed.length > 1 && (
              <button type="button" className={`btn sm ${arrange ? 'dark' : 'soft'}`} aria-pressed={arrange} onClick={() => setArrange(!arrange)}>
                <Icon name="sort" size={16} />{arrange ? 'Pronto' : 'Organizar'}
              </button>
            )}
          </div>
        </div>
      )}

      {list.length > 0 ? (
        <ul className={`task-list ${compact ? 'compact' : ''}`}>
          {list.map((i) => {
            const u = untimed.indexOf(i)
            return <TaskCard key={i.key} inst={i} cat={categories[i.category_id]} onOpen={onOpen}
              arrange={arrange && !i.time} onMove={(d) => move(i, d)} canUp={u > 0} canDown={u > -1 && u < untimed.length - 1} />
          })}
        </ul>
      ) : all.length > 0 && filtered ? (
        <div className="empty small-empty">
          <p>Nada por aqui com esse filtro.</p>
          <button type="button" className="btn soft sm" onClick={() => { setCat('all'); setSt('all') }}>Limpar filtros</button>
        </div>
      ) : (
        <div className="empty">
          <svg className="empty-art" viewBox="0 0 120 80" aria-hidden="true">
            <rect x="8" y="18" width="70" height="44" rx="14" fill="#E7BEF8" />
            <rect x="40" y="10" width="70" height="44" rx="14" fill="#EDE986" />
            <path d="M75 20c.6 5 3 7.4 8 8-5 .6-7.4 3-8 8-.6-5-3-7.4-8-8 5-.6 7.4-3 8-8z" fill="#F2619C" />
          </svg>
          <p className="empty-title">{emptyText || 'Dia livre por enquanto'}</p>
          <p className="muted">Adicione algo quando quiser.</p>
          <button type="button" className="btn dark sm" onClick={onAdd}><Icon name="plus" size={18} />Adicionar tarefa</button>
        </div>
      )}
    </section>
  )
}
