// บังคับตรวจหาอัปเดต PWA บน iOS/Android ทุกครั้งที่เปิดแอปกลับมา และรีโหลดอัตโนมัติเมื่อรุ่นใหม่พร้อม

let initialized = false

export function initPwaAutoUpdate() {
  if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  initialized = true

  let hadController = Boolean(navigator.serviceWorker.controller)
  let reloading = false

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // ข้ามการรีโหลดตอนติดตั้ง Service Worker ครั้งแรกสุด
    if (!hadController) {
      hadController = true
      return
    }
    if (!reloading) {
      reloading = true
      window.location.reload()
    }
  })

  const check = () => {
    if (navigator.onLine === false) return
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return
      reg.update().catch(() => {})
      if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' })
    }).catch(() => {})
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check()
  })
  window.addEventListener('focus', check)
  window.addEventListener('online', check)
  window.setInterval(check, 15 * 60 * 1000)
}

export async function forceCheckUpdate() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline'
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    window.location.reload()
    return 'updating'
  }
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) {
    window.location.reload()
    return 'updating'
  }
  await reg.update()
  if (reg.waiting) {
    reg.waiting.postMessage({ type: 'SKIP_WAITING' })
    return 'updating'
  }
  if (reg.installing) {
    return new Promise((resolve) => {
      const sw = reg.installing
      sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' || sw.state === 'activated') resolve('updating')
      })
      setTimeout(() => resolve('updating'), 4000)
    })
  }
  return 'latest'
}
