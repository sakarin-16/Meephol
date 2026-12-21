import turfArea from '@turf/area'

// พื้นที่ทรงกลมโลก (geodesic) ของรูปหลายเหลี่ยม latlngs = [[lat,lng], ...]
export function polygonAreaSqm(latlngs) {
  if (!latlngs || latlngs.length < 3) return 0
  const ring = latlngs.map(([lat, lng]) => [lng, lat])
  ring.push(ring[0])
  return turfArea({ type: 'Polygon', coordinates: [ring] })
}

// 1 ไร่ = 4 งาน = 400 ตร.วา = 1,600 ตร.ม. ; 1 ตร.วา = 4 ตร.ม.
export function toRaiNganWa(sqm) {
  const totalWa = Math.round(((Number(sqm) || 0) / 4) * 10) / 10
  const rai = Math.floor(totalWa / 400)
  const ngan = Math.floor((totalWa - rai * 400) / 100)
  const wa = Math.round((totalWa - rai * 400 - ngan * 100) * 10) / 10
  return { rai, ngan, wa }
}

export function formatArea(sqm) {
  if (!sqm || sqm <= 0) return '—'
  const { rai, ngan, wa } = toRaiNganWa(sqm)
  const parts = []
  if (rai) parts.push(`${rai} ไร่`)
  if (ngan) parts.push(`${ngan} งาน`)
  if (wa) parts.push(`${wa} ตร.วา`)
  return parts.length ? parts.join(' ') : '—'
}

export const sqmToRai = (sqm) => (Number(sqm) || 0) / 1600
