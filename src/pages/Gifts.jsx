import { useMemo, useState } from 'react'
import GiftCard from '../components/GiftCard.jsx'
import { go } from '../lib/router.js'
import { rangeLabel } from '../lib/format.js'
import { GiftArt } from '../components/Icons.jsx'

export default function Gifts({ data, loading, search, mineIds, onOpen }) {
  const params = new URLSearchParams(search)
  const catId = params.get('categoria') || 'all'
  const [onlyAvail, setOnlyAvail] = useState(params.get('disponiveis') === '1')
  const [sort, setSort] = useState('asc')
  const cats = data?.categories || []
  const all = data?.gifts || []

  const list = useMemo(() => {
    let l = all.filter((g) => catId === 'all' || g.category_id === catId)
    if (onlyAvail) l = l.filter((g) => !g.reserved)
    l = [...l].sort((a, b) => (sort === 'asc' ? a.price - b.price : b.price - a.price) || a.name.localeCompare(b.name))
    return l
  }, [all, catId, onlyAvail, sort])

  const setCat = (id) => go(id === 'all' ? '/presentes' : `/presentes?categoria=${id}`, { replace: true })
  const current = cats.find((c) => c.id === catId)

  return (
    <div className="wrap">
      <div className="catalog-head">
        <span className="eyebrow">{current ? rangeLabel(current) : 'todos os presentes'}</span>
        <h1 className="h2">{current ? current.name : 'Presentes'}</h1>
        <div className="chips" role="group" aria-label="Categoria">
          <button className="chip" aria-pressed={catId === 'all'} onClick={() => setCat('all')}>Todos<span className="c">{all.length}</span></button>
          {cats.map((c) => (
            <button key={c.id} className="chip" aria-pressed={catId === c.id} onClick={() => setCat(c.id)}>
              {c.name}<span className="c">{all.filter((g) => g.category_id === c.id).length}</span>
            </button>
          ))}
        </div>
        <div className="filters-row">
          <label className="toggle"><input type="checkbox" checked={onlyAvail} onChange={(e) => setOnlyAvail(e.target.checked)} />Só disponíveis</label>
          <label><span className="sr-only">Ordenar</span>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="asc">Menor preço</option>
              <option value="desc">Maior preço</option>
            </select>
          </label>
        </div>
      </div>

      {loading && !data ? (
        <div className="grid">{Array.from({ length: 6 }, (_, i) => <div key={i}><div className="skel" style={{ aspectRatio: '4/5' }} /><div className="skel" style={{ height: 18, marginTop: 10, width: '70%', borderRadius: 8 }} /></div>)}</div>
      ) : list.length === 0 ? (
        <div className="empty">
          <div className="art" style={{ borderRadius: 28, overflow: 'hidden' }}><GiftArt tone={2} /></div>
          <h2 className="h3">{all.length === 0 ? 'A lista ainda está sendo montada' : onlyAvail ? 'Tudo já foi escolhido por aqui' : 'Nada nesta faixa por enquanto'}</h2>
          <p>{all.length === 0 ? 'A Amanda está escolhendo os presentes. Volte daqui a pouquinho ♡' : onlyAvail ? 'Que tal dar uma olhada nas outras faixas?' : 'Experimente outra categoria.'}</p>
          {all.length > 0 && <button className="btn ghost" style={{ marginTop: 18 }} onClick={() => { setOnlyAvail(false); setCat('all') }}>Ver todos</button>}
        </div>
      ) : (
        <div className="grid">{list.map((g, i) => <GiftCard key={g.id} gift={g} index={i} mine={mineIds.has(g.id)} onOpen={onOpen} />)}</div>
      )}
    </div>
  )
}
