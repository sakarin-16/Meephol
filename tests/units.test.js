import { test, expect } from 'vitest'
import { UNITS, UNIT_LABEL, unitsOf, fmtQty } from '../src/features/stock/units.js'
import { toBase } from '../src/lib/stock.js'

const kg = { unit: 'กก.' }
const g = { unit: 'กรัม' }
const L = { unit: 'ลิตร' }
const ml = { unit: 'มล.' }
const sack = { unit: 'กระสอบ', subUnit: 'กก.', subPerBase: 50 }

test('new products choose only kilogram, gram, litre or millilitre', () => {
  expect(UNITS).toEqual(['กก.', 'กรัม', 'ลิตร', 'มล.'])
  expect(UNITS.map((u) => UNIT_LABEL[u])).toEqual(['กิโลกรัม', 'กรัม', 'ลิตร', 'มิลลิลิตร'])
})

test('a metric product can be logged in its unit or its partner unit', () => {
  expect(unitsOf(kg)).toEqual(['กก.', 'กรัม'])
  expect(unitsOf(g)).toEqual(['กรัม', 'กก.'])
  expect(unitsOf(L)).toEqual(['ลิตร', 'มล.'])
  expect(unitsOf(ml)).toEqual(['มล.', 'ลิตร'])
})

test('grams and kilograms convert both ways', () => {
  expect(toBase(250, 'กรัม', kg)).toBe(0.25)
  expect(toBase(2, 'กก.', kg)).toBe(2)
  expect(toBase(1.5, 'กก.', g)).toBe(1500)
  expect(toBase(0.3, 'กก.', g)).toBe(300)
})

test('millilitres and litres convert both ways', () => {
  expect(toBase(500, 'มล.', L)).toBe(0.5)
  expect(toBase(0.2, 'ลิตร', ml)).toBe(200)
})

test('a weight is never turned into a volume', () => {
  expect(toBase(3, 'มล.', kg)).toBe(3)
})

test('products made with the old units keep working', () => {
  expect(unitsOf(sack)).toEqual(['กระสอบ', 'กก.'])
  expect(toBase(25, 'กก.', sack)).toBe(0.5)
  expect(unitsOf({ unit: 'ขวด' })).toEqual(['ขวด'])
})

test('a part of a kilogram or litre also shows in grams or millilitres', () => {
  expect(fmtQty(0.25, kg)).toBe('0.25 กก. (250 กรัม)')
  expect(fmtQty(3, kg)).toBe('3 กก.')
  expect(fmtQty(1500, g)).toBe('1,500 กรัม')
  expect(fmtQty(0.5, L)).toBe('0.5 ลิตร (500 มล.)')
})
