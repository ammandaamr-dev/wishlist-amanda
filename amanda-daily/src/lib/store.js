// Armazenamento "offline primeiro":
// - Tudo fica numa cópia local (localStorage) por usuária, para abrir rápido e funcionar sem internet.
// - Cada alteração entra numa fila (outbox) e é enviada ao Supabase na ordem; sem conexão, espera e reenvia.
// - Ao conectar, baixa os dados do servidor e reaplica por cima o que ainda está na fila.
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase.js'
import { occKey } from './recur.js'

const TABLES = { categories: 'daily_categories', tasks: 'daily_tasks', occ: 'daily_occurrences', prefs: 'daily_prefs' }
const empty = () => ({ loaded: false, prefs: null, categories: {}, tasks: {}, occ: {} })

let uid = null
let state = empty()
let outbox = []
let status = { online: typeof navigator === 'undefined' ? true : navigator.onLine, syncing: false, pending: 0, error: null, lastSync: null }
const subs = new Set()
const emit = () => { snapshot = { ...state, status: { ...status, pending: outbox.length } }; subs.forEach((f) => f()) }
let snapshot = { ...state, status }

const lsKey = () => `amanda-daily:v1:${uid}`
function persist() {
  try { localStorage.setItem(lsKey(), JSON.stringify({ state, outbox })) } catch {}
}
function restore() {
  try {
    const raw = localStorage.getItem(lsKey())
    if (raw) { const v = JSON.parse(raw); state = { ...empty(), ...v.state }; outbox = v.outbox || [] }
  } catch {}
}

export function useStore() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => snapshot) }
export const getState = () => state

const keyOf = (kind, row) => kind === 'occ' ? occKey(row.task_id, row.date) : row.id

function applyLocal(op) {
  if (op.kind === 'prefs') { state = { ...state, prefs: op.type === 'upsert' ? { ...state.prefs, ...op.row } : state.prefs }; return }
  const coll = { ...state[op.kind] }
  if (op.type === 'upsert') { const k = keyOf(op.kind, op.row); coll[k] = { ...coll[k], ...op.row } }
  else delete coll[keyOf(op.kind, op.row)]
  state = { ...state, [op.kind]: coll }
}

// Aplica uma lista de mudanças de uma vez (atômico na tela; enviado em ordem).
export function commit(ops) {
  const now = new Date().toISOString()
  for (const op of ops) {
    if (op.type === 'upsert' && op.kind !== 'prefs') op.row = { ...op.row, user_id: uid, updated_at: now }
    if (op.kind === 'prefs') op.row = { ...op.row, user_id: uid }
    applyLocal(op); outbox.push(op)
  }
  persist(); emit(); flush()
}
export const upsert = (kind, row) => ({ type: 'upsert', kind, row })
export const remove = (kind, row) => ({ type: 'delete', kind, row })

async function send(op) {
  const t = supabase.from(TABLES[op.kind])
  if (op.type === 'upsert') {
    const conflict = op.kind === 'occ' ? 'task_id,date' : op.kind === 'prefs' ? 'user_id' : 'id'
    return t.upsert(op.row, { onConflict: conflict })
  }
  if (op.kind === 'occ') return t.delete().eq('task_id', op.row.task_id).eq('date', op.row.date)
  return t.delete().eq('id', op.row.id)
}

const isNetErr = (e) => !e?.code && /fetch|network|Failed|Load failed|timeout/i.test(e?.message || String(e))

let flushing = null
export function flush() {
  if (flushing) return flushing
  flushing = (async () => {
    if (!uid || !supabase) return
    status = { ...status, syncing: outbox.length > 0 }; emit()
    while (outbox.length) {
      const op = outbox[0]
      let res
      try { res = await send(op) } catch (e) { res = { error: e } }
      if (res?.error) {
        if (isNetErr(res.error) || res.error.status === 0) { status = { ...status, online: false, syncing: false }; emit(); return }
        console.warn('sync: alteração recusada', op, res.error)
        status = { ...status, error: 'Uma alteração não pôde ser salva no servidor e foi desfeita.' }
        outbox.shift(); persist(); await pull(); continue
      }
      outbox.shift(); persist(); status = { ...status, online: true }; emit()
    }
    status = { ...status, syncing: false, lastSync: Date.now() }; emit()
  })().finally(() => { flushing = null })
  return flushing
}

async function fetchAll(table, order) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order(order).range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) break
  }
  return rows
}

export async function pull() {
  if (!uid || !supabase) return
  try {
    const [prefs, cats, tasks, occ] = await Promise.all([
      supabase.from(TABLES.prefs).select('*').maybeSingle().then((r) => { if (r.error) throw r.error; return r.data }),
      fetchAll(TABLES.categories, 'id'), fetchAll(TABLES.tasks, 'id'), fetchAll(TABLES.occ, 'date'),
    ])
    state = {
      loaded: true, prefs,
      categories: Object.fromEntries(cats.map((r) => [r.id, r])),
      tasks: Object.fromEntries(tasks.map((r) => [r.id, r])),
      occ: Object.fromEntries(occ.map((r) => [occKey(r.task_id, r.date), r])),
    }
    for (const op of outbox) applyLocal(op)
    status = { ...status, online: true, lastSync: Date.now() }
    persist(); emit()
  } catch (e) {
    if (isNetErr(e)) { status = { ...status, online: false }; if (!state.loaded && state.prefs !== undefined) state = { ...state, loaded: Object.keys(state.tasks).length > 0 || !!state.prefs } ; emit() }
    else { status = { ...status, error: 'Não foi possível carregar seus dados.' }; emit(); throw e }
  }
}

let timer = null
export async function start(userId) {
  if (uid === userId) return
  uid = userId; state = empty(); outbox = []
  restore(); emit()
  await flush(); await pull()
  clearInterval(timer)
  timer = setInterval(() => { if (outbox.length) flush(); else if (document.visibilityState === 'visible') pull() }, 60000)
}
export function stop() { clearInterval(timer); uid = null; state = empty(); outbox = []; emit() }
export const clearError = () => { status = { ...status, error: null }; emit() }

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { status = { ...status, online: true }; emit(); flush().then(pull) })
  window.addEventListener('offline', () => { status = { ...status, online: false }; emit() })
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && uid) flush().then(pull) })
}

export function exportBackup() {
  return { app: 'Amanda Daily', exported_at: new Date().toISOString(), prefs: state.prefs, categories: Object.values(state.categories), tasks: Object.values(state.tasks), occurrences: Object.values(state.occ) }
}
