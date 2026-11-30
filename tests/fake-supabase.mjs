// Servidor local que imita as partes do Supabase usadas pelo app, para testes E2E offline:
//  /rest/v1/*    -> PostgREST real (porta 3001) sobre Postgres real com o schema.sql
//  /auth/v1/*    -> login falso de uma única administradora de teste
//  /storage/v1/* -> grava arquivos em disco
// Só para desenvolvimento. Em produção o app fala com o Supabase de verdade.
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const SECRET = 'super-secret-jwt-token-with-at-least-32-characters-long'
const PGRST = 'http://127.0.0.1:3001'
const PORT = Number(process.env.PORT || 54321)
const STORE = process.env.STORE || '/tmp/fake-storage'
const ADMIN = { id: '11111111-1111-1111-1111-111111111111', email: 'amanda@test.local', password: 'senha-de-teste-123' }
fs.mkdirSync(STORE, { recursive: true })

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
export function sign(payload) {
  const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64(payload)
  return `${h}.${p}.${crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`
}
export const ANON_KEY = sign({ role: 'anon', iss: 'fake', exp: 4102444800 })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
const json = (res, code, body) => { res.writeHead(code, { ...cors, 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
const readBody = (req) => new Promise((r) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => r(Buffer.concat(c))) })
const user = () => ({ id: ADMIN.id, aud: 'authenticated', role: 'authenticated', email: ADMIN.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() })

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end() }
  const url = new URL(req.url, 'http://x')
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
    if (url.searchParams.get('grant_type') === 'password' && (b.email !== ADMIN.email || b.password !== ADMIN.password))
      return json(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials', code: 'invalid_credentials' })
    const now = Math.floor(Date.now() / 1000)
    const access = sign({ sub: ADMIN.id, role: 'authenticated', aud: 'authenticated', email: ADMIN.email, exp: now + 3600, iat: now })
    return json(res, 200, { access_token: access, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r-' + now, user: user() })
  }
  if (url.pathname === '/auth/v1/user') return json(res, 200, user())
  if (url.pathname === '/auth/v1/logout') { res.writeHead(204, cors); return res.end() }
  if (url.pathname === '/auth/v1/recover') return json(res, 200, {})

  const pub = url.pathname.match(/^\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/)
  if (pub) {
    const f = path.join(STORE, pub[1], path.normalize(pub[2]).replace(/^(\.\.[/\\])+/, ''))
    if (!fs.existsSync(f)) return json(res, 404, { error: 'not found' })
    res.writeHead(200, { ...cors, 'content-type': fs.readFileSync(f + '.type', 'utf8') }); return res.end(fs.readFileSync(f))
  }
  const up = url.pathname.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/)
  if (up && req.method === 'POST') {
    const auth = req.headers.authorization || ''
    const payload = JSON.parse(Buffer.from(auth.split('.')[1] || 'e30', 'base64url').toString())
    if (payload.role !== 'authenticated') return json(res, 403, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' })
    const dir = path.join(STORE, up[1]); fs.mkdirSync(dir, { recursive: true })
    const f = path.join(dir, path.basename(up[2]))
    let data = body, type = req.headers['content-type'] || 'application/octet-stream'
    const m = type.match(/boundary=(.+)$/)
    if (m) { // multipart: extrai a parte que tem arquivo (Content-Type)
      const sep = Buffer.from('--' + m[1]); let pos = body.indexOf(sep)
      while (pos >= 0) {
        const start = pos + sep.length; const headEnd = body.indexOf('\r\n\r\n', start); if (headEnd < 0) break
        const next = body.indexOf(sep, headEnd); const head = body.slice(start, headEnd).toString()
        const ct = head.match(/Content-Type: ([^\r\n]+)/i)
        if (ct) { data = body.slice(headEnd + 4, next - 2); type = ct[1]; break }
        pos = next
      }
    }
    fs.writeFileSync(f, data); fs.writeFileSync(f + '.type', type)
    return json(res, 200, { Key: `${up[1]}/${up[2]}`, Id: crypto.randomUUID() })
  }
  if (url.pathname.match(/^\/storage\/v1\/object\/[^/]+$/) && req.method === 'DELETE') return json(res, 200, [])
  json(res, 404, { error: 'not found', path: url.pathname })
}).listen(PORT, () => console.log(`fake supabase on :${PORT}\nANON_KEY=${ANON_KEY}`))
