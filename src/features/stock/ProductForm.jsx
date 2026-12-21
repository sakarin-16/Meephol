import { useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import { Field, NumberInput, toNum } from '../../components/ui.jsx'
import { PRODUCT_CATEGORIES, UNITS, UNIT_LABEL } from './units.js'

export default function ProductForm({ initial, defaultCategory, onSave, onDelete, onClose }) {
  const [f, setF] = useState({
    name: initial?.name || '',
    category: initial?.category || defaultCategory || 'ปุ๋ย',
    unit: initial?.unit || 'กก.',
    lowAt: initial?.lowAt ?? '',
    note: initial?.note || '',
  })
  // สินค้าเก่าที่ใช้หน่วยอื่น (เช่น กระสอบ) ยังเลือกหน่วยเดิมไว้ได้
  const oldUnit = initial?.unit && !UNITS.includes(initial.unit) ? initial.unit : null
  const unitChanged = initial && f.unit !== initial.unit
  const [err, setErr] = useState('')
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }))

  const save = () => {
    if (!f.name.trim()) return setErr('ใส่ชื่อสินค้าก่อน')
    const keepOld = oldUnit && f.unit === oldUnit
    onSave({
      name: f.name.trim(),
      category: f.category,
      unit: f.unit,
      subUnit: keepOld ? initial.subUnit ?? null : null,
      subPerBase: keepOld ? initial.subPerBase ?? null : null,
      lowAt: f.lowAt === '' ? null : toNum(f.lowAt),
      note: f.note,
    })
  }

  return (
    <Sheet
      title={initial ? 'แก้ไขสินค้า' : 'สินค้าใหม่'}
      onClose={onClose}
      footer={
        <>
          {onDelete && <button className="btn btn-danger" onClick={onDelete}>ลบ</button>}
          <button className="btn btn-primary grow btn-lg" onClick={save}>บันทึก</button>
        </>
      }
    >
      <Field label="ชื่อสินค้า" error={err}>
        <input value={f.name} onChange={set('name')} placeholder="เช่น ปุ๋ย 15-15-15" autoFocus={!initial} />
      </Field>
      <div className="field">
        <span>หมวด</span>
        <div className="row-wrap">
          {PRODUCT_CATEGORIES.map((c) => (
            <button key={c} type="button" className={`chip ${f.category === c ? 'on' : ''}`} onClick={() => set('category')(c)}>{c}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>หน่วยที่ใช้นับสต็อก</span>
        <div className="unit-grid">
          {UNITS.map((u) => (
            <button key={u} type="button" className={`chip ${f.unit === u ? 'on' : ''}`} onClick={() => set('unit')(u)}>{UNIT_LABEL[u]}</button>
          ))}
          {oldUnit && (
            <button type="button" className={`chip ${f.unit === oldUnit ? 'on' : ''}`} onClick={() => set('unit')(oldUnit)}>{oldUnit} (เดิม)</button>
          )}
        </div>
        <small className="hint">ตอนจดงานหรือซื้อเข้า กรอกเป็นกิโลกรัมหรือกรัม (ลิตรหรือมิลลิลิตร) ก็ได้ แอปแปลงให้เอง</small>
        {unitChanged && <small className="warn">เปลี่ยนหน่วยแล้ว ยอดคงเหลือเดิมจะไม่ถูกแปลงให้ เช่น 3 {initial.unit} จะกลายเป็น 3 {f.unit}</small>}
      </div>
      <Field label={`เตือนเมื่อเหลือไม่เกิน (${f.unit || 'หน่วย'})`}>
        <NumberInput value={f.lowAt} onChange={set('lowAt')} placeholder="ไม่เตือน" />
      </Field>
      <Field label="หมายเหตุ">
        <textarea value={f.note} onChange={set('note')} />
      </Field>
    </Sheet>
  )
}
