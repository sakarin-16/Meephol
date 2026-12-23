import { describe, it, expect } from 'vitest'
import { filterProducts, sortProductsTh } from '../src/lib/productFilter.js'

const SAMPLE = [
  { id: '1', name: 'สาหร่ายแดง วิกอร์ อัลตร้า (Vigor Ultra)', category: 'ปุ๋ย', note: 'บำรุงใบ' },
  { id: '2', name: '13-0-46', category: 'ปุ๋ย', note: '' },
  { id: '3', name: 'ฆ่าแมลง กานโต้ (Kanto) ฟิโพรนิล (Fipronil)', category: 'ยาและสารเคมี', note: '' },
  { id: '4', name: '0-52-34', category: 'ปุ๋ย', note: 'เปิดตาดอก' },
  { id: '5', name: '8-24-24', category: 'ปุ๋ย', note: '' },
  { id: '6', name: 'ฆ่าเชื้อรา คาบริโอ ดูโอ (Metiram)', category: 'ยาและสารเคมี', note: '' },
]

describe('sortProductsTh', () => {
  it('sorts formulas numerically and Thai/English names alphabetically without mutating input', () => {
    const before = SAMPLE.map((p) => p.id)
    const sorted = sortProductsTh(SAMPLE)
    expect(SAMPLE.map((p) => p.id)).toEqual(before)
    expect(sorted.map((p) => p.name)).toEqual([
      '0-52-34',
      '8-24-24',
      '13-0-46',
      'ฆ่าเชื้อรา คาบริโอ ดูโอ (Metiram)',
      'ฆ่าแมลง กานโต้ (Kanto) ฟิโพรนิล (Fipronil)',
      'สาหร่ายแดง วิกอร์ อัลตร้า (Vigor Ultra)',
    ])
  })
})

describe('filterProducts', () => {
  it('supports case-insensitive multi-token search across name, category, and note', () => {
    expect(filterProducts(SAMPLE, 'fipronil').map((p) => p.id)).toEqual(['3'])
    expect(filterProducts(SAMPLE, 'ฆ่าแมลง กานโต้').map((p) => p.id)).toEqual(['3'])
    expect(filterProducts(SAMPLE, 'เปิดตาดอก').map((p) => p.id)).toEqual(['4'])
    expect(filterProducts(SAMPLE, 'VIGOR').map((p) => p.id)).toEqual(['1'])
  })

  it('filters by category and keeps alphabetical order', () => {
    const res = filterProducts(SAMPLE, '', 'ปุ๋ย')
    expect(res.map((p) => p.id)).toEqual(['4', '5', '2', '1'])
  })
})
