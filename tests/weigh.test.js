import { test, expect } from 'vitest'
import { pressKey, netWeight, canAdd, round2, sessionTotals } from '../src/lib/weigh.js'

test('keypad allows one decimal point', () => {
  expect(pressKey('2', '.')).toBe('2.')
  expect(pressKey('2.5', '.')).toBe('2.5')
})

test('keypad allows at most 2 decimals', () => {
  expect(pressKey('2.55', '1')).toBe('2.55')
  expect(pressKey('2.5', '1')).toBe('2.51')
})

test('keypad drops the leading zero and caps integer digits at 4', () => {
  expect(pressKey('0', '7')).toBe('7')
  expect(pressKey('0', '.')).toBe('0.')
  expect(pressKey('1234', '5')).toBe('1234')
})

test('delete falls back to 0', () => {
  expect(pressKey('7', 'del')).toBe('0')
  expect(pressKey('2.5', 'del')).toBe('2.')
})

test('net weight never goes below 0', () => {
  expect(netWeight(25.5, 3)).toBe(22.5)
  expect(netWeight(2, 3)).toBe(0)
  expect(netWeight(10.005, 0)).toBe(10.01)
})

test('cannot add a zero basket', () => {
  expect(canAdd(0)).toBe(false)
  expect(canAdd(0.1)).toBe(true)
})

test('session totals per grade and overall', () => {
  const s = {
    grades: [{ id: 'A', name: 'A', pricePerKg: 150 }, { id: 'B', name: 'B', pricePerKg: 100 }],
    baskets: [{ gradeId: 'A', scaleKg: 25.5, tareKg: 3 }, { gradeId: 'A', scaleKg: 31.2, tareKg: 3 }],
  }
  const t = sessionTotals(s)
  expect(t.kg).toBe(50.7)
  expect(t.amount).toBe(7605)
  expect(t.count).toBe(2)
  expect(t.byGrade).toEqual([{ gradeId: 'A', name: 'A', count: 2, kg: 50.7, pricePerKg: 150, amount: 7605 }])
})

test('rows chunk net weights by 5', () => {
  const baskets = Array.from({ length: 7 }, (_, i) => ({ gradeId: 'A', scaleKg: 10 + i, tareKg: 0 }))
  const t = sessionTotals({ grades: [{ id: 'A', name: 'A', pricePerKg: 0 }], baskets })
  expect(t.rows).toEqual([[10, 11, 12, 13, 14], [15, 16]])
})

test('round2 handles tiny scientific-notation floats without returning NaN', () => {
  expect(round2(1e-7)).toBe(0)
  expect(round2(0.1 + 0.2 - 0.3)).toBe(0)
  expect(netWeight(1.0000001, 1)).toBe(0)
})

test('orphaned gradeId baskets remain visible in byGrade instead of disappearing', () => {
  const t = sessionTotals({
    grades: [{ id: 'A', name: 'เกรด A', pricePerKg: 100 }],
    baskets: [
      { gradeId: 'A', scaleKg: 10, tareKg: 0 },
      { gradeId: 'deleted-grade', scaleKg: 5, tareKg: 0 },
    ],
  })
  expect(t.count).toBe(2)
  expect(t.kg).toBe(15)
  expect(t.byGrade).toHaveLength(2)
  expect(t.byGrade[1].name).toBe('ไม่ระบุเกรด')
  expect(t.byGrade[1].kg).toBe(5)
})
