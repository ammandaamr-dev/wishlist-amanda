// Imita as partes do Supabase usadas pelo app (REST + login por senha) para testes locais.
// /rest/v1/* -> PostgREST real (porta 3001) sobre Postgres com o schema.sql
import http from 'node:http'
import crypto from 'node:crypto'

const SECRET = 'super-secret-jwt-token-with-at-least-32-characters-long'
const PGRST = 'http://127.0.0.1:3001'
const PORT = Number(process.env.PORT || 54321)
const USERS = [
  { id: '11111111-1111-1111-1111-111111111111', email: 'amanda@test.local', password: 'senha-de-teste-123' },
  { id: '22222222-2222-2222-2222-222222222222', email: 'outra@test.local', password: 'senha-de-teste-456' },
]
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
export function sign(payload) {
  const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64(payload)
  return `${h}.${p}.${crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`
}
const ANON_KEY = sign({ role: 'anon', iss: 'fake', exp: 4102444800 })
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
const json = (res, code, body) => { res.writeHead(code, { ...cors, 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
const readBody = (req) => new Promise((r) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => r(Buffer.concat(c))) })
const userOf = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() })
const fromAuth = (req) => { try { const p = JSON.parse(Buffer.from((req.headers.authorization || '').split('.')[1], 'base64url')); return USERS.find((u) => u.id === p.sub) } catch { return null } }
let offline = false

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end() }
  const url = new URL(req.url, 'http://x')
  if (url.pathname === '/__offline') { offline = url.searchParams.get('v') === '1'; return json(res, 200, { offline }) }
  if (offline) { req.socket.destroy(); return }
  const body = await readBody(req)
  if (url.pathname.startsWith('/rest/v1/')) {
    const headers = { ...req.headers }; delete headers.host; delete headers['content-length']
    const r = await fetch(PGRST + url.pathname.slice(8) + url.search, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body })
    const out = Buffer.from(await r.arrayBuffer())
    const h = { ...cors }; r.headers.forEach((v, k) => { if (!['content-encoding', 'transfer-encoding', 'connection'].includes(k)) h[k] = v })
    res.writeHead(r.status, h); return res.end(out)
  }
  if (url.pathname === '/auth/v1/token') {
    const b = JSON.parse(body.toString() || '{}')
    let u = USERS.find((x) => x.email === b.email && x.password === b.password)
    if (url.searchParams.get('grant_type') === 'refresh_token') u = USERS.find((x) => b.refresh_token?.endsWith(x.id))
    if (!u) return json(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials', code: 'invalid_credentials' })
    const now = Math.floor(Date.now() / 1000)
    const access = sign({ sub: u.id, role: 'authenticated', aud: 'authenticated', email: u.email, exp: now + 3600, iat: now })
    return json(res, 200, { access_token: access, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r-' + now + '-' + u.id, user: userOf(u) })
  }
  if (url.pathname === '/auth/v1/user') { const u = fromAuth(req); return u ? json(res, 200, userOf(u)) : json(res, 401, {}) }
  if (url.pathname === '/auth/v1/logout') { res.writeHead(204, cors); return res.end() }
  if (url.pathname === '/auth/v1/recover') return json(res, 200, {})
  json(res, 404, { error: 'not found', path: url.pathname })
}).listen(PORT, () => console.log(`fake supabase on :${PORT}\nANON_KEY=${ANON_KEY}`))
