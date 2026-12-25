import { db } from '../db/db.js'

export const BACKUP_VERSION = 1

// คีย์ผูกกับเซสชัน/บัญชีของเครื่องเดิม ห้ามติดมากับไฟล์สำรอง (กันกู้คืนแล้วโดนระบบล้างแคชค้างลบข้อมูลทิ้ง)
const DEVICE_ONLY_SETTINGS = new Set(['lastUserId', 'lastSyncAt', 'lastBackupAt'])

async function blobToDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}`
}

function dataUrlToBlob(url) {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url || '')
  if (!m) throw new Error('ไฟล์สำรองเสียหาย')
  const bin = atob(m[3])
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: m[1] })
}

// ข้อมูลทั้งหมดเป็นออบเจกต์เดียว (รูปแปลงเป็น data URL) พร้อมบันทึกเป็น JSON
export async function exportAll() {
  const tables = {}
  for (const t of db.tables) {
    const rows = await t.toArray()
    if (t.name === 'photos') {
      tables[t.name] = await Promise.all(rows.map(async (r) => ({ ...r, blob: r.blob ? await blobToDataUrl(r.blob) : null })))
    } else if (t.name === 'settings') {
      tables[t.name] = rows.filter((r) => !DEVICE_ONLY_SETTINGS.has(r.key))
    } else {
      tables[t.name] = rows
    }
  }
  return { app: 'meephon', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables }
}

export function validateBackup(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== 'meephon') return { ok: false, error: 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของมีผล' }
  if (typeof obj.version !== 'number' || !obj.tables || typeof obj.tables !== 'object') return { ok: false, error: 'ไฟล์สำรองเสียหาย' }
  if (obj.version > BACKUP_VERSION) return { ok: false, error: 'ไฟล์สำรองมาจากแอปรุ่นใหม่กว่า กรุณาอัปเดตแอปก่อน' }
  const known = new Set(db.tables.map((t) => t.name))
  for (const [name, rows] of Object.entries(obj.tables)) {
    if (known.has(name) && !Array.isArray(rows)) return { ok: false, error: 'ไฟล์สำรองเสียหาย' }
  }
  if (!Array.isArray(obj.tables.gardens) || obj.tables.gardens.length === 0) return { ok: false, error: 'ไฟล์สำรองไม่มีข้อมูลสวน' }
  return { ok: true }
}

// แทนที่ข้อมูลทั้งหมด: ตรวจไฟล์ก่อน แล้วล้าง+ใส่ใหม่ใน transaction เดียว (พังกลางทาง = ย้อนกลับทั้งหมด)
export async function importAll(obj, { bumpUpdatedAt = false } = {}) {
  const v = validateBackup(obj)
  if (!v.ok) throw new Error(v.error)
  const now = Date.now()
  const stampRow = (r) => (bumpUpdatedAt ? { ...r, updatedAt: now } : r)
  const prepared = {}
  for (const t of db.tables) {
    const rows = obj.tables[t.name] || []
    if (t.name === 'photos') {
      prepared[t.name] = rows.map((r) => stampRow({ ...r, blob: r.blob ? dataUrlToBlob(r.blob) : null }))
    } else if (t.name === 'settings') {
      // กรอง lastUserId / lastSyncAt ออกเสมอ (รองรับไฟล์สำรองที่สร้างจากรุ่นเก่าด้วย)
      prepared[t.name] = rows
        .filter((r) => !DEVICE_ONLY_SETTINGS.has(r.key))
        .map((r) => (bumpUpdatedAt ? { ...r, updatedAt: now } : r))
    } else {
      prepared[t.name] = rows.map(stampRow)
    }
  }
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      await t.clear()
      if (prepared[t.name].length) await t.bulkAdd(prepared[t.name])
    }
    const activeGardens = (prepared.gardens || []).filter((g) => !g.deletedAt)
    const savedActive = (prepared.settings || []).find((s) => s.key === 'activeGardenId')?.value
    if (activeGardens.length && !activeGardens.some((g) => g.id === savedActive)) {
      await db.settings.put({ key: 'activeGardenId', value: activeGardens[0].id })
    }
  })
}
