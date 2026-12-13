// Operações de alto nível sobre tarefas, ocorrências e categorias.
import { commit, upsert, remove, getState } from './store.js'
import { occKey } from './recur.js'
import { addDays } from './dates.js'

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16) }))
const occRow = (taskId, date) => getState().occ[occKey(taskId, date)] || { task_id: taskId, date, done: false, skipped: false, done_at: null, title: null, time: null, notes: null }
const tasksOf = () => Object.values(getState().tasks)

export const DEFAULT_CATEGORIES = [
  { name: 'Saúde e bem-estar', color: '#93ABD9', icon: 'leaf' },
  { name: 'Clínica de Psicologia', color: '#E7BEF8', icon: 'brain' },
  { name: 'Vida pessoal', color: '#F2619C', icon: 'heart' },
  { name: 'Trabalho e projetos', color: '#EDE986', icon: 'briefcase' },
]

export function setupAccount({ timezone, examples }) {
  const cats = DEFAULT_CATEGORIES.map((c, i) => ({ id: uuid(), ...c, position: i }))
  const ops = cats.map((c) => upsert('categories', c))
  const byName = (n) => cats.find((c) => c.name === n)?.id
  for (const ex of examples) ops.push(upsert('tasks', baseTask({ ...ex, category_id: byName(ex.category) })))
  ops.push(upsert('prefs', { timezone, week_start: 1, reminders: false, setup_done: true }))
  commit(ops)
}

function baseTask(f) {
  return {
    id: f.id || uuid(), title: f.title.trim(), category_id: f.category_id || null, time: f.time || null,
    notes: f.notes?.trim() || null, start_date: f.start_date, end_date: f.end_date || null,
    repeat: f.repeat || 'none', weekdays: f.repeat === 'weekly' ? [...f.weekdays].sort() : [],
    status: 'active', pauses: f.pauses || [], reminder_min: f.reminder_min ?? null,
    sort: f.sort ?? Date.now() / 1e6, created_at: f.created_at || new Date().toISOString(),
  }
}

export function createTask(form) { const t = baseTask(form); commit([upsert('tasks', t)]); return t }

export function toggleDone(inst) {
  const o = occRow(inst.task.id, inst.date)
  const done = !inst.done
  commit([upsert('occ', { ...o, done, done_at: done ? new Date().toISOString() : null })])
}

// Editar. scope: 'one' | 'future' | 'all'
export function editTask(inst, form, scope) {
  const t = inst.task
  if (t.repeat === 'none' || scope === 'all') {
    const next = baseTask({ ...t, ...form, id: t.id, created_at: t.created_at, pauses: t.pauses, sort: t.sort })
    const ops = [upsert('tasks', next)]
    // pontual remarcada: leva junto o status de conclusão
    if (t.repeat === 'none' && next.repeat === 'none' && next.start_date !== t.start_date) {
      const o = getState().occ[occKey(t.id, t.start_date)]
      if (o) ops.push(remove('occ', o), upsert('occ', { ...o, date: next.start_date }))
    }
    commit(ops); return
  }
  if (scope === 'one') {
    const o = occRow(t.id, inst.date)
    commit([upsert('occ', { ...o,
      title: form.title.trim() !== t.title ? form.title.trim() : null,
      time: (form.time || null) !== (t.time ? t.time.slice(0, 5) : null) ? (form.time || null) : null,
      notes: (form.notes?.trim() || null) !== (t.notes || null) ? (form.notes?.trim() || null) : null,
    })])
    return
  }
  // 'future': encerra a série antiga na véspera e cria uma nova a partir desta data
  if (inst.date <= t.start_date) return editTask(inst, form, 'all')
  const nid = uuid()
  const next = baseTask({ ...form, id: nid, start_date: inst.date, pauses: (t.pauses || []).filter((p) => !p.to || p.to >= inst.date), sort: t.sort })
  const ops = [upsert('tasks', { ...t, end_date: addDays(inst.date, -1) }), upsert('tasks', next)]
  for (const o of Object.values(getState().occ)) {
    if (o.task_id === t.id && o.date >= inst.date) ops.push(remove('occ', o), upsert('occ', { ...o, task_id: nid }))
  }
  // a antiga precisa existir com end_date antes de a nova receber as ocorrências; ordem já garante
  commit(ops)
}

// Excluir. scope: 'one' | 'future' | 'all'
export function deleteTask(inst, scope) {
  const t = inst.task
  if (t.repeat === 'none' || scope === 'all' || (scope === 'future' && inst.date <= t.start_date)) {
    const ops = Object.values(getState().occ).filter((o) => o.task_id === t.id).map((o) => remove('occ', o))
    commit([...ops, remove('tasks', t)]); return
  }
  if (scope === 'one') { commit([upsert('occ', { ...occRow(t.id, inst.date), skipped: true })]); return }
  const ops = [upsert('tasks', { ...t, end_date: addDays(inst.date, -1) })]
  for (const o of Object.values(getState().occ)) if (o.task_id === t.id && o.date >= inst.date) ops.push(remove('occ', o))
  commit(ops)
}

export function restoreOccurrence(inst) { commit([upsert('occ', { ...occRow(inst.task.id, inst.date), skipped: false })]) }

// ---- rotinas: pausar / encerrar / reativar ----
export function pauseRoutine(t, today) {
  if ((t.pauses || []).some((p) => !p.to)) return
  commit([upsert('tasks', { ...t, status: 'paused', pauses: [...(t.pauses || []), { from: today, to: null }] })])
}
export function endRoutine(t, today) {
  const end = addDays(today, -1) < t.start_date ? t.start_date : addDays(today, -1)
  commit([upsert('tasks', { ...t, end_date: end, status: 'active', pauses: (t.pauses || []).map((p) => (p.to ? p : { ...p, to: end })) })])
}
export function resumeRoutine(t, today) {
  const y = addDays(today, -1)
  let pauses = (t.pauses || []).map((p) => (p.to ? p : { ...p, to: y })).filter((p) => p.to >= p.from)
  let end_date = t.end_date
  if (end_date && end_date < today) {
    if (addDays(end_date, 1) <= y) pauses.push({ from: addDays(end_date, 1), to: y })
    end_date = null
  }
  commit([upsert('tasks', { ...t, status: 'active', pauses, end_date })])
}

// ---- reagendar ocorrência pontual pendente ----
export function reschedule(inst, date) {
  editTask(inst, { title: inst.task.title, category_id: inst.task.category_id, time: inst.task.time?.slice(0, 5), notes: inst.task.notes, start_date: date, repeat: 'none', weekdays: [], reminder_min: inst.task.reminder_min }, 'all')
}

// ---- organizar manualmente tarefas sem horário ----
export function reorder(list) { // list: tarefas na nova ordem
  commit(list.map((t, i) => upsert('tasks', { ...t, sort: i + 1 })))
}

// ---- categorias ----
export function saveCategory(c) {
  const row = { id: c.id || uuid(), name: c.name.trim(), color: c.color.toUpperCase(), icon: c.icon, position: c.position ?? Object.keys(getState().categories).length }
  commit([upsert('categories', row)]); return row
}
export function deleteCategory(cat, moveTo) {
  const ops = tasksOf().filter((t) => t.category_id === cat.id).map((t) => upsert('tasks', { ...t, category_id: moveTo || null }))
  commit([...ops, remove('categories', cat)])
}

export function savePrefs(p) { commit([upsert('prefs', { ...getState().prefs, ...p })]) }
