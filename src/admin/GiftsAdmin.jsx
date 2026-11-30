import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, BUCKET } from '../lib/supabase.js'
import { friendlyError } from '../lib/api.js'
import { money, isHttpUrl, categoryForPrice } from '../lib/format.js'
import { Dialog, Spinner, useToast } from '../components/ui.jsx'
import { GiftArt, IDup, IEdit, IEye, IHide, IPlus, ITrash } from '../components/Icons.jsx'

const EMPTY = { name: '', price: '', category_id: '', image_url: '', purchase_url: '', description: '', variant: '', notes: '', accepts_used: false, active: true, status: 'draft' }
const FIELDS = Object.keys(EMPTY)

export default function GiftsAdmin({ categories }) {
  const toast = useToast()
  const [gifts, setGifts] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState(null) // objeto do presente ou EMPTY
  const [del, setDel] = useState(null)
  const [reserved, setReserved] = useState(null) // Set, só quando revelado
  const [revealAsk, setRevealAsk] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('gifts').select('*').order('price').order('name')
    if (error) setError(error); else { setGifts(data); setError(null) }
  }, [])
  useEffect(() => { load() }, [load])

  const list = useMemo(() => (gifts || []).filter((g) =>
    filter === 'all' ? true : filter === 'published' ? g.status === 'published' && g.active : filter === 'draft' ? g.status === 'draft' : !g.active), [gifts, filter])

  async function patch(g, changes, msg) {
    setBusyId(g.id)
    const { error } = await supabase.from('gifts').update(changes).eq('id', g.id)
    setBusyId(null)
    if (error) return toast(friendlyError(error), 'err')
    toast(msg); load()
  }
  async function duplicate(g) {
    setBusyId(g.id)
    const copy = Object.fromEntries(FIELDS.map((k) => [k, g[k]]))
    const { error } = await supabase.from('gifts').insert({ ...copy, name: `${g.name} (cópia)`.slice(0, 140), status: 'draft' })
    setBusyId(null)
    if (error) return toast(friendlyError(error), 'err')
    toast('Cópia criada como rascunho ✓'); load()
  }
  async function askDelete(g) {
    // checa no servidor se está reservado, sem revelar nada na lista
    const { data, error } = await supabase.rpc('admin_reserved_gift_ids')
    if (error) return toast(friendlyError(error), 'err')
    setDel({ gift: g, reserved: (data || []).includes(g.id) })
  }
  async function doDelete(close) {
    const g = del.gift
    setBusyId(g.id)
    const { error } = await supabase.from('gifts').delete().eq('id', g.id)
    setBusyId(null)
    if (error) return toast(friendlyError(error), 'err')
    removeStorageObject(g.image_url)
    toast('Presente excluído'); close(); load()
  }
  async function reveal() {
    const { data, error } = await supabase.rpc('admin_reserved_gift_ids')
    if (error) return toast(friendlyError(error), 'err')
    setReserved(new Set(data))
  }

  if (editing) return <GiftEditor gift={editing} categories={categories} onClose={(changed) => { setEditing(null); if (changed) load() }} />

  return (
    <div>
      <div className="filters-row" style={{ marginBottom: 14 }}>
        <div className="chips" style={{ margin: 0, padding: 0 }}>
          {[['all', 'Todos'], ['published', 'Publicados'], ['draft', 'Rascunhos'], ['hidden', 'Ocultos']].map(([k, l]) => (
            <button key={k} className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        <button className="btn orange" onClick={() => setEditing({ ...EMPTY })}><IPlus />Novo presente</button>
      </div>

      <label className="toggle" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={Boolean(reserved)} onChange={(e) => (e.target.checked ? setRevealAsk(true) : setReserved(null))} />
        Mostrar quais já foram escolhidos (spoiler)
      </label>

      {error ? (
        <div className="banner err">Não consegui carregar os presentes. <button className="btn soft sm" onClick={load}>Tentar de novo</button></div>
      ) : !gifts ? (
        <div className="a-list">{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 84 }} />)}</div>
      ) : list.length === 0 ? (
        <div className="empty">
          <div className="art" style={{ borderRadius: 28, overflow: 'hidden' }}><GiftArt tone={1} /></div>
          <h2 className="h3">{gifts.length ? 'Nada neste filtro' : 'Sua lista está vazia'}</h2>
          <p>{gifts.length ? 'Escolha outro filtro acima.' : 'Cadastre o primeiro presente. Ele fica como rascunho até você publicar.'}</p>
          {!gifts.length && <button className="btn orange" style={{ marginTop: 18 }} onClick={() => setEditing({ ...EMPTY })}><IPlus />Novo presente</button>}
        </div>
      ) : (
        <div className="a-list">
          {list.map((g) => {
            const cat = categories.find((c) => c.id === g.category_id)
            return (
              <div key={g.id} className={`a-item ${!g.active ? 'dim' : ''}`}>
                <div className="thumb">{g.image_url ? <img src={g.image_url} alt="" /> : <GiftArt tone={2} />}</div>
                <div>
                  <div className="t">{g.name}</div>
                  <div className="s">
                    <span className="pill">{money(g.price)}</span>
                    {g.status === 'draft' ? <span className="pill blue">Rascunho</span> : <span className="pill lime">Publicado</span>}
                    {!g.active && <span className="pill">Oculto</span>}
                    {cat && <span className="pill">{cat.name}</span>}
                    {g.accepts_used && <span className="pill">aceita usado</span>}
                    {reserved?.has(g.id) && <span className="pill pink">Já escolhido ♡</span>}
                  </div>
                </div>
                <div className="btns">
                  {busyId === g.id && <Spinner />}
                  <button className="btn soft sm" onClick={() => setEditing(g)}><IEdit />Editar</button>
                  {g.status === 'draft' && <button className="btn lime sm" onClick={() => patch(g, { status: 'published', active: true }, 'Publicado ✓')}>Publicar</button>}
                  <button className="btn soft sm" onClick={() => duplicate(g)}><IDup />Duplicar</button>
                  {g.active
                    ? <button className="btn soft sm" onClick={() => patch(g, { active: false }, 'Presente ocultado')}><IHide />Ocultar</button>
                    : <button className="btn soft sm" onClick={() => patch(g, { active: true }, 'Presente reativado ✓')}><IEye />Reativar</button>}
                  <button className="btn soft sm" onClick={() => askDelete(g)} aria-label={`Excluir ${g.name}`}><ITrash /></button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {del && (
        <Dialog title={del.reserved ? 'Este já foi escolhido!' : 'Excluir presente?'} onClose={() => setDel(null)}>
          {(close) => (<>
            {del.reserved
              ? <p>Alguém já escolheu <b>{del.gift.name}</b> para te dar. Se excluir, a pessoa perde a reserva. Tem certeza?</p>
              : <p><b>{del.gift.name}</b> será removido de vez. Se quiser só tirar da lista, use <b>Ocultar</b>.</p>}
            <div className="row">
              <button className="btn ghost" onClick={close}>Cancelar</button>
              <button className="btn danger" onClick={() => doDelete(close)} disabled={busyId === del.gift.id}>{busyId === del.gift.id && <Spinner />}Excluir</button>
            </div>
          </>)}
        </Dialog>
      )}
      {revealAsk && (
        <Dialog title="Estragar a surpresa?" onClose={() => setRevealAsk(false)}>
          {(close) => (<>
            <p>Você vai ver quais presentes já foram escolhidos (nunca quem escolheu).</p>
            <div className="row">
              <button className="btn ghost" onClick={close}>Melhor não</button>
              <button className="btn" onClick={() => { reveal(); close() }}>Mostrar</button>
            </div>
          </>)}
        </Dialog>
      )}
    </div>
  )
}

function storagePath(url) {
  const marker = `/storage/v1/object/public/${BUCKET}/`
  const i = url ? url.indexOf(marker) : -1
  return i >= 0 ? decodeURIComponent(url.slice(i + marker.length)) : null
}
function removeStorageObject(url) {
  const p = storagePath(url)
  if (p) supabase.storage.from(BUCKET).remove([p]).catch(() => {})
}

// Reduz a foto no aparelho antes de enviar (mais rápido no celular)
async function prepareImage(file) {
  const ok = /^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(file.type)
  if (!ok) throw new Error('Formato não suportado. Use JPG, PNG ou WEBP.')
  if (file.size > 15 * 1024 * 1024) throw new Error('Foto grande demais (máx. 15 MB).')
  try {
    const bmp = await createImageBitmap(file)
    const max = 1400
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.85))
    if (blob && blob.size < 5 * 1024 * 1024) return { blob, ext: 'webp', type: 'image/webp' }
  } catch {}
  if (file.size > 5 * 1024 * 1024) throw new Error('Não consegui reduzir a foto. Tente uma menor que 5 MB.')
  return { blob: file, ext: (file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'), type: file.type }
}

function GiftEditor({ gift, categories, onClose }) {
  const toast = useToast()
  const isNew = !gift.id
  const [f, setF] = useState(() => ({ ...EMPTY, ...Object.fromEntries(FIELDS.map((k) => [k, gift[k] ?? EMPTY[k]])), price: gift.price ?? '' }))
  const [catTouched, setCatTouched] = useState(Boolean(gift.category_id))
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [drag, setDrag] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))

  useEffect(() => {
    if (catTouched || f.price === '') return
    const c = categoryForPrice(categories, f.price)
    if (c) setF((s) => ({ ...s, category_id: c.id }))
  }, [f.price, categories, catTouched])

  async function onFile(file) {
    if (!file) return
    setUploading(true)
    try {
      const { blob, ext, type } = await prepareImage(file)
      const path = `${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false })
      if (error) throw error
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
      setF((s) => ({ ...s, image_url: data.publicUrl }))
      toast('Foto enviada ✓ (lembre de salvar)')
    } catch (e) { toast(e.message?.startsWith('Formato') || e.message?.startsWith('Foto') || e.message?.startsWith('Não') ? e.message : friendlyError(e), 'err') } finally { setUploading(false) }
  }

  function validate() {
    const e = {}
    if (!f.name.trim()) e.name = 'Dê um nome ao presente.'
    const p = Number(String(f.price).replace(',', '.'))
    if (f.price === '' || Number.isNaN(p) || p < 0) e.price = 'Informe um preço aproximado.'
    if (!isHttpUrl(f.purchase_url.trim())) e.purchase_url = 'O link precisa começar com http:// ou https://'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function save(statusOverride) {
    if (!validate()) return
    setSaving(true)
    const row = {
      name: f.name.trim(), price: Number(String(f.price).replace(',', '.')),
      category_id: f.category_id || null, image_url: f.image_url || null,
      purchase_url: f.purchase_url.trim() || null, description: f.description.trim() || null,
      variant: f.variant.trim() || null, notes: f.notes.trim() || null,
      accepts_used: f.accepts_used, active: f.active, status: statusOverride || f.status,
    }
    const q = isNew ? supabase.from('gifts').insert(row).select().single() : supabase.from('gifts').update(row).eq('id', gift.id).select().single()
    const { error } = await q
    setSaving(false)
    if (error) { toast(friendlyError(error), 'err'); return }
    if (!isNew && gift.image_url && gift.image_url !== row.image_url) removeStorageObject(gift.image_url)
    toast(row.status === 'published' && row.active ? 'Salvo e publicado ✓' : 'Salvo ✓')
    onClose(true)
  }

  return (
    <div className="panel">
      <button className="btn soft sm" onClick={() => onClose(false)}>← Voltar</button>
      <h2 className="h2" style={{ margin: '16px 0 20px' }}>{isNew ? 'Novo presente' : 'Editar presente'}</h2>
      <div className="form-grid two">
        <div className="form-grid">
          <label className={`photo-drop ${drag ? 'drag' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]) }}>
            {f.image_url && <img src={f.image_url} alt="Foto do presente" />}
            <span style={{ position: 'relative', background: f.image_url ? 'rgba(248,244,211,.92)' : 'transparent', padding: '8px 14px', borderRadius: 99 }}>
              {uploading ? <Spinner /> : f.image_url ? 'Trocar foto' : 'Toque para escolher uma foto'}
            </span>
            <input type="file" accept="image/*" aria-label="Foto do presente" onChange={(e) => onFile(e.target.files[0])} disabled={uploading} />
          </label>
          {f.image_url && <button type="button" className="btn soft sm" onClick={() => setF((s) => ({ ...s, image_url: '' }))}>Remover foto</button>}
        </div>
        <div className="form-grid">
          <label className="field"><span>Nome *</span><input className="input" value={f.name} onChange={set('name')} maxLength={140} aria-invalid={Boolean(errors.name)} />{errors.name && <small className="err-text">{errors.name}</small>}</label>
          <label className="field"><span>Preço aproximado (R$) *</span><input className="input" inputMode="decimal" value={f.price} onChange={set('price')} placeholder="Ex.: 89,90" aria-invalid={Boolean(errors.price)} />{errors.price && <small className="err-text">{errors.price}</small>}</label>
          <label className="field"><span>Categoria</span>
            <select className="input" value={f.category_id || ''} onChange={(e) => { setCatTouched(true); set('category_id')(e) }}>
              <option value="">Sem categoria</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <small>Escolhida automaticamente pelo preço, mas você pode trocar.</small>
          </label>
          <label className="field"><span>Link de compra</span><input className="input" type="url" inputMode="url" value={f.purchase_url} onChange={set('purchase_url')} placeholder="https://…" aria-invalid={Boolean(errors.purchase_url)} />{errors.purchase_url && <small className="err-text">{errors.purchase_url}</small>}</label>
        </div>
      </div>
      <div className="form-grid" style={{ marginTop: 16 }}>
        <label className="field"><span>Tamanho, cor ou modelo</span><input className="input" value={f.variant} onChange={set('variant')} maxLength={200} placeholder="Ex.: tamanho M, cor verde" /></label>
        <label className="field"><span>Descrição</span><textarea className="textarea" value={f.description} onChange={set('description')} maxLength={2000} /></label>
        <label className="field"><span>Observações</span><textarea className="textarea" value={f.notes} onChange={set('notes')} maxLength={1000} placeholder="Ex.: qualquer marca serve" /></label>
        <label className="check"><input type="checkbox" checked={f.accepts_used} onChange={set('accepts_used')} /><span><b>Aceito de segunda mão</b><br /><span className="small muted">Mostra o aviso “Pode ser de segunda mão!” para quem visita.</span></span></label>
        <label className="check"><input type="checkbox" checked={!f.active} onChange={(e) => setF((s) => ({ ...s, active: !e.target.checked }))} /><span><b>Ocultar da lista</b><br /><span className="small muted">Fica guardado aqui, mas ninguém vê.</span></span></label>
        <p className="small muted" style={{ margin: 0 }}>Situação atual: <b>{f.status === 'published' ? 'Publicado' : 'Rascunho'}</b></p>
      </div>
      <div className="sticky-save">
        <button className="btn ghost" onClick={() => save('draft')} disabled={saving || uploading}>Salvar rascunho</button>
        <button className="btn orange" onClick={() => save('published')} disabled={saving || uploading}>{saving && <Spinner />}{f.status === 'published' ? 'Salvar alterações' : 'Salvar e publicar'}</button>
      </div>
    </div>
  )
}
