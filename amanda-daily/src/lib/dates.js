// Datas locais no formato 'AAAA-MM-DD'. Toda a aritmética é feita em UTC sobre
// essas strings, então não existe deslocamento de fuso nem horário de verão.
const pad = (n) => String(n).padStart(2, '0')

export const toYmd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
export const fromYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }
export const addDays = (s, n) => { const d = fromYmd(s); d.setUTCDate(d.getUTCDate() + n); return toYmd(d) }
export const weekday = (s) => fromYmd(s).getUTCDay() // 0 = domingo
export const diffDays = (a, b) => Math.round((fromYmd(b) - fromYmd(a)) / 86400000)
export const ymdOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}` // m: 0-11
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

export function todayIn(tz) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) }
  catch { return toYmd(new Date(Date.now() - new Date().getTimezoneOffset() * 60000)) }
}
export function nowMinutesIn(tz) {
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
    return Number(p.find((x) => x.type === 'hour').value) * 60 + Number(p.find((x) => x.type === 'minute').value)
  } catch { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
}

export function startOfWeek(s, weekStart = 1) {
  const wd = weekday(s)
  return addDays(s, -((wd - weekStart + 7) % 7))
}
export const weekOf = (s, weekStart = 1) => { const a = startOfWeek(s, weekStart); return Array.from({ length: 7 }, (_, i) => addDays(a, i)) }

// grade do mês: semanas completas (com dias do mês anterior/seguinte marcados como fora)
export function monthGrid(y, m, weekStart = 1) {
  const first = ymdOf(y, m, 1)
  const start = startOfWeek(first, weekStart)
  const last = ymdOf(y, m, daysInMonth(y, m))
  const end = addDays(startOfWeek(last, weekStart), 6)
  const out = []
  for (let d = start; d <= end; d = addDays(d, 1)) out.push({ date: d, inMonth: d.slice(0, 7) === first.slice(0, 7) })
  return out
}

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const WD_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const WD_LETTER = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export const dayNum = (s) => Number(s.slice(8, 10))
export const fmtLong = (s) => { const d = fromYmd(s); return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}` }
export const fmtShort = (s) => { const d = fromYmd(s); return `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()].slice(0, 3)}` }
export const fmtFull = (s) => { const d = fromYmd(s); return `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}` }
export function fmtRelative(s, today) {
  const n = diffDays(today, s)
  if (n === 0) return 'Hoje'
  if (n === 1) return 'Amanhã'
  if (n === -1) return 'Ontem'
  return fmtLong(s).replace(/^./, (c) => c.toUpperCase())
}
export const hhmm = (t) => (t ? t.slice(0, 5) : '')
export const timeToMin = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null)
