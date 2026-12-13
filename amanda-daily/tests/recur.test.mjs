import assert from 'node:assert/strict'
import { instancesBetween, occursOn } from '../src/lib/recur.js'
import { monthGrid, daysInMonth, addDays, weekday, todayIn } from '../src/lib/dates.js'

const base = { pauses: [], end_date: null, created_at: '' }
const daily = { ...base, id: 'a', title: 'Água', repeat: 'daily', start_date: '2026-12-30', weekdays: [] }
const segQui = { ...base, id: 'b', title: 'Clínica', repeat: 'weekly', start_date: '2026-12-01', weekdays: [1, 4] }
const once = { ...base, id: 'c', title: 'Dentista', repeat: 'none', start_date: '2027-01-02', weekdays: [] }

let r = instancesBetween([daily], {}, '2026-12-29', '2027-01-03')
assert.deepEqual(r.map((x) => x.date), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
// independentes
r = instancesBetween([daily], { 'a|2026-12-30': { done: true } }, '2026-12-30', '2026-12-31')
assert.deepEqual(r.map((x) => x.done), [true, false])
// seg/qui somente
r = instancesBetween([segQui], {}, '2026-12-01', '2026-12-31')
assert.ok(r.every((x) => [1, 4].includes(weekday(x.date))))
assert.equal(r.length, 9)
// exclusão pontual
r = instancesBetween([segQui], { 'b|2026-12-03': { skipped: true } }, '2026-12-01', '2026-12-07')
assert.deepEqual(r.map((x) => x.date), ['2026-12-07'])
// pausa
const p = { ...daily, pauses: [{ from: '2027-01-01', to: '2027-01-02' }] }
assert.equal(occursOn(p, '2027-01-01'), false); assert.equal(occursOn(p, '2027-01-03'), true)
// pontual
assert.equal(instancesBetween([once], {}, '2027-01-01', '2027-01-31').length, 1)
// meses e bissextos
assert.equal(daysInMonth(2028, 1), 29); assert.equal(daysInMonth(2027, 1), 28); assert.equal(daysInMonth(2026, 11), 31); assert.equal(daysInMonth(2026, 10), 30)
assert.equal(addDays('2028-02-28', 1), '2028-02-29'); assert.equal(addDays('2026-12-31', 1), '2027-01-01')
const g = monthGrid(2028, 1, 1); assert.equal(g.filter((x) => x.inMonth).length, 29); assert.equal(g.length % 7, 0); assert.equal(weekday(g[0].date), 1)
assert.match(todayIn('America/Cuiaba'), /^\d{4}-\d{2}-\d{2}$/)
console.log('recur ok')
