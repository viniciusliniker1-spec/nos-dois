// Notificação local (app aberto). Push real em segundo plano: TODO(push).
export const notifySupported = () => typeof Notification !== 'undefined'
export const notifyPermission = (): NotificationPermission | 'unsupported' => (notifySupported() ? Notification.permission : 'unsupported')
export async function askNotifyPermission() { return notifySupported() ? Notification.requestPermission() : 'denied' }

function toMin(hhmm: string) { const [h, m] = hhmm.split(':').map(Number); return h * 60 + (m || 0) }
export function inWindow(from: string, to: string, d = new Date()) {
  const now = d.getHours() * 60 + d.getMinutes(), a = toMin(from), b = toMin(to)
  return a <= b ? now >= a && now <= b : now >= a || now <= b // janela que cruza a meia-noite
}

export async function notifyTurn(title: string, body: string, window_: { from: string; to: string }) {
  if (!notifySupported() || Notification.permission !== 'granted') return
  if (!document.hidden) return                       // só quando o app está em segundo plano
  if (!inWindow(window_.from, window_.to)) return
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(title, { body, icon: 'icon-192.png', tag: 'vez' })
    else new Notification(title, { body, icon: 'icon-192.png', tag: 'vez' })
  } catch { /* */ }
}
