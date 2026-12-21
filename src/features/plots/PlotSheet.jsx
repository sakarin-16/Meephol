import { useMemo } from 'react'
import Sheet from '../../components/Sheet.jsx'
import Icon from '../../components/Icon.jsx'
import { formatArea } from '../../lib/area.js'
import { money, thaiDate, todayLocal } from '../../lib/format.js'
import { useActivities, useActivityTypes, useCostLines } from '../../db/hooks.js'

// รายละเอียดแปลงเมื่อแตะบนแผนที่
export default function PlotSheet({ plot, onClose, onEdit, onReshape, onDelete }) {
  const activities = useActivities()
  const types = useActivityTypes()
  const lines = useCostLines()
  const today = todayLocal()

  const recent = useMemo(
    () => (activities || []).filter((a) => a.plotIds?.includes(plot.id)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3),
    [activities, plot.id],
  )
  const cost = useMemo(() => {
    const mine = (lines || []).filter((l) => l.plotId === plot.id)
    const month = mine.filter((l) => l.date.slice(0, 7) === today.slice(0, 7)).reduce((s, l) => s + l.amount, 0)
    const year = mine.filter((l) => l.date.slice(0, 4) === today.slice(0, 4)).reduce((s, l) => s + l.amount, 0)
    return { month, year }
  }, [lines, plot.id, today])
  const typeName = (id) => types?.find((t) => t.id === id)?.name || 'งาน'

  return (
    <Sheet title={plot.name} onClose={onClose}>
      <div className="row-wrap">
        <span className="badge green">{formatArea(plot.areaSqm)}</span>
        {plot.crop && <span className="badge">{plot.crop}{plot.variety ? ` · ${plot.variety}` : ''}</span>}
        {plot.treeCount > 0 && <span className="badge">{plot.treeCount} ต้น</span>}
        {plot.plantedYear && <span className="badge">ปลูก {plot.plantedYear}</span>}
      </div>
      <div className="grid-2">
        <div className="card stat"><span>ต้นทุนเดือนนี้</span><b>{money(cost.month)}</b></div>
        <div className="card stat"><span>ต้นทุนปีนี้</span><b>{money(cost.year)}</b></div>
      </div>
      <div>
        <h3 className="sub-h">งานล่าสุด</h3>
        {recent.length === 0 ? (
          <p className="muted small">ยังไม่มีงานในแปลงนี้</p>
        ) : (
          <div className="card card-tight list">
            {recent.map((a) => (
              <div key={a.id} className="list-item">
                <span className="grow">{typeName(a.typeId)}</span>
                <span className="muted small">{thaiDate(a.date)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {plot.note && <p className="muted">{plot.note}</p>}
      <div className="grid-3">
        <button className="btn" onClick={onEdit}><Icon name="edit" size={18} />แก้ไข</button>
        <button className="btn" onClick={onReshape}><Icon name="map" size={18} />แก้รูปแปลง</button>
        <button className="btn btn-danger" onClick={onDelete}><Icon name="trash" size={18} />ลบ</button>
      </div>
    </Sheet>
  )
}
