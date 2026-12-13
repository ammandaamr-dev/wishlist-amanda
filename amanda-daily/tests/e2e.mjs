// Testes de aceitação (Playwright) contra o Supabase falso local.
// Uso: APP_URL=http://localhost:4173/ node tests/e2e.mjs
import { chromium, devices } from 'playwright'
import { execSync } from 'node:child_process'
import fs from 'node:fs'

const APP = process.env.APP_URL || 'http://localhost:4173/'
const API = process.env.API_URL || 'http://localhost:54321'
const SHOTS = process.env.SHOTS || '/tmp/daily-shots'
fs.mkdirSync(SHOTS, { recursive: true })
const sql = (q) => execSync(`psql -h /tmp -p 5433 -U postgres -tA -c "${q.replace(/"/g, '\\"')}"`).toString().trim()
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba' }).format(new Date())
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const wd = (s) => new Date(s + 'T00:00:00Z').getUTCDay()

let failures = 0
const ok = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) failures++ }
const browser = await chromium.launch()
const errors = []
async function newPhone() {
  const c = await browser.newContext({ ...devices['iPhone 13'], locale: 'pt-BR', timezoneId: 'America/Cuiaba' })
  const p = await c.newPage()
  p.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.message, e.stack?.split('\n').slice(0,4).join(' / ')) })
  return { c, p }
}
const shot = async (p, n) => { await p.waitForTimeout(450); await p.screenshot({ path: `${SHOTS}/${n}.png` }) }
async function login(p, email, pass) {
  await p.goto(APP)
  await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill(pass)
  await p.getByRole('button', { name: 'Entrar', exact: true }).click()
}
const card = (p, title) => p.locator('li.task', { has: p.locator('.task-title', { hasText: new RegExp(`^${title}$`) }) })
async function selectDay(p, date) {
  // usa o calendário mensal para ir a qualquer data
  await p.goto(APP + '#/calendario')
  for (let i = 0; i < 30; i++) {
    if (await p.locator(`[data-date="${date}"]`).count()) break
    const cur = await p.locator('.cal-title').textContent()
    const [y, m] = date.split('-').map(Number)
    const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
    const [cm, cy] = cur.trim().split(' ')
    const ahead = y * 12 + m - 1 > Number(cy) * 12 + months.indexOf(cm)
    await p.getByRole('button', { name: ahead ? 'Próximo mês' : 'Mês anterior' }).click()
  }
  await p.locator(`[data-date="${date}"]`).click()
}
async function newTask(p, { title, cat, time, repeat, days, end }) {
  await p.getByRole('button', { name: 'Nova tarefa' }).first().click()
  await p.getByLabel('Nome da tarefa *').fill(title)
  if (cat) await p.locator('.sheet').getByRole('button', { name: cat }).click()
  if (time) await p.getByLabel('Horário').fill(time)
  if (repeat) await p.locator('.sheet').getByRole('radio', { name: repeat }).click()
  for (const d of days || []) await p.locator('.weekday-pick').getByRole('button', { name: d, exact: true }).click()
  if (end) await p.getByLabel('Termina em').fill(end)
  await p.getByRole('button', { name: 'Salvar' }).click()
}

// ---------- login + primeiro acesso ----------
sql("delete from daily_occurrences; delete from daily_tasks; delete from daily_categories; delete from daily_prefs;")
const { c: A, p } = await newPhone()
await login(p, 'amanda@test.local', 'errada-123')
ok(await p.getByText('E-mail ou senha incorretos.').waitFor({ timeout: 6000 }).then(() => true, () => false), 'Senha errada mostra erro')
await shot(p, '00-login')
await p.getByLabel('Senha').fill('senha-de-teste-123'); await p.getByRole('button', { name: 'Entrar', exact: true }).click()
await p.getByText('Bem-vinda!').waitFor()
ok(true, 'Primeiro acesso mostra boas-vindas')
await p.getByText('Organização da clínica', { exact: true }).click()
await p.getByRole('button', { name: 'Começar' }).click()
ok(await p.getByText('Escolha pelo menos um dia').isVisible(), 'Exemplo da clínica exige dia da semana')
await p.getByText('Organização da clínica', { exact: true }).click() // desmarca: nenhum exemplo ativado
await shot(p, '01-setup')
await p.getByRole('button', { name: 'Começar' }).click()
await p.getByRole('heading', { name: 'Meu dia' }).waitFor()
ok(await p.getByText('Seu dia está livre').isVisible(), 'Estado vazio sem tarefas fictícias')
await p.waitForTimeout(800)
ok(sql('select count(*) from daily_categories') === '4', '4 categorias iniciais criadas no banco')
ok(sql('select count(*) from daily_tasks') === '0', 'Nenhum exemplo ativado sem confirmação')
await shot(p, '02-today-empty')

// ---------- 1) tarefa pontual: criar, concluir, editar, excluir ----------
await p.getByRole('button', { name: 'Nova tarefa' }).first().click()
await p.getByRole('button', { name: 'Salvar' }).click()
ok(await p.getByText('Dê um nome para a tarefa.').isVisible(), 'Valida nome obrigatório')
await p.getByRole('button', { name: 'Cancelar' }).click()
await newTask(p, { title: 'Dentista', cat: 'Vida pessoal', time: '15:30' })
await card(p, 'Dentista').waitFor()
ok(await card(p, 'Dentista').locator('.task-time').textContent() === '15:30', 'Tarefa pontual aparece com horário')
await newTask(p, { title: 'Ligar para a mãe', cat: 'Vida pessoal', time: '09:00' })
const titles = await p.locator('.task-title').allTextContents()
ok(titles.indexOf('Ligar para a mãe') < titles.indexOf('Dentista'), 'Ordena por horário')
await card(p, 'Dentista').getByRole('checkbox').click()
ok(await card(p, 'Dentista').getAttribute('class').then((c) => c.includes('is-done')), 'Concluir marca o cartão')
ok(await p.locator('.progress-count').textContent().then((t) => t.includes('1 de 2')), 'Progresso: 1 de 2')
await shot(p, '03-today-tasks')
await card(p, 'Dentista').getByRole('checkbox').click()
ok(!(await card(p, 'Dentista').getAttribute('class')).includes('is-done'), 'Desmarcar volta a pendente')
await card(p, 'Dentista').locator('.task-main').click()
await p.getByLabel('Nome da tarefa *').fill('Dentista (Dra. Ana)')
await p.getByRole('button', { name: 'Salvar' }).click()
await card(p, 'Dentista \\(Dra. Ana\\)').waitFor()
ok(true, 'Editar renomeia a tarefa')
await p.getByRole('link', { name: 'Calendário' }).click()
await p.locator(`[data-date="${today}"] .cal-dots i`).first().waitFor({ timeout: 3000 }).catch(() => {})
const dots = await p.locator(`[data-date="${today}"] .cal-dots i`).count()
ok(dots >= 1, 'Calendário mostra ponto da categoria no dia')
await shot(p, '04-calendar')
// excluir: cancelar não altera
await card(p, 'Dentista \\(Dra. Ana\\)').locator('.task-main').click()
await p.getByRole('button', { name: 'Excluir…' }).click()
await p.locator('.choice-list').getByRole('button', { name: 'Cancelar' }).click()
await p.locator('.sheet-foot').getByRole('button', { name: 'Cancelar' }).click()
ok(await card(p, 'Dentista \\(Dra. Ana\\)').isVisible(), 'Cancelar exclusão mantém a tarefa')
await card(p, 'Dentista \\(Dra. Ana\\)').locator('.task-main').click()
await p.getByRole('button', { name: 'Excluir…' }).click()
await p.getByRole('button', { name: 'Excluir tarefa' }).click()
await p.waitForTimeout(400)
ok(await card(p, 'Dentista \\(Dra. Ana\\)').count() === 0, 'Excluir remove a tarefa pontual')
ok(await p.locator(`[data-date="${today}"]`).getAttribute('aria-label').then((l) => l.includes('1 tarefa')), 'Calendário atualiza contagem')

// ---------- 2) rotina diária ----------
await p.getByRole('link', { name: 'Meu dia' }).click()
await newTask(p, { title: 'Beber água', cat: 'Saúde e bem-estar', repeat: 'Todo dia' })
await card(p, 'Beber água').getByRole('checkbox').click()
await p.getByRole('button', { name: 'Próxima semana' }).click()
await card(p, 'Beber água').waitFor()
ok(!(await card(p, 'Beber água').getAttribute('class')).includes('is-done'), 'Concluir hoje não conclui na semana seguinte')
await selectDay(p, addDays(today, 1))
ok(await card(p, 'Beber água').isVisible() && !(await card(p, 'Beber água').getAttribute('class')).includes('is-done'), 'Amanhã: ocorrência independente, pendente')
const nextMonth = (() => { const [y, m] = today.split('-').map(Number); return m === 12 ? `${y + 1}-01-15` : `${y}-${String(m + 1).padStart(2, '0')}-15` })()
await selectDay(p, nextMonth)
ok(await card(p, 'Beber água').isVisible(), 'Rotina diária aparece no mês seguinte')

// ---------- 3) segunda e quinta ----------
await p.getByRole('link', { name: 'Meu dia' }).click()
await p.locator('.week-nav').getByRole('button', { name: 'Hoje' }).click()
await p.getByRole('button', { name: 'Nova tarefa' }).first().click()
await p.getByLabel('Nome da tarefa *').fill('Supervisão')
await p.locator('.sheet').getByRole('radio', { name: 'Dias da semana' }).click()
await p.getByRole('button', { name: 'Salvar' }).click()
ok(await p.getByText('Escolha pelo menos um dia da semana.').isVisible(), 'Valida dia da semana na recorrência semanal')
await p.locator('.weekday-pick').getByRole('button', { name: 'seg', exact: true }).click()
await p.locator('.weekday-pick').getByRole('button', { name: 'qui', exact: true }).click()
await p.locator('.sheet').getByRole('button', { name: 'Clínica de Psicologia' }).click()
await p.getByLabel('Horário').fill('08:00')
await shot(p, '05-form')
await p.getByRole('button', { name: 'Salvar' }).click()
await p.waitForTimeout(300)
let wrong = 0, seen = 0
// verificação por dia usando a faixa semanal
await p.getByRole('link', { name: 'Calendário' }).click()
for (let i = 0; i < 14; i++) {
  const d = addDays(today, i)
  await selectDay(p, d)
  const visible = await card(p, 'Supervisão').count()
  const should = [1, 4].includes(wd(d))
  if (should) seen++
  if (!!visible !== should) wrong++
}
ok(wrong === 0 && seen === 4, `Rotina seg/qui aparece só nesses dias (14 dias verificados, ${seen} ocorrências)`)

// ---------- 4) excluir uma ocorrência sem excluir a série ----------
const mondays = Array.from({ length: 14 }, (_, i) => addDays(today, i)).filter((d) => wd(d) === 1)
await selectDay(p, mondays[0])
await card(p, 'Supervisão').locator('.task-main').click()
await p.getByRole('button', { name: 'Excluir…' }).click()
await p.locator('.choice-list').getByRole('button', { name: 'Cancelar' }).click()
ok(sql("select count(*) from daily_occurrences where skipped") === '0', 'Cancelar exclusão de ocorrência não grava nada')
await p.getByRole('button', { name: 'Excluir…' }).click()
await p.getByRole('button', { name: /Só esta data/ }).click()
await p.waitForTimeout(500)
ok(await card(p, 'Supervisão').count() === 0, 'Ocorrência excluída some do dia')
await selectDay(p, mondays[1])
ok(await card(p, 'Supervisão').count() === 1, 'Série continua na semana seguinte')
// editar só esta ocorrência
await card(p, 'Supervisão').locator('.task-main').click()
await p.getByLabel('Horário').fill('10:00')
await p.getByRole('button', { name: 'Salvar' }).click()
await p.getByRole('button', { name: /Só nesta data/ }).click()
ok(await card(p, 'Supervisão').locator('.task-time').textContent() === '10:00', 'Editar só esta data muda o horário')
const thu = addDays(mondays[1], 3)
await selectDay(p, thu)
ok(await card(p, 'Supervisão').locator('.task-time').textContent() === '08:00', 'Outras datas mantêm o horário original')
// editar desta data em diante
await card(p, 'Supervisão').locator('.task-main').click()
await p.getByLabel('Nome da tarefa *').fill('Supervisão clínica')
await p.getByRole('button', { name: 'Salvar' }).click()
await p.getByRole('button', { name: 'Desta data em diante' }).click()
await card(p, 'Supervisão clínica').waitFor()
await selectDay(p, mondays[1])
ok(await card(p, 'Supervisão').count() === 1, 'Datas anteriores mantêm o nome antigo (histórico preservado)')
const nextMon = addDays(mondays[1], 7)
await selectDay(p, nextMon)
ok(await card(p, 'Supervisão clínica').count() === 1, 'Datas futuras usam o nome novo')

// ---------- 5) categoria: mudar cor ----------
await p.getByRole('link', { name: 'Categorias' }).click()
await shot(p, '06-categories')
await p.getByRole('button', { name: 'Editar categoria Saúde e bem-estar' }).click()
await p.getByRole('button', { name: 'Menta' }).click()
await p.getByRole('button', { name: 'Salvar' }).click()
await p.getByRole('link', { name: 'Meu dia' }).click()
await p.locator('.week-nav').getByRole('button', { name: 'Hoje' }).click({ timeout: 1500 }).catch(() => {})
const bg = await card(p, 'Beber água').evaluate((e) => getComputedStyle(e).getPropertyValue('--c').trim())
ok(bg.toUpperCase() === '#A8DCC0', 'Nova cor da categoria aparece nos cartões')
// excluir categoria em uso: oferece transferência
await p.getByRole('link', { name: 'Categorias' }).click()
await p.getByRole('button', { name: 'Editar categoria Saúde e bem-estar' }).click()
await p.getByRole('button', { name: 'Excluir categoria…' }).click()
ok(await p.getByText('Nenhuma tarefa será apagada.').isVisible(), 'Excluir categoria em uso pergunta o destino')
await p.getByText('Mover para Vida pessoal').click()
await p.getByRole('button', { name: 'Excluir categoria' }).click()
await p.waitForTimeout(500)
ok(sql("select count(*) from daily_tasks where title='Beber água'") === '1' && sql("select c.name from daily_tasks t join daily_categories c on c.id=t.category_id where t.title='Beber água'") === 'Vida pessoal', 'Tarefas transferidas, nada apagado')
// pausar e reativar rotina
await shot(p, 'dbg-before-pause')
await p.getByRole('button', { name: 'Pausar Beber água' }).click()
ok(await p.locator('.routine', { hasText: 'Beber água' }).getByText('Pausada').isVisible(), 'Rotina pausada')
await p.getByRole('link', { name: 'Meu dia' }).click()
ok(await card(p, 'Beber água').count() === 0, 'Rotina pausada não aparece hoje')
await p.getByRole('link', { name: 'Categorias' }).click()
await p.locator('.routine', { hasText: 'Beber água' }).getByRole('button', { name: 'Reativar' }).click()
await p.getByRole('link', { name: 'Meu dia' }).click()
await card(p, 'Beber água').waitFor({ timeout: 3000 }).catch(() => {})
ok(await card(p, 'Beber água').count() === 1 && (await card(p, 'Beber água').getAttribute('class')).includes('is-done'), 'Reativada: volta com o status de hoje preservado')

// ---------- 6) persistência ----------
await p.waitForTimeout(800)
await p.evaluate(() => localStorage.removeItem(Object.keys(localStorage).find((k) => k.startsWith('amanda-daily:v1'))))
await p.reload()
await card(p, 'Beber água').waitFor()
ok(true, 'Dados voltam do servidor após recarregar (sem cópia local)')

// ---------- 7) dezembro → janeiro, fevereiro bissexto ----------
await p.getByRole('link', { name: 'Calendário' }).click()
await selectDay(p, '2027-12-31')
await p.getByRole('button', { name: 'Próximo mês' }).click()
ok(await p.locator('.cal-title').textContent() === 'janeiro 2028', 'Dezembro → janeiro troca o ano')
await p.getByRole('button', { name: 'Próximo mês' }).click()
const febDays = await p.locator('.cal-day:not(.out)').count()
ok(febDays === 29, `Fevereiro de 2028 tem ${febDays} dias`)
await selectDay(p, '2027-02-10')
ok(await p.locator('.cal-day:not(.out)').count() === 28, 'Fevereiro de 2027 tem 28 dias')
await p.getByRole('button', { name: 'Hoje' }).click()

// ---------- 8) offline ----------
await p.getByRole('link', { name: 'Meu dia' }).click()
await fetch(API + '/__offline?v=1')
await p.context().setOffline(true)
await p.evaluate(() => window.dispatchEvent(new Event('offline')))
await card(p, 'Ligar para a mãe').getByRole('checkbox').click()
ok(await p.getByText(/Sem internet/).first().isVisible(), 'Sem internet: aviso visível e alteração guardada')
await shot(p, '07-offline')
await fetch(API + '/__offline?v=0')
await p.context().setOffline(false)
await p.evaluate(() => window.dispatchEvent(new Event('online')))
await p.waitForTimeout(1500)
ok(sql("select bool_or(o.done) from daily_occurrences o join daily_tasks t on t.id=o.task_id where t.title='Ligar para a mãe'") === 't', 'Ao reconectar, a alteração é enviada ao servidor')

// ---------- histórico ----------
await p.getByRole('link', { name: 'Histórico' }).click()
await shot(p, '08-history')
ok(await p.locator('.stat').first().isVisible(), 'Histórico mostra resumo da semana')

// ---------- 9) isolamento entre contas ----------
const { p: q } = await newPhone()
await login(q, 'outra@test.local', 'senha-de-teste-456')
await q.getByText('Bem-vinda!').waitFor()
await q.getByRole('button', { name: 'Começar' }).click()
await q.getByRole('heading', { name: 'Meu dia' }).waitFor()
ok(await q.getByText('Seu dia está livre').isVisible(), 'Outra conta não vê as tarefas da Amanda')
const leak = await q.evaluate(async ([api]) => {
  const k = Object.keys(localStorage).find((x) => x === 'amanda-daily-auth'); const tok = JSON.parse(localStorage.getItem(k)).access_token
  const r = await fetch(api + '/rest/v1/daily_tasks?select=title', { headers: { apikey: tok, authorization: 'Bearer ' + tok } }); return (await r.json()).length
}, [API])
ok(leak === 0, 'API não devolve tarefas de outra conta')

// ---------- desktop ----------
const d = await browser.newContext({ viewport: { width: 1360, height: 880 }, locale: 'pt-BR', timezoneId: 'America/Cuiaba' })
const dp = await d.newPage(); dp.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.message, e.stack?.split('\n').slice(0,4).join(' / ')) })
await login(dp, 'amanda@test.local', 'senha-de-teste-123')
await dp.getByRole('heading', { name: 'Meu dia' }).waitFor()
ok(await dp.locator('aside.side').isVisible() && !(await dp.locator('.tabbar').isVisible()), 'Computador: barra lateral no lugar da barra inferior')
await shot(dp, '09-desktop-today')
await dp.getByRole('link', { name: 'Calendário' }).click(); await shot(dp, '10-desktop-calendar')
await dp.getByRole('link', { name: 'Categorias' }).click(); await shot(dp, '11-desktop-categories')
await dp.getByRole('link', { name: 'Histórico' }).click(); await shot(dp, '12-desktop-history')

ok(errors.length === 0, `Sem erros de JavaScript${errors.length ? ': ' + errors.join(' | ') : ''}`)
await browser.close()
console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo')
process.exit(failures ? 1 : 0)
