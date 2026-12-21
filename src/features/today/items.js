import { toBase } from '../../lib/stock.js'
import { toNum } from '../../components/ui.jsx'
import { unitsOf } from '../stock/units.js'

// แปลงรายการของที่ใช้ในฟอร์มเป็นจำนวนหน่วยหลัก + ประมาณต้นทุน
// products ต้องรวมสินค้าที่ลบแล้ว เพื่อให้การแก้งานเก่าไม่ทิ้งของที่ใช้ไปแล้ว
export function resolveItem(it, products, ledgers, ownUse) {
  const p = products.find((x) => x.id === it.productId)
  if (!p) return { p: null }
  const unit = unitsOf(p).includes(it.unit) ? it.unit : p.unit
  const base = toBase(toNum(it.qty), unit, p)
  const L = ledgers.get(p.id)
  const available = (L?.onHand || 0) + (ownUse.get(p.id) || 0)
  return { p, unit, base, deleted: !!p.deletedAt, est: L?.hasPrice ? base * L.avg : 0, noPrice: !L?.hasPrice, available, short: base > available }
}
