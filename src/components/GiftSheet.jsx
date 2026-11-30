import { useState } from 'react'
import { money } from '../lib/format.js'
import { reserve, friendlyError } from '../lib/api.js'
import { addChoice, newToken } from '../lib/tokens.js'
import { linkProps } from '../lib/router.js'
import { Dialog, Sheet, Spinner, copyText, useToast } from './ui.jsx'
import { GiftArt, IBag, ICopy, IHeart, ILink, IRecycle } from './Icons.jsx'

export default function GiftSheet({ gift, category, mine, settings, onClose, onReserved, refresh }) {
  const toast = useToast()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null) // token recém-criado

  const copy = async (t, label) => toast((await copyText(t)) ? `${label} copiado ✓` : 'Não consegui copiar. Segure para copiar manualmente.', 'ok')

  async function doReserve() {
    if (!navigator.onLine) { toast('Você está sem internet. Conecte-se para escolher o presente.', 'err'); return }
    setBusy(true)
    const token = newToken()
    try {
      const res = await reserve(gift.id, token)
      if (res === 'ok') {
        addChoice({ token, giftId: gift.id, name: gift.name, image: gift.image_url, price: gift.price, at: Date.now() })
        onReserved(gift.id, true)
        setConfirm(false)
        setDone(token)
      } else if (res === 'already_reserved') {
        setConfirm(false); onReserved(gift.id, true)
        toast('Ops! Alguém acabou de escolher este presente.', 'err')
      } else if (res === 'not_found') {
        setConfirm(false); toast('Este presente não está mais na lista.', 'err'); refresh()
      } else if (res === 'rate_limited') {
        toast('Muitas escolhas agora. Tente de novo em um minuto.', 'err')
      } else toast('Algo deu errado. Tente de novo.', 'err')
    } catch (e) { toast(friendlyError(e), 'err') } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={onClose} label={gift.name}>
      <div className="detail">
        <div className="ph">{gift.image_url ? <img src={gift.image_url} alt={gift.name} /> : <GiftArt tone={1} />}</div>
        <div>
          {category && <span className="eyebrow">{category.name}</span>}
          <h2>{gift.name}</h2>
          <div className="price">{money(gift.price)}<span className="approx">aprox.</span></div>
          <div className="meta" style={{ marginTop: 14 }}>
            {gift.variant && <span className="pill blue">{gift.variant}</span>}
            {gift.reserved && <span className="pill pink">Já escolhido ♡</span>}
          </div>
          {gift.description && <p className="desc">{gift.description}</p>}
          {gift.notes && <p className="desc small muted">{gift.notes}</p>}
          {gift.accepts_used && (
            <div className="used-box">
              <strong><IRecycle /> Pode ser de segunda mão!</strong>
              {settings?.used_text || 'Se encontrar em bom estado no Facebook Marketplace ou com alguém que esteja vendendo, também vou adorar receber.'} Você pode pesquisar pelo nome copiado.
            </div>
          )}
          <div className="actions">
            <button className="btn soft sm" onClick={() => copy(gift.name, 'Nome')}><ICopy />Copiar nome</button>
            {gift.purchase_url && <button className="btn soft sm" onClick={() => copy(gift.purchase_url, 'Link')}><ILink />Copiar link</button>}
            {gift.purchase_url && <a className="btn lime sm" href={gift.purchase_url} target="_blank" rel="noopener noreferrer nofollow"><IBag />Ir à loja</a>}
          </div>

          <div className="reserve-zone">
            {done ? (
              <div className="stack">
                <div className="chosen"><IHeart /><div><b>Prontinho, é seu ♡</b><br />Ninguém mais vai escolher este presente.</div></div>
                <p className="small" style={{ margin: 0 }}>Guarde este <b>código de recuperação</b>. Ele é a única forma de cancelar a escolha em outro aparelho ou se você limpar o navegador.</p>
                <div className="code-box">{done}</div>
                <div className="actions" style={{ margin: 0 }}>
                  <button className="btn soft sm" onClick={() => copy(done, 'Código')}><ICopy />Copiar código</button>
                  <a className="btn ghost sm" {...linkProps('/minhas-escolhas')} onClick={(e) => { linkProps('/minhas-escolhas').onClick(e); onClose() }}>Minhas escolhas</a>
                </div>
              </div>
            ) : gift.reserved ? (
              <div className="chosen"><IHeart /><div><b>{mine ? 'Você escolheu este ♡' : 'Já escolhido ♡'}</b><br />{mine ? 'Para cancelar, vá em Minhas escolhas.' : 'Alguém já vai dar este presente. Que tal outro?'}</div></div>
            ) : (
              <>
                <button className="btn orange block" onClick={() => setConfirm(true)}><IHeart />Quero dar este presente</button>
                <p className="small muted" style={{ margin: '10px 4px 0' }}>Sem cadastro. Ninguém fica sabendo quem escolheu, nem a Amanda.</p>
              </>
            )}
          </div>
        </div>
      </div>

      {confirm && (
        <Dialog title="Confirmar escolha?" onClose={() => !busy && setConfirm(false)}>
          {(close) => (
            <>
              <p><b>{gift.name}</b> vai aparecer como <b>Já escolhido ♡</b> para todo mundo.</p>
              <p className="small">Isto <b>não é uma compra</b>: você só avisa que vai dar o presente. A compra você faz onde preferir.</p>
              <p className="small muted">Não pedimos nome, e-mail nem telefone. A escolha fica guardada só neste aparelho, com um código secreto para cancelar.</p>
              <div className="row">
                <button className="btn ghost" onClick={close} disabled={busy}>Voltar</button>
                <button className="btn orange" onClick={doReserve} disabled={busy}>{busy ? <Spinner /> : <IHeart />}Confirmar</button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </Sheet>
  )
}
