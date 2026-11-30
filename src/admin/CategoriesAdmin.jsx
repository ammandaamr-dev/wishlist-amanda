import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { friendlyError } from '../lib/api.js'
import { categoryForPrice } from '../lib/format.js'
import { Dialog, Spinner, useToast } from '../components/ui.jsx'
import { IPlus, ITrash } from '../components/Icons.jsx'

const num = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')))

export default function CategoriesAdmin({ categories, reload }) {
  const toast = useToast()
  const [rows, setRows] = useState([])
  const [removed, setRemoved] = useState([])
  const [saving, setSaving] = useState(false)
  const [reclass, setReclass] = useState(false)
  useEffect(() => { setRows(categories.map((c) => ({ ...c, min_price: c.min_price ?? '', max_price: c.max_price ?? '' }))); setRemoved([]) }, [categories])

  const upd = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)))

  async function save() {
    for (const r of rows) {
      if (!r.name.trim()) return toast('Toda faixa precisa de um nome.', 'err')
      const mn = num(r.min_price) ?? 0, mx = num(r.max_price)
      if (Number.isNaN(mn) || (mx != null && (Number.isNaN(mx) || mx < mn))) return toast(`Confira os valores de “${r.name}”.`, 'err')
    }
    setSaving(true)
    try {
      for (const id of removed) { const { error } = await supabase.from('categories').delete().eq('id', id); if (error) throw error }
      const payload = rows.map((r, i) => ({ ...(r.id ? { id: r.id } : {}), name: r.name.trim(), description: r.description?.trim() || null, min_price: num(r.min_price) ?? 0, max_price: num(r.max_price), sort_order: i + 1 }))
      const existing = payload.filter((p) => p.id), fresh = payload.filter((p) => !p.id)
      if (existing.length) { const { error } = await supabase.from('categories').upsert(existing); if (error) throw error }
      if (fresh.length) { const { error } = await supabase.from('categories').insert(fresh); if (error) throw error }
      toast('Faixas salvas ✓'); await reload()
    } catch (e) { toast(friendlyError(e), 'err') } finally { setSaving(false) }
  }

  async function reclassify(close) {
    setSaving(true)
    try {
      const { data: gifts, error } = await supabase.from('gifts').select('id, price, category_id')
      if (error) throw error
      let n = 0
      for (const g of gifts) {
        const c = categoryForPrice(categories, g.price)
        if (c && c.id !== g.category_id) { const { error: e2 } = await supabase.from('gifts').update({ category_id: c.id }).eq('id', g.id); if (e2) throw e2; n++ }
      }
      toast(n ? `${n} presente(s) reclassificado(s) ✓` : 'Tudo já estava na faixa certa ✓'); close()
    } catch (e) { toast(friendlyError(e), 'err') } finally { setSaving(false) }
  }

  return (
    <div className="panel">
      <h2 className="h3" style={{ fontSize: 28 }}>Faixas de preço</h2>
      <p className="small muted" style={{ margin: '6px 0 18px' }}>São os cartões da tela inicial, nesta ordem. Deixe “até” vazio para “sem limite”.</p>
      <div className="stack">
        {rows.map((r, i) => (
          <div key={r.id || i} className="form-grid" style={{ padding: 14, borderRadius: 18, background: '#FFFDF0', boxShadow: 'inset 0 0 0 1.5px var(--line)' }}>
            <div className="form-grid two">
              <label className="field"><span>Nome</span><input className="input" value={r.name} onChange={(e) => upd(i, 'name', e.target.value)} maxLength={80} /></label>
              <label className="field"><span>Texto do preço</span><input className="input" value={r.description || ''} onChange={(e) => upd(i, 'description', e.target.value)} placeholder="ex.: até R$ 100" maxLength={200} /></label>
              <label className="field"><span>De (R$)</span><input className="input" inputMode="decimal" value={r.min_price} onChange={(e) => upd(i, 'min_price', e.target.value)} /></label>
              <label className="field"><span>Até (R$)</span><input className="input" inputMode="decimal" value={r.max_price} onChange={(e) => upd(i, 'max_price', e.target.value)} placeholder="sem limite" /></label>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn soft sm" disabled={i === 0} onClick={() => setRows((x) => { const y = [...x]; [y[i - 1], y[i]] = [y[i], y[i - 1]]; return y })}>↑ Subir</button>
              <button className="btn soft sm" disabled={i === rows.length - 1} onClick={() => setRows((x) => { const y = [...x]; [y[i + 1], y[i]] = [y[i], y[i + 1]]; return y })}>↓ Descer</button>
              <button className="btn soft sm" onClick={() => { if (r.id) setRemoved((x) => [...x, r.id]); setRows((x) => x.filter((_, j) => j !== i)) }}><ITrash />Remover</button>
            </div>
          </div>
        ))}
      </div>
      <div className="sticky-save">
        <button className="btn ghost" onClick={() => setRows((x) => [...x, { name: '', description: '', min_price: '', max_price: '' }])}><IPlus />Nova faixa</button>
        <button className="btn soft" onClick={() => setReclass(true)} disabled={saving}>Reclassificar pelo preço</button>
        <button className="btn orange" onClick={save} disabled={saving}>{saving && <Spinner />}Salvar alterações</button>
      </div>
      {reclass && (
        <Dialog title="Reclassificar presentes?" onClose={() => setReclass(false)}>
          {(close) => (<>
            <p>Cada presente vai para a faixa que combina com o preço dele, usando as faixas <b>já salvas</b>.</p>
            <div className="row"><button className="btn ghost" onClick={close}>Cancelar</button><button className="btn" onClick={() => reclassify(close)} disabled={saving}>{saving && <Spinner />}Reclassificar</button></div>
          </>)}
        </Dialog>
      )}
    </div>
  )
}
