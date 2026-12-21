import { test, expect } from 'vitest'
import { thaiDate, money, todayLocal } from '../src/lib/format.js'

test('thaiDate shows Buddhist-era short date', () => {
  expect(thaiDate('2026-12-20')).toBe('20 ธ.ค. 2569')
  expect(thaiDate('2027-01-05')).toBe('5 ม.ค. 2570')
})

test('money has 2 decimals and separators', () => {
  expect(money(1234.5)).toBe('1,234.50')
  expect(money(-3)).toBe('-3.00')
})

test('todayLocal is a local YYYY-MM-DD string', () => {
  const d = new Date()
  const expected = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  expect(todayLocal()).toBe(expected)
})
