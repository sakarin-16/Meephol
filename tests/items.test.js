import { test, expect } from 'vitest'
import { resolveItem } from '../src/features/today/items.js'

const products = [
  { id: 'live', name: 'ปุ๋ย', unit: 'กระสอบ', subUnit: 'กก.', subPerBase: 50 },
  { id: 'gone', name: 'ยา X', unit: 'ขวด', deletedAt: 5 },
]
const ledgers = new Map([['gone', { onHand: 1, avg: 300, hasPrice: true }]])

test('an item whose product was later deleted still resolves, so editing keeps its use and cost', () => {
  const x = resolveItem({ productId: 'gone', qty: '2', unit: 'ขวด' }, products, ledgers, new Map([['gone', 2]]))
  expect(x.p.id).toBe('gone')
  expect(x.deleted).toBe(true)
  expect(x.base).toBe(2)
  expect(x.est).toBe(600)
  expect(x.short).toBe(false)
})

test('sub-unit quantities convert to the base unit', () => {
  const x = resolveItem({ productId: 'live', qty: '25', unit: 'กก.' }, products, new Map(), new Map())
  expect(x.base).toBe(0.5)
  expect(x.noPrice).toBe(true)
  expect(x.deleted).toBe(false)
})

test('an unknown product resolves to nothing', () => {
  expect(resolveItem({ productId: 'x', qty: '1' }, products, new Map(), new Map()).p).toBe(null)
})
