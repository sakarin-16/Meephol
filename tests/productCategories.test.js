import { describe, it, expect } from 'vitest'
import { collectCategories } from '../src/features/stock/units.js'
import { fitPhotoSize } from '../src/lib/productPhoto.js'

describe('collectCategories', () => {
  it('returns default categories followed by อื่น ๆ when no custom ones exist', () => {
    expect(collectCategories([], [])).toEqual(['ปุ๋ย', 'ยาและสารเคมี', 'อื่น ๆ'])
  })

  it('merges custom categories from products and saved settings in Thai alphabetical order before อื่น ๆ', () => {
    const products = [{ category: 'ฮอร์โมน' }, { category: 'ปุ๋ย' }, { category: 'สารจับใบ' }]
    const saved = ['ชีวภัณฑ์', 'ฮอร์โมน', '  ']
    expect(collectCategories(products, saved)).toEqual([
      'ปุ๋ย',
      'ยาและสารเคมี',
      'ชีวภัณฑ์',
      'สารจับใบ',
      'ฮอร์โมน',
      'อื่น ๆ',
    ])
  })
})

describe('fitPhotoSize', () => {
  it('scales down large photos while preserving aspect ratio', () => {
    expect(fitPhotoSize(1600, 1200, 640)).toEqual({ w: 640, h: 480 })
    expect(fitPhotoSize(400, 300, 640)).toEqual({ w: 400, h: 300 })
  })
})
