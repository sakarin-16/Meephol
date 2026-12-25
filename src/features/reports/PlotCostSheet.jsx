import Sheet from '../../components/Sheet.jsx'
import ActivityIcon from '../../components/ActivityIcon.jsx'
import { formatArea } from '../../lib/area.js'
import { money, thaiDate } from '../../lib/format.js'

export default function PlotCostSheet({ plotRow, rangeLabel, drilldown, colorOfCat, onClose }) {
  if (!plotRow) return null
  const isGarden = plotRow.plotId === '__garden'
  const catEntries = Object.entries(plotRow.byCategory || {}).filter(([, v]) => v > 0)

  return (
    <Sheet title={plotRow.deleted ? `${plotRow.name} (ลบแล้ว)` : plotRow.name} onClose={onClose}>
      <div className="drill-summary">
        <div className="row">
          <div className="grow">
            <div className="small muted">{rangeLabel} · {isGarden ? 'งานที่ไม่ระบุแปลง' : formatArea(plotRow.areaSqm)}</div>
            <b className="drill-total num">{money(plotRow.total)} <small>บาท</small></b>
          </div>
          {plotRow.perRai != null && (
            <span className="badge">{money(plotRow.perRai)} บ./ไร่</span>
          )}
        </div>
        {catEntries.length > 0 && (
          <div className="legend">
            {catEntries.map(([cat, val], i) => (
              <span key={cat}>
                <i style={{ background: colorOfCat(cat, i) }} />
                {cat} <b className="num">{money(val)}</b>
              </span>
            ))}
          </div>
        )}
      </div>

      {drilldown.items.length === 0 ? (
        <p className="muted small">ไม่มีรายการต้นทุนในช่วงเวลานี้</p>
      ) : (
        <div className="drill-list">
          {drilldown.items.map((item) => (
            <div key={item.activityId} className="drill-item">
              <div className="row">
                <ActivityIcon icon={item.typeIcon} size={26} />
                <div className="grow">
                  <b>{item.typeName}</b>
                  <div className="small muted">{thaiDate(item.date)}</div>
                </div>
                <b className="num">{money(item.total)} บ.</b>
              </div>
              <div className="drill-parts">
                {item.parts.map((pt, idx) => (
                  <div key={`${pt.label}-${idx}`} className="row small muted">
                    <span className="grow">• {pt.label}</span>
                    <span className="num">{money(pt.amount)} บ.</span>
                  </div>
                ))}
              </div>
              {item.note && <p className="small muted drill-note">“{item.note}”</p>}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  )
}
