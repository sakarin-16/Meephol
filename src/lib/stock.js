// สมุดบัญชีสต็อกแบบราคาเฉลี่ยเคลื่อนที่ (moving average)
// คำนวณใหม่ทั้งหมดทุกครั้งจากรายการเคลื่อนไหว เพื่อให้การแก้ย้อนหลังถูกต้องเสมอ

const r6 = (n) => Math.round(n * 1e6) / 1e6

// วันเดียวกัน: ซื้อเข้า/ปรับยอดก่อน แล้วค่อยใช้ (บันทึกเป็นรายวัน ลำดับที่กรอกไม่ควรเปลี่ยนต้นทุน)
const rank = (m) => (m.type === 'use' ? 1 : 0)

export function sortMoves(moves) {
  return moves
    .filter((m) => !m.deletedAt)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : rank(a) - rank(b) || (a.createdAt ?? 0) - (b.createdAt ?? 0)))
}

export function computeLedger(moves) {
  let onHand = 0
  let avg = 0
  let hasPrice = false
  let lastBuyAt = null
  const costs = new Map()
  const timeline = []

  for (const m of sortMoves(moves)) {
    const qty = Number(m.qty) || 0
    if (m.type === 'buy') {
      const total = Number(m.totalPrice) || 0
      if (onHand <= 0 || !hasPrice) avg = qty > 0 ? total / qty : avg
      else avg = (onHand * avg + total) / (onHand + qty)
      onHand += qty
      hasPrice = true
      lastBuyAt = m.date
    } else if (m.type === 'use') {
      costs.set(m.id, hasPrice ? { cost: r6(qty * avg), noPrice: false } : { cost: 0, noPrice: true })
      onHand -= qty
    } else if (m.type === 'adjust') {
      onHand += qty
    }
    onHand = r6(onHand)
    avg = r6(avg)
    timeline.push({ moveId: m.id, onHandAfter: onHand, avgAfter: avg })
  }

  return { onHand, avg, value: r6(Math.max(0, onHand) * avg), lastBuyAt, hasPrice, costs, timeline }
}

// หน่วยเมตริก: [ชนิด, จำนวนหน่วยเล็กสุดต่อ 1 หน่วยนี้] — กก.↔กรัม และ ลิตร↔มล. แปลงกันได้เอง
export const METRIC = { 'กก.': ['mass', 1000], 'กรัม': ['mass', 1], 'ลิตร': ['vol', 1000], 'มล.': ['vol', 1] }
export const METRIC_PARTNER = { 'กก.': 'กรัม', 'กรัม': 'กก.', 'ลิตร': 'มล.', 'มล.': 'ลิตร' }

// แปลงจำนวนที่กรอกเป็นหน่วยหลักของสินค้า
export function toBase(qty, enteredUnit, product) {
  const q = Number(qty) || 0
  const from = METRIC[enteredUnit]
  const to = METRIC[product?.unit]
  if (from && to && from[0] === to[0]) return Math.round((q * from[1]) / to[1] * 1e9) / 1e9
  if (product?.subUnit && enteredUnit === product.subUnit && product.subPerBase > 0) return q / product.subPerBase
  return q
}

// จัดกลุ่มรายการตามสินค้า แล้วคำนวณสมุดบัญชีของแต่ละตัว
export function ledgersByProduct(moves) {
  const groups = new Map()
  for (const m of moves) {
    if (!groups.has(m.productId)) groups.set(m.productId, [])
    groups.get(m.productId).push(m)
  }
  const out = new Map()
  for (const [pid, list] of groups) out.set(pid, computeLedger(list))
  return out
}
