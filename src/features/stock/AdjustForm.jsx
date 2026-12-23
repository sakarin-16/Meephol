import { useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import DateField from '../../components/DateField.jsx'
import ProductPicker from '../../components/ProductPicker.jsx'
import { Field, NumberInput, toNum } from '../../components/ui.jsx'
import { num, todayLocal } from '../../lib/format.js'
import { sortProductsTh } from '../../lib/productFilter.js'

// ปรับยอดตามที่นับได้จริง (ไม่เปลี่ยนราคาเฉลี่ย ไม่คิดเป็นต้นทุนแปลง)
export default function AdjustForm({ products, ledgers, productId, initial, onSave, onDelete, onClose }) {
  const sorted = sortProductsTh(products)
  const [pid, setPid] = useState(initial?.productId || productId || sorted[0]?.id || '')
  const product = products.find((p) => p.id === pid)
  const onHand = ledgers?.get(pid)?.onHand ?? 0
  const [counted, setCounted] = useState(initial ? '' : '')
  const [delta, setDelta] = useState(initial ? String(initial.qty) : '')
  const [reason, setReason] = useState(initial?.reason || '')
  const [date, setDate] = useState(initial?.date || todayLocal())
  const [err, setErr] = useState('')

  const save = () => {
    if (!product) return setErr('เลือกสินค้าก่อน')
    let qty
    if (initial) qty = toNum(delta)
    else {
      if (counted === '') return setErr('ใส่จำนวนที่นับได้')
      qty = Math.round((toNum(counted) - onHand) * 1e6) / 1e6
    }
    if (qty === 0) return setErr('ยอดเท่าเดิม ไม่ต้องปรับ')
    onSave({ productId: pid, type: 'adjust', date, qty, reason: reason.trim() })
  }

  return (
    <Sheet
      title={initial ? 'แก้รายการปรับยอด' : 'ปรับยอดสต็อก'}
      onClose={onClose}
      footer={
        <>
          {onDelete && <button className="btn btn-danger" onClick={onDelete}>ลบ</button>}
          <button className="btn btn-primary grow btn-lg" onClick={save}>บันทึก</button>
        </>
      }
    >
      <Field label="สินค้า">
        <ProductPicker
          products={products}
          value={pid}
          ledgers={ledgers}
          disabled={!!initial}
          onChange={setPid}
        />
      </Field>
      {initial ? (
        <Field label={`เพิ่ม/ลด (${product?.unit}) ใส่ลบเมื่อของหาย`}>
          <NumberInput value={delta} onChange={setDelta} />
        </Field>
      ) : (
        <>
          <p className="calc">ในระบบมี <b>{num(onHand)}</b> {product?.unit}</p>
          <Field label={`นับได้จริง (${product?.unit || ''})`}>
            <NumberInput value={counted} onChange={setCounted} placeholder={String(num(onHand))} autoFocus />
          </Field>
          {counted !== '' && (
            <p className="calc">จะ{toNum(counted) >= onHand ? 'เพิ่ม' : 'ลด'} <b>{num(Math.abs(toNum(counted) - onHand))}</b> {product?.unit}</p>
          )}
        </>
      )}
      <Field label="เหตุผล">
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น กระสอบขาด, นับใหม่" />
      </Field>
      <DateField value={date} onChange={setDate} />
      <p className="hint">การปรับยอดไม่เปลี่ยนราคาเฉลี่ย และไม่นับเป็นต้นทุนของแปลงไหน</p>
      {err && <p className="err">{err}</p>}
    </Sheet>
  )
}
