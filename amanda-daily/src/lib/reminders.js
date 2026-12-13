// Lembretes locais: funcionam enquanto o app estiver aberto (ou em segundo plano no computador).
// Notificações com o app totalmente fechado exigiriam um servidor de push, que este app não usa.
import { instancesBetween } from './recur.js'
import { todayIn, nowMinutesIn, timeToMin, hhmm } from './dates.js'

export function notifySupport() {
  const ok = typeof window !== 'undefined' && 'Notification' in window
  return { ok, note: 'Lembretes ligados. Eles aparecem enquanto o Amanda Daily estiver aberto ou em segundo plano. Com o app fechado o navegador não avisa.' }
}
export async function ensurePermission() {
  if (!('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  try { return await Notification.requestPermission() } catch { return 'denied' }
}

const fired = new Set()
let timer = null
export function startReminders(getState) {
  clearInterval(timer)
  const tick = async () => {
    const s = getState()
    if (!s.loaded || !('Notification' in window) || Notification.permission !== 'granted') return
    const tz = s.prefs?.timezone || 'America/Cuiaba'
    const today = todayIn(tz), now = nowMinutesIn(tz)
    const list = instancesBetween(Object.values(s.tasks).filter((t) => t.reminder_min != null), s.occ, today, today)
    for (const i of list) {
      if (i.done || !i.time) continue
      const at = timeToMin(i.time) - i.task.reminder_min
      const key = i.key + '@' + at
      if (now >= at && now <= at + 5 && !fired.has(key)) {
        fired.add(key)
        const body = i.task.reminder_min ? `Às ${hhmm(i.time)} (em ${i.task.reminder_min} min)` : `Agora, ${hhmm(i.time)}`
        try {
          const reg = await navigator.serviceWorker?.getRegistration()
          if (reg) reg.showNotification(i.title, { body, icon: 'icons/icon-192.png', tag: key })
          else new Notification(i.title, { body, tag: key })
        } catch {}
      }
    }
  }
  tick(); timer = setInterval(tick, 30000)
}
