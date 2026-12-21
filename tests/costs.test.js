import { test, expect } from 'vitest'
import { activityCostLines, costReport } from '../src/lib/costs.js'

let t = 0
const row = (o) => ({ createdAt: ++t, deletedAt: null, ...o })
const products = [row({ id: 'fert', category: 'ปุ๋ย' }), row({ id: 'chem', category: 'ยาและสารเคมี' })]
const plots = [row({ id: 'A', name: 'แปลง A', areaSqm: 4800 }), row({ id: 'B', name: 'แปลง B', areaSqm: 1600 })]
const buy = row({ id: 'b1', productId: 'fert', type: 'buy', date: '2026-01-01', qty: 10, totalPrice: 8000 })

const sumBy = (lines, key, val) => lines.filter((l) => l[key] === val).reduce((s, l) => s + l.amount, 0)

test('fertilizer use on two plots splits by area into ปุ๋ย', () => {
  const act = row({ id: 'a1', date: '2026-01-05', plotIds: ['A', 'B'] })
  const use = row({ id: 'u1', productId: 'fert', type: 'use', date: '2026-01-05', qty: 2, activityId: 'a1' })
  const lines = activityCostLines({ activities: [act], moves: [buy, use], products, plots })
  expect(lines.every((l) => l.category === 'ปุ๋ย')).toBe(true)
  expect(sumBy(lines, 'plotId', 'A')).toBe(1200)
  expect(sumBy(lines, 'plotId', 'B')).toBe(400)
})

test('extraCost lands in ค่าใช้จ่ายอื่น', () => {
  const act = row({ id: 'a1', date: '2026-01-05', plotIds: ['A'], extraCost: 350 })
  const lines = activityCostLines({ activities: [act], moves: [], products, plots })
  expect(lines).toEqual([expect.objectContaining({ plotId: 'A', category: 'ค่าใช้จ่ายอื่น', amount: 350 })])
})

test('activity with no plots goes to ส่วนกลางของสวน', () => {
  const act = row({ id: 'a1', date: '2026-01-05', plotIds: [], extraCost: 100 })
  const lines = activityCostLines({ activities: [act], moves: [], products, plots })
  const rep = costReport(lines, { from: '2026-01-01', to: '2026-12-31', plots })
  const g = rep.rows.find((r) => r.plotId === '__garden')
  expect(g.name).toBe('ส่วนกลางของสวน')
  expect(g.total).toBe(100)
})

test('deleted activity and its moves cost nothing', () => {
  const act = row({ id: 'a1', date: '2026-01-05', plotIds: ['A'], extraCost: 100, deletedAt: 9 })
  const use = row({ id: 'u1', productId: 'fert', type: 'use', date: '2026-01-05', qty: 2, activityId: 'a1' })
  expect(activityCostLines({ activities: [act], moves: [buy, use], products, plots })).toEqual([])
})

test('deleted plot still reported with deleted: true', () => {
  const gone = [...plots, row({ id: 'C', name: 'แปลง C', areaSqm: 1600, deletedAt: 5 })]
  const act = row({ id: 'a1', date: '2026-01-05', plotIds: ['C'], extraCost: 200 })
  const lines = activityCostLines({ activities: [act], moves: [], products, plots: gone })
  const rep = costReport(lines, { from: '2026-01-01', to: '2026-12-31', plots: gone })
  const c = rep.rows.find((r) => r.plotId === 'C')
  expect(c.deleted).toBe(true)
  expect(c.total).toBe(200)
  expect(c.perRai).toBe(200)
})

test('perRai is null when area is 0', () => {
  const p0 = [row({ id: 'Z', name: 'Z', areaSqm: 0 })]
  const act = row({ id: 'a1', date: '2026-01-05', plotIds: ['Z'], extraCost: 50 })
  const rep = costReport(activityCostLines({ activities: [act], moves: [], products, plots: p0 }), { from: '2026-01-01', to: '2026-12-31', plots: p0 })
  expect(rep.rows.find((r) => r.plotId === 'Z').perRai).toBeNull()
})

test('date filter is inclusive and monthly sums match total', () => {
  const acts = [
    row({ id: 'a1', date: '2026-01-01', plotIds: ['A'], extraCost: 10 }),
    row({ id: 'a2', date: '2026-03-31', plotIds: ['A'], extraCost: 20 }),
    row({ id: 'a3', date: '2026-04-01', plotIds: ['A'], extraCost: 40 }),
  ]
  const lines = activityCostLines({ activities: acts, moves: [], products, plots })
  const rep = costReport(lines, { from: '2026-01-01', to: '2026-03-31', plots })
  const a = rep.rows.find((r) => r.plotId === 'A')
  expect(a.total).toBe(30)
  expect(rep.monthly[0]).toBe(10)
  expect(rep.monthly[2]).toBe(20)
  expect(rep.monthly.reduce((s, v) => s + v, 0)).toBe(rep.total)
})

test('rows sorted by total, plots with no cost included with 0', () => {
  const act = row({ id: 'a1', date: '2026-01-05', plotIds: ['B'], extraCost: 10 })
  const rep = costReport(activityCostLines({ activities: [act], moves: [], products, plots }), { from: '2026-01-01', to: '2026-12-31', plots })
  expect(rep.rows.map((r) => [r.plotId, r.total])).toEqual([['B', 10], ['A', 0]])
})
