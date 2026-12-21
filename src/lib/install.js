// ติดตั้งเว็บแอปลงหน้าจอหลัก: Chrome/Android ส่ง beforeinstallprompt มาครั้งเดียวตอนโหลด จึงเก็บไว้ก่อน
let deferred = null
const subs = new Set()

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e
    subs.forEach((f) => f())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    subs.forEach((f) => f())
  })
}

export const onInstallChange = (f) => {
  subs.add(f)
  return () => subs.delete(f)
}
export const canPromptInstall = () => !!deferred

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

// คืน 'accepted' | 'dismissed' | 'unavailable'
export async function promptInstall() {
  if (!deferred) return 'unavailable'
  const e = deferred
  deferred = null
  e.prompt()
  const { outcome } = await e.userChoice
  subs.forEach((f) => f())
  return outcome
}
