import { test, expect } from 'vitest'
import { fitSize } from '../src/lib/logo.js'

// โลโก้หัวบิลถูกย่อให้ไม่เกิน 640×320 (คมพอสำหรับ PDF แต่ไม่กินที่ในเครื่อง)
test('a big wide logo shrinks to fit 640 wide, keeping its shape', () => {
  expect(fitSize(3000, 1000)).toEqual({ w: 640, h: 213 })
})

test('a tall logo is limited by height', () => {
  expect(fitSize(800, 1600)).toEqual({ w: 160, h: 320 })
})

test('a small logo is never enlarged', () => {
  expect(fitSize(200, 100)).toEqual({ w: 200, h: 100 })
})
