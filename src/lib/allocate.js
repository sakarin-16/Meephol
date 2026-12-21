export const GARDEN_KEY = '__garden'

const round2 = (n) => Math.round(n * 100) / 100

// แบ่งเงินตามสัดส่วนพื้นที่ ถ้ามีแปลงไหนไม่มีพื้นที่ให้แบ่งเท่ากัน
// ผลรวมต้องเท่ากับยอดเดิมพอดี (เศษปัดไปไว้ที่ส่วนที่ใหญ่ที่สุด)
export function allocateByArea(amount, plots) {
  const out = new Map()
  if (!plots || plots.length === 0) {
    out.set(GARDEN_KEY, amount)
    return out
  }
  const equal = plots.some((p) => !(p.areaSqm > 0))
  const weights = plots.map((p) => (equal ? 1 : p.areaSqm))
  const total = weights.reduce((s, w) => s + w, 0)
  let assigned = 0
  let biggest = 0
  plots.forEach((p, i) => {
    const share = round2((amount * weights[i]) / total)
    out.set(p.id, share)
    assigned += share
    if (share > out.get(plots[biggest].id)) biggest = i
  })
  const rest = round2(amount - assigned)
  if (rest !== 0) {
    const id = plots[biggest].id
    out.set(id, round2(out.get(id) + rest))
  }
  return out
}
