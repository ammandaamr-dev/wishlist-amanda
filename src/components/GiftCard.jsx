import { money } from '../lib/format.js'
import { GiftArt } from './Icons.jsx'

export default function GiftCard({ gift, index, mine, onOpen }) {
  return (
    <button className={`gift ${gift.reserved ? 'reserved' : ''}`} style={{ '--i': Math.min(index, 12) }} onClick={() => onOpen(gift)}
      aria-label={`${gift.name}, ${money(gift.price)}${gift.reserved ? ', já escolhido' : ''}`}>
      <div className="ph">
        {gift.image_url ? <img src={gift.image_url} alt="" loading="lazy" decoding="async" /> : <GiftArt tone={index} />}
        {gift.accepts_used && !gift.reserved && <span className="used-dot">aceita usado</span>}
        {gift.reserved
          ? <span className="stamp">{mine ? 'Sua escolha ♡' : 'Já escolhido ♡'}</span>
          : <span className="tag">{money(gift.price)}</span>}
      </div>
      <span className="nm">{gift.name}</span>
    </button>
  )
}
