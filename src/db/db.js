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

export async function setActiveGardenId(id) {
  if (!id) return
  await db.settings.put({ key: 'activeGardenId', value: id })
}

// โหลดสวนที่ใช้งานอยู่ล่าสุด (จำไว้ใน activeGardenId กันสลับสวนแบบสุ่มตาม UUID)
// ถ้ายังไม่มีสวนเลยให้สร้างสวนแรกและประเภทงานเริ่มต้น แล้วคืนค่า gardenId
export async function seedIfEmpty() {
  return db.transaction('rw', db.gardens, db.activityTypes, db.settings, async () => {
    const saved = (await db.settings.get('activeGardenId'))?.value
    if (saved) {
      const match = await db.gardens.get(saved)
      if (match && !match.deletedAt) return match.id
    }
    const activeGardens = await db.gardens.filter((g) => !g.deletedAt).toArray()
    if (activeGardens.length > 0) {
      activeGardens.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0) || String(a.id).localeCompare(String(b.id)))
      const chosen = activeGardens[0].id
      await db.settings.put({ key: 'activeGardenId', value: chosen })
      return chosen
    }
    const garden = stamp({ name: 'สวนของฉัน', center: null, zoom: null })
    garden.gardenId = garden.id
    await db.gardens.add(garden)
    await db.activityTypes.bulkAdd(DEFAULT_TYPES.map((t, i) => stamp({ ...t, gardenId: garden.id, order: i })))
    await db.settings.put({ key: 'activeGardenId', value: garden.id })
    return garden.id
  })
}
