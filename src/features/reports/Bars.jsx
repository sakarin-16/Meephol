import { money } from '../../lib/format.js'

// แท่งแนวนอนชุดเดียว (เช่น ต้นทุนรายเดือน) — แตะเดือนเพื่อสลับดูเดือนนั้นได้
export default function Bars({ rows, unit = 'บ.', activeIndex = null, onSelect }) {
  const max = Math.max(...rows.map((r) => r.value), 0)
  return (
    <div className="bars" role={onSelect ? 'group' : 'table'} aria-label="กราฟแท่งเปรียบเทียบ">
      {rows.map((r, i) => {
        const active = activeIndex === i
        const barFill = r.value > 0 && max > 0
          ? <span className="bar-fill" style={{ width: `${Math.min(100, Math.max(2, (r.value / max) * 100))}%` }} />
          : null
        if (onSelect) {
          return (
            <button
              key={r.label}
              type="button"
              className={`bar-row bar-btn${active ? ' active' : ''}`}
              title={`${r.label}: ${money(r.value)} ${unit}`}
              aria-pressed={active}
              onClick={() => onSelect(i)}
            >
              <span className="bar-label">{r.label}</span>
              <span className="bar-track">{barFill}</span>
              <span className="bar-val num">{r.value > 0 ? money(r.value) : '—'}</span>
            </button>
          )
        }
        return (
          <div key={r.label} className={`bar-row${active ? ' active' : ''}`} role="row" title={`${r.label}: ${money(r.value)} ${unit}`}>
            <span className="bar-label" role="cell">{r.label}</span>
            <span className="bar-track" role="cell">{barFill}</span>
            <span className="bar-val num" role="cell">{r.value > 0 ? money(r.value) : '—'}</span>
          </div>
        )
      })}
    </div>
  )
}

// แท่งซ้อนตามหมวด (ต่อแปลง)
export function StackBar({ parts, max }) {
  const positive = parts.filter((p) => p.value > 0)
  const total = positive.reduce((s, p) => s + p.value, 0)
  if (!(total > 0) || !(max > 0)) return <div className="stack-track" />
  return (
    <div className="stack-track" style={{ width: `${Math.min(100, Math.max(3, (total / max) * 100))}%` }}>
      {positive.map((p) => (
        <span key={p.key} className="stack-seg" style={{ flexGrow: p.value, background: p.color }} title={`${p.key}: ${money(p.value)} บ.`} />
      ))}
    </div>
  )
}

// กราฟวงแหวนแสดงสัดส่วนค่าใช้จ่ายตามหมวด (SVG ล้วน น้ำหนักเบา)
export function Donut({ parts, total }) {
  const size = 148
  const r = 54
  const stroke = 20
  const circ = 2 * Math.PI * r
  const active = parts.filter((p) => p.value > 0)
  const safeTotal = Math.max(total || 0, active.reduce((s, p) => s + p.value, 0))
  const gap = active.length > 1 ? 2.5 : 0
  let offset = 0

  return (
    <div className="donut-box" aria-hidden="true">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut-svg">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface)" strokeWidth={stroke} />
        {safeTotal > 0 && active.map((p) => {
          const frac = Math.min(1, p.value / safeTotal)
          const len = Math.min(circ, Math.max(2, frac * circ - gap))
          const dashOffset = -offset
          offset += frac * circ
          return (
            <circle
              key={p.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={p.color}
              strokeWidth={stroke}
              strokeDasharray={`${len} ${Math.max(0, circ - len)}`}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          )
        })}
      </svg>
      <div className="donut-center">
        <small className="muted">รวม</small>
        <b className="num">{total >= 100000 ? `${(total / 1000).toFixed(1)}k` : money(total)}</b>
      </div>
    </div>
  )
}
