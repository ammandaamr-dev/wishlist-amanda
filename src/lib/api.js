import { supabase } from './supabase.js'

const CACHE = 'wl-catalog-cache-v1'

export async function fetchPublic() {
  const [cat, cats, set] = await Promise.all([
    supabase.rpc('get_catalog'),
    supabase.from('categories').select('*').order('sort_order'),
    supabase.from('settings').select('*').eq('id', 1).maybeSingle(),
  ])
  const err = cat.error || cats.error || set.error
  if (err) throw err
  const data = { gifts: cat.data, categories: cats.data, settings: set.data, at: Date.now() }
  try { localStorage.setItem(CACHE, JSON.stringify(data)) } catch {}
  return data
}
export function cachedPublic() {
  try { return JSON.parse(localStorage.getItem(CACHE) || 'null') } catch { return null }
}

export async function reserve(giftId, token) {
  const { data, error } = await supabase.rpc('reserve_gift', { p_gift_id: giftId, p_token: token })
  if (error) throw error
  return data
}
export async function release(token) {
  const { data, error } = await supabase.rpc('release_reservation', { p_token: token })
  if (error) throw error
  return data
}
export async function checkTokens(tokens) {
  if (!tokens.length) return []
  const { data, error } = await supabase.rpc('check_tokens', { p_tokens: tokens })
  if (error) throw error
  return data
}

export function friendlyError(e) {
  const m = String(e?.message || e || '')
  if (!navigator.onLine || /fetch|network/i.test(m)) return 'Parece que você está sem internet. Tente de novo em instantes.'
  if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/rate|too many/i.test(m)) return 'Muitas tentativas seguidas. Espere um minutinho.'
  if (/row-level security|forbidden|42501|permission/i.test(m)) return 'Você não tem permissão para fazer isso.'
  if (/check constraint.*url/i.test(m)) return 'Confira os links: eles precisam começar com http:// ou https://.'
  return 'Algo deu errado. Tente de novo.'
}
