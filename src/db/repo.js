import { db } from './db.js'
import { uuid } from '../lib/uuid.js'

const writeListeners = new Set()
export function onDbWrite(fn) {
  writeListeners.add(fn)
  return () => writeListeners.delete(fn)
}
export function notifyWrite() {
  for (const fn of writeListeners) fn()
}

export async function insert(table, data) {
  const now = Date.now()
  const row = { id: uuid(), createdAt: now, updatedAt: now, deletedAt: null, ...data }
  await db[table].add(row)
  notifyWrite()
  return row
}

export async function update(table, id, patch) {
  await db[table].update(id, { ...patch, updatedAt: Date.now() })
  notifyWrite()
}

export async function softDelete(table, id) {
  const now = Date.now()
  await db[table].update(id, { deletedAt: now, updatedAt: now })
  notifyWrite()
}

// กรองแถวที่ถูกลบออก ใช้กับ Collection ของ Dexie
export const active = (collection) => collection.filter((r) => !r.deletedAt)

export async function getSetting(key, fallback = null) {
  const row = await db.settings.get(key)
  return row ? row.value : fallback
}
export async function setSetting(key, value) {
  await db.settings.put({ key, value, updatedAt: Date.now() })
  if (key === 'theme' || key === 'billLogo' || key === 'weighVoice' || key === 'productCategories') notifyWrite()
}
