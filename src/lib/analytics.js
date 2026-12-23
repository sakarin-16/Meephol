import posthog from 'posthog-js'

const POSTHOG_KEY = import.meta.env?.VITE_POSTHOG_KEY?.trim() || ''
const POSTHOG_HOST = import.meta.env?.VITE_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com'

export const isAnalyticsEnabled = Boolean(POSTHOG_KEY)

let ready = false

/**
 * แปลงเส้นทาง URL ที่มีรหัส UUID ให้เป็นชื่อหน้ามาตรฐาน (กันรหัสส่วนตัวรั่ว และจัดกลุ่มในกราฟได้ง่าย)
 */
export function classifyPath(pathname = '/') {
  const p = String(pathname || '/').replace(/\/+$/, '') || '/'
  if (p === '/') return { route: '/', group: 'today' }
  if (p.startsWith('/activity/new')) return { route: '/activity/new', group: 'activity' }
  if (p.startsWith('/activity/')) return { route: '/activity/:id', group: 'activity' }
  if (p === '/calendar') return { route: '/calendar', group: 'calendar' }
  if (p === '/history') return { route: '/history', group: 'history' }
  if (p === '/plots') return { route: '/plots', group: 'plots' }
  if (p === '/stock') return { route: '/stock', group: 'stock' }
  if (p.startsWith('/stock/')) return { route: '/stock/:id', group: 'stock' }
  if (p === '/reports') return { route: '/reports', group: 'reports' }
  if (p === '/weigh') return { route: '/weigh', group: 'weigh' }
  if (p.startsWith('/weigh/live')) return { route: '/weigh/live', group: 'weigh_live' }
  if (p === '/weigh/summary') return { route: '/weigh/summary', group: 'weigh' }
  if (p.startsWith('/weigh/bill/')) return { route: '/weigh/bill/:id', group: 'weigh_bill' }
  if (p === '/weigh/bills') return { route: '/weigh/bills', group: 'weigh_bill' }
  if (p === '/posts') return { route: '/posts', group: 'community' }
  if (p === '/settings') return { route: '/settings', group: 'settings' }
  if (p === '/privacy') return { route: '/privacy', group: 'privacy' }
  return { route: p, group: 'other' }
}

export function initAnalytics() {
  if (ready || !isAnalyticsEnabled || typeof window === 'undefined') return
  ready = true
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    // ปิดการเก็บข้อความจากหน้าจอและการอัดหน้าจอเพื่อความปลอดภัยและ PDPA
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_surveys: true,
    persistence: 'localStorage',
    person_profiles: 'identified_only',
  })
}

export function trackPage(pathname) {
  if (!ready) return
  const { route, group } = classifyPath(pathname)
  posthog.capture('$pageview', {
    $current_url: typeof window !== 'undefined' ? `${window.location.origin}${route}` : route,
    route,
    feature_group: group,
  })
}

export function trackEvent(name, props = {}) {
  if (!ready || !name) return
  posthog.capture(name, props)
}

export function identifyUser(userId) {
  if (!ready || !userId) return
  // ใช้เฉพาะ UUID ของบัญชี ไม่ส่งอีเมลหรือชื่อจริงออกไป
  posthog.identify(userId)
}

export function resetAnalytics() {
  if (!ready) return
  posthog.reset()
}
