import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { friendlyError } from '../lib/api.js'
import { publicUrl, linkProps } from '../lib/router.js'
import { Dialog, Spinner, copyText, useToast } from '../components/ui.jsx'
import { IEye, ILink, ILogout, IWhats } from '../components/Icons.jsx'
import GiftsAdmin from './GiftsAdmin.jsx'
import CategoriesAdmin from './CategoriesAdmin.jsx'
import SettingsAdmin from './SettingsAdmin.jsx'

export default function Admin() {
  const [session, setSession] = useState(undefined)
  const [recovery, setRecovery] = useState(false)
  const [isAdmin, setIsAdmin] = useState(null)

  useEffect(() => {
    document.title = 'Painel · Wish List'
    let meta = document.querySelector('meta[name=robots]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'robots'; document.head.appendChild(meta) }
    meta.content = 'noindex'
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setIsAdmin(null); return }
    supabase.rpc('is_admin').then(({ data, error }) => setIsAdmin(error ? false : Boolean(data)))
  }, [session?.user?.id])

  if (session === undefined) return <Center><Spinner /></Center>
  if (recovery && session) return <NewPassword onDone={() => setRecovery(false)} />
  if (!session) return <Login />
  if (isAdmin === null) return <Center><Spinner /></Center>
  if (!isAdmin) return (
    <Center>
      <div className="panel auth-card">
        <h1 className="h3">Sem acesso</h1>
        <p>Esta conta não tem permissão para editar a lista.</p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>
    </Center>
  )
  return <Dashboard email={session.user.email} />
}

const Center = ({ children }) => <div className="wrap admin" style={{ display: 'grid', placeItems: 'center' }}>{children}</div>

function Login() {
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [forgot, setForgot] = useState(false)

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: publicUrl() + 'admin' })
        if (error) throw error
        toast('Se o e-mail estiver certo, você vai receber um link para criar uma nova senha.')
        setForgot(false)
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
        if (error) throw error
      }
    } catch (e2) { setErr(friendlyError(e2)) } finally { setBusy(false) }
  }

  return (
    <div className="wrap admin">
      <form className="panel auth-card" onSubmit={submit}>
        <span className="eyebrow">área da Amanda</span>
        <h1 className="h2" style={{ margin: '14px 0 20px' }}>{forgot ? 'Recuperar acesso' : 'Entrar no painel'}</h1>
        <div className="form-grid">
          <label className="field"><span>E-mail</span><input className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {!forgot && <label className="field"><span>Senha</span><input className="input" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} /></label>}
          {err && <p className="err-text" role="alert" style={{ margin: 0 }}>{err}</p>}
          <button className="btn block" disabled={busy}>{busy && <Spinner />}{forgot ? 'Enviar link de recuperação' : 'Entrar'}</button>
          <button type="button" className="btn soft block" onClick={() => { setForgot(!forgot); setErr('') }}>{forgot ? 'Voltar ao login' : 'Esqueci minha senha'}</button>
        </div>
        <p className="small muted" style={{ marginTop: 18 }}><a {...linkProps('/')}>← Ver a lista pública</a></p>
      </form>
    </div>
  )
}

function NewPassword({ onDone }) {
  const toast = useToast()
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (pass.length < 8) { setErr('Use pelo menos 8 caracteres.'); return }
    setBusy(true); setErr('')
    const { error } = await supabase.auth.updateUser({ password: pass })
    setBusy(false)
    if (error) { setErr(friendlyError(error)); return }
    toast('Senha nova salva ✓'); onDone()
  }
  return (
    <div className="wrap admin">
      <form className="panel auth-card" onSubmit={submit}>
        <h1 className="h2" style={{ marginBottom: 20 }}>Nova senha</h1>
        <label className="field"><span>Senha nova</span><input className="input" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>
        {err && <p className="err-text">{err}</p>}
        <button className="btn block" style={{ marginTop: 14 }} disabled={busy}>{busy && <Spinner />}Salvar senha</button>
      </form>
    </div>
  )
}

function Dashboard({ email }) {
  const toast = useToast()
  const [tab, setTab] = useState('gifts')
  const [categories, setCategories] = useState([])
  const [previewWarn, setPreviewWarn] = useState(false)
  const url = publicUrl()

  const loadCats = useCallback(async () => {
    const { data, error } = await supabase.from('categories').select('*').order('sort_order')
    if (error) toast(friendlyError(error), 'err'); else setCategories(data)
  }, [toast])
  useEffect(() => { loadCats() }, [loadCats])

  const wa = `https://wa.me/?text=${encodeURIComponent(`Oi! Fiz uma lista com algumas coisas que eu adoraria ganhar ♡ ${url}`)}`

  return (
    <div className="admin">
      <header className="admin-top">
        <div className="wrap">
          <div>
            <div className="logo">Painel da Wish List</div>
            <div className="small muted" style={{ lineHeight: 1.2 }}>{email}</div>
          </div>
          <button className="btn soft sm" onClick={() => supabase.auth.signOut()}><ILogout />Sair</button>
        </div>
      </header>
      <div className="wrap">
        <div className="share-bar">
          <button className="btn ghost sm" onClick={() => setPreviewWarn(true)}><IEye />Visualizar lista pública</button>
          <button className="btn ghost sm" onClick={async () => toast((await copyText(url)) ? 'Link copiado ✓' : 'Não consegui copiar', 'ok')}><ILink />Copiar link da minha Wish List</button>
          <a className="btn lime sm" href={wa} target="_blank" rel="noopener noreferrer"><IWhats />Compartilhar pelo WhatsApp</a>
        </div>
        <div className="tabs chips" role="tablist">
          {[['gifts', 'Presentes'], ['cats', 'Faixas de preço'], ['settings', 'Boas-vindas']].map(([k, l]) => (
            <button key={k} role="tab" className="chip" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <div style={{ marginTop: 16 }}>
          {tab === 'gifts' && <GiftsAdmin categories={categories} />}
          {tab === 'cats' && <CategoriesAdmin categories={categories} reload={loadCats} />}
          {tab === 'settings' && <SettingsAdmin />}
        </div>
      </div>
      {previewWarn && (
        <Dialog title="Spoiler à vista!" onClose={() => setPreviewWarn(false)}>
          {(close) => (<>
            <p>A lista pública mostra quais presentes <b>já foram escolhidos</b>. Se quiser manter a surpresa, talvez seja melhor não olhar.</p>
            <div className="row">
              <button className="btn ghost" onClick={close}>Melhor não</button>
              <a className="btn" href={url} target="_blank" rel="noopener" onClick={close}>Abrir mesmo assim</a>
            </div>
          </>)}
        </Dialog>
      )}
    </div>
  )
}
