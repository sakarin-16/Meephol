import { money } from '../../lib/format.js'

// แท่งแนวนอนชุดเดียว (เช่น ต้นทุนรายเดือน) — ตัวเลขกำกับทุกแถวทำหน้าที่เป็นตาราง
export default function Bars({ rows, unit = 'บ.' }) {
  const max = Math.max(...rows.map((r) => r.value), 0)
  return (
    <div className="bars" role="table">
      {rows.map((r) => (
        <div key={r.label} className="bar-row" role="row" title={`${r.label}: ${money(r.value)} ${unit}`}>
          <span className="bar-label" role="cell">{r.label}</span>
          <span className="bar-track" role="cell">
            {r.value > 0 && <span className="bar-fill" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />}
          </span>
          <span className="bar-val num" role="cell">{r.value > 0 ? money(r.value) : '—'}</span>
        </div>
      ))}
    </div>
  )
}

// แท่งซ้อนตามหมวด (ต่อแปลง)
export function StackBar({ parts, max }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  if (!total) return <div className="stack-track" />
  return (
    <div className="stack-track" style={{ width: `${Math.max(3, (total / max) * 100)}%` }}>
      {parts.filter((p) => p.value > 0).map((p) => (
        <span key={p.key} className="stack-seg" style={{ flexGrow: p.value, background: p.color }} title={`${p.key}: ${money(p.value)} บ.`} />
      ))}
    </div>
  )
}
