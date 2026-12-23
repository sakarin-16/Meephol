import { useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import DateField from '../../components/DateField.jsx'
import ProductPicker from '../../components/ProductPicker.jsx'
import { Field, NumberInput, toNum } from '../../components/ui.jsx'
import { money, todayLocal } from '../../lib/format.js'
import { sortProductsTh } from '../../lib/productFilter.js'
import { toBase } from '../../lib/stock.js'
import { unitsOf } from './units.js'

// ซื้อเข้า (สร้างใหม่หรือแก้รายการเดิม)
export default function PurchaseForm({ products, ledgers, initial, productId, onSave, onDelete, onClose, onNewProduct }) {
  const sorted = sortProductsTh(products)
  const [pid, setPid] = useState(initial?.productId || productId || sorted[0]?.id || '')
  const product = products.find((p) => p.id === pid)
  const [unit, setUnit] = useState(initial?.enteredUnit || product?.unit || '')
  const [qty, setQty] = useState(initial ? String(initial.enteredQty ?? initial.qty) : '')
  const [total, setTotal] = useState(initial ? String(initial.totalPrice) : '')
  const [date, setDate] = useState(initial?.date || todayLocal())
  const [shop, setShop] = useState(initial?.shop || '')
  const [err, setErr] = useState('')

  const units = unitsOf(product)
  const curUnit = units.includes(unit) ? unit : product?.unit
  const q = toNum(qty)
  const t = toNum(total)

  const save = () => {
    if (!product) return setErr('เลือกสินค้าก่อน')
    if (!(q > 0)) return setErr('ใส่จำนวนที่ซื้อ')
    if (!(t >= 0) || total === '') return setErr('ใส่ราคารวม')
    onSave({ productId: pid, type: 'buy', date, qty: toBase(q, curUnit, product), enteredQty: q, enteredUnit: curUnit, totalPrice: t, shop: shop.trim() })
  }

  return (
    <Sheet
      title={initial ? 'แก้รายการซื้อ' : 'ซื้อเข้า'}
      onClose={onClose}
      footer={
        <>
          {onDelete && <button className="btn btn-danger" onClick={onDelete}>ลบ</button>}
          <button className="btn btn-primary grow btn-lg" onClick={save}>บันทึกการซื้อ</button>
        </>
      }
    >
      <Field label="สินค้า">
        <ProductPicker
          products={products}
          value={pid}
          ledgers={ledgers}
          disabled={!!initial}
          onChange={(id) => { setPid(id); setUnit('') }}
          onNewProduct={!initial ? onNewProduct : undefined}
        />
      </Field>
      {!initial && onNewProduct && <button type="button" className="btn btn-ghost link-btn" onClick={onNewProduct}>+ เพิ่มสินค้าใหม่</button>}
      <div className="grid-2">
        <Field label="จำนวน">
          <NumberInput value={qty} onChange={setQty} placeholder="0" />
        </Field>
        <div className="field">
          <span>หน่วย</span>
          <div className="row-wrap">
            {units.map((u) => (
              <button key={u} type="button" className={`chip ${curUnit === u ? 'on' : ''}`} onClick={() => setUnit(u)}>{u}</button>
            ))}
          </div>
        </div>
      </div>
      <Field label="ราคารวม (บาท)">
        <NumberInput value={total} onChange={setTotal} placeholder="0.00" />
      </Field>
      <div className="calc">
        {q > 0 && total !== '' ? <>ตกหน่วยละ <b>{money(t / q)}</b> บาท/{curUnit}</> : <span className="muted">ราคาต่อหน่วยจะคำนวณให้</span>}
      </div>
      <DateField value={date} onChange={setDate} />
      <Field label="ร้าน (ไม่บังคับ)">
        <input value={shop} onChange={(e) => setShop(e.target.value)} placeholder="เช่น ร้านเกษตรรุ่งเรือง" />
      </Field>
      {err && <p className="err">{err}</p>}
    </Sheet>
  )
}
