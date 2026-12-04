// Regras de recorrência. Uma tarefa (série) gera ocorrências virtuais por data;
// a tabela de ocorrências só guarda o que muda numa data (concluída, pulada, editada).
import { weekday, addDays } from './dates.js'

export const occKey = (taskId, date) => `${taskId}|${date}`

export function inPause(task, date) {
  for (const p of task.pauses || []) {
    if (date >= p.from && (!p.to || date <= p.to)) return true
  }
  return false
}

// A série "acontece" nesta data? (ignora exclusões pontuais)
export function occursOn(task, date) {
  if (date < task.start_date) return false
  if (task.end_date && date > task.end_date) return false
  if (task.repeat === 'none') return date === task.start_date
  if (inPause(task, date)) return false
  if (task.repeat === 'daily') return true
  if (task.repeat === 'weekly') return (task.weekdays || []).includes(weekday(date))
  return false
}

// Ocorrências concretas de um intervalo [from, to], já com as alterações pontuais aplicadas.
export function instancesBetween(tasks, occ, from, to) {
  const out = []
  for (const t of tasks) {
    const a = from > t.start_date ? from : t.start_date
    const b = t.end_date && t.end_date < to ? t.end_date : to
    if (a > b) continue
    if (t.repeat === 'none') { pushIf(out, t, occ, t.start_date); continue }
    for (let d = a; d <= b; d = addDays(d, 1)) if (occursOn(t, d)) pushIf(out, t, occ, d)
  }
  return out
}
function pushIf(out, t, occ, date) {
  const o = occ[occKey(t.id, date)]
  if (o?.skipped) return
  out.push({
    key: occKey(t.id, date), date, task: t, occ: o || null,
    title: o?.title || t.title,
    time: (o && o.time !== undefined && o.time !== null) ? o.time : t.time,
    notes: o?.notes ?? t.notes,
    category_id: t.category_id,
    done: !!o?.done,
  })
}

export function sortInstances(list) {
  return [...list].sort((x, y) => {
    if (x.time && y.time) return x.time.localeCompare(y.time) || x.title.localeCompare(y.title)
    if (x.time) return -1
    if (y.time) return 1
    return (x.task.sort ?? 0) - (y.task.sort ?? 0) || x.task.created_at?.localeCompare?.(y.task.created_at || '') || 0
  })
}

export function describeRepeat(t) {
  if (t.repeat === 'daily') return 'Todos os dias'
  if (t.repeat === 'weekly') {
    const names = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
    const w = [...(t.weekdays || [])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    if (w.length === 7) return 'Todos os dias'
    if (w.join() === '1,2,3,4,5') return 'Segunda a sexta'
    if (w.join() === '6,0') return 'Fins de semana'
    return w.map((d) => names[d]).join(', ')
  }
  return 'Uma vez'
}
export const isPausedNow = (t, today) => (t.pauses || []).some((p) => !p.to && today >= p.from)
export const isEnded = (t, today) => !!t.end_date && t.end_date < today
