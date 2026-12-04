import { useEffect, useMemo, useState } from 'react'
import { Sheet, Field, Segmented, useChoice, useToast } from './ui.jsx'
import { Icon } from './Icons.jsx'
import { useStore } from '../lib/store.js'
import { createTask, editTask, deleteTask, pauseRoutine, endRoutine, resumeRoutine } from '../lib/actions.js'
import { WD_SHORT, fmtShort, hhmm, todayIn } from '../lib/dates.js'
import { describeRepeat, isPausedNow } from '../lib/recur.js'
import { inkOn } from '../lib/colors.js'
import { ensurePermission, notifySupport } from '../lib/reminders.js'

const REMINDERS = [
  { v: '', l: 'Sem lembrete' }, { v: '0', l: 'Na hora' }, { v: '10', l: '10 min antes' },
  { v: '30', l: '30 min antes' }, { v: '60', l: '1 hora antes' },
]

function initial(target) {
  if (target?.inst) {
    const { inst } = target, t = inst.task
    return {
      title: inst.title, category_id: t.category_id || '', start_date: t.repeat === 'none' ? t.start_date : inst.date,
      time: hhmm(inst.time), notes: inst.notes || '', repeat: t.repeat, weekdays: t.weekdays || [],
      end_date: t.end_date || '', reminder_min: t.reminder_min == null ? '' : String(t.reminder_min),
    }
  }
  return { title: '', category_id: target?.category_id || '', start_date: target?.date, time: '', notes: '', repeat: 'none', weekdays: [], end_date: '', reminder_min: '' }
}

export default function TaskSheet({ target, onClose }) {
  const { categories, prefs } = useStore()
  const toast = useToast()
  const [ask, choiceNode] = useChoice()
  const [f, setF] = useState(() => initial(target))
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  useEffect(() => { if (target) { setF(initial(target)); setErrors({}); setNotice('') } }, [target])

  const inst = target?.inst
  const isEdit = !!inst
  const t = inst?.task
  const tz = prefs?.timezone || 'America/Cuiaba'
  const today = todayIn(tz)
  const weekStart = prefs?.week_start ?? 1
  const wdOrder = Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7)
  const cats = useMemo(() => Object.values(categories).sort((a, b) => a.position - b.position), [categories])
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  function validate() {
    const e = {}
    if (!f.title.trim()) e.title = 'Dê um nome para a tarefa.'
    if (!f.start_date) e.start_date = 'Escolha a data.'
    if (f.repeat === 'weekly' && f.weekdays.length === 0) e.weekdays = 'Escolha pelo menos um dia da semana.'
    if (f.repeat !== 'none' && f.end_date && f.end_date < f.start_date) e.end_date = 'A data final precisa ser depois da inicial.'
    if (f.reminder_min !== '' && !f.time) e.reminder_min = 'Para lembrar, defina um horário.'
    setErrors(e)
    if (Object.keys(e).length) {
      const first = document.querySelector('.sheet [aria-invalid="true"]') || document.getElementById('f-' + Object.keys(e)[0])
      setTimeout(() => (document.querySelector('.sheet [aria-invalid="true"]') || first)?.focus(), 0)
    }
    return !Object.keys(e).length
  }

  const payload = () => ({
    title: f.title, category_id: f.category_id || null, start_date: f.start_date, time: f.time || null, notes: f.notes,
    repeat: f.repeat, weekdays: f.weekdays, end_date: f.repeat === 'none' ? null : (f.end_date || null),
    reminder_min: f.reminder_min === '' ? null : Number(f.reminder_min),
  })

  async function save(ev) {
    ev?.preventDefault()
    if (!validate()) return
    if (!isEdit) { createTask(payload()); toast('Tarefa criada'); onClose(); return }
    if (t.repeat === 'none') { editTask(inst, payload(), 'all'); toast('Tarefa salva'); onClose(); return }
    const structural = f.repeat !== t.repeat || f.weekdays.join() !== (t.weekdays || []).join() || (f.category_id || null) !== (t.category_id || null)
      || f.start_date !== inst.date || (f.end_date || null) !== (t.end_date || null) || (f.reminder_min === '' ? null : Number(f.reminder_min)) !== (t.reminder_min ?? null)
    const opts = [
      ...(!structural ? [{ value: 'one', label: `Só nesta data (${fmtShort(inst.date)})` }] : []),
      { value: 'future', label: 'Desta data em diante', tone: 'dark' },
      { value: 'all', label: 'Toda a rotina, inclusive as datas passadas' },
    ]
    const scope = await ask('Salvar alteração em…', structural ? 'Mudanças de repetição, categoria ou datas valem para a rotina.' : 'As datas que já passaram continuam como estavam se você escolher "desta data em diante".', opts)
    if (!scope) return
    editTask(inst, payload(), scope); toast('Rotina atualizada'); onClose()
  }

  async function del() {
    if (t.repeat === 'none') {
      const ok = await ask('Excluir esta tarefa?', `"${inst.title}" será apagada.`, [{ value: 'all', label: 'Excluir tarefa', tone: 'danger' }])
      if (!ok) return
      deleteTask(inst, 'all'); toast('Tarefa excluída'); onClose(); return
    }
    const scope = await ask('Excluir o quê?', `"${inst.title}" é uma rotina (${describeRepeat(t).toLowerCase()}).`, [
      { value: 'one', label: `Só esta data (${fmtShort(inst.date)})`, tone: 'danger' },
      { value: 'future', label: 'Esta e as próximas', tone: 'danger' },
      { value: 'all', label: 'A rotina inteira, com o histórico', tone: 'danger' },
    ])
    if (!scope) return
    deleteTask(inst, scope); toast(scope === 'one' ? 'Ocorrência excluída' : 'Rotina excluída'); onClose()
  }

  async function onReminder(v) {
    set('reminder_min', v)
    if (v === '') return setNotice('')
    const r = await ensurePermission()
    setNotice(r === 'granted' ? notifySupport().note : r === 'unsupported' ? 'Este navegador não mostra notificações. O lembrete fica salvo, mas não vai aparecer aqui.' : 'As notificações estão bloqueadas neste navegador. Libere nas configurações do site para receber lembretes.')
  }

  const paused = t && isPausedNow(t, today)
  const title = isEdit ? (t.repeat === 'none' ? 'Editar tarefa' : 'Editar rotina') : 'Nova tarefa'

  return (
    <>
      <Sheet open={!!target} onClose={onClose} title={title}
        footer={<>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form="task-form" className="btn dark">Salvar</button>
        </>}>
        <form id="task-form" onSubmit={save} noValidate className="form">
          <Field label="Nome da tarefa *" id="f-title" error={errors.title}>
            <input id="f-title" className="input" value={f.title} onChange={(e) => set('title', e.target.value)} maxLength={200}
              placeholder="Ex.: Beber água" autoComplete="off" data-autofocus={!isEdit ? '' : undefined} aria-invalid={!!errors.title} aria-describedby={errors.title ? 'f-title-err' : undefined} />
          </Field>

          <fieldset className="field">
            <legend className="field-label">Categoria</legend>
            <div className="chips wrap-chips">
              <button type="button" className={`chip ${!f.category_id ? 'on' : ''}`} aria-pressed={!f.category_id} onClick={() => set('category_id', '')}>Sem categoria</button>
              {cats.map((c) => (
                <button key={c.id} type="button" className={`chip cat ${f.category_id === c.id ? 'on' : ''}`} aria-pressed={f.category_id === c.id}
                  style={f.category_id === c.id ? { background: c.color, color: inkOn(c.color), borderColor: c.color } : undefined}
                  onClick={() => set('category_id', c.id)}>
                  <span className="dot" style={{ background: c.color }} />{c.name}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="row2">
            <Field label={f.repeat === 'none' ? 'Data' : 'Começa em'} id="f-start_date" error={errors.start_date}>
              <input id="f-start_date" type="date" className="input" value={f.start_date || ''} onChange={(e) => set('start_date', e.target.value)} aria-invalid={!!errors.start_date} />
            </Field>
            <Field label="Horário" id="f-time" hint="Opcional">
              <input id="f-time" type="time" className="input" value={f.time} onChange={(e) => set('time', e.target.value)} />
            </Field>
          </div>

          <fieldset className="field">
            <legend className="field-label">Repetição</legend>
            <Segmented label="Repetição" value={f.repeat} onChange={(v) => set('repeat', v)}
              options={[{ value: 'none', label: 'Uma vez' }, { value: 'daily', label: 'Todo dia' }, { value: 'weekly', label: 'Dias da semana' }]} />
          </fieldset>

          {f.repeat === 'weekly' && (
            <fieldset className={`field ${errors.weekdays ? 'has-error' : ''}`}>
              <legend className="field-label">Em quais dias?</legend>
              <div className="weekday-pick" id="f-weekdays">
                {wdOrder.map((d) => {
                  const on = f.weekdays.includes(d)
                  return (
                    <button key={d} type="button" aria-pressed={on} aria-invalid={!!errors.weekdays} className={on ? 'on' : ''}
                      onClick={() => set('weekdays', on ? f.weekdays.filter((x) => x !== d) : [...f.weekdays, d])}>
                      {WD_SHORT[d]}
                    </button>
                  )
                })}
              </div>
              {errors.weekdays && <p className="field-error">{errors.weekdays}</p>}
            </fieldset>
          )}

          {f.repeat !== 'none' && (
            <Field label="Termina em" id="f-end_date" hint="Opcional. Sem data final, a rotina continua nos próximos meses." error={errors.end_date}>
              <input id="f-end_date" type="date" className="input" value={f.end_date} min={f.start_date} onChange={(e) => set('end_date', e.target.value)} aria-invalid={!!errors.end_date} />
            </Field>
          )}

          <Field label="Lembrete" id="f-reminder_min" error={errors.reminder_min} hint={notice || undefined}>
            <select id="f-reminder_min" className="input" value={f.reminder_min} onChange={(e) => onReminder(e.target.value)} aria-invalid={!!errors.reminder_min}>
              {REMINDERS.map((r) => <option key={r.v} value={r.v}>{r.l}</option>)}
            </select>
          </Field>

          <Field label="Observações" id="f-notes" hint="Não anote dados de pacientes aqui.">
            <textarea id="f-notes" className="input" rows={3} value={f.notes} maxLength={2000} onChange={(e) => set('notes', e.target.value)} />
          </Field>

          {isEdit && (
            <div className="danger-zone">
              {t.repeat !== 'none' && (
                <div className="routine-actions">
                  {paused
                    ? <button type="button" className="btn soft sm" onClick={() => { resumeRoutine(t, today); toast('Rotina reativada'); onClose() }}><Icon name="play" size={18} />Reativar rotina</button>
                    : <button type="button" className="btn soft sm" onClick={() => { pauseRoutine(t, today); toast('Rotina pausada a partir de hoje'); onClose() }}><Icon name="pause" size={18} />Pausar rotina</button>}
                  <button type="button" className="btn soft sm" onClick={async () => {
                    const ok = await ask('Encerrar esta rotina?', 'Ela deixa de aparecer a partir de hoje. O histórico fica guardado e você pode reativar depois em Categorias › Rotinas.', [{ value: 'y', label: 'Encerrar rotina', tone: 'dark' }])
                    if (ok) { endRoutine(t, today); toast('Rotina encerrada'); onClose() }
                  }}>Encerrar</button>
                </div>
              )}
              <button type="button" className="btn danger-ghost sm" onClick={del}><Icon name="trash" size={18} />Excluir…</button>
            </div>
          )}
        </form>
      </Sheet>
      {choiceNode}
    </>
  )
}
