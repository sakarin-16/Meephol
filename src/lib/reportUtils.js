import { GARDEN_KEY } from './allocate.js'
import { GARDEN_NAME } from './costs.js'

const r2 = (n) => Math.round(n * 100) / 100
const pad = (n) => String(n).padStart(2, '0')
const lastDay = (y, m) => new Date(y, m, 0).getDate()

function parseUtcYmd(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '')
  if (!m) return null
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

function formatUtcYmd(ms) {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/**
 * คำนวณช่วงเวลาก่อนหน้าสำหรับเปรียบเทียบต้นทุน
 * - รายเดือน: เดือนก่อนหน้า (ข้ามปี ม.ค. → ธ.ค. ปีก่อน)
 * - รายปี: ปีก่อนหน้า
 * - เลือกเอง: ช่วงจำนวนวันเท่ากันที่อยู่ติดกันก่อนหน้า
 */
export function previousPeriodRange({ mode, year, month, from, to }) {
  if (mode === 'month') {
    const py = month === 1 ? year - 1 : year
    const pm = month === 1 ? 12 : month - 1
    return {
      from: `${py}-${pad(pm)}-01`,
      to: `${py}-${pad(pm)}-${pad(lastDay(py, pm))}`,
      label: 'จากเดือนก่อน',
    }
  }
  if (mode === 'year') {
    const py = year - 1
    return { from: `${py}-01-01`, to: `${py}-12-31`, label: 'จากปีก่อน' }
  }
  const fMs = parseUtcYmd(from)
  const tMs = parseUtcYmd(to)
  if (fMs == null || tMs == null || tMs < fMs) return null
  const DAY = 86400000
  const days = Math.round((tMs - fMs) / DAY) + 1
  return {
    from: formatUtcYmd(fMs - days * DAY),
    to: formatUtcYmd(fMs - DAY),
    label: 'จากช่วงก่อนหน้า',
  }
}

/**
 * เทียบยอดช่วงปัจจุบันกับช่วงก่อนหน้า
 */
export function periodDelta(current = 0, previous = 0) {
  const cur = r2(Number(current) || 0)
  const prev = r2(Number(previous) || 0)
  if (cur === 0 && prev === 0) return { diff: 0, pct: null, direction: 'none' }
  if (prev <= 0) {
    if (cur > 0) return { diff: r2(cur - prev), pct: null, direction: 'new' }
    return { diff: r2(cur - prev), pct: null, direction: 'none' }
  }
  const diff = r2(cur - prev)
  const pct = Math.round(((cur - prev) / prev) * 100)
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat'
  return { diff, pct, direction }
}

/**
 * รวมต้นทุนแยกตามหมวดพร้อมเปอร์เซ็นต์ (เรียงจากมากไปน้อย)
 */
export function categoryBreakdown(rows = [], categories = []) {
  const totals = new Map(categories.map((c) => [c, 0]))
  for (const r of rows) {
    for (const [cat, val] of Object.entries(r.byCategory || {})) {
      if (!val) continue
      totals.set(cat, r2((totals.get(cat) || 0) + val))
    }
  }
  const positiveEntries = [...totals.entries()]
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
  const positiveTotal = r2(positiveEntries.reduce((s, [, v]) => s + v, 0))
  const items = positiveEntries.map(([category, amount]) => ({
    category,
    amount,
    pct: positiveTotal > 0 ? Math.round((amount / positiveTotal) * 1000) / 10 : 0,
  }))
  return { total: positiveTotal, items }
}

/**
 * จัดอันดับสินค้าที่ใช้ต้นทุนมากที่สุดในช่วงวันที่
 */
export function topProductsByCost(lines = [], products = [], { from, to, limit = 3 } = {}) {
  const prodById = new Map(products.map((p) => [p.id, p]))
  const agg = new Map()
  for (const l of lines) {
    if (!l.productId || !l.amount) continue
    if ((from && l.date < from) || (to && l.date > to)) continue
    let entry = agg.get(l.productId)
    if (!entry) {
      const p = prodById.get(l.productId)
      entry = {
        productId: l.productId,
        name: p?.name || 'สินค้าที่ไม่พบ',
        category: p?.category || l.category || 'อื่น ๆ',
        deleted: !p || !!p.deletedAt,
        total: 0,
        activityIds: new Set(),
      }
      agg.set(l.productId, entry)
    }
    entry.total = r2(entry.total + l.amount)
    if (l.activityId) entry.activityIds.add(l.activityId)
  }
  return [...agg.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
    .map(({ activityIds, ...rest }) => ({ ...rest, uses: activityIds.size }))
}

/**
 * เจาะลึกรายการงานและต้นทุนของแปลงที่เลือกในช่วงวันที่ (รวมงานส่วนกลาง __garden)
 */
export function plotDrilldownItems(lines = [], { plotId, from, to, activities = [], types = [], products = [] } = {}) {
  const actById = new Map(activities.map((a) => [a.id, a]))
  const typeById = new Map(types.map((t) => [t.id, t]))
  const prodById = new Map(products.map((p) => [p.id, p]))
  const byAct = new Map()
  let total = 0

  for (const l of lines) {
    if (l.plotId !== plotId) continue
    if ((from && l.date < from) || (to && l.date > to)) continue
    let g = byAct.get(l.activityId)
    if (!g) {
      const act = actById.get(l.activityId)
      const t = act ? typeById.get(act.typeId) : null
      g = {
        activityId: l.activityId,
        date: l.date,
        typeName: t?.name || 'งานในสวน',
        typeIcon: t?.icon || '📝',
        note: act?.note || '',
        total: 0,
        parts: [],
      }
      byAct.set(l.activityId, g)
    }
    const prod = l.productId ? prodById.get(l.productId) : null
    g.parts.push({
      label: prod ? prod.name : l.category,
      category: l.category,
      amount: r2(l.amount),
    })
    g.total = r2(g.total + l.amount)
    total = r2(total + l.amount)
  }

  const items = [...byAct.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.activityId.localeCompare(b.activityId)))
  return { total, items }
}

/**
 * กรองรายการซื้อเข้าเฉพาะสินค้าที่ยังใช้งานอยู่ (ไม่รวมสินค้าที่ถูกลบแล้ว)
 */
export function activeProductBuys(moves = [], products = []) {
  const activeIds = new Set(products.filter((p) => !p.deletedAt).map((p) => p.id))
  return moves.filter((m) => !m.deletedAt && m.type === 'buy' && activeIds.has(m.productId))
}

/**
 * วิเคราะห์ประวัติราคาซื้อต่อหน่วยของสินค้า: เทียบขึ้น/ลงจากครั้งก่อน และติดป้ายราคาต่ำสุด
 */
export function annotatePurchaseHistory(buys = []) {
  const sorted = [...buys].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)))
  const unitPrices = sorted.map((m) => (m.qty > 0 ? r2(m.totalPrice / m.qty) : 0))
  const validPrices = unitPrices.filter((v) => v > 0)
  const minPrice = validPrices.length >= 2 ? Math.min(...validPrices) : null

  return sorted.map((m, i) => {
    const unitPrice = unitPrices[i]
    const prev = i + 1 < sorted.length ? unitPrices[i + 1] : null
    const diff = prev != null && prev > 0 ? r2(unitPrice - prev) : null
    const direction = diff == null ? 'none' : diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat'
    return {
      move: m,
      unitPrice,
      diff,
      direction,
      isLowest: minPrice != null && unitPrice === minPrice,
    }
  })
}

function csvCell(v) {
  if (v == null) return ''
  let s = String(v)
  // ป้องกัน Excel/Google Sheets ตีความเซลล์ข้อความขึ้นต้นด้วย = + - @ เป็นสูตร (Formula Injection)
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`
  }
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * สร้างไฟล์ CSV (UTF-8 BOM) สำหรับเปิดใน Excel / Google Sheets ภาษาไทยไม่เพี้ยน
 */
export function buildReportCsv({
  gardenName = 'สวนของฉัน',
  rangeLabel = '',
  buysTotal = 0,
  rep,
  lines = [],
  from,
  to,
  activities = [],
  types = [],
  products = [],
  plots = [],
}) {
  const out = []
  const pushRow = (cols) => out.push(cols.map(csvCell).join(','))

  pushRow(['รายงานต้นทุนสวน', gardenName])
  pushRow(['ช่วงเวลา', rangeLabel])
  pushRow(['ต้นทุนทั้งหมด (บาท)', r2(rep?.total || 0)])
  pushRow(['ซื้อของเข้าในช่วงเดียวกัน (บาท)', r2(buysTotal)])
  pushRow([])

  pushRow(['สรุปต้นทุนต่อแปลง'])
  pushRow(['แปลง', 'พื้นที่ (ตร.ม.)', 'ต้นทุนรวม (บาท)', 'บาทต่อไร่'])
  for (const r of rep?.rows || []) {
    if (r.total <= 0 && r.deleted) continue
    pushRow([
      r.deleted ? `${r.name} (ลบแล้ว)` : r.name,
      r.areaSqm ? Math.round(r.areaSqm) : '',
      r2(r.total),
      r.perRai != null ? r2(r.perRai) : '',
    ])
  }
  pushRow([])

  const actById = new Map(activities.map((a) => [a.id, a]))
  const typeById = new Map(types.map((t) => [t.id, t]))
  const prodById = new Map(products.map((p) => [p.id, p]))
  const plotById = new Map(plots.map((p) => [p.id, p]))

  pushRow(['รายการต้นทุนละเอียด'])
  pushRow(['วันที่', 'แปลง', 'ประเภทงาน', 'หมวด', 'สินค้า/รายการ', 'จำนวนเงิน (บาท)', 'หมายเหตุ'])
  const scoped = lines
    .filter((l) => (!from || l.date >= from) && (!to || l.date <= to))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

  for (const l of scoped) {
    const act = actById.get(l.activityId)
    const t = act ? typeById.get(act.typeId) : null
    const prod = l.productId ? prodById.get(l.productId) : null
    const plot = plotById.get(l.plotId)
    const plotName = l.plotId === GARDEN_KEY
      ? GARDEN_NAME
      : plot ? (plot.deletedAt ? `${plot.name} (ลบแล้ว)` : plot.name) : 'แปลงที่ไม่พบ'
    pushRow([
      l.date,
      plotName,
      t?.name || 'งานในสวน',
      l.category,
      prod ? prod.name : l.category,
      r2(l.amount),
      act?.note || '',
    ])
  }

  return `\uFEFF${out.join('\r\n')}\r\n`
}
