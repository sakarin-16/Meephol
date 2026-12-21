// คำนวณของปฏิทินงาน: วันที่เป็นสตริง 'YYYY-MM-DD' ตามเวลาท้องถิ่น
const pad = (n) => String(n).padStart(2, '0')
const fmt = (y, m0, d) => `${y}-${pad(m0 + 1)}-${pad(d)}`
const parts = (ymd) => ymd.split('-').map(Number) // [y, m(1-12), d]
const daysIn = (y, m0) => new Date(y, m0 + 1, 0).getDate()

// ตารางเดือน เริ่มวันอาทิตย์ แถวละ 7 ช่อง ช่องนอกเดือนเป็น null
export function monthGrid(year, month0) {
  const first = new Date(year, month0, 1).getDay()
  const n = daysIn(year, month0)
  const cells = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => fmt(year, month0, i + 1))]
  while (cells.length % 7) cells.push(null)
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function periodRange(view, ymd) {
  const [y, m] = parts(ymd)
  if (view === 'year') return { start: `${y}-01-01`, end: `${y}-12-31` }
  if (view === 'month') return { start: fmt(y, m - 1, 1), end: fmt(y, m - 1, daysIn(y, m - 1)) }
  return { start: ymd, end: ymd }
}

export const inPeriod = (view, ymd, date) => {
  const { start, end } = periodRange(view, ymd)
  return date >= start && date <= end
}

// เลื่อนไปปี/เดือน/วัน ก่อนหน้าหรือถัดไป (วันที่เกินสิ้นเดือนจะหยุดที่วันสุดท้าย)
export function shiftDate(view, ymd, delta) {
  const [y, m, d] = parts(ymd)
  if (view === 'day') {
    const t = new Date(y, m - 1, d + delta)
    return fmt(t.getFullYear(), t.getMonth(), t.getDate())
  }
  const total = view === 'year' ? y * 12 + (m - 1) + delta * 12 : y * 12 + (m - 1) + delta
  const ny = Math.floor(total / 12)
  const nm0 = total - ny * 12
  return fmt(ny, nm0, Math.min(d, daysIn(ny, nm0)))
}

export function groupByDate(summaries) {
  const m = new Map()
  for (const s of summaries) {
    const k = s.activity.date
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(s)
  }
  return m
}

// สรุปช่วงเวลา: จำนวนงาน วันที่ลงสวน ต้นทุนรวม และจำนวนงานแต่ละประเภท (มากไปน้อย)
export function periodSummary(summaries) {
  const byType = new Map()
  const days = new Set()
  let cost = 0
  for (const s of summaries) {
    days.add(s.activity.date)
    cost += s.cost || 0
    const k = s.activity.typeId
    if (!byType.has(k)) byType.set(k, { typeId: k, name: s.typeName, icon: s.icon, count: 0 })
    byType.get(k).count++
  }
  return {
    count: summaries.length,
    days: days.size,
    cost: Math.round(cost * 100) / 100,
    byType: [...byType.values()].sort((a, b) => b.count - a.count),
  }
}

// ความเข้มของสีในปฏิทินรายปี
export const heatLevel = (n) => Math.min(4, Math.max(0, n))
