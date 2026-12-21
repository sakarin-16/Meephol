import { useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import { Field, NumberInput, toNum } from '../../components/ui.jsx'
import { formatArea } from '../../lib/area.js'
import { PLOT_COLORS, CROPS } from './constants.js'

// ฟอร์มข้อมูลแปลง (ใช้ทั้งตอนสร้างใหม่และแก้ไข)
export default function PlotForm({ initial, areaSqm, usedColors = [], onSave, onClose }) {
  const firstFree = PLOT_COLORS.find((c) => !usedColors.includes(c)) || PLOT_COLORS[0]
  const [f, setF] = useState({
    name: initial?.name || '',
    color: initial?.color || firstFree,
    crop: initial?.crop || '',
    variety: initial?.variety || '',
    treeCount: initial?.treeCount ?? '',
    plantedYear: initial?.plantedYear ?? '',
    note: initial?.note || '',
  })
  const [err, setErr] = useState('')
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }))

  const save = () => {
    if (!f.name.trim()) return setErr('ตั้งชื่อแปลงก่อน')
    onSave({
      ...f,
      name: f.name.trim(),
      treeCount: f.treeCount === '' ? null : Math.round(toNum(f.treeCount)),
      plantedYear: f.plantedYear === '' ? null : Math.round(toNum(f.plantedYear)),
    })
  }

  return (
    <Sheet
      title={initial ? 'แก้ไขข้อมูลแปลง' : 'แปลงใหม่'}
      onClose={onClose}
      footer={<button className="btn btn-primary btn-block btn-lg" onClick={save}>บันทึกแปลง</button>}
    >
      <div className="area-pill">พื้นที่ <b>{formatArea(areaSqm)}</b>{areaSqm > 0 && <span className="muted"> · {Math.round(areaSqm).toLocaleString()} ตร.ม.</span>}</div>
      <Field label="ชื่อแปลง" error={err}>
        <input value={f.name} onChange={set('name')} placeholder="เช่น แปลงหน้าบ้าน" autoFocus />
      </Field>
      <div className="field">
        <span>สีบนแผนที่</span>
        <div className="row-wrap">
          {PLOT_COLORS.map((c) => (
            <button key={c} type="button" className={`swatch ${f.color === c ? 'on' : ''}`} style={{ background: c }}
              onClick={() => set('color')(c)} aria-label={`สี ${c}`} aria-pressed={f.color === c} />
          ))}
        </div>
      </div>
      <div className="grid-2">
        <Field label="พืช">
          <input value={f.crop} onChange={set('crop')} list="crop-list" placeholder="ทุเรียน" />
          <datalist id="crop-list">{CROPS.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="พันธุ์">
          <input value={f.variety} onChange={set('variety')} placeholder="หมอนทอง" />
        </Field>
      </div>
      <div className="grid-2">
        <Field label="จำนวนต้น">
          <NumberInput value={f.treeCount} onChange={set('treeCount')} placeholder="0" />
        </Field>
        <Field label="ปีที่ปลูก (พ.ศ.)">
          <NumberInput value={f.plantedYear} onChange={set('plantedYear')} placeholder="2560" />
        </Field>
      </div>
      <Field label="หมายเหตุ">
        <textarea value={f.note} onChange={set('note')} />
      </Field>
    </Sheet>
  )
}
