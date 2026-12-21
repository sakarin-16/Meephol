import { test, expect } from 'vitest'
import { computeLedger, toBase } from '../src/lib/stock.js'

let t = 0
const mv = (o) => ({ id: o.id ?? `m${++t}`, productId: 'p', createdAt: ++t, deletedAt: null, ...o })
const buy = (date, qty, totalPrice, extra = {}) => mv({ type: 'buy', date, qty, totalPrice, ...extra })
const use = (date, qty, extra = {}) => mv({ type: 'use', date, qty, activityId: 'a', ...extra })
const adj = (date, qty) => mv({ type: 'adjust', date, qty })

test('moving average on buys', () => {
  const L = computeLedger([buy('2026-01-01', 3, 2400), buy('2026-01-02', 2, 1800)])
  expect(L.onHand).toBe(5)
  expect(L.avg).toBe(840)
  expect(L.value).toBe(4200)
})

test('use costs at avg at that moment', () => {
  const u = use('2026-01-03', 2, { id: 'u1' })
  const L = computeLedger([buy('2026-01-01', 3, 2400), buy('2026-01-02', 2, 1800), u])
  expect(L.costs.get('u1')).toEqual({ cost: 1680, noPrice: false })
  expect(L.onHand).toBe(3)
  expect(L.avg).toBe(840)
})

test('recomputes later use costs when an earlier buy is edited', () => {
  const b1 = buy('2026-01-01', 3, 2400, { id: 'b1' })
  const moves = [b1, buy('2026-01-02', 2, 1800), use('2026-01-03', 2, { id: 'u1' })]
  expect(computeLedger(moves).costs.get('u1').cost).toBe(1680)
  const edited = moves.map((m) => (m.id === 'b1' ? { ...m, totalPrice: 3000 } : m))
  expect(computeLedger(edited).costs.get('u1').cost).toBe(1920)
})

test('order by date then createdAt, not insertion', () => {
  const u = use('2026-02-10', 1, { id: 'u1', createdAt: 1 })
  const b = buy('2026-02-01', 2, 200, { createdAt: 99 })
  expect(computeLedger([u, b]).costs.get('u1')).toEqual({ cost: 100, noPrice: false })
})

test('use before any buy: cost 0, noPrice true, onHand -2', () => {
  const L = computeLedger([use('2026-01-01', 2, { id: 'u1' })])
  expect(L.costs.get('u1')).toEqual({ cost: 0, noPrice: true })
  expect(L.onHand).toBe(-2)
})

test('overuse goes negative and costs at last avg', () => {
  const L = computeLedger([buy('2026-01-01', 1, 100), use('2026-01-02', 3, { id: 'u1' })])
  expect(L.costs.get('u1').cost).toBe(300)
  expect(L.onHand).toBe(-2)
})

test('buy while negative: avg resets to buy unit price', () => {
  const L = computeLedger([buy('2026-01-01', 1, 100), use('2026-01-02', 3), buy('2026-01-03', 5, 500)])
  expect(L.avg).toBe(100)
  expect(L.onHand).toBe(3)
})

test('adjust changes onHand only', () => {
  const L = computeLedger([buy('2026-01-01', 4, 400), adj('2026-01-02', -1)])
  expect(L.onHand).toBe(3)
  expect(L.avg).toBe(100)
})

test('deleted moves are ignored', () => {
  const L = computeLedger([buy('2026-01-01', 4, 400), buy('2026-01-02', 4, 4000, { deletedAt: 5 })])
  expect(L.onHand).toBe(4)
  expect(L.avg).toBe(100)
})

test('toBase converts sub-unit', () => {
  const p = { unit: 'กระสอบ', subUnit: 'กก.', subPerBase: 50 }
  expect(toBase(25, 'กก.', p)).toBe(0.5)
  expect(toBase(2, 'กระสอบ', p)).toBe(2)
})

test('same-day buy prices a use logged earlier that day, whatever order they were entered in', () => {
  const u = use('2026-03-05', 1, { id: 'u', createdAt: 1 })
  const b = buy('2026-03-05', 2, 1000, { createdAt: 50 })
  const L = computeLedger([u, b])
  expect(L.costs.get('u')).toEqual({ cost: 500, noPrice: false })
  // re-saving the use later (new createdAt) must not change its cost
  expect(computeLedger([b, { ...u, createdAt: 999 }]).costs.get('u')).toEqual({ cost: 500, noPrice: false })
})
