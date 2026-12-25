import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { Field, NumberInput, toNum, useUi } from '../../components/ui.jsx'
import { db } from '../../db/db.js'
import { setSetting } from '../../db/repo.js'
import { imageFileToProductPhoto } from '../../lib/productPhoto.js'
import { UNITS, UNIT_LABEL, collectCategories } from './units.js'

export default function ProductForm({ initial, defaultCategory, products = [], onSave, onDelete, onClose }) {
  const ui = useUi()
  const savedCats = useLiveQuery(async () => (await db.settings.get('productCategories'))?.value || [], [])
  const categories = collectCategories(products, savedCats)
  const fileRef = useRef()

  const [f, setF] = useState({
    name: initial?.name || '',
    category: initial?.category || defaultCategory || 'ปุ๋ย',
    unit: initial?.unit || 'กก.',
    lowAt: initial?.lowAt ?? '',
    note: initial?.note || '',
    photo: initial?.photo || null,
  })
  const [addingCat, setAddingCat] = useState(false)
  const [customCat, setCustomCat] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [saving, setSaving] = useState(false)

  // สินค้าเก่าที่ใช้หน่วยอื่น (เช่น กระสอบ) ยังเลือกหน่วยเดิมไว้ได้
  const oldUnit = initial?.unit && !UNITS.includes(initial.unit) ? initial.unit : null
  const unitChanged = initial && f.unit !== initial.unit
  const [err, setErr] = useState('')
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }))

  const addCustomCategory = async () => {
    const clean = customCat.trim()
    if (!clean) return
    const nextSaved = [...new Set([...(savedCats || []), clean])]
    await setSetting('productCategories', nextSaved)
    setF((s) => ({ ...s, category: clean }))
    setCustomCat('')
    setAddingCat(false)
  }

  const pickPhoto = async (file) => {
    if (!file) return
    setPhotoBusy(true)
    try {
      const dataUrl = await imageFileToProductPhoto(file)
      setF((s) => ({ ...s, photo: dataUrl }))
    } catch (e) {
      ui.toast(e?.message || 'อ่านรูปไม่ได้')
    } finally {
      setPhotoBusy(false)
    }
  }

  const save = async () => {
    if (saving || photoBusy) return
    if (!f.name.trim()) return setErr('ใส่ชื่อสินค้าก่อน')
    const lowStr = String(f.lowAt ?? '').trim()
    let lowVal = null
    if (lowStr !== '') {
      const n = Number(lowStr)
      if (!Number.isFinite(n) || n < 0) return setErr('กรุณาใส่จำนวนเตือนของใกล้หมดให้ถูกต้อง (ไม่ติดลบ)')
      lowVal = n
    }
    setErr('')
    setSaving(true)
    try {
      let finalCategory = f.category
      if (addingCat && customCat.trim()) {
        finalCategory = customCat.trim()
        const nextSaved = [...new Set([...(savedCats || []), finalCategory])]
        await setSetting('productCategories', nextSaved)
      }
      const keepOld = oldUnit && f.unit === oldUnit
      await onSave({
        name: f.name.trim(),
        category: finalCategory || 'อื่น ๆ',
        unit: f.unit,
        subUnit: keepOld ? initial.subUnit ?? null : null,
        subPerBase: keepOld ? initial.subPerBase ?? null : null,
        lowAt: lowVal,
        note: f.note,
        photo: f.photo || null,
      })
    } catch (e) {
      setErr(e?.message || 'บันทึกสินค้าไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={initial ? 'แก้ไขสินค้า' : 'สินค้าใหม่'}
      onClose={onClose}
      footer={
        <>
          {onDelete && <button className="btn btn-danger" disabled={saving} onClick={onDelete}>ลบ</button>}
          <button className="btn btn-primary grow btn-lg" onClick={save} disabled={photoBusy || saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>
      }
    >
      <Field label="ชื่อสินค้า" error={err}>
        <input value={f.name} onChange={set('name')} placeholder="เช่น ปุ๋ย 15-15-15" autoFocus={!initial} />
      </Field>

      <div className="field">
        <span>รูปสินค้า (ไม่บังคับ)</span>
        {f.photo ? (
          <div className="prod-photo-row">
            <img src={f.photo} alt="" className="prod-photo-preview" />
            <div className="prod-photo-actions">
              <button type="button" className="btn" onClick={() => fileRef.current.click()} disabled={photoBusy}>
                {photoBusy ? 'กำลังย่อรูป...' : 'เปลี่ยนรูป'}
              </button>
              <button type="button" className="btn btn-danger" onClick={() => setF((s) => ({ ...s, photo: null }))}>
                ลบรูป
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="prod-photo-add" onClick={() => fileRef.current.click()} disabled={photoBusy}>
            <Icon name="camera" size={22} />
            <span>{photoBusy ? 'กำลังย่อรูป...' : 'ถ่ายรูป หรือเลือกรูปถุงปุ๋ย / ขวดยา'}</span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) pickPhoto(file)
          }}
        />
      </div>

      <div className="field">
        <span>หมวด</span>
        <div className="row-wrap">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip ${!addingCat && f.category === c ? 'on' : ''}`}
              onClick={() => { setAddingCat(false); set('category')(c) }}
            >
              {c}
            </button>
          ))}
          <button
            type="button"
            className={`chip chip-add ${addingCat ? 'on' : ''}`}
            onClick={() => setAddingCat((v) => !v)}
          >
            <Icon name="plus" size={15} />เพิ่มหมวด
          </button>
        </div>
        {addingCat && (
          <div className="row cat-add-row">
            <input
              className="input grow"
              value={customCat}
              onChange={(e) => setCustomCat(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomCategory() } }}
              placeholder="พิมพ์ชื่อหมวด เช่น ฮอร์โมน, สารจับใบ, ชีวภัณฑ์"
              autoFocus
            />
            <button type="button" className="btn btn-primary" onClick={addCustomCategory} disabled={!customCat.trim()}>
              เพิ่ม
            </button>
          </div>
        )}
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
