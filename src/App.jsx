import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useRoute, linkProps, href } from './lib/router.js'
import { configured } from './lib/supabase.js'
import { useCatalog } from './lib/useCatalog.js'
import { loadChoices } from './lib/tokens.js'
import Home from './pages/Home.jsx'
import Gifts from './pages/Gifts.jsx'
import MyChoices from './pages/MyChoices.jsx'
import GiftSheet from './components/GiftSheet.jsx'
import { IAlert, IGift, IHeart, IHome, IWifiOff } from './components/Icons.jsx'
import { Spinner } from './components/ui.jsx'

const Admin = lazy(() => import('./admin/Admin.jsx'))

function NotConfigured() {
  return <div className="wrap page"><div className="empty"><h1 className="h3">Quase lá</h1><p>O app ainda não foi ligado ao banco de dados.</p></div></div>
}

export default function App() {
  const { path, search } = useRoute()
  if (!configured) return <NotConfigured />
  if (path === '/admin' || path.startsWith('/admin/')) {
    return <Suspense fallback={<div className="wrap page" style={{ display: 'grid', placeItems: 'center' }}><Spinner /></div>}><Admin /></Suspense>
  }
  return <PublicApp path={path} search={search} />
}

function PublicApp({ path, search }) {
  const cat = useCatalog()
  const [choices, setChoices] = useState(loadChoices)
  const [open, setOpen] = useState(null)
  useEffect(() => {
    const on = () => setChoices(loadChoices())
    window.addEventListener('wl-choices', on); window.addEventListener('storage', on)
    return () => { window.removeEventListener('wl-choices', on); window.removeEventListener('storage', on) }
  }, [])
  const mineIds = useMemo(() => new Set(choices.map((c) => c.giftId)), [choices])
  const openGift = open && cat.data?.gifts.find((g) => g.id === open)

  const tab = path.startsWith('/presentes') ? 'gifts' : path.startsWith('/minhas-escolhas') ? 'mine' : 'home'
  useEffect(() => { document.title = tab === 'gifts' ? 'Presentes · Wish List' : tab === 'mine' ? 'Minhas escolhas · Wish List' : (cat.data?.settings?.title || 'Wish List da Amanda') }, [tab, cat.data])

  return (
    <div className="page">
      <div className="wrap">
        <header className="topbar">
          <a className="logo" {...linkProps('/')}><img src={href('/icons/icon-192.png')} alt="" width="34" height="34" />Wish List</a>
          {cat.loading && cat.data && <Spinner />}
        </header>
        {cat.error && (
          <div className={`banner ${cat.stale ? 'warn' : 'err'}`} role="status">
            {cat.stale ? <IWifiOff /> : <IAlert />}
            <span style={{ flex: 1 }}>{cat.stale ? 'Sem conexão. Mostrando a última versão salva. Para escolher um presente, conecte-se.' : 'Não consegui carregar a lista agora.'}</span>
            <button className="btn soft sm" onClick={cat.refresh}>Tentar de novo</button>
          </div>
        )}
      </div>

      {tab === 'home' && <Home data={cat.data} loading={cat.loading} />}
      {tab === 'gifts' && <Gifts data={cat.data} loading={cat.loading} search={search} mineIds={mineIds} onOpen={(g) => { setOpen(g.id); cat.refresh() }} />}
      {tab === 'mine' && <MyChoices data={cat.data} choices={choices} onChanged={(id, r) => { cat.markReserved(id, r); cat.refresh() }} />}

      {openGift && (
        <GiftSheet gift={openGift} mine={mineIds.has(openGift.id)} settings={cat.data.settings}
          category={cat.data.categories.find((c) => c.id === openGift.category_id)}
          onClose={() => setOpen(null)} onReserved={cat.markReserved} refresh={cat.refresh} />
      )}

      <nav className="nav" aria-label="Navegação principal">
        <a {...linkProps('/')} aria-current={tab === 'home' ? 'page' : undefined}><IHome />Início</a>
        <a {...linkProps('/presentes')} aria-current={tab === 'gifts' ? 'page' : undefined}><IGift />Presentes</a>
        <a {...linkProps('/minhas-escolhas')} aria-current={tab === 'mine' ? 'page' : undefined}><IHeart />Minhas escolhas{choices.length > 0 && <span className="badge">{choices.length}</span>}</a>
      </nav>
    </div>
  )
}
