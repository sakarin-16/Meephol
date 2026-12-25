// ปัดทศนิยม 2 ตำแหน่งแบบปลอดภัย (รองรับเลขทศนิยมขนาดเล็กมากในรูป scientific notation ไม่คืน NaN)
export const round2 = (n) => {
  const v = Number(n)
  if (!Number.isFinite(v) || Math.abs(v) < 1e-9) return 0
  return Math.round((v + Math.sign(v) * Number.EPSILON) * 100) / 100
}

// แป้นกดตัวเลข: จุดได้ตัวเดียว ทศนิยมไม่เกิน 2 หลัก จำนวนเต็มไม่เกิน 4 หลัก
export function pressKey(display, key) {
  const d = display || '0'
  if (key === 'del') {
    const next = d.slice(0, -1)
    return next === '' ? '0' : next
  }
  if (key === '.') return d.includes('.') ? d : `${d}.`
  if (!/^[0-9]$/.test(key)) return d
  const [int, dec] = d.split('.')
  if (dec !== undefined) return dec.length >= 2 ? d : d + key
  if (int === '0') return key
  return int.length >= 4 ? d : d + key
}

export const netWeight = (scaleKg, tareKg) => Math.max(0, round2((Number(scaleKg) || 0) - (Number(tareKg) || 0)))
export const canAdd = (net) => net > 0

export function sessionTotals({ grades = [], baskets = [] }) {
  const byId = new Map(grades.map((g) => [g.id, { gradeId: g.id, name: g.name, count: 0, kg: 0, pricePerKg: Number(g.pricePerKg) || 0, amount: 0 }]))
  const nets = []
  for (const b of baskets) {
    const net = netWeight(b.scaleKg, b.tareKg)
    nets.push(net)
    let g = byId.get(b.gradeId)
    if (!g) {
      const fallbackKey = b.gradeId || '__other'
      g = { gradeId: fallbackKey, name: 'ไม่ระบุเกรด', count: 0, kg: 0, pricePerKg: 0, amount: 0 }
      byId.set(fallbackKey, g)
    }
    g.count += 1
    g.kg = round2(g.kg + net)
  }
  const byGrade = [...byId.values()].filter((g) => g.count > 0)
  byGrade.forEach((g) => (g.amount = round2(g.kg * g.pricePerKg)))
  const rows = []
  for (let i = 0; i < nets.length; i += 5) rows.push(nets.slice(i, i + 5))
  return {
    byGrade,
    count: baskets.length,
    kg: round2(nets.reduce((s, n) => s + n, 0)),
    amount: round2(byGrade.reduce((s, g) => s + g.amount, 0)),
    rows,
  }
}
