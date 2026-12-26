import { db } from '../../db/db.js'
import { notifyWrite, softDelete } from '../../db/repo.js'
import { sessionTotals } from '../../lib/weigh.js'
import { uuid } from '../../lib/uuid.js'
import { trackEvent } from '../../lib/analytics.js'

const uid = () => uuid()
const DEFAULT_GRADES = () => [
  { id: uid(), name: 'เกรด A', pricePerKg: '' },
  { id: uid(), name: 'เกรด B', pricePerKg: '' },
  { id: uid(), name: 'ตกเกรด', pricePerKg: '' },
]

// คืนรอบชั่งที่เปิดอยู่ ถ้าไม่มีให้สร้างใหม่โดยใช้ค่าจากรอบล่าสุด (ทำใน transaction กันสร้างซ้ำ)
export function ensureOpenSession(gardenId) {
  return db.transaction('rw', db.weighSessions, async () => {
    const all = await db.weighSessions.where({ gardenId }).filter((s) => !s.deletedAt).toArray()
    const open = all.find((s) => s.status === 'open')
    if (open) return open.id
    const last = all.filter((s) => s.status === 'billed').sort((a, b) => b.billedAt - a.billedAt)[0]
    const grades = last ? last.grades.map((g) => ({ ...g, id: uid() })) : DEFAULT_GRADES()
    const now = Date.now()
    const s = {
      id: uid(), gardenId, status: 'open', createdAt: now, updatedAt: now, deletedAt: null,
      crop: last?.crop || 'ทุเรียน', tareKg: last?.tareKg ?? 0, grades, currentGradeId: grades[0].id,
      baskets: [], seller: last?.seller || '', buyer: last?.buyer || '', note: '', startedAt: now, billedAt: null,
    }
    await db.weighSessions.add(s)
    return s.id
  })
}

export async function patchSession(id, patch) {
  await db.weighSessions.update(id, { ...patch, updatedAt: Date.now() })
  notifyWrite()
}

export async function setGradePrice(sessionId, gradeId, pricePerKg) {
  await db.weighSessions.where('id').equals(sessionId).modify((x) => {
    x.grades = (x.grades || []).map((g) => (g.id === gradeId ? { ...g, pricePerKg } : g))
    x.updatedAt = Date.now()
  })
  notifyWrite()
}

// เพิ่มตะกร้าแบบ atomic ใน transaction เดียว (อ่านแถวล่าสุดจาก DB ก่อน append กันกดรัวแล้วตะกร้าหาย)
export async function addBasket(sessionOrId, scaleKg) {
  const sessionId = typeof sessionOrId === 'string' ? sessionOrId : sessionOrId?.id
  const basket = await db.transaction('rw', db.weighSessions, async () => {
    const s = await db.weighSessions.get(sessionId)
    if (!s || s.deletedAt || s.status !== 'open') return null
    const validGrade = (s.grades || []).some((g) => g.id === s.currentGradeId)
      ? s.currentGradeId
      : (s.grades?.[0]?.id || s.currentGradeId)
    const item = { id: uid(), gradeId: validGrade, scaleKg, tareKg: Number(s.tareKg) || 0, at: Date.now() }
    await db.weighSessions.update(s.id, {
      baskets: [...(s.baskets || []), item],
      updatedAt: Date.now(),
    })
    return item
  })
  if (basket) notifyWrite()
  return basket
}

// ออกบิล: เลขที่ = ปีพ.ศ.2หลัก+เดือน+วัน-ลำดับของวันนั้น
// อ่านรอบจากฐานข้อมูลใน transaction: กดซ้ำได้บิลเดิม และใช้ค่าที่บันทึกล่าสุดเสมอ
export async function billSession(session) {
  return db.transaction('rw', db.weighSessions, db.bills, async () => {
    const s = await db.weighSessions.get(session.id)
    if (s.status !== 'open') {
      const existing = await db.bills.where({ sessionId: s.id }).first()
      if (existing) return existing.id
    }
    const d = new Date()
    const prefix = `${String(d.getFullYear() + 543).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    const sameDay = await db.bills.filter((b) => b.number?.startsWith(prefix)).count()
    const number = `${prefix}-${sameDay + 1}`
    const grades = s.grades.map((g) => ({ ...g, pricePerKg: Number(g.pricePerKg) || 0 }))
    const snapshot = { crop: s.crop, tareKg: s.tareKg, grades, baskets: s.baskets, seller: s.seller, buyer: s.buyer, note: s.note }
    const now = Date.now()
    const bill = {
      id: uid(), gardenId: s.gardenId, sessionId: s.id, number, snapshot,
      totals: sessionTotals({ grades, baskets: s.baskets }), createdAt: now, updatedAt: now, deletedAt: null,
    }
    await db.bills.add(bill)
    await db.weighSessions.update(s.id, { status: 'billed', billedAt: now, updatedAt: now, grades })
    notifyWrite()
    trackEvent('weigh_bill_created')
    return bill.id
  })
}

export async function deleteBill(billId) {
  await softDelete('bills', billId)
}

// แก้ไขราคา/ข้อมูลบิลหลังออกบิลแล้ว โดยล็อกน้ำหนักและตะกร้าเดิมไว้ทั้งหมด + ประทับเวลา editedAt
export async function updateBillDetails(billId, { prices = {}, seller, buyer, crop, note } = {}) {
  const updated = await db.transaction('rw', db.bills, async () => {
    const bill = await db.bills.get(billId)
    if (!bill || bill.deletedAt) return null
    const prev = bill.snapshot || {}
    const grades = (prev.grades || []).map((g) => {
      if (!(g.id in prices)) return g
      const raw = Number(prices[g.id])
      const pricePerKg = Number.isFinite(raw) && raw > 0 ? raw : 0
      return { ...g, pricePerKg }
    })
    const snapshot = {
      ...prev,
      grades,
      seller: seller !== undefined ? String(seller).trim() : (prev.seller || ''),
      buyer: buyer !== undefined ? String(buyer).trim() : (prev.buyer || ''),
      crop: crop !== undefined ? String(crop).trim() : (prev.crop || ''),
      note: note !== undefined ? String(note).trim() : (prev.note || ''),
    }
    const totals = sessionTotals({ grades, baskets: snapshot.baskets || [] })
    const now = Date.now()
    await db.bills.update(billId, { snapshot, totals, editedAt: now, updatedAt: now })
    return { ...bill, snapshot, totals, editedAt: now, updatedAt: now }
  })
  if (updated) notifyWrite()
  return updated
}
