import { ledgersByProduct } from './stock.js'
import { allocateByArea, GARDEN_KEY } from './allocate.js'

export const CATEGORIES = ['ปุ๋ย', 'ยาและสารเคมี', 'อื่น ๆ', 'ค่าใช้จ่ายอื่น']
export const GARDEN_NAME = 'ส่วนกลางของสวน'

const r2 = (n) => Math.round(n * 100) / 100

// แตกต้นทุนของแต่ละงานเป็นรายการต่อแปลงต่อหมวด
export function activityCostLines({ activities, moves, products, plots }) {
  const liveActs = new Map(activities.filter((a) => !a.deletedAt).map((a) => [a.id, a]))
  const plotById = new Map(plots.map((p) => [p.id, p]))
  const prodById = new Map(products.map((p) => [p.id, p]))
  const ledgers = ledgersByProduct(moves)
  const lines = []

  const push = (act, category, amount, extra = {}) => {
    if (!amount) return
    const targets = (act.plotIds || []).map((id) => ({ id, areaSqm: plotById.get(id)?.areaSqm || 0 }))
    for (const [plotId, part] of allocateByArea(amount, targets)) {
      lines.push({ activityId: act.id, date: act.date, plotId, category, amount: part, ...extra })
    }
  }

  for (const m of moves) {
    if (m.deletedAt || m.type !== 'use' || !m.activityId) continue
    const act = liveActs.get(m.activityId)
    if (!act) continue
    const c = ledgers.get(m.productId)?.costs.get(m.id)
    const category = prodById.get(m.productId)?.category || 'อื่น ๆ'
    push(act, category, c ? r2(c.cost) : 0, { productId: m.productId })
  }
  for (const act of liveActs.values()) {
    push(act, 'ค่าใช้จ่ายอื่น', r2(Number(act.extraCost) || 0))
  }
  return lines
}

// สรุปต้นทุนต่อแปลงในช่วงวันที่ (รวมวันต้นและวันท้าย)
export function costReport(lines, { from, to, plots }) {
  const plotById = new Map(plots.map((p) => [p.id, p]))
  const sameYear = from && to && from.slice(0, 4) === to.slice(0, 4)
  const monthly = sameYear ? Array(12).fill(0) : null
  const rows = new Map()

  const rowFor = (plotId) => {
    if (!rows.has(plotId)) {
      const p = plotById.get(plotId)
      const isGarden = plotId === GARDEN_KEY
      rows.set(plotId, {
        plotId,
        name: isGarden ? GARDEN_NAME : p?.name || 'แปลงที่ไม่พบ',
        color: p?.color || null,
        deleted: isGarden ? false : !p || !!p.deletedAt,
        areaSqm: p?.areaSqm || 0,
        byCategory: Object.fromEntries(CATEGORIES.map((c) => [c, 0])),
        total: 0,
        perRai: null,
      })
    }
    return rows.get(plotId)
  }

  plots.filter((p) => !p.deletedAt).forEach((p) => rowFor(p.id))

  let total = 0
  for (const l of lines) {
    if ((from && l.date < from) || (to && l.date > to)) continue
    const r = rowFor(l.plotId)
    r.byCategory[l.category] = r2((r.byCategory[l.category] || 0) + l.amount)
    r.total = r2(r.total + l.amount)
    total = r2(total + l.amount)
    if (monthly) {
      const mi = Number(l.date.slice(5, 7)) - 1
      monthly[mi] = r2(monthly[mi] + l.amount)
    }
  }
  for (const r of rows.values()) r.perRai = r.areaSqm > 0 ? r2(r.total / (r.areaSqm / 1600)) : null

  const sorted = [...rows.values()].sort((a, b) => b.total - a.total)
  return { rows: sorted, monthly, total }
}
