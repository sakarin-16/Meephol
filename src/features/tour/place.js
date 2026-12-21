// วางกล่องคำอธิบายของบทสอน: ใต้จุดที่ชี้ถ้ามีที่ ไม่งั้นด้านบน ไม่งั้นชิดล่างจอ (ไม่มีจุดชี้ = กลางจอ)
const GAP = 14
const EDGE = 12

export function placeCard(rect, vw, vh, { w, h }) {
  const center = { side: 'center', top: (vh - h) / 2, left: (vw - w) / 2 }
  if (!rect) return center
  const mid = (rect.left + rect.right) / 2
  const left = Math.min(Math.max(mid - w / 2, EDGE), vw - w - EDGE)
  if (vh - rect.bottom - GAP >= h + EDGE) return { side: 'below', top: rect.bottom + GAP, left }
  if (rect.top - GAP >= h + EDGE) return { side: 'above', top: rect.top - GAP - h, left }
  return { side: 'bottom', top: vh - h - EDGE, left: (vw - w) / 2 }
}
