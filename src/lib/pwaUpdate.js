// บังคับตรวจหาอัปเดต PWA บน iOS/Android ทุกครั้งที่เปิดแอปกลับมา
// และรีโหลดอย่างปลอดภัย: ถ้าผู้ใช้กำลังเปิดฟอร์มหรือพิมพ์ข้อมูลอยู่ จะไม่รีโหลดตัดหน้า
// แต่ขึ้นแถบแจ้งให้กดอัปเดตเองเมื่อบันทึกเสร็จ (ข้อมูลใน IndexedDB อยู่ครบ 100%)

let initialized = false
let updateReady = false
let reloading = false
let manualUpdateRequested = false
const updateListeners = new Set()

function notifyUpdateReady() {
  if (updateReady) return
  updateReady = true
  for (const fn of updateListeners) fn(true)
}

export function isUserEditingUi(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return false
  if (doc.querySelector?.('.sheet, .sheet-wrap, .modal, [role="dialog"]')) return true
  const ae = doc.activeElement
  if (ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName || '') || ae.isContentEditable)) return true
  return false
}

export function isUpdateReady() {
  return updateReady
}

export function onUpdateReady(fn) {
  updateListeners.add(fn)
  return () => updateListeners.delete(fn)
}

export function applyPendingUpdate() {
  if (reloading || typeof window === 'undefined') return
  reloading = true
  window.location.reload()
}

export function initPwaAutoUpdate() {
  if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  initialized = true

  let hadController = Boolean(navigator.serviceWorker.controller)

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // ข้ามการรีโหลดตอนติดตั้ง Service Worker ครั้งแรกสุด
    if (!hadController) {
      hadController = true
      return
    }
    if (manualUpdateRequested || !isUserEditingUi()) {
      applyPendingUpdate()
    } else {
      // กำลังกรอกฟอร์มหรือเปิดหน้าต่างอยู่ → ขึ้นแถบแจ้งอัปเดตแทน ไม่รีโหลดตัดหน้า
      notifyUpdateReady()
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
  if (updateReady) {
    applyPendingUpdate()
    return 'updating'
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline'
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return 'latest'
  }
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) {
    return 'latest'
  }
  manualUpdateRequested = true
  try {
    await reg.update()
  } catch {
    manualUpdateRequested = false
    return 'latest'
  }
  if (reg.waiting) {
    reg.waiting.postMessage({ type: 'SKIP_WAITING' })
    return 'updating'
  }
  if (reg.installing) {
    return new Promise((resolve) => {
      const sw = reg.installing
      let settled = false
      const done = (result) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (result !== 'updating') manualUpdateRequested = false
        resolve(result)
      }
      const timer = setTimeout(() => done('latest'), 4000)
      sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' || sw.state === 'activated') done('updating')
        else if (sw.state === 'redundant') done('latest')
      })
    })
  }
  manualUpdateRequested = false
  return 'latest'
}
