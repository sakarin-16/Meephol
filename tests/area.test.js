import { test, expect } from 'vitest'
import { polygonAreaSqm, toRaiNganWa, formatArea } from '../src/lib/area.js'
import { allocateByArea } from '../src/lib/allocate.js'

// สี่เหลี่ยม 100 ม. x 100 ม. ใกล้จันทบุรี (lat 12.6)
const lat0 = 12.6, lng0 = 102.1
const dLat = 100 / 111320
const dLng = 100 / (111320 * Math.cos((lat0 * Math.PI) / 180))
const square100m = [[lat0, lng0], [lat0, lng0 + dLng], [lat0 + dLat, lng0 + dLng], [lat0 + dLat, lng0]]

test('toRaiNganWa splits square metres into Thai units', () => {
  expect(toRaiNganWa(1600 * 2 + 400 + 4 * 35.5)).toEqual({ rai: 2, ngan: 1, wa: 35.5 })
})

test('formatArea omits zero parts and shows a dash for 0', () => {
  expect(formatArea(0)).toBe('—')
  expect(formatArea(1600)).toBe('1 ไร่')
  expect(formatArea(1600 * 2 + 400 + 142)).toBe('2 ไร่ 1 งาน 35.5 ตร.วา')
})

test('polygonAreaSqm is geodesic and needs 3 points', () => {
  expect(Math.abs(polygonAreaSqm(square100m) - 10000)).toBeLessThan(100)
  expect(polygonAreaSqm(square100m.slice(0, 2))).toBe(0)
})

test('allocate proportional to area', () => {
  expect([...allocateByArea(100, [{ id: 'a', areaSqm: 3000 }, { id: 'b', areaSqm: 1000 }])]).toEqual([['a', 75], ['b', 25]])
})

test('allocate equally when any area is missing', () => {
  expect([...allocateByArea(100, [{ id: 'a', areaSqm: 3000 }, { id: 'b', areaSqm: 0 }])]).toEqual([['a', 50], ['b', 50]])
  expect([...allocateByArea(90, [{ id: 'a', areaSqm: 3000 }, { id: 'b' }, { id: 'c', areaSqm: 1 }])]).toEqual([['a', 30], ['b', 30], ['c', 30]])
})

test('allocate with no plots goes to garden', () => {
  expect([...allocateByArea(100, [])]).toEqual([['__garden', 100]])
})

test('allocated parts sum exactly to the amount', () => {
  const m = allocateByArea(100, [{ id: 'a', areaSqm: 1 }, { id: 'b', areaSqm: 1 }, { id: 'c', areaSqm: 1 }])
  const sum = [...m.values()].reduce((s, v) => s + v, 0)
  expect(Math.round(sum * 100)).toBe(10000)
  expect([...m.values()].every((v) => Math.round(v * 100) === v * 100 || Math.abs(Math.round(v * 100) - v * 100) < 1e-6)).toBe(true)
})
