import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, CATEGORY_ICONS, ICON_LABELS } from '../components/Icons.jsx'
import { Sheet, Field, useChoice, useToast } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { saveCategory, deleteCategory, pauseRoutine, resumeRoutine, endRoutine } from '../lib/actions.js'
import { PALETTE, inkOn } from '../lib/colors.js'
import { describeRepeat, isPausedNow, isEnded } from '../lib/recur.js'
import { hhmm, fmtShort } from '../lib/dates.js'

function CategorySheet({ target: open, onClose }) {
  const last = useRef(null)
  if (open) last.current = open
  const target = open || last.current
  const { categories, tasks } = useStore()
  const toast = useToast()
  const [ask, choiceNode] = useChoice()
  const [f, setF] = useState({ name: '', color: PALETTE[0].hex, icon: 'sparkle' })
  const [err, setErr] = useState('')
  const [moveTo, setMoveTo] = useState(null)
  useEffect(() => { if (open) { setF(target.id ? { ...target } : { name: '', color: PALETTE[0].hex, icon: 'sparkle' }); setErr(''); setMoveTo(null) } }, [open])
  const isEdit = !!target?.id
  const used = isEdit ? Object.values(tasks).filter((t) => t.category_id === target.id).length : 0
  const others = Object.values(categories).filter((c) => c.id !== target?.id)

  function save(e) {
    e.preventDefault()
    if (!f.name.trim()) { setErr('Dê um nome para a categoria.'); document.getElementById('c-name')?.focus(); return }
    saveCategory(f); toast(isEdit ? 'Categoria atualizada' : 'Categoria criada'); onClose()
  }
  async function del() {
    if (!used) {
      const ok = await ask('Excluir esta categoria?', `"${target.name}" não tem tarefas.`, [{ value: 'y', label: 'Excluir categoria', tone: 'danger' }])
      if (ok) { deleteCategory(target, null); toast('Categoria excluída'); onClose() }
      return
    }
    setMoveTo('')
  }

  return (
    <>
      <Sheet open={!!open} onClose={onClose} title={moveTo !== null ? 'O que fazer com as tarefas?' : isEdit ? 'Editar categoria' : 'Nova categoria'}
        footer={moveTo !== null ? <>
          <button type="button" className="btn ghost" onClick={() => setMoveTo(null)}>Cancelar</button>
          <button type="button" className="btn danger" onClick={() => { deleteCategory(target, moveTo || null); toast('Categoria excluída. Tarefas mantidas.'); onClose() }}>Excluir categoria</button>
        </> : <>
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form="cat-form" className="btn dark">Salvar</button>
        </>}>
        {moveTo !== null ? (
          <div className="form">
            <p className="muted" style={{ marginTop: 0 }}>"{target.name}" está em {used} {used === 1 ? 'tarefa' : 'tarefas'}. Nenhuma tarefa será apagada.</p>
            <div className="radio-list" role="radiogroup" aria-label="Destino das tarefas">
              {others.map((c) => (
                <label key={c.id} className="radio-row"><input type="radio" name="moveto" checked={moveTo === c.id} onChange={() => setMoveTo(c.id)} />
                  <span className="dot" style={{ background: c.color }} />Mover para {c.name}</label>
              ))}
              <label className="radio-row"><input type="radio" name="moveto" checked={moveTo === ''} onChange={() => setMoveTo('')} />Deixar sem categoria</label>
            </div>
          </div>
        ) : (
          <form id="cat-form" className="form" onSubmit={save} noValidate>
            <div className="cat-preview" style={{ background: f.color, color: inkOn(f.color) }} aria-hidden="true">
              <Icon name={f.icon} size={22} /> <span>{f.name || 'Nome da categoria'}</span>
            </div>
            <Field label="Nome *" id="c-name" error={err}>
              <input id="c-name" className="input" value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} data-autofocus="" aria-invalid={!!err} />
            </Field>
            <fieldset className="field">
              <legend className="field-label">Cor</legend>
              <div className="swatches">
                {PALETTE.map((p) => (
                  <button key={p.hex} type="button" className={`swatch ${f.color.toUpperCase() === p.hex ? 'on' : ''}`} style={{ background: p.hex }}
                    aria-pressed={f.color.toUpperCase() === p.hex} aria-label={p.name} onClick={() => setF({ ...f, color: p.hex })} />
                ))}
                <label className="swatch custom" title="Cor livre">
                  <span className="sr-only">Cor livre</span>
                  <input type="color" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value.toUpperCase() })} />
                  <Icon name="plus" size={16} />
                </label>
              </div>
              <p className="field-hint tnum">Selecionada: {f.color.toUpperCase()}</p>
            </fieldset>
            <fieldset className="field">
              <legend className="field-label">Ícone</legend>
              <div className="icon-grid">
                {CATEGORY_ICONS.map((i) => (
                  <button key={i} type="button" className={`icon-pick ${f.icon === i ? 'on' : ''}`} aria-pressed={f.icon === i} aria-label={ICON_LABELS[i]} onClick={() => setF({ ...f, icon: i })}>
                    <Icon name={i} />
                  </button>
                ))}
              </div>
            </fieldset>
            {isEdit && <button type="button" className="btn danger-ghost sm" onClick={del}><Icon name="trash" size={18} />Excluir categoria…</button>}
          </form>
        )}
      </Sheet>
      {choiceNode}
    </>
  )
}

export default function Categories({ today, onOpenTask }) {
  const { categories, tasks } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  useEffect(() => { document.title = 'Categorias · Amanda Daily' }, [])
  const cats = Object.values(categories).sort((a, b) => a.position - b.position)
  const count = (id) => Object.values(tasks).filter((t) => t.category_id === id && (t.repeat !== 'none' ? !isEnded(t, today) : t.start_date >= today)).length
  const routines = useMemo(() => Object.values(tasks).filter((t) => t.repeat !== 'none').sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title)), [tasks])

  return (
    <div className="page cats-page">
      <header className="page-head">
        <p className="eyebrow">Organização</p>
        <h1 className="display">Categorias</h1>
      </header>
      <div className="cats-layout">
        <section aria-labelledby="cats-h">
          <div className="panel-head">
            <h2 className="h3" id="cats-h">Suas categorias</h2>
            <button type="button" className="btn dark sm" onClick={() => setEditing({})}><Icon name="plus" size={18} />Nova</button>
          </div>
          {cats.length ? (
            <ul className="cat-list">
              {cats.map((c) => (
                <li key={c.id}>
                  <button type="button" className="cat-card" style={{ background: c.color, color: inkOn(c.color) }} onClick={() => setEditing(c)} aria-label={`Editar categoria ${c.name}`}>
                    <span className="cat-ico"><Icon name={c.icon} size={22} /></span>
                    <span className="cat-name">{c.name}</span>
                    <span className="cat-count tnum">{count(c.id)} {count(c.id) === 1 ? 'ativa' : 'ativas'}</span>
                    <Icon name="pencil" size={18} className="cat-edit" />
                  </button>
                </li>
              ))}
            </ul>
          ) : <div className="empty"><p className="empty-title">Nenhuma categoria</p><p className="muted">Crie uma para colorir suas tarefas.</p></div>}
        </section>

        <section aria-labelledby="rot-h">
          <div className="panel-head"><h2 className="h3" id="rot-h">Rotinas</h2></div>
          {routines.length ? (
            <ul className="routine-list">
              {routines.map((t) => {
                const paused = isPausedNow(t, today), ended = isEnded(t, today), c = categories[t.category_id]
                return (
                  <li key={t.id} className="routine">
                    <span className="dot big" style={{ background: c?.color || '#C9C2B8' }} aria-hidden="true" />
                    <div className="routine-info">
                      <p className="routine-title">{t.title}</p>
                      <p className="routine-meta">{describeRepeat(t)}{t.time ? ` · ${hhmm(t.time)}` : ''}{t.end_date && !ended ? ` · até ${fmtShort(t.end_date)}` : ''}</p>
                    </div>
                    <span className={`status ${ended ? 'ended' : paused ? 'paused' : 'active'}`}>{ended ? 'Encerrada' : paused ? 'Pausada' : 'Ativa'}</span>
                    {ended || paused
                      ? <button type="button" className="btn soft sm" onClick={() => { resumeRoutine(t, today); toast('Rotina reativada') }}><Icon name="play" size={16} />Reativar</button>
                      : <span className="routine-btns">
                          <button type="button" className="icon-btn sm" aria-label={`Pausar ${t.title}`} onClick={() => { pauseRoutine(t, today); toast('Rotina pausada', { label: 'Desfazer', run: () => resumeRoutine({ ...t, pauses: [...(t.pauses || []), { from: today, to: null }] }, today) }) }}><Icon name="pause" size={18} /></button>
                          <button type="button" className="icon-btn sm" aria-label={`Editar ${t.title}`} onClick={() => onOpenTask(t)}><Icon name="pencil" size={18} /></button>
                        </span>}
                  </li>
                )
              })}
            </ul>
          ) : <p className="muted">Nenhuma rotina ainda. Ao criar uma tarefa, escolha "Todo dia" ou "Dias da semana".</p>}
          <p className="small muted">Pausar esconde a rotina a partir de hoje; ao reativar, ela volta sem apagar o histórico.</p>
        </section>
      </div>
      <CategorySheet target={editing} onClose={() => setEditing(null)} />
    </div>
  )
}
