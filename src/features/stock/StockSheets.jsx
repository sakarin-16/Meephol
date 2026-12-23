import ProductForm from './ProductForm.jsx'
import PurchaseForm from './PurchaseForm.jsx'
import AdjustForm from './AdjustForm.jsx'
import { db } from '../../db/db.js'
import { insert, update, softDelete } from '../../db/repo.js'
import { useGardenId } from '../../GardenContext.js'
import { useUi } from '../../components/ui.jsx'
import { trackEvent } from '../../lib/analytics.js'

// ชีตฟอร์มของแท็บสต็อก ใช้ร่วมกันทั้งหน้ารายการและหน้ารายละเอียด
// open: { kind: 'product' | 'buy' | 'adjust', initial?, productId? }
export default function StockSheets({ open, setOpen, products, ledgers, onProductDeleted }) {
  const gardenId = useGardenId()
  const ui = useUi()
  if (!open) return null
  const close = () => setOpen(null)

  const saveMove = async (data) => {
    if (open.initial) await update('stockMoves', open.initial.id, data)
    else {
      await insert('stockMoves', { gardenId, ...data })
      trackEvent(open.kind === 'buy' ? 'stock_buy_saved' : 'stock_adjust_saved')
    }
    ui.toast(open.initial ? 'แก้ไขแล้ว' : 'บันทึกแล้ว')
    close()
  }
  const deleteMove = async () => {
    const ok = await ui.confirm({ title: 'ลบรายการนี้?', text: 'ยอดคงเหลือและราคาเฉลี่ยจะคำนวณใหม่', ok: 'ลบ', danger: true })
    if (!ok) return
    await softDelete('stockMoves', open.initial.id)
    close()
  }

  if (open.kind === 'product') {
    return (
      <ProductForm
        initial={open.initial}
        defaultCategory={open.category}
        products={products}
        onClose={close}
        onSave={async (data) => {
          if (open.initial) await update('products', open.initial.id, data)
          else {
            const p = await insert('products', { gardenId, ...data })
            trackEvent('stock_product_created')
            if (open.thenBuy) return setOpen({ kind: 'buy', productId: p.id })
          }
          close()
        }}
        onDelete={open.initial && (async () => {
          const prodId = open.initial.id
          const prodMoves = await db.stockMoves.where({ productId: prodId }).filter((m) => !m.deletedAt).toArray()
          let usedInActiveAct = false
          for (const m of prodMoves) {
            if (m.type === 'use' && m.activityId) {
              const act = await db.activities.get(m.activityId)
              if (act && !act.deletedAt) { usedInActiveAct = true; break }
            }
          }
          const ok = await ui.confirm({
            title: `ลบ "${open.initial.name}"?`,
            text: usedInActiveAct
              ? 'สินค้านี้เคยถูกใช้ในงานที่ยังเก็บไว้ ต้นทุนของงานเก่ายังอยู่ครบ แต่จะซ่อนออกจากสต็อกและรายการซื้อเข้า'
              : 'สินค้าและประวัติการซื้อ/ปรับยอดทั้งหมดของสินค้านี้จะถูกลบออกจากสต็อกและรายงาน',
            ok: 'ลบสินค้า',
            danger: true,
          })
          if (!ok) return
          await db.transaction('rw', db.products, db.stockMoves, async () => {
            await softDelete('products', prodId)
            if (!usedInActiveAct) {
              for (const m of prodMoves) await softDelete('stockMoves', m.id)
            }
          })
          close()
          onProductDeleted?.()
        })}
      />
    )
  }
  if (open.kind === 'buy') {
    return (
      <PurchaseForm
        products={products}
        ledgers={ledgers}
        initial={open.initial}
        productId={open.productId}
        onClose={close}
        onSave={saveMove}
        onDelete={open.initial && deleteMove}
        onNewProduct={() => setOpen({ kind: 'product', thenBuy: true })}
      />
    )
  }
  if (open.kind === 'adjust') {
    return (
      <AdjustForm
        products={products}
        ledgers={ledgers}
        initial={open.initial}
        productId={open.productId}
        onClose={close}
        onSave={saveMove}
        onDelete={open.initial && deleteMove}
      />
    )
  }
  return null
}
