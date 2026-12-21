// อ่านพิกัดที่ผู้ใช้พิมพ์หรือวางมาจาก Google Maps
// รองรับ: "13.7563, 100.5018" · DMS 13°45'22.8"N 100°30'06.4"E · ลิงก์ Google Maps (!3d!4d, @, q=, ll=)

const NUM = '(-?\\d+(?:\\.\\d+)?)'

const valid = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

const pair = (lat, lng) => {
  const a = Number(lat)
  const b = Number(lng)
  return valid(a, b) ? { lat: a, lng: b } : null
}

function fromLink(s) {
  // จุดของสถานที่จริง แม่นกว่ามุมมอง @ ที่อยู่ในลิงก์เดียวกัน
  let m = s.match(new RegExp(`!3d${NUM}!4d${NUM}`))
  if (m) return pair(m[1], m[2])
  m = s.match(new RegExp(`[?&](?:q|query|ll|center|destination)=${NUM}(?:,|%2C)\\s*${NUM}`, 'i'))
  if (m) return pair(m[1], m[2])
  m = s.match(new RegExp(`@${NUM},${NUM}`))
  if (m) return pair(m[1], m[2])
  return null
}

function fromDms(s) {
  const re = /(\d+(?:\.\d+)?)\s*[°º]\s*(?:(\d+(?:\.\d+)?)\s*['′’]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:["″”]|'')\s*)?([NSEW])/gi
  const parts = [...s.matchAll(re)]
  if (parts.length !== 2) return null
  let lat = null
  let lng = null
  for (const [, d, m = 0, sec = 0, h] of parts) {
    let v = Number(d) + Number(m) / 60 + Number(sec) / 3600
    const hemi = h.toUpperCase()
    if (hemi === 'S' || hemi === 'W') v = -v
    if (hemi === 'N' || hemi === 'S') lat = v
    else lng = v
  }
  return lat == null || lng == null ? null : pair(lat, lng)
}

function fromDecimal(s) {
  const m = s.match(new RegExp(`^${NUM}\\s*[,\\s]\\s*${NUM}$`))
  return m ? pair(m[1], m[2]) : null
}

export function parseCoords(text) {
  const s = String(text ?? '').trim()
  if (!s) return null
  if (/^https?:\/\//i.test(s) || s.includes('google.')) return fromLink(s)
  if (/[°º]/.test(s)) return fromDms(s)
  return fromDecimal(s)
}

// ลิงก์ย่อจากปุ่ม "แชร์" ของ Google ไม่มีพิกัดอยู่ในตัว ต้องเปิดดูก่อน
export const isShortMapLink = (text) => /(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(String(text ?? ''))

export const formatCoords = (lat, lng) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`
