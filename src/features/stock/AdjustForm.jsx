import { useMemo, useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import DateField from '../../components/DateField.jsx'
import ProductPicker from '../../components/ProductPicker.jsx'
import { Field, NumberInput } from '../../components/ui.jsx'
import { useMovesAll } from '../../db/hooks.js'
import { num, todayLocal } from '../../lib/format.js'
import { sortProductsTh } from '../../lib/productFilter.js'
import { computeLedger } from '../../lib/stock.js'

const parseStrictNum = (v) => {
  const s = String(v ?? '').trim()
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

// ปรับยอดตามที่นับได้จริง (ไม่เปลี่ยนราคาเฉลี่ย ไม่คิดเป็นต้นทุนแปลง)
export default function AdjustForm({ products, ledgers, productId, initial, onSave, onDelete, onClose }) {
  const sorted = sortProductsTh(products)
  const movesAll = useMovesAll()
  const [pid, setPid] = useState(initial?.productId || productId || sorted[0]?.id || '')
  const product = products.find((p) => p.id === pid)
  const [counted, setCounted] = useState('')
  const [delta, setDelta] = useState(initial ? String(initial.qty) : '')
  const [reason, setReason] = useState(initial?.reason || '')
  const [date, setDate] = useState(initial?.date || todayLocal())
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  // คำนวณยอดคงเหลือ ณ วันที่เลือก (รองรับการปรับยอดย้อนหลังอย่างแม่นยำ)
  const onHand = useMemo(() => {
    if (!pid) return 0
    if (!movesAll) return ledgers?.get(pid)?.onHand ?? 0
    const asOfMoves = movesAll.filter((m) => m.productId === pid && !m.deletedAt && m.date <= date)
    return computeLedger(asOfMoves).onHand
  }, [pid, movesAll, date, ledgers])

  const countedNum = parseStrictNum(counted)

  const save = async () => {
    if (saving) return
    if (!product) return setErr('เลือกสินค้าก่อน')
    let qty
    if (initial) {
      const d = parseStrictNum(delta)
      if (d === null) return setErr('ใส่จำนวนเพิ่ม/ลดให้ถูกต้อง')
      qty = d
    } else {
      if (countedNum === null) return setErr('ใส่จำนวนที่นับได้ให้ถูกต้อง')
      if (countedNum < 0) return setErr('จำนวนที่นับได้ต้องไม่ติดลบ')
      qty = Math.round((countedNum - onHand) * 1e6) / 1e6
    }
    if (qty === 0) return setErr('ยอดเท่าเดิม ไม่ต้องปรับ')
    setErr('')
    setSaving(true)
    try {
      await onSave({ productId: pid, type: 'adjust', date, qty, reason: reason.trim() })
    } catch (e) {
      setErr(e?.message || 'บันทึกไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={initial ? 'แก้รายการปรับยอด' : 'ปรับยอดสต็อก'}
      onClose={onClose}
      footer={
        <>
          {onDelete && <button className="btn btn-danger" disabled={saving} onClick={onDelete}>ลบ</button>}
          <button className="btn btn-primary grow btn-lg" disabled={saving} onClick={save}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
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
          <p className="calc">ในระบบมี{date !== todayLocal() ? ' (ณ วันที่เลือก)' : ''} <b>{num(onHand)}</b> {product?.unit}</p>
          <Field label={`นับได้จริง (${product?.unit || ''})`}>
            <NumberInput value={counted} onChange={setCounted} placeholder={String(num(onHand))} autoFocus />
          </Field>
          {countedNum !== null && countedNum >= 0 && (
            <p className="calc">จะ{countedNum >= onHand ? 'เพิ่ม' : 'ลด'} <b>{num(Math.abs(countedNum - onHand))}</b> {product?.unit}</p>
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
