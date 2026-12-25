// ค้นหาสถานที่ด้วยชื่อ (วัด ตำบล อำเภอ หมู่บ้าน) ผ่าน Nominatim ของ OpenStreetMap: ฟรี ไม่ต้องใช้คีย์
// เงื่อนไขการใช้: ค้นหาเมื่อผู้ใช้กดค้นหาเท่านั้น (ห้ามค้นทุกตัวอักษรที่พิมพ์) และต้องให้เครดิต OpenStreetMap
export const PLACE_SEARCH_CREDIT = 'ค้นหาสถานที่โดย © OpenStreetMap'

export function placeUrl(q) {
  const u = new URL('https://nominatim.openstreetmap.org/search')
  u.search = new URLSearchParams({ format: 'jsonv2', q, countrycodes: 'th', 'accept-language': 'th', limit: '6' }).toString()
  return u.toString()
}

export function reversePlaceUrl(lat, lng) {
  const u = new URL('https://nominatim.openstreetmap.org/reverse')
  u.search = new URLSearchParams({
    format: 'jsonv2',
    lat: Number(lat).toFixed(4),
    lon: Number(lng).toFixed(4),
    zoom: '14',
    'accept-language': 'th',
  }).toString()
  return u.toString()
}

const AREA_CACHE_PREFIX = 'meephon:areaName:v1:'
const AREA_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000 // แคชชื่อพื้นที่ 30 วัน

function shortenThaiAdmin(text) {
  return String(text || '')
    .trim()
    .replace(/^ตำบล\s*/, 'ต.')
    .replace(/^แขวง\s*/, 'แขวง')
    .replace(/^อำเภอ\s*/, 'อ.')
    .replace(/^เขต\s*/, 'เขต')
    .replace(/^จังหวัด\s*/, 'จ.')
}

// แปลงผลลัพธ์ reverse geocoding เป็นชื่อพื้นที่สั้นอ่านง่าย เช่น "ต.ห้วยทับมอญ อ.เขาชะเมา จ.ระยอง"
export function formatThaiAreaName(json) {
  const a = json?.address
  if (!a || typeof a !== 'object') return ''
  const rawParts = [
    a.suburb || a.quarter || a.village || a.hamlet || a.municipality || a.town,
    a.county || a.city_district || a.district || a.city,
    a.state || a.province,
  ]
  const out = []
  const seenExact = new Set()
  const seenBare = new Map()
  const prefixRe = /^(ต\.|อ\.|จ\.|แขวง|เขต)/
  for (const raw of rawParts) {
    if (!raw) continue
    const clean = String(raw).trim()
    if (!clean || isNoise(clean)) continue
    const short = shortenThaiAdmin(clean)
    if (seenExact.has(short)) continue
    const hasPrefix = prefixRe.test(short)
    const bare = short.replace(prefixRe, '')
    const prev = seenBare.get(bare)
    // เก็บทั้ง ต.ท่าใหม่ และ อ.ท่าใหม่ เมื่อทั้งคู่ระบุระดับการปกครองต่างกัน แต่ตัดซ้ำถ้าฝั่งใดฝั่งหนึ่งไม่มีคำนำหน้า
    if (prev && (!hasPrefix || !prev.hasPrefix)) continue
    seenExact.add(short)
    if (!prev) seenBare.set(bare, { hasPrefix })
    out.push(short)
  }
  return out.join(' ')
}

export function areaCacheKey(lat, lng) {
  return `${AREA_CACHE_PREFIX}${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`
}

export function readAreaCache(lat, lng, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return null
  try {
    const raw = storage.getItem(areaCacheKey(lat, lng))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.name || !parsed?.savedAt) return null
    return parsed
  } catch {
    return null
  }
}

export function writeAreaCache(lat, lng, name, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !name) return
  try {
    storage.setItem(areaCacheKey(lat, lng), JSON.stringify({ name, savedAt: Date.now() }))
  } catch {
    /* ignore */
  }
}

// ดึงชื่อตำบล/อำเภอ/จังหวัดจริงจากพิกัด (แคช 30 วัน ออฟไลน์ไม่ยิงเน็ต)
export async function reverseGeocodeArea(lat, lng, { fetchJson = defaultFetchJson, storage } = {}) {
  const cached = readAreaCache(lat, lng, storage)
  if (cached && Date.now() - cached.savedAt < AREA_CACHE_TTL_MS) {
    return cached.name
  }
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false
  if (!online) return cached?.name || ''
  try {
    const json = await fetchJson(reversePlaceUrl(lat, lng))
    const name = formatThaiAreaName(json)
    if (name) writeAreaCache(lat, lng, name, storage)
    return name || cached?.name || ''
  } catch {
    return cached?.name || ''
  }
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
