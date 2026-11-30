const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brlCents = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const money = (v) => {
  const n = Number(v || 0)
  return Number.isInteger(n) ? brl.format(n) : brlCents.format(n)
}
export const rangeLabel = (c) => {
  if (!c) return ''
  if (c.description) return c.description
  if (c.max_price == null) return `acima de ${money(c.min_price)}`
  if (!Number(c.min_price)) return `até ${money(c.max_price)}`
  return `${money(c.min_price)} a ${money(c.max_price)}`
}
export const isHttpUrl = (s) => {
  if (!s) return true
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:' } catch { return false }
}
export const categoryForPrice = (cats, price) => {
  const p = Number(String(price).replace(',', '.'))
  if (Number.isNaN(p)) return undefined
  return cats.find((c) => p >= Number(c.min_price) && (c.max_price == null || p <= Number(c.max_price)))
}
