import { linkProps } from '../lib/router.js'
import { rangeLabel } from '../lib/format.js'
import { IArrow, IRecycle } from '../components/Icons.jsx'

export default function Home({ data, loading }) {
  const settings = data?.settings
  const cats = data?.categories || []
  const gifts = data?.gifts || []
  const title = settings?.title || 'Wish List da Amanda'
  const [first, ...rest] = title.split(' ')
  const last = rest.pop()
  const welcome = settings?.welcome_text || 'Se você está pensando em me presentear e não sabe o que escolher, reuni aqui algumas coisas que adoraria ganhar. Escolha o que fizer sentido para você. Com carinho, Amanda. ♡'

  return (
    <div className="wrap">
      <section className="hero">
        <span className="eyebrow">lista de presentes</span>
        <h1 className="display hero-title" style={{ marginTop: 18 }}>
          {rest.length ? <>{first} {rest.join(' ')} <em>{last}</em></> : title}
        </h1>
        <p className="lead">{welcome}</p>
      </section>

      <nav className="ranges" aria-label="Faixas de preço">
        {loading && !cats.length
          ? [0, 1, 2].map((i) => <div key={i} className="skel" style={{ minHeight: 188, borderRadius: 32 }} />)
          : cats.map((c, i) => {
              const n = gifts.filter((g) => g.category_id === c.id && !g.reserved).length
              return (
                <a key={c.id} className={`range-card c${i % 3}`} {...linkProps(`/presentes?categoria=${c.id}`)}>
                  <span className="num" aria-hidden="true">{String(n).padStart(2, '0')}</span>
                  <div>
                    <p className="price">{rangeLabel(c)}</p>
                    <h2 className="name">{c.name}</h2>
                  </div>
                  <div className="row">
                    <span className="count">{n === 0 ? 'nenhum disponível ainda' : n === 1 ? '1 presente disponível' : `${n} presentes disponíveis`}</span>
                    <span className="arrow-dot"><IArrow /></span>
                  </div>
                </a>
              )
            })}
      </nav>

      {gifts.some((g) => g.accepts_used) && (
        <div className="note-band"><IRecycle /><span>Alguns itens podem ser <b>de segunda mão</b>. Procure o selo “aceita usado”.</span></div>
      )}
    </div>
  )
}
