import { netWeight, sessionTotals } from './weigh.js'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateRoomCode(len = 6) {
  const bytes = new Uint8Array(len)
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  let out = ''
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length]
  return out
}

export function normalizeRoomCode(raw = '') {
  const clean = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '')
  return clean.length === 6 ? clean : ''
}

export function liveChannelName(code) {
  return `weigh:live:${normalizeRoomCode(code)}`
}

export function buildLiveShareUrl(origin, code) {
  const base = String(origin || '').replace(/\/$/, '')
  return `${base}/weigh/live/${normalizeRoomCode(code)}`
}

export function buildLivePayload(session, display = '0', lastAdded = null) {
  if (!session) return null
  const grade = session.grades?.find((g) => g.id === session.currentGradeId) || session.grades?.[0]
  const scaleKg = Number(display) || 0
  const tareKg = Number(session.tareKg) || 0
  const netKg = netWeight(scaleKg, tareKg)
  const totals = sessionTotals(session)
  const gradeNames = Object.fromEntries((session.grades || []).map((g) => [g.id, g.name]))
  const baskets = (session.baskets || []).map((b) => ({
    id: b.id,
    netKg: netWeight(b.scaleKg, b.tareKg),
    scaleKg: b.scaleKg,
    tareKg: b.tareKg,
    gradeName: gradeNames[b.gradeId] || '—',
  }))
  return {
    crop: session.crop || 'ผลผลิต',
    tareKg,
    gradeName: grade?.name || 'เกรด A',
    display: String(display || '0'),
    netKg,
    baskets,
    totals: {
      count: totals.count,
      kg: totals.kg,
      byGrade: totals.byGrade.map((g) => ({ name: g.name, count: g.count, kg: g.kg })),
    },
    lastAdded,
    updatedAt: Date.now(),
  }
}
