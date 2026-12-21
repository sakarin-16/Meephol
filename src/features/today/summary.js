import { num } from '../../lib/format.js'

// ข้อมูลสรุปของงานหนึ่งรายการสำหรับแสดงในรายการ
export function buildSummaries({ activities, types, plotsAll, moves, products, lines }) {
  const typeById = new Map((types || []).map((t) => [t.id, t]))
  const plotById = new Map((plotsAll || []).map((p) => [p.id, p]))
  const prodById = new Map((products || []).map((p) => [p.id, p]))
  const costBy = new Map()
  for (const l of lines || []) costBy.set(l.activityId, (costBy.get(l.activityId) || 0) + l.amount)
  const usesBy = new Map()
  for (const m of moves || []) {
    if (m.deletedAt || m.type !== 'use' || !m.activityId) continue
    if (!usesBy.has(m.activityId)) usesBy.set(m.activityId, [])
    usesBy.get(m.activityId).push(m)
  }
  return (activities || []).map((a) => {
    const t = typeById.get(a.typeId)
    const plotNames = (a.plotIds || []).map((id) => {
      const p = plotById.get(id)
      return p ? (p.deletedAt ? `${p.name} (ลบแล้ว)` : p.name) : 'แปลงที่ไม่พบ'
    })
    const materials = (usesBy.get(a.id) || []).map((m) => {
      const p = prodById.get(m.productId)
      return `${p?.name || 'สินค้า'} ${num(m.enteredQty ?? m.qty)} ${m.enteredUnit || p?.unit || ''}`.trim()
    })
    return {
      activity: a,
      typeName: t?.name || 'งาน',
      icon: t?.icon || '📝',
      plots: plotNames.length ? plotNames.join(', ') : 'ทั้งสวน',
      materials,
      cost: Math.round((costBy.get(a.id) || 0) * 100) / 100,
    }
  })
}
