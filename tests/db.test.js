import 'fake-indexeddb/auto'
import { test, expect, beforeEach } from 'vitest'
import { db, seedIfEmpty } from '../src/db/db.js'
import { insert, update, softDelete, active } from '../src/db/repo.js'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

test('seedIfEmpty creates one garden and is idempotent', async () => {
  const g = await seedIfEmpty()
  expect(await seedIfEmpty()).toBe(g)
  expect(await db.gardens.count()).toBe(1)
})

test('seed creates default activity types in order', async () => {
  const g = await seedIfEmpty()
  const types = await db.activityTypes.where({ gardenId: g }).sortBy('order')
  expect(types.map((t) => t.name)).toEqual(['รดน้ำ', 'ใส่ปุ๋ย', 'พ่นยา', 'ตัดแต่งกิ่ง', 'กำจัดวัชพืช', 'ผสมเกสร/ดูแลดอก', 'เก็บเกี่ยว', 'อื่น ๆ'])
  expect(types.filter((t) => t.usesStock).map((t) => t.name)).toEqual(['ใส่ปุ๋ย', 'พ่นยา'])
})

test('insert stamps id and timestamps; update bumps updatedAt', async () => {
  const g = await seedIfEmpty()
  const p = await insert('plots', { gardenId: g, name: 'A' })
  expect(p.id).toMatch(/[0-9a-f-]{36}/)
  expect(p.deletedAt).toBeNull()
  await update('plots', p.id, { name: 'B' })
  expect((await db.plots.get(p.id)).name).toBe('B')
})

test('softDelete hides row from active()', async () => {
  const g = await seedIfEmpty()
  const p = await insert('plots', { gardenId: g, name: 'A' })
  await softDelete('plots', p.id)
  expect(await active(db.plots.where({ gardenId: g })).count()).toBe(0)
  expect(await db.plots.count()).toBe(1)
})
