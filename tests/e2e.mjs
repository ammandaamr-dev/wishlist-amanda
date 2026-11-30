// Testes E2E (Playwright) dos fluxos principais.
// Uso: APP_URL=http://localhost:4173/ API_URL=... ANON_KEY=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/e2e.mjs
import { chromium, devices } from 'playwright'
import fs from 'node:fs'

const APP = process.env.APP_URL || 'http://localhost:4173/'
const API = process.env.API_URL
const KEY = process.env.ANON_KEY
const EMAIL = process.env.ADMIN_EMAIL
const PASS = process.env.ADMIN_PASSWORD
const SHOTS = process.env.SHOTS || '/tmp/shots'
const TAG = `E2E ${Date.now().toString(36)}`
fs.mkdirSync(SHOTS, { recursive: true })

let failures = 0
const ok = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) failures++ }

const browser = await chromium.launch()
const phone = devices['iPhone 13']
const ctx = (opts = {}) => browser.newContext({ ...phone, locale: 'pt-BR', permissions: ['clipboard-read', 'clipboard-write'], ...opts })
const shot = async (p, name) => { await p.waitForTimeout(700); return p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }) }

// ---------- 0) estado vazio público ----------
const v0 = await ctx(); const p0 = await v0.newPage()
await p0.goto(APP); await p0.getByText('Grandes desejos').waitFor()
ok(await p0.getByText('Mimos & achadinhos').isVisible(), 'Home mostra as 3 faixas sem login')
ok(await p0.getByText('Um pouco mais').isVisible() && await p0.getByText('Grandes desejos').isVisible(), 'Faixas 2 e 3 visíveis')
await shot(p0, '01-home')

// ---------- 1) admin cadastra presentes ----------
const a = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'pt-BR', permissions: ['clipboard-read', 'clipboard-write'] })
const ap = await a.newPage()
await ap.goto(APP + 'admin')
await ap.getByLabel('E-mail').fill(EMAIL)
await ap.getByLabel('Senha').fill('senha-errada-xyz')
await ap.getByRole('button', { name: 'Entrar', exact: true }).click()
ok(await ap.getByText('E-mail ou senha incorretos.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'Login errado mostra mensagem de erro')
await ap.getByLabel('Senha').fill(PASS)
await ap.getByRole('button', { name: 'Entrar', exact: true }).click()
await ap.getByRole('button', { name: /Novo presente/ }).first().waitFor({ timeout: 15000 })
ok(true, 'Admin entra no painel')
await shot(ap, '02-admin-empty')

// imagem de teste
const png = '/tmp/e2e-photo.png'
{ const p = await a.newPage(); await p.setViewportSize({ width: 600, height: 750 }); await p.setContent('<body style="margin:0;background:linear-gradient(135deg,#F7B4B8,#FF4B00)"><div style="font:900 120px sans-serif;color:#94134E;padding:60px">☕</div></body>'); await p.screenshot({ path: png }); await p.close() }

async function createGift({ name, price, link, used = false, draft = false, hidden = false, photo = false }) {
  await ap.getByRole('button', { name: /Novo presente/ }).first().click()
  await ap.getByLabel('Nome *').fill(name)
  await ap.getByLabel('Preço aproximado (R$) *').fill(price)
  if (link) await ap.getByLabel('Link de compra').fill(link)
  await ap.getByLabel('Tamanho, cor ou modelo').fill('cor verde-lima')
  await ap.getByLabel('Descrição').fill('Descrição de teste.')
  if (used) await ap.getByText('Aceito de segunda mão').click()
  if (hidden) await ap.getByText('Ocultar da lista').click()
  if (photo) {
    await ap.getByLabel('Foto do presente').setInputFiles(png)
    await ap.getByText('Foto enviada').waitFor({ timeout: 15000 })
  }
  await ap.getByRole('button', { name: draft ? 'Salvar rascunho' : 'Salvar e publicar' }).click()
  await ap.getByText(draft || hidden ? 'Salvo ✓' : 'Salvo e publicado ✓').waitFor({ timeout: 10000 })
}

// validação de link
await ap.getByRole('button', { name: /Novo presente/ }).first().click()
await ap.getByLabel('Nome *').fill('x'); await ap.getByLabel('Preço aproximado (R$) *').fill('10')
await ap.getByLabel('Link de compra').fill('javascript:alert(1)')
await ap.getByRole('button', { name: 'Salvar e publicar' }).click()
ok(await ap.getByText('O link precisa começar com http:// ou https://').isVisible(), 'Link inválido é recusado no formulário')
await ap.getByRole('button', { name: '← Voltar' }).click()

await createGift({ name: `${TAG} Caneca`, price: '59,90', link: 'https://example.com/caneca', used: true, photo: true })
await createGift({ name: `${TAG} Fone`, price: '250', link: 'https://example.com/fone' })
await createGift({ name: `${TAG} Rascunho`, price: '40', draft: true })
await createGift({ name: `${TAG} Oculto`, price: '45', hidden: true })
ok(true, 'Admin cadastrou presentes com foto e link (publicado, rascunho, oculto)')

// editar
await ap.getByText(`${TAG} Fone`).locator('xpath=ancestor::div[contains(@class,"a-item")]').getByRole('button', { name: 'Editar' }).click()
await ap.getByLabel('Preço aproximado (R$) *').fill('280')
await ap.getByRole('button', { name: 'Salvar alterações' }).click()
await ap.getByText('Salvo e publicado ✓').waitFor()
ok(true, 'Admin editou um presente')
await shot(ap, '03-admin-list')

// ---------- 2) visitante vê só publicados ----------
const va = await ctx(); const pa = await va.newPage()
await pa.goto(APP + 'presentes')
await pa.getByText(`${TAG} Caneca`).waitFor()
ok(await pa.getByText(`${TAG} Fone`).isVisible(), 'Visitante vê presente publicado (em outro aparelho, mesmo link)')
ok(await pa.getByText(`${TAG} Rascunho`).count() === 0 && await pa.getByText(`${TAG} Oculto`).count() === 0, 'Rascunhos e ocultos não aparecem')
ok(await pa.getByText('aceita usado').first().isVisible(), 'Selo de usado aparece no cartão')
const fone = await pa.getByText(`${TAG} Fone`).boundingBox(), caneca = await pa.getByText(`${TAG} Caneca`).boundingBox()
ok(caneca.y < fone.y || caneca.x < fone.x, 'Ordenado por preço crescente')
await shot(pa, '04-catalog')
await pa.goto(APP); await pa.getByText('Mimos & achadinhos').waitFor()
ok(await pa.locator('.range-card', { hasText: 'Mimos & achadinhos' }).getByText(/presentes? disponíve/).innerText().then((t) => /^[1-9]/.test(t)), 'Cartão da faixa mostra quantos presentes estão disponíveis')
await pa.locator('.range-card', { hasText: 'Mimos & achadinhos' }).click()
ok(await pa.getByText(`${TAG} Caneca`).waitFor().then(() => true) && await pa.getByText(`${TAG} Fone`).count() === 0, 'Cartão abre a categoria certa')

await pa.getByText(`${TAG} Caneca`).click()
await pa.getByRole('dialog').waitFor()
ok(await pa.getByText('Pode ser de segunda mão!').isVisible(), 'Detalhe mostra "Pode ser de segunda mão!"')
await pa.getByRole('button', { name: 'Copiar nome' }).click()
ok((await pa.evaluate(() => navigator.clipboard.readText())) === `${TAG} Caneca`, 'Copiar nome funciona')
await pa.getByRole('button', { name: 'Copiar link' }).click()
ok((await pa.evaluate(() => navigator.clipboard.readText())) === 'https://example.com/caneca', 'Copiar link funciona')
const storeHref = await pa.getByRole('link', { name: 'Ir à loja' }).getAttribute('href')
ok(storeHref === 'https://example.com/caneca', 'Ir à loja aponta para o link')
const [popup] = await Promise.all([pa.waitForEvent('popup'), pa.getByRole('link', { name: 'Ir à loja' }).click()])
ok(Boolean(popup), 'Ir à loja abre a loja em nova aba'); await popup.close()
await shot(pa, '05-detail')

// ---------- 3) reserva ----------
await pa.getByRole('button', { name: 'Quero dar este presente' }).click()
ok(await pa.getByText('não é uma compra').isVisible(), 'Confirmação avisa que reservar não é compra')
await pa.getByRole('button', { name: 'Confirmar' }).click()
await pa.getByText('Prontinho, é seu ♡').waitFor()
const code = (await pa.locator('.code-box').innerText()).trim()
ok(/^[A-Z0-9]{4}(-[A-Z0-9]{1,4})+$/.test(code), 'Mostra código de recuperação')
await shot(pa, '06-reserved')
await pa.keyboard.press('Escape'); await pa.waitForTimeout(400)
await pa.reload(); await pa.getByText(`${TAG} Caneca`).waitFor()
ok(await pa.locator('.gift.reserved', { hasText: `${TAG} Caneca` }).count() === 1, 'Reserva permanece após recarregar')

const vb = await ctx(); const pb = await vb.newPage()
await pb.goto(APP + 'presentes'); await pb.getByText(`${TAG} Caneca`).click()
ok(await pb.getByText('Já escolhido ♡').first().isVisible(), 'Outro aparelho vê "Já escolhido ♡"')
ok(await pb.getByRole('button', { name: 'Quero dar este presente' }).count() === 0, 'Botão de reserva desativado para outros')
await shot(pb, '07-other-visitor')

// ---------- 4) dois visitantes ao mesmo tempo ----------
const c1 = await ctx(), c2 = await ctx(); const q1 = await c1.newPage(), q2 = await c2.newPage()
await Promise.all([q1.goto(APP + 'presentes'), q2.goto(APP + 'presentes')])
for (const q of [q1, q2]) { await q.getByText(`${TAG} Fone`).click(); await q.getByRole('button', { name: 'Quero dar este presente' }).click() }
await Promise.all([q1.getByRole('button', { name: 'Confirmar' }).click(), q2.getByRole('button', { name: 'Confirmar' }).click()])
await q1.waitForTimeout(2500)
const won = [await q1.getByText('Prontinho, é seu ♡').count(), await q2.getByText('Prontinho, é seu ♡').count()]
const lost = [await q1.getByText('Alguém acabou de escolher').count(), await q2.getByText('Alguém acabou de escolher').count()]
ok(won[0] + won[1] === 1 && lost[0] + lost[1] === 1, `Simultâneo: só um consegue reservar (ganhou ${won}, perdeu ${lost})`)
await shot(won[0] ? q2 : q1, '08-race-loser')

// ---------- 5) API direta: visitante não edita nem cancela sem token ----------
if (API && KEY) {
  const h = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'content-type': 'application/json', Prefer: 'return=representation' }
  const ins = await fetch(`${API}/rest/v1/gifts`, { method: 'POST', headers: h, body: JSON.stringify({ name: 'hack', price: 1, status: 'published' }) })
  ok(ins.status === 401 || ins.status === 403, `API: visitante não cria presente (HTTP ${ins.status})`)
  const upd = await fetch(`${API}/rest/v1/gifts?name=like.${encodeURIComponent(TAG)}*`, { method: 'PATCH', headers: h, body: JSON.stringify({ price: 1 }) })
  const updBody = await upd.json().catch(() => [])
  ok(Array.isArray(updBody) && updBody.length === 0, 'API: visitante não altera presentes')
  const del = await fetch(`${API}/rest/v1/gifts?name=like.${encodeURIComponent(TAG)}*`, { method: 'DELETE', headers: h })
  const delBody = await del.json().catch(() => [])
  ok(Array.isArray(delBody) && delBody.length === 0, 'API: visitante não exclui presentes')
  const res = await fetch(`${API}/rest/v1/reservations?select=*`, { headers: h })
  ok(res.status >= 400 || (await res.json()).length === 0, `API: tabela de reservas/tokens não é pública (HTTP ${res.status})`)
  const rel = await fetch(`${API}/rest/v1/rpc/release_reservation`, { method: 'POST', headers: h, body: JSON.stringify({ p_token: 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF' }) })
  ok((await rel.json()) === null, 'API: cancelar com token errado não libera nada')
  const adm = await fetch(`${API}/rest/v1/rpc/admin_reserved_gift_ids`, { method: 'POST', headers: h, body: '{}' })
  ok(adm.status >= 400, `API: visitante não vê reservas do admin (HTTP ${adm.status})`)
}

// ---------- 6) recuperação e cancelamento ----------
const vc = await ctx(); const pc = await vc.newPage()
await pc.goto(APP + 'minhas-escolhas')
ok(await pc.getByText('Você ainda não escolheu nada').isVisible(), 'Minhas escolhas: estado vazio')
await pc.getByPlaceholder('ABCD-EFGH-…').fill(code.toLowerCase())
await pc.getByRole('button', { name: 'Recuperar' }).click()
await pc.getByText('Escolha recuperada neste aparelho').waitFor()
ok(await pc.getByText(`${TAG} Caneca`).isVisible(), 'Código de recuperação traz a escolha para outro aparelho')
await shot(pc, '09-my-choices')
await pc.getByRole('button', { name: 'Cancelar escolha' }).click()
await pc.getByRole('alertdialog').getByRole('button', { name: 'Cancelar escolha' }).click()
await pc.getByText('Escolha cancelada').waitFor()
await pb.reload(); await pb.getByText(`${TAG} Caneca`).click()
ok(await pb.getByRole('button', { name: 'Quero dar este presente' }).isVisible(), 'Após cancelar, presente volta a ficar disponível')

// ---------- 7) admin: reservas ocultas por padrão, confirmação ao excluir reservado ----------
await ap.reload(); await ap.getByText(`${TAG} Fone`).waitFor()
ok(await ap.locator('.a-item', { hasText: `${TAG} Fone` }).getByText('Já escolhido ♡').count() === 0, 'Painel esconde reservas por padrão')
await ap.locator('.a-item', { hasText: `${TAG} Fone` }).getByRole('button', { name: /Excluir/ }).click()
ok(await ap.getByText('Este já foi escolhido!').waitFor({ timeout: 8000 }).then(() => true, () => false), 'Excluir item reservado pede confirmação reforçada')
await ap.getByRole('button', { name: 'Cancelar' }).click()
ok(await ap.getByRole('link', { name: /WhatsApp/ }).getAttribute('href').then((h) => h.startsWith('https://wa.me/?text=')), 'Botão WhatsApp monta o link')
await ap.getByRole('button', { name: /Copiar link da minha Wish List/ }).click()
ok(await ap.getByText('Link copiado').waitFor({ timeout: 5000 }).then(() => true, () => false), 'Copiar link do painel')

// telas pequenas e desktop
const small = await browser.newContext({ viewport: { width: 320, height: 640 }, locale: 'pt-BR' }); const ps = await small.newPage()
await ps.goto(APP); await ps.getByText('Grandes desejos').waitFor()
ok(await ps.evaluate(() => document.documentElement.scrollWidth <= 320), 'Sem rolagem horizontal em 320px')
await shot(ps, '10-small')
const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'pt-BR' }); const pd = await desk.newPage()
await pd.goto(APP); await pd.getByText('Grandes desejos').waitFor(); await pd.waitForTimeout(500); await shot(pd, '11-desktop')
await pd.goto(APP + 'presentes'); await pd.getByText(`${TAG} Caneca`).waitFor(); await pd.waitForTimeout(600); await shot(pd, '12-desktop-catalog')
await pd.getByText(`${TAG} Caneca`).click(); await pd.waitForTimeout(500); await shot(pd, '13-desktop-detail')

// limpeza dos itens de teste
if (process.env.CLEANUP !== '0') {
  for (const n of ['Caneca', 'Fone', 'Rascunho', 'Oculto']) {
    await ap.locator('.a-item', { hasText: `${TAG} ${n}` }).getByRole('button', { name: /Excluir/ }).click()
    await ap.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click()
    await ap.getByText('Presente excluído').first().waitFor()
    await ap.waitForTimeout(300)
  }
  ok(await ap.getByText(TAG).count() === 0, 'Itens de teste removidos')
}
await ap.getByRole('button', { name: 'Sair' }).click()
ok(await ap.getByRole('button', { name: 'Entrar', exact: true }).waitFor().then(() => true), 'Encerrar sessão funciona')

await browser.close()
console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo ✓')
process.exit(failures ? 1 : 0)
