import 'fake-indexeddb/auto'
import { test, expect, beforeEach } from 'vitest'
import { db, seedIfEmpty } from '../src/db/db.js'
import { onDbWrite } from '../src/db/repo.js'
import { addBasket, ensureOpenSession, patchSession, setGradePrice, billSession, deleteBill } from '../src/features/weigh/session.js'

let g
beforeEach(async () => {
  await db.delete()
  await db.open()
  g = await seedIfEmpty()
})

async function sessionWithBasket() {
  const id = await ensureOpenSession(g)
  const s = await db.weighSessions.get(id)
  await patchSession(id, { baskets: [{ id: 'b1', gradeId: s.grades[0].id, scaleKg: 25.5, tareKg: 3 }], grades: s.grades.map((x, i) => (i === 0 ? { ...x, pricePerKg: '150' } : x)) })
  return db.weighSessions.get(id)
}

test('billing the same round twice (double tap) makes one bill', async () => {
  const s = await sessionWithBasket()
  const [a, b] = await Promise.all([billSession(s), billSession(s)])
  expect(a).toBe(b)
  expect(await db.bills.count()).toBe(1)
})

test('the bill uses what is saved, not a stale copy of the round', async () => {
  const stale = await sessionWithBasket()
  await patchSession(stale.id, { seller: 'สวนลุงมี' })
  const billId = await billSession(stale)
  const bill = await db.bills.get(billId)
  expect(bill.snapshot.seller).toBe('สวนลุงมี')
  expect(bill.totals.amount).toBe(3375)
})

test('patchSession, setGradePrice, and billSession notify auto-sync listeners via onDbWrite', async () => {
  let writes = 0
  const unsub = onDbWrite(() => { writes += 1 })
  try {
    const s = await sessionWithBasket()
    expect(writes).toBeGreaterThanOrEqual(1)
    const beforePrice = writes
    await setGradePrice(s.id, s.grades[0].id, '165')
    expect(writes).toBeGreaterThan(beforePrice)
    const beforeBill = writes
    await billSession(s)
    expect(writes).toBeGreaterThan(beforeBill)
  } finally {
    unsub()
  }
})

test('concurrent addBasket calls preserve every basket atomically', async () => {
  const id = await ensureOpenSession(g)
  await Promise.all([addBasket(id, 20), addBasket(id, 25), addBasket(id, 30)])
  const s = await db.weighSessions.get(id)
  expect(s.baskets.map((b) => b.scaleKg).sort((a, b) => a - b)).toEqual([20, 25, 30])
})

test('deleteBill soft-deletes the bill and triggers auto-sync via onDbWrite', async () => {
  const s = await sessionWithBasket()
  const billId = await billSession(s)
  let writes = 0
  const unsub = onDbWrite(() => { writes += 1 })
  try {
    await deleteBill(billId)
    const row = await db.bills.get(billId)
    expect(row.deletedAt).toBeTypeOf('number')
    expect(writes).toBe(1)
    const visible = await db.bills.where({ gardenId: g }).filter((b) => !b.deletedAt).toArray()
    expect(visible).toHaveLength(0)
  } finally {
    unsub()
  }
})
