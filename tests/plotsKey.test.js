import { test, expect } from 'vitest'
import { plotsKey } from '../src/lib/plotsKey.js'

const a = { id: 'a', name: 'หน้าบ้าน', color: '#f00', updatedAt: 1, latlngs: [[1, 2], [3, 4], [5, 6]] }

test('plotsKey is the same for a new array with the same plots (map must not redraw while reshaping)', () => {
  expect(plotsKey([{ ...a }])).toBe(plotsKey([{ ...a }]))
})

test('plotsKey changes when a plot is saved, added or removed', () => {
  const k = plotsKey([a])
  expect(plotsKey([{ ...a, updatedAt: 2 }])).not.toBe(k)
  expect(plotsKey([a, { ...a, id: 'b' }])).not.toBe(k)
  expect(plotsKey([])).not.toBe(k)
})
