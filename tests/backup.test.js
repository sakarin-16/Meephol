import 'fake-indexeddb/auto'
import { test, expect, beforeEach } from 'vitest'
import { db, seedIfEmpty } from '../src/db/db.js'
import { insert } from '../src/db/repo.js'
import { exportAll, importAll, validateBackup } from '../src/lib/backup.js'

let g
beforeEach(async () => {
  await db.delete()
  await db.open()
  g = await seedIfEmpty()
})

test('round-trips all tables including photos', async () => {
  const p = await insert('plots', { gardenId: g, name: 'A', latlngs: [[1, 2], [3, 4], [5, 6]] })
  await insert('photos', { gardenId: g, activityId: 'x', blob: new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/jpeg' }) })
  await db.settings.put({ key: 'theme', value: 'dark' })
  const backup = JSON.parse(JSON.stringify(await exportAll()))
  expect(backup.app).toBe('meephon')
  expect(typeof backup.tables.photos[0].blob).toBe('string')

  await db.plots.clear()
  await db.photos.clear()
  await importAll(backup)

  expect((await db.plots.get(p.id)).latlngs).toEqual([[1, 2], [3, 4], [5, 6]])
  const photo = (await db.photos.toArray())[0]
  expect(photo.blob.type).toBe('image/jpeg')
  expect([...new Uint8Array(await photo.blob.arrayBuffer())]).toEqual([1, 2, 3, 250])
  expect((await db.settings.get('theme')).value).toBe('dark')
  expect(await db.activityTypes.count()).toBe(8)
})

test('rejects invalid backup without touching data', async () => {
  await insert('plots', { gardenId: g, name: 'A' })
  await expect(importAll({ app: 'other' })).rejects.toThrow('ไฟล์นี้ไม่ใช่ไฟล์สำรองของมีผล')
  expect(await db.plots.count()).toBe(1)
})

test('validateBackup explains what is wrong', () => {
  expect(validateBackup(null).ok).toBe(false)
  expect(validateBackup({ app: 'meephon', version: 1, tables: { gardens: 'x' } }).error).toBe('ไฟล์สำรองเสียหาย')
  expect(validateBackup({ app: 'meephon', version: 99, tables: { gardens: [{ id: 'a' }] } }).error).toMatch('รุ่นใหม่กว่า')
  expect(validateBackup({ app: 'meephon', version: 1, tables: { gardens: [] } }).error).toBe('ไฟล์สำรองไม่มีข้อมูลสวน')
  expect(validateBackup({ app: 'meephon', version: 1, tables: { gardens: [{ id: 'a' }] } }).ok).toBe(true)
})

test('failed import rolls back and keeps current data', async () => {
  await insert('plots', { gardenId: g, name: 'keep me' })
  const bad = { app: 'meephon', version: 1, tables: { gardens: [{ id: 'g2', gardenId: 'g2' }], plots: [{ name: 'no id' }] } }
  await expect(importAll(bad)).rejects.toThrow()
  expect((await db.plots.toArray()).map((p) => p.name)).toEqual(['keep me'])
  expect(await db.gardens.count()).toBe(1)
})

test('exportAll and importAll strip device-bound auth keys so restore is never wiped in guest mode', async () => {
  await db.settings.put({ key: 'lastUserId', value: 'user-old' })
  await db.settings.put({ key: 'lastSyncAt', value: Date.now() })
  await db.settings.put({ key: 'theme', value: 'dark' })

  const exported = await exportAll()
  const exportedKeys = exported.tables.settings.map((s) => s.key)
  expect(exportedKeys).not.toContain('lastUserId')
  expect(exportedKeys).not.toContain('lastSyncAt')
  expect(exportedKeys).toContain('theme')

  // Simulate legacy backup JSON that still included lastUserId & lastSyncAt
  const legacyBackup = structuredClone(exported)
  legacyBackup.tables.settings.push(
    { key: 'lastUserId', value: 'user-old' },
    { key: 'lastSyncAt', value: 1700000000000 },
  )
  await importAll(legacyBackup)
  expect(await db.settings.get('lastUserId')).toBeUndefined()
  expect(await db.settings.get('lastSyncAt')).toBeUndefined()
  expect((await db.settings.get('theme')).value).toBe('dark')
  expect((await db.settings.get('activeGardenId')).value).toBe(g)

  // ทดสอบ bumpUpdatedAt สำหรับการกู้คืนตอนล็อกอิน (ป้องกันคลาวด์เขียนทับกลับ)
  const oldBackup = structuredClone(exported)
  oldBackup.tables.gardens[0].updatedAt = 1000
  const before = Date.now()
  await importAll(oldBackup, { bumpUpdatedAt: true })
  expect((await db.gardens.get(g)).updatedAt).toBeGreaterThanOrEqual(before)
})
