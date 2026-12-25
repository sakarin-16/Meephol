import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { useUi } from '../../components/ui.jsx'
import { db } from '../../db/db.js'
import { insert, softDelete, update } from '../../db/repo.js'

const ICONS = ['💧', '🌱', '🧴', '✂️', '🌿', '🌼', '🧺', '📝', '🚜', '🪣', '🐝', '🍂', '🔥', '🧪']

export default function TypesSheet({ types, gardenId, onClose }) {
  const ui = useUi()

  const moveType = async (i, dir) => {
    const j = i + dir
    if (j < 0 || j >= types.length) return
    const reordered = [...types]
    ;[reordered[i], reordered[j]] = [reordered[j], reordered[i]]
    await db.transaction('rw', db.activityTypes, async () => {
      for (let idx = 0; idx < reordered.length; idx++) {
        if (reordered[idx].order !== idx) {
          await update('activityTypes', reordered[idx].id, { order: idx })
        }
      }
    })
  }

  const addType = async () => {
    const order = Math.max(...types.map((t) => t.order), -1) + 1
    await insert('activityTypes', { gardenId, name: 'งานใหม่', icon: '📝', usesStock: false, order })
  }

  const removeType = async (t) => {
    if (types.length <= 1) return ui.toast('ต้องมีประเภทงานอย่างน้อย 1 อย่าง')
    const used = await db.activities.where({ gardenId }).filter((a) => !a.deletedAt && a.typeId === t.id).count()
    if (used) return ui.toast(`"${t.name}" มีงานบันทึกไว้ ${used} รายการ ลบไม่ได้`)
    const ok = await ui.confirm({ title: `ลบประเภทงาน "${t.name}"?`, ok: 'ลบ', danger: true })
    if (ok) await softDelete('activityTypes', t.id)
  }

  return (
    <Sheet title="แก้ไขประเภทงาน" onClose={onClose}>
      <p className="small muted">เปิด “ใช้ปุ๋ย/ยา” เพื่อให้ฟอร์มเปิดช่องตัดสต็อกให้อัตโนมัติ (4 อันดับแรกจะแสดงเป็นปุ่มใหญ่)</p>
      {types.map((t, i) => (
        <div key={t.id} className="type-edit">
          <select
            className="input icon-sel"
            value={t.icon}
            onChange={(e) => update('activityTypes', t.id, { icon: e.target.value })}
            aria-label="ไอคอน"
          >
            {[...new Set([t.icon, ...ICONS])].map((ic) => <option key={ic} value={ic}>{ic}</option>)}
          </select>
          <input
            className="input grow"
            defaultValue={t.name}
            aria-label="ชื่อประเภทงาน"
            onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== t.name && update('activityTypes', t.id, { name: e.target.value.trim() })}
          />
          <div className="type-row2">
            <label className="toggle small">
              <input
                type="checkbox"
                checked={!!t.usesStock}
                onChange={(e) => update('activityTypes', t.id, { usesStock: e.target.checked })}
              />
              ใช้ปุ๋ย/ยา
            </label>
            <div className="type-actions">
              <button type="button" className="icon-btn" onClick={() => moveType(i, -1)} disabled={i === 0} aria-label="เลื่อนขึ้น">▲</button>
              <button type="button" className="icon-btn" onClick={() => moveType(i, 1)} disabled={i === types.length - 1} aria-label="เลื่อนลง">▼</button>
              <button type="button" className="icon-btn" onClick={() => removeType(t)} aria-label="ลบ"><Icon name="trash" size={18} /></button>
            </div>
          </div>
        </div>
      ))}
      <button type="button" className="btn" onClick={addType}><Icon name="plus" size={18} />เพิ่มประเภทงาน</button>
    </Sheet>
  )
}
