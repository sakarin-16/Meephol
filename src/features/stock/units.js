import { num } from '../../lib/format.js'
import { METRIC, METRIC_PARTNER } from '../../lib/stock.js'

export const DEFAULT_PRODUCT_CATEGORIES = ['ปุ๋ย', 'ยาและสารเคมี']
export const PRODUCT_CATEGORIES = ['ปุ๋ย', 'ยาและสารเคมี', 'อื่น ๆ']
// สินค้าใหม่เลือกได้แค่ 4 หน่วยนี้ (เก็บแบบย่อ แสดงบนปุ่มแบบเต็ม) สินค้าเก่าที่ใช้หน่วยอื่นยังใช้ได้ตามเดิม
export const UNITS = ['กก.', 'กรัม', 'ลิตร', 'มล.']
export const UNIT_LABEL = { 'กก.': 'กิโลกรัม', 'กรัม': 'กรัม', 'ลิตร': 'ลิตร', 'มล.': 'มิลลิลิตร' }

/**
 * รวมหมวดมาตรฐาน + หมวดที่ผู้ใช้เพิ่มเอง (จากสินค้าที่มีอยู่และที่เคยบันทึกไว้)
 * เรียง: ปุ๋ย, ยาและสารเคมี, [หมวดที่ผู้ใช้เพิ่มเองเรียงตาม ก-ฮ], อื่น ๆ
 */
export function collectCategories(products = [], saved = []) {
  const extras = new Set()
  for (const raw of [...(saved || []), ...(products || []).map((p) => p?.category)]) {
    const c = String(raw || '').trim()
    if (!c || DEFAULT_PRODUCT_CATEGORIES.includes(c) || c === 'อื่น ๆ') continue
    extras.add(c)
  }
  return [
    ...DEFAULT_PRODUCT_CATEGORIES,
    ...[...extras].sort((a, b) => a.localeCompare(b, 'th')),
    'อื่น ๆ',
  ]
}

export function unitsOf(p) {
  if (METRIC[p?.unit]) return [p.unit, METRIC_PARTNER[p.unit]]
  return p?.subUnit && p?.subPerBase > 0 ? [p.unit, p.subUnit] : [p?.unit].filter(Boolean)
}

// "3.5 กระสอบ (175 กก.)" · "0.25 กก. (250 กรัม)"
export function fmtQty(q, p, { sub = true } = {}) {
  const main = `${num(q)} ${p?.unit || ''}`.trim()
  const m = METRIC[p?.unit]
  if (m) {
    const small = METRIC_PARTNER[p.unit]
    return sub && m[1] > 1 && q > 0 && q < 1 ? `${main} (${num(q * m[1])} ${small})` : main
  }
  if (sub && p?.subUnit && p?.subPerBase > 0 && q % 1 !== 0) return `${main} (${num(q * p.subPerBase)} ${p.subUnit})`
  return main
}
