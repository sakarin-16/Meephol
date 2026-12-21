// ค้นหาสถานที่ด้วยชื่อ (วัด ตำบล อำเภอ หมู่บ้าน) ผ่าน Nominatim ของ OpenStreetMap: ฟรี ไม่ต้องใช้คีย์
// เงื่อนไขการใช้: ค้นหาเมื่อผู้ใช้กดค้นหาเท่านั้น (ห้ามค้นทุกตัวอักษรที่พิมพ์) และต้องให้เครดิต OpenStreetMap
export const PLACE_SEARCH_CREDIT = 'ค้นหาสถานที่โดย © OpenStreetMap'

export function placeUrl(q) {
  const u = new URL('https://nominatim.openstreetmap.org/search')
  u.search = new URLSearchParams({ format: 'jsonv2', q, countrycodes: 'th', 'accept-language': 'th', limit: '6' }).toString()
  return u.toString()
}

const defaultFetchJson = async (url) => {
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`search ${res.status}`)
  return res.json()
}

const isNoise = (s) => /^\d{5}$/.test(s) || s === 'ประเทศไทย' || s === 'Thailand'

export async function searchPlaces(q, { fetchJson = defaultFetchJson } = {}) {
  const text = String(q ?? '').trim()
  if ([...text].length < 2) return []
  const rows = await fetchJson(placeUrl(text))
  return (rows || []).map((r) => {
    const parts = String(r.display_name || '').split(',').map((s) => s.trim()).filter(Boolean)
    const name = (r.name || '').trim() || parts[0] || text
    const rest = (parts[0] === name ? parts.slice(1) : parts).filter((s) => !isNoise(s))
    const [s, n, w, e] = (r.boundingbox || []).map(Number)
    return {
      id: r.place_id,
      name,
      detail: rest.join(', '),
      lat: Number(r.lat),
      lng: Number(r.lon),
      bounds: [s, n, w, e].every(Number.isFinite) ? [[s, w], [n, e]] : null,
    }
  })
}
