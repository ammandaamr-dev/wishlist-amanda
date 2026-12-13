import { useEffect, useState } from 'react'
import { supabase, configured } from './lib/supabase.js'
import { useStore, start, stop, getState, clearError } from './lib/store.js'
import { setupAccount, savePrefs } from './lib/actions.js'
import { startReminders, ensurePermission } from './lib/reminders.js'
import { todayIn } from './lib/dates.js'
import { occKey } from './lib/recur.js'
import { Icon, Logo } from './components/Icons.jsx'
import { Sheet, Field, Segmented, useToast } from './components/ui.jsx'
import TaskSheet from './components/TaskSheet.jsx'
import Today from './pages/Today.jsx'
import Calendar from './pages/Calendar.jsx'
import Categories from './pages/Categories.jsx'
import History from './pages/History.jsx'
import { exportBackup } from './lib/store.js'

const ROUTES = [
  { path: '', label: 'Meu dia', icon: 'sun' },
  { path: 'calendario', label: 'Calendário', icon: 'calendar' },
  { path: 'categorias', label: 'Categorias', icon: 'tag' },
  { path: 'historico', label: 'Histórico', icon: 'chart' },
]
const readHash = () => (location.hash.replace(/^#\/?/, '').split('?')[0]) || ''
function useHashRoute() {
  const [r, setR] = useState(readHash)
  useEffect(() => { const on = () => { setR(readHash()); window.scrollTo({ top: 0 }) }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on) }, [])
  return r
}

// ---------------- Login ----------------
function Login({ recovery, onDone }) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [mode, setMode] = useState(recovery ? 'newpass' : 'login')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault(); setMsg(null)
    if (mode !== 'newpass' && !/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg({ err: true, t: 'Digite um e-mail válido.' })
    if (mode !== 'forgot' && pass.length < 6) return setMsg({ err: true, t: 'A senha precisa ter pelo menos 6 caracteres.' })
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
        if (error) setMsg({ err: true, t: /invalid/i.test(error.message) ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Verifique sua conexão.' })
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname })
        setMsg(error ? { err: true, t: 'Não foi possível enviar agora. Tente de novo em alguns minutos.' } : { t: 'Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.' })
      } else {
        const { error } = await supabase.auth.updateUser({ password: pass })
        if (error) setMsg({ err: true, t: 'Não foi possível salvar a senha. Abra o link do e-mail de novo.' })
        else onDone?.()
      }
    } finally { setBusy(false) }
  }

  return (
    <main className="auth">
      <div className="auth-art" aria-hidden="true">
        <span className="blob b1" /><span className="blob b2" /><span className="blob b3" /><span className="blob b4" />
      </div>
      <div className="auth-card">
        <Logo size={30} />
        <h1 className="display auth-title">{mode === 'newpass' ? 'Nova senha' : mode === 'forgot' ? 'Recuperar acesso' : 'Seu dia, do seu jeito.'}</h1>
        <p className="muted">{mode === 'login' ? 'Entre com a mesma conta da sua Wish List. Suas tarefas sincronizam entre o celular e o computador.' : mode === 'forgot' ? 'Enviaremos um link para o seu e-mail.' : 'Escolha uma senha nova para entrar.'}</p>
        {!configured ? <p className="alert">O app ainda não foi conectado ao banco de dados.</p> : (
          <form onSubmit={submit} className="form" noValidate>
            {mode !== 'newpass' && (
              <Field label="E-mail" id="l-email"><input id="l-email" className="input" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            )}
            {mode !== 'forgot' && (
              <Field label={mode === 'newpass' ? 'Nova senha' : 'Senha'} id="l-pass"><input id="l-pass" className="input" type="password" autoComplete={mode === 'newpass' ? 'new-password' : 'current-password'} value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
            )}
            {msg && <p className={msg.err ? 'alert' : 'note'} role={msg.err ? 'alert' : 'status'}>{msg.t}</p>}
            <button className="btn dark block lg" disabled={busy}>{busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'forgot' ? 'Enviar link' : 'Salvar senha'}</button>
            {mode === 'login' && <button type="button" className="link-btn" onClick={() => { setMode('forgot'); setMsg(null) }}>Esqueci minha senha</button>}
            {mode === 'forgot' && <button type="button" className="link-btn" onClick={() => { setMode('login'); setMsg(null) }}>Voltar para entrar</button>}
          </form>
        )}
      </div>
    </main>
  )
}

// ---------------- Primeiro acesso ----------------
const EXAMPLES = [
  { key: 'agua', title: 'Beber água', repeat: 'daily', weekdays: [], category: 'Saúde e bem-estar', label: 'Beber água', desc: 'Todos os dias' },
  { key: 'academia', title: 'Academia', repeat: 'weekly', weekdays: [1, 2, 3, 4, 5], category: 'Saúde e bem-estar', label: 'Academia', desc: 'Segunda a sexta' },
  { key: 'clinica', title: 'Organização da clínica', repeat: 'weekly', weekdays: [], category: 'Clínica de Psicologia', label: 'Organização da clínica', desc: 'Nos dias que você escolher' },
]
function Setup({ today }) {
  const [sel, setSel] = useState({})
  const [clinicDays, setClinicDays] = useState([])
  const [err, setErr] = useState('')
  function go() {
    if (sel.clinica && !clinicDays.length) return setErr('Escolha pelo menos um dia para a organização da clínica.')
    const tz = 'America/Cuiaba'
    setupAccount({ timezone: tz, examples: EXAMPLES.filter((e) => sel[e.key]).map((e) => ({ ...e, weekdays: e.key === 'clinica' ? clinicDays : e.weekdays, start_date: todayIn(tz) })) })
  }
  return (
    <main className="auth setup">
      <div className="auth-card wide">
        <Logo size={26} />
        <h1 className="display auth-title">Bem-vinda!</h1>
        <p className="muted">Criamos quatro categorias para começar: <b>Saúde e bem-estar</b>, <b>Clínica de Psicologia</b>, <b>Vida pessoal</b> e <b>Trabalho e projetos</b>. Você pode mudar tudo depois.</p>
        <h2 className="h3" style={{ marginTop: 22 }}>Quer já ativar alguma rotina?</h2>
        <p className="muted small">Opcional. Nada é ativado sem você marcar.</p>
        <div className="setup-list">
          {EXAMPLES.map((e) => (
            <div key={e.key} className={`setup-item ${sel[e.key] ? 'on' : ''}`}>
              <label>
                <input type="checkbox" checked={!!sel[e.key]} onChange={(ev) => { setSel({ ...sel, [e.key]: ev.target.checked }); setErr('') }} />
                <span><b>{e.label}</b><br /><span className="muted small">{e.desc}</span></span>
              </label>
              {e.key === 'clinica' && sel.clinica && (
                <div className="weekday-pick" role="group" aria-label="Dias da organização da clínica">
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <button key={d} type="button" aria-pressed={clinicDays.includes(d)} className={clinicDays.includes(d) ? 'on' : ''}
                      onClick={() => { setClinicDays(clinicDays.includes(d) ? clinicDays.filter((x) => x !== d) : [...clinicDays, d]); setErr('') }}>
                      {['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        {err && <p className="alert" role="alert">{err}</p>}
        <button type="button" className="btn dark block lg" onClick={go}>Começar</button>
      </div>
    </main>
  )
}

// ---------------- Ajustes ----------------
const ZONES = ['America/Cuiaba', 'America/Sao_Paulo', 'America/Campo_Grande', 'America/Manaus', 'America/Porto_Velho', 'America/Rio_Branco', 'America/Belem', 'America/Fortaleza', 'America/Recife', 'America/Noronha', 'Europe/Lisbon']
function Settings({ open, onClose, email }) {
  const { prefs } = useStore()
  const toast = useToast()
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  function download() {
    const blob = new Blob([JSON.stringify(exportBackup(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `amanda-daily-backup-${todayIn(prefs?.timezone)}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Ajustes">
      <div className="form">
        <Field label="Fuso horário" id="s-tz" hint="Define qual é o “hoje” do app.">
          <select id="s-tz" className="input" value={prefs?.timezone || 'America/Cuiaba'} onChange={(e) => { savePrefs({ timezone: e.target.value }); toast('Fuso atualizado') }}>
            {ZONES.map((z) => <option key={z} value={z}>{z.replace('America/', '').replace('Europe/', '').replace('_', ' ')}</option>)}
          </select>
        </Field>
        <fieldset className="field">
          <legend className="field-label">A semana começa no</legend>
          <Segmented label="Início da semana" value={prefs?.week_start ?? 1} onChange={(v) => savePrefs({ week_start: v })} options={[{ value: 0, label: 'Domingo' }, { value: 1, label: 'Segunda' }]} />
        </fieldset>
        <div className="field">
          <p className="field-label">Lembretes</p>
          <p className="muted small" style={{ margin: '0 0 10px' }}>
            {perm === 'granted' ? 'Notificações liberadas. Os avisos aparecem enquanto o app estiver aberto ou em segundo plano. Com o app totalmente fechado, o navegador não avisa (isso exigiria um servidor de notificações).'
              : perm === 'denied' ? 'As notificações estão bloqueadas. Libere nas configurações do navegador para este site.'
              : perm === 'unsupported' ? 'Este navegador não oferece notificações. No iPhone, instale o app na tela inicial primeiro.'
              : 'Ative para receber avisos das tarefas com lembrete.'}
          </p>
          {perm === 'default' && <button type="button" className="btn soft sm" onClick={async () => { const r = await ensurePermission(); setPerm(r); savePrefs({ reminders: r === 'granted' }) }}><Icon name="bell" size={18} />Ativar notificações</button>}
        </div>
        <div className="field">
          <p className="field-label">Backup</p>
          <p className="muted small" style={{ margin: '0 0 10px' }}>Seus dados já ficam salvos na nuvem. Se quiser, baixe uma cópia.</p>
          <button type="button" className="btn soft sm" onClick={download}><Icon name="download" size={18} />Baixar backup (JSON)</button>
        </div>
        <div className="field">
          <p className="muted small" style={{ margin: '0 0 10px' }}>Conectada como {email}</p>
          <button type="button" className="btn soft sm" onClick={() => { supabase.auth.signOut(); onClose() }}><Icon name="logout" size={18} />Sair</button>
        </div>
      </div>
    </Sheet>
  )
}

function SyncBadge({ status }) {
  if (!status.online) return <span className="sync off" role="status"><Icon name="cloudoff" size={16} />Sem internet{status.pending ? ` · ${status.pending} para enviar` : ''}</span>
  if (status.pending) return <span className="sync" role="status"><span className="spin" aria-hidden="true" />Salvando…</span>
  return null
}

// ---------------- App ----------------
export default function App() {
  const [session, setSession] = useState(undefined)
  const [recovery, setRecovery] = useState(false)
  const store = useStore()
  const toast = useToast()
  const route = useHashRoute()
  const tz = store.prefs?.timezone || 'America/Cuiaba'
  const [today, setToday] = useState(() => todayIn(tz))
  const [selected, setSelected] = useState(today)
  const [sheet, setSheet] = useState(null)
  const [settings, setSettings] = useState(false)

  useEffect(() => {
    if (!supabase) { setSession(null); return }
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') setRecovery(true); setSession(s) })
    return () => sub.subscription.unsubscribe()
  }, [])
  useEffect(() => { if (session?.user) start(session.user.id); else if (session === null) stop() }, [session?.user?.id, session])
  useEffect(() => { startReminders(getState) }, [])
  // "hoje" acompanha o relógio e o fuso escolhido
  useEffect(() => {
    const upd = () => setToday((old) => { const n = todayIn(tz); if (n !== old) setSelected((s) => (s === old ? n : s)); return n })
    upd(); const t = setInterval(upd, 30000); return () => clearInterval(t)
  }, [tz])
  useEffect(() => { if (store.status.error) { toast(store.status.error); clearError() } }, [store.status.error])

  if (session === undefined) return <div className="boot"><Logo size={26} /></div>
  if (!session || recovery) return <Login recovery={recovery} onDone={() => { setRecovery(false); toast('Senha atualizada') }} />
  if (!store.loaded) return <div className="boot"><Logo size={26} /><p className="muted">{store.status.online ? 'Carregando suas tarefas…' : 'Sem internet. Conecte-se para o primeiro acesso.'}</p></div>
  if (!store.prefs?.setup_done) return <Setup today={today} />

  const openInst = (inst) => setSheet({ inst })
  const openTask = (t) => {
    const date = t.start_date > today ? t.start_date : today
    setSheet({ inst: { key: occKey(t.id, date), date, task: t, occ: null, title: t.title, time: t.time, notes: t.notes, category_id: t.category_id, done: false } })
  }
  const add = () => setSheet({ date: route === 'historico' || route === 'categorias' ? (selected < today ? today : selected) : selected })
  const page = { '': Today, calendario: Calendar, categorias: Categories, historico: History }[route] || Today
  const Page = page

  return (
    <div className="shell">
      <a href="#main" className="skip">Pular para o conteúdo</a>
      <aside className="side" aria-label="Navegação">
        <div className="side-top">
          <Logo size={22} />
          <button type="button" className="icon-btn" aria-label="Ajustes" onClick={() => setSettings(true)}><Icon name="settings" /></button>
        </div>
        <nav className="nav">
          {ROUTES.map((r) => (
            <a key={r.path} href={'#/' + r.path} className={`nav-item ${route === r.path ? 'on' : ''}`} aria-current={route === r.path ? 'page' : undefined}>
              <Icon name={r.icon} /><span>{r.label}</span>
            </a>
          ))}
        </nav>
        <button type="button" className="btn pink lg add-desk" onClick={add}><Icon name="plus" />Nova tarefa</button>
      </aside>
      <div className="mobile-top">
        <Logo size={20} />
        <div className="mobile-top-r">
          <SyncBadge status={store.status} />
          <button type="button" className="icon-btn" aria-label="Ajustes" onClick={() => setSettings(true)}><Icon name="settings" /></button>
        </div>
      </div>
      <main id="main" className="main" tabIndex={-1}>
        <div className="desk-sync"><SyncBadge status={store.status} /></div>
        <Page key={route} selected={selected} setSelected={setSelected} today={today} onOpen={openInst} onAdd={add} onOpenTask={openTask} />
      </main>
      <button type="button" className="fab" onClick={add} aria-label="Nova tarefa"><Icon name="plus" size={28} stroke={2.2} /></button>
      <nav className="tabbar" aria-label="Navegação principal">
        {ROUTES.map((r) => (
          <a key={r.path} href={'#/' + r.path} className={`tab ${route === r.path ? 'on' : ''}`} aria-current={route === r.path ? 'page' : undefined}>
            <Icon name={r.icon} /><span>{r.label}</span>
          </a>
        ))}
      </nav>
      <TaskSheet target={sheet} onClose={() => setSheet(null)} />
      <Settings open={settings} onClose={() => setSettings(false)} email={session.user.email} />
    </div>
  )
}
