import { chromium, devices } from 'playwright'
import fs from 'node:fs'
const axe = fs.readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const b = await chromium.launch()
const p = await (await b.newContext({ ...devices['iPhone 13'], locale: 'pt-BR' })).newPage()
await p.goto('http://localhost:4173/')
await p.getByLabel('E-mail').fill('amanda@test.local'); await p.getByLabel('Senha').fill('senha-de-teste-123')
await p.getByRole('button', { name: 'Entrar', exact: true }).click()
await p.getByRole('heading', { name: 'Meu dia' }).waitFor()
let total = 0
for (const r of ['#/', '#/calendario', '#/categorias', '#/historico', 'sheet']) {
  if (r === 'sheet') { await p.getByRole('button', { name: 'Nova tarefa' }).click(); await p.waitForTimeout(500) } else { await p.goto('http://localhost:4173/' + r); await p.waitForTimeout(700) }
  await p.addScriptTag({ content: axe })
  const res = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((v) => `${v.id}: ${v.nodes.length} — ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`))
  console.log(r, res.length ? res : 'ok'); total += res.length
}
await b.close()
