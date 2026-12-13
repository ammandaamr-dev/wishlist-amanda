import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { friendlyError } from '../lib/api.js'
import { Spinner, useToast } from '../components/ui.jsx'

export default function SettingsAdmin() {
  const toast = useToast()
  const [f, setF] = useState(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    supabase.from('settings').select('*').eq('id', 1).single().then(({ data, error }) => (error ? toast(friendlyError(error), 'err') : setF(data)))
  }, [toast])

  async function save() {
    if (!f.title.trim()) return toast('O título não pode ficar vazio.', 'err')
    setSaving(true)
    const { error } = await supabase.from('settings').update({ title: f.title.trim(), welcome_text: f.welcome_text.trim(), used_text: f.used_text.trim(), tips_title: (f.tips_title || '').trim(), tips_text: (f.tips_text || '').trim() }).eq('id', 1).select().single()
    setSaving(false)
    toast(error ? friendlyError(error) : 'Alterações salvas ✓', error ? 'err' : 'ok')
  }

  if (!f) return <div className="skel" style={{ height: 300, borderRadius: 32 }} />
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  return (
    <div className="panel">
      <h2 className="h3" style={{ fontSize: 28, marginBottom: 18 }}>Mensagem de boas-vindas</h2>
      <div className="form-grid">
        <label className="field"><span>Título</span><input className="input" value={f.title} onChange={set('title')} maxLength={80} /><small>A última palavra aparece em laranja.</small></label>
        <label className="field"><span>Texto de boas-vindas</span><textarea className="textarea" rows={5} value={f.welcome_text} onChange={set('welcome_text')} maxLength={800} /></label>
        <label className="field"><span>Texto para itens de segunda mão</span><textarea className="textarea" value={f.used_text} onChange={set('used_text')} maxLength={400} /></label>
      </div>
      <h2 className="h3" style={{ fontSize: 28, margin: '32px 0 18px' }}>Guia de presentes</h2>
      <div className="form-grid">
        <label className="field"><span>Título do guia</span><input className="input" value={f.tips_title || ''} onChange={set('tips_title')} maxLength={120} /></label>
        <label className="field"><span>Dicas</span><textarea className="textarea" rows={6} value={f.tips_text || ''} onChange={set('tips_text')} maxLength={1500} /><small>Uma dica por linha. O que vier antes dos dois-pontos fica em destaque (ex.: “Livros: gosto de romances”). Deixe vazio para esconder o guia.</small></label>
      </div>
      <div className="sticky-save"><button className="btn orange" onClick={save} disabled={saving}>{saving && <Spinner />}Salvar alterações</button></div>
    </div>
  )
}
