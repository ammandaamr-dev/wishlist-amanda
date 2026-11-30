import { useEffect, useState } from 'react'
import { checkTokens, release, friendlyError } from '../lib/api.js'
import { addChoice, loadChoices, normalizeCode, removeChoice } from '../lib/tokens.js'
import { money } from '../lib/format.js'
import { linkProps } from '../lib/router.js'
import { Dialog, Spinner, copyText, useToast } from '../components/ui.jsx'
import { GiftArt, ICopy, IHeart } from '../components/Icons.jsx'

export default function MyChoices({ data, choices, onChanged }) {
  const toast = useToast()
  const [valid, setValid] = useState(null) // Map token->giftId confirmado no servidor
  const [cancel, setCancel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [codeErr, setCodeErr] = useState('')
  const [showCode, setShowCode] = useState(null)

  const gifts = data?.gifts || []
  const tokensKey = choices.map((c) => c.token).join(',')

  useEffect(() => {
    let alive = true
    checkTokens(choices.map((c) => c.token))
      .then((rows) => alive && setValid(new Map(rows.map((r) => [r.token, r.gift_id]))))
      .catch(() => alive && setValid(null))
    return () => { alive = false }
  }, [tokensKey])

  async function doCancel(close) {
    setBusy(true)
    try {
      const gid = await release(cancel.token)
      removeChoice(cancel.token)
      onChanged(gid || cancel.giftId, false)
      toast(gid ? 'Escolha cancelada. O presente voltou para a lista.' : 'Esta escolha já não estava ativa.')
      close()
    } catch (e) { toast(friendlyError(e), 'err') } finally { setBusy(false) }
  }

  async function recover(e) {
    e.preventDefault()
    const t = normalizeCode(code)
    if (t.length < 20) { setCodeErr('Esse código parece incompleto.'); return }
    setBusy(true); setCodeErr('')
    try {
      const rows = await checkTokens([t])
      if (!rows.length) { setCodeErr('Não encontrei uma escolha ativa com esse código.'); return }
      const g = gifts.find((x) => x.id === rows[0].gift_id)
      addChoice({ token: t, giftId: rows[0].gift_id, name: g?.name || 'Presente', image: g?.image_url, price: g?.price, at: Date.now() })
      setCode(''); toast('Escolha recuperada neste aparelho ✓')
    } catch (err) { setCodeErr(friendlyError(err)) } finally { setBusy(false) }
  }

  return (
    <div className="wrap">
      <div className="catalog-head">
        <span className="eyebrow">só neste aparelho</span>
        <h1 className="h2">Minhas escolhas</h1>
      </div>

      {choices.length === 0 ? (
        <div className="empty">
          <div className="art" style={{ borderRadius: 28, overflow: 'hidden' }}><GiftArt tone={0} /></div>
          <h2 className="h3">Você ainda não escolheu nada</h2>
          <p>Quando escolher um presente, ele aparece aqui para você lembrar ou cancelar.</p>
          <a className="btn orange" style={{ marginTop: 18 }} {...linkProps('/presentes')}>Ver presentes</a>
        </div>
      ) : (
        <div className="stack">
          {choices.map((c) => {
            const g = gifts.find((x) => x.id === c.giftId)
            const inactive = valid && !valid.has(c.token)
            return (
              <div key={c.token} className="choice">
                <div className="thumb">{(g?.image_url || c.image) ? <img src={g?.image_url || c.image} alt="" /> : <GiftArt tone={1} />}</div>
                <div>
                  <div className="h3" style={{ fontSize: 20 }}>{g?.name || c.name}</div>
                  <div className="small muted">{money(g?.price ?? c.price)} · {inactive ? 'esta escolha não está mais ativa' : 'escolhido por você ♡'}</div>
                </div>
                <div className="btns">
                  {inactive
                    ? <button className="btn soft sm" onClick={() => removeChoice(c.token)}>Remover daqui</button>
                    : <>
                        <button className="btn soft sm" onClick={() => setShowCode(c.token)}>Código</button>
                        <button className="btn ghost sm" onClick={() => setCancel(c)}>Cancelar escolha</button>
                      </>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <form className="panel" style={{ marginTop: 26 }} onSubmit={recover}>
        <h2 className="h3">Escolheu em outro aparelho?</h2>
        <p className="small" style={{ margin: '6px 0 14px', color: 'var(--wine-ink)' }}>Digite o código de recuperação que apareceu quando você escolheu o presente.</p>
        <label className="field"><span className="sr-only">Código de recuperação</span>
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD-EFGH-…" autoCapitalize="characters" autoComplete="off" spellCheck="false" aria-invalid={Boolean(codeErr)} />
        </label>
        {codeErr && <p className="err-text" style={{ margin: '8px 0 0' }}>{codeErr}</p>}
        <button className="btn" style={{ marginTop: 12 }} disabled={busy || !code.trim()}>{busy ? <Spinner /> : null}Recuperar</button>
      </form>

      <p className="small muted" style={{ marginTop: 20 }}>Suas escolhas ficam guardadas só neste navegador, por um código secreto. Não pedimos dados pessoais. Como em qualquer site, o provedor de hospedagem registra acessos técnicos.</p>

      {cancel && (
        <Dialog title="Cancelar escolha?" onClose={() => !busy && setCancel(null)}>
          {(close) => (<>
            <p><b>{cancel.name}</b> volta a ficar disponível para outras pessoas.</p>
            <div className="row">
              <button className="btn ghost" onClick={close} disabled={busy}>Manter</button>
              <button className="btn" onClick={() => doCancel(close)} disabled={busy}>{busy ? <Spinner /> : null}Cancelar escolha</button>
            </div>
          </>)}
        </Dialog>
      )}
      {showCode && (
        <Dialog title="Código de recuperação" onClose={() => setShowCode(null)}>
          {(close) => (<>
            <p className="small">Com ele você cancela a escolha em qualquer aparelho. Não compartilhe.</p>
            <div className="code-box">{showCode}</div>
            <div className="row">
              <button className="btn ghost" onClick={close}>Fechar</button>
              <button className="btn" onClick={async () => toast((await copyText(showCode)) ? 'Código copiado ✓' : 'Não consegui copiar', 'ok')}><ICopy />Copiar</button>
            </div>
          </>)}
        </Dialog>
      )}
    </div>
  )
}
