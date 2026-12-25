import { thaiDate } from '../lib/format.js'

// ช่องวันที่ (ปฏิทินของเครื่อง) พร้อมแสดงวันที่แบบ พ.ศ.
export default function DateField({ label = 'วันที่', value, onChange, min, max }) {
  return (
    <label className="field">
      <span>{label} <b className="date-th">{thaiDate(value)}</b></span>
      <input type="date" value={value} min={min} max={max} onChange={(e) => e.target.value && onChange(e.target.value)} />
    </label>
  )
}
