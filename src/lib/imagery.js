// ภาพดาวเทียม Esri ละเอียดไม่เท่ากันทุกที่: ในเมืองมีถึงซูม 19 แต่สวนต่างจังหวัดหลายแห่งมีแค่ 17–18
// ซูมเกินนั้น Esri จะส่งภาพเทา "Map data not yet available" มาแทน
// จึงถาม tilemap ของ Esri ก่อนว่าจุดนี้มีภาพจริงถึงซูมไหน แล้วให้แผนที่ขยายภาพชั้นนั้นแทน

export const IMAGERY_BASE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'

export function tileXY(lat, lng, z) {
  const n = 2 ** z
  const r = (lat * Math.PI) / 180
  return {
    x: Math.floor(((lng + 180) / 360) * n),
    y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n),
  }
}

const defaultFetchJson = async (url) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`tilemap ${res.status}`)
  return res.json()
}

// คืนซูมลึกสุดที่มีภาพจริง (min..max) หรือ null ถ้าถามไม่ได้ (เช่น ไม่มีเน็ต)
export async function deepestImageryZoom(lat, lng, { fetchJson = defaultFetchJson, min = 17, max = 19 } = {}) {
  try {
    for (let z = max; z > min; z--) {
      const { x, y } = tileXY(lat, lng, z)
      const tm = await fetchJson(`${IMAGERY_BASE}/tilemap/${z}/${y}/${x}/1/1`)
      if (tm?.data?.[0] === 1) return z
    }
    return min
  } catch {
    return null
  }
}
