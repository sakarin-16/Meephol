import Dexie from 'dexie'
import { uuid } from '../lib/uuid.js'

export const db = new Dexie('meephon')

const base = 'id, gardenId, deletedAt'
db.version(1).stores({
  gardens: base,
  plots: base,
  trees: `${base}, plotId`,
  activityTypes: `${base}, order`,
  activities: `${base}, date`,
  products: base,
  stockMoves: `${base}, productId, activityId, date`,
  photos: `${base}, activityId`,
  weighSessions: `${base}, status`,
  bills: `${base}, sessionId`,
  settings: 'key',
})

export const DEFAULT_TYPES = [
  { name: 'รดน้ำ', icon: '💧', usesStock: false },
  { name: 'ใส่ปุ๋ย', icon: '🌱', usesStock: true },
  { name: 'พ่นยา', icon: '🧴', usesStock: true },
  { name: 'ตัดแต่งกิ่ง', icon: '✂️', usesStock: false },
  { name: 'กำจัดวัชพืช', icon: '🌿', usesStock: false },
  { name: 'ผสมเกสร/ดูแลดอก', icon: '🌼', usesStock: false },
  { name: 'เก็บเกี่ยว', icon: '🧺', usesStock: false },
  { name: 'อื่น ๆ', icon: '📝', usesStock: false },
]

const stamp = (data) => {
  const now = Date.now()
  return { id: uuid(), createdAt: now, updatedAt: now, deletedAt: null, ...data }
}

// สร้างสวนแรกและประเภทงานเริ่มต้น คืนค่า gardenId
export async function seedIfEmpty() {
  return db.transaction('rw', db.gardens, db.activityTypes, async () => {
    const existing = await db.gardens.filter((g) => !g.deletedAt).first()
    if (existing) return existing.id
    const garden = stamp({ name: 'สวนของฉัน', center: null, zoom: null })
    garden.gardenId = garden.id
    await db.gardens.add(garden)
    await db.activityTypes.bulkAdd(DEFAULT_TYPES.map((t, i) => stamp({ ...t, gardenId: garden.id, order: i })))
    return garden.id
  })
}
