// Reservas deste dispositivo: guardamos SÓ o token secreto (nunca nome/e-mail).
const KEY = 'wl-reservations-v1'

export function loadChoices() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
export function saveChoices(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch {}
  window.dispatchEvent(new Event('wl-choices'))
}
export function addChoice(c) { saveChoices([...loadChoices().filter((x) => x.token !== c.token), c]) }
export function removeChoice(token) { saveChoices(loadChoices().filter((x) => x.token !== token)) }

const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // sem 0/O/1/I/L para ditar sem confusão
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  let s = ''
  for (const b of bytes) s += ALPHA[b % ALPHA.length]
  return s.match(/.{1,4}/g).join('-') // ex.: K7QM-2XRA-... (código de recuperação)
}
export function normalizeCode(s) {
  const raw = (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return raw.match(/.{1,4}/g)?.join('-') || ''
}
