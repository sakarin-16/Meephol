import { DEFAULT_CENTER } from '../config.js'

export const WEATHER_CACHE_TTL_MS = 3 * 60 * 60 * 1000 // แคชในเครื่อง 3 ชั่วโมง
export const WEATHER_GPS_KEY = 'meephon:weatherGps:v1'
const WEATHER_PLOT_PREFIX = 'meephon:weatherPlot:v1:'
const CACHE_PREFIX = 'meephon:weatherCache:v4:'
const BANGKOK_TZ = 'Asia/Bangkok'

const THAI_WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์', 'เสาร์']
const THAI_WEEKDAYS_FULL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']
const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

// ช่วงเวลาหน้างานสวนสำหรับวางแผนพ่นยาวันพรุ่งนี้ (ระบุเวลาเต็มให้อ่านง่าย)
export const TOMORROW_SLOTS = [
  { id: 'morning', label: 'เช้า 06:00–09:00', hours: [6, 7, 8] },
  { id: 'late_morning', label: 'สาย 09:00–12:00', hours: [9, 10, 11] },
  { id: 'afternoon', label: 'บ่าย 12:00–16:00', hours: [12, 13, 14, 15] },
  { id: 'evening', label: 'เย็น 16:00–19:00', hours: [16, 17, 18] },
]

export function isNightHour(hour) {
  const h = Number(hour)
  return Number.isFinite(h) && (h < 6 || h >= 19)
}

export function wmoInfo(code, { isNight = false } = {}) {
  const c = Number(code)
  if (c === 0) return { icon: isNight ? '🌙' : '☀️', desc: 'ฟ้าโปร่ง' }
  if (c === 1) return { icon: isNight ? '🌙' : '🌤️', desc: isNight ? 'ฟ้าโปร่ง เมฆน้อย' : 'แดดดี เมฆน้อย' }
  if (c === 2) return { icon: isNight ? '☁️' : '⛅', desc: 'มีเมฆบางส่วน' }
  if (c === 3) return { icon: '☁️', desc: 'มีเมฆมาก' }
  if (c === 45 || c === 48) return { icon: '🌫️', desc: 'มีหมอก' }
  if (c >= 51 && c <= 57) return { icon: isNight ? '🌧️' : '🌦️', desc: 'ฝนปรอย' }
  if (c === 61 || c === 80) return { icon: isNight ? '🌧️' : '🌦️', desc: 'ฝนตกเล็กน้อย' }
  if (c === 63 || c === 81) return { icon: '🌧️', desc: 'ฝนตกปานกลาง' }
  if (c === 65 || c === 82) return { icon: '🌧️', desc: 'ฝนตกหนัก' }
  if (c === 66 || c === 67) return { icon: '🌧️', desc: 'ฝนเย็น' }
  if (c >= 95 && c <= 99) return { icon: '⛈️', desc: 'พายุฝนฟ้าคะนอง' }
  return { icon: isNight ? '☁️' : '⛅', desc: 'มีเมฆเป็นส่วนมาก' }
}

function isValidCoord(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

function isDefaultBangkok(center) {
  if (!Array.isArray(center) || center.length < 2) return true
  const [lat, lng] = center.map(Number)
  if (!isValidCoord(lat, lng)) return true
  return Math.abs(lat - DEFAULT_CENTER[0]) < 0.005 && Math.abs(lng - DEFAULT_CENTER[1]) < 0.005
}

// คืนรายการแปลงทั้งหมดที่วาดพิกัดแล้ว พร้อมจุดกึ่งกลางของแต่ละแปลง
export function listWeatherPlots(plots = []) {
  const out = []
  for (const p of plots || []) {
    if (!p || p.deletedAt || !Array.isArray(p.latlngs) || p.latlngs.length < 3) continue
    let sLat = 0
    let sLng = 0
    let n = 0
    for (const pt of p.latlngs) {
      const lat = Number(pt?.[0])
      const lng = Number(pt?.[1])
      if (isValidCoord(lat, lng)) {
        sLat += lat
        sLng += lng
        n++
      }
    }
    if (n >= 3) {
      out.push({
        id: p.id,
        name: p.name || 'แปลงในสวน',
        color: p.color || '',
        lat: sLat / n,
        lng: sLng / n,
      })
    }
  }
  return out
}

// หาพิกัดสำหรับดึงพยากรณ์อากาศ (แยกรายแปลงตามแปลงที่เลือก ไม่เฉลี่ยรวมหลายแปลงที่อยู่ไกลกัน)
export function resolveGardenCoords(plots = [], garden = null, savedGps = null, selectedPlotId = '') {
  const weatherPlots = listWeatherPlots(plots)
  if (weatherPlots.length > 0) {
    const chosen = (selectedPlotId && weatherPlots.find((p) => p.id === selectedPlotId)) || weatherPlots[0]
    return {
      lat: chosen.lat,
      lng: chosen.lng,
      label: chosen.name,
      source: 'plot',
      plotId: chosen.id,
    }
  }

  if (savedGps && isValidCoord(Number(savedGps.lat), Number(savedGps.lng))) {
    return {
      lat: Number(savedGps.lat),
      lng: Number(savedGps.lng),
      label: savedGps.label || 'ตำแหน่งปัจจุบัน',
      source: 'gps',
      plotId: '',
    }
  }

  if (garden?.center && !isDefaultBangkok(garden.center)) {
    return {
      lat: Number(garden.center[0]),
      lng: Number(garden.center[1]),
      label: garden.name || 'พิกัดแผนที่สวน',
      source: 'garden',
      plotId: '',
    }
  }

  return null
}

export function readSelectedWeatherPlot(gardenId = 'default', storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !gardenId) return ''
  try {
    return storage.getItem(`${WEATHER_PLOT_PREFIX}${gardenId}`) || ''
  } catch {
    return ''
  }
}

export function writeSelectedWeatherPlot(gardenId = 'default', plotId = '', storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !gardenId) return
  try {
    if (plotId) storage.setItem(`${WEATHER_PLOT_PREFIX}${gardenId}`, plotId)
    else storage.removeItem(`${WEATHER_PLOT_PREFIX}${gardenId}`)
  } catch {
    /* ignore */
  }
}

export function formatShortCoords(lat, lng) {
  if (!isValidCoord(Number(lat), Number(lng))) return ''
  return `${Number(lat).toFixed(3)}, ${Number(lng).toFixed(3)}`
}

// ประเมินความเหมาะสมการพ่นยาจากโอกาสฝน ปริมาณฝน และความเร็วลม (แยกระหว่างฝนกับลมชัดเจน)
export function evaluateSpray({ rainProb = 0, rainMm = 0, windKmh = 0, weatherCode = 0 } = {}) {
  const rp = Number(rainProb) || 0
  const rm = Number(rainMm) || 0
  const w = Number(windKmh) || 0
  const c = Number(weatherCode) || 0
  const rainHeavyCode = (c >= 61 && c <= 67) || (c >= 80 && c <= 82) || c >= 95
  const drizzleCode = c >= 51 && c <= 57

  const rainNo = rp >= 55 || rm >= 1.5 || rainHeavyCode
  const windNo = w >= 18
  const rainWarn = rp >= 30 || rm >= 0.3 || drizzleCode
  const windWarn = w >= 12

  if (rainNo && windNo) return { level: 'no', reason: 'both', tag: 'ฝนและลมแรง' }
  if (rainNo) return { level: 'no', reason: 'rain', tag: 'เสี่ยงฝนชะยา' }
  if (windNo) return { level: 'no', reason: 'wind', tag: 'ลมแรงจัด' }
  if (rainWarn && windWarn) return { level: 'warn', reason: 'both', tag: 'ระวังฝนและลม' }
  if (rainWarn) return { level: 'warn', reason: 'rain', tag: 'ระวังฝนโปรย' }
  if (windWarn) return { level: 'warn', reason: 'wind', tag: 'ลมเริ่มแรง' }
  return { level: 'ok', reason: 'ok', tag: 'เหมาะพ่นยา' }
}

export function buildOpenMeteoUrl(lat, lng) {
  const params = new URLSearchParams({
    latitude: Number(lat).toFixed(4),
    longitude: Number(lng).toFixed(4),
    timezone: BANGKOK_TZ,
    forecast_days: '7',
    current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation_probability',
    hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max',
  })
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`
}

export function bangkokNowParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BANGKOK_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const get = (t) => parts.find((p) => p.type === t)?.value || '00'
  const hourNum = Number(get('hour')) % 24
  const hourStr = String(hourNum).padStart(2, '0')
  const ymd = `${get('year')}-${get('month')}-${get('day')}`
  return { ymd, hour: hourNum, minute: get('minute'), isoHour: `${ymd}T${hourStr}:00` }
}

function addDaysYmd(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

function formatThaiShortDate(ymd, fullWeekday = false) {
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  const wd = (fullWeekday ? THAI_WEEKDAYS_FULL : THAI_WEEKDAYS)[dt.getUTCDay()]
  return `${wd} ${d} ${THAI_MONTHS[m - 1]}`
}

function formatThaiDayShort(ymd, index) {
  if (index === 0) return 'วันนี้'
  if (index === 1) return 'พรุ่งนี้'
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return THAI_WEEKDAYS[dt.getUTCDay()]
}

function summarizeNext6Badge(hours) {
  if (!hours.length) return { level: 'ok', text: 'พยากรณ์อากาศล่าสุด' }
  const first = hours[0]
  if (first.spray.level === 'no') {
    if (first.spray.reason === 'both') return { level: 'no', text: 'ฝนและลมแรง งดพ่นยา' }
    if (first.spray.reason === 'wind') return { level: 'no', text: 'ลมแรง ไม่เหมาะพ่นยา' }
    return { level: 'no', text: 'เสี่ยงฝน ไม่เหมาะพ่นยา' }
  }
  const firstNotOkIdx = hours.findIndex((h) => h.spray.level !== 'ok')
  if (first.spray.level === 'ok') {
    if (firstNotOkIdx > 0) return { level: 'ok', text: `พ่นยาได้ถึง ${hours[firstNotOkIdx].hourStr}:00` }
    return { level: 'ok', text: 'เหมาะพ่นยาใน 6 ชม.นี้' }
  }
  if (first.spray.reason === 'both') return { level: 'warn', text: 'ระวังฝนและลมช่วงนี้' }
  if (first.spray.reason === 'wind') return { level: 'warn', text: 'ลมเริ่มแรงช่วงนี้' }
  return { level: 'warn', text: 'ระวังฝนโปรยช่วงนี้' }
}

function summarizeTomorrowBadge(slots) {
  if (!slots.length) return { level: 'ok', text: 'วางแผนพ่นยาพรุ่งนี้' }
  const morningOk = slots[0]?.spray.level === 'ok'
  const lateMorningOk = slots[1]?.spray.level === 'ok'
  const afternoon = slots[2]
  const afternoonBad = afternoon?.spray.level === 'no'
  const allOk = slots.every((s) => s.spray.level === 'ok')
  const anyOk = slots.some((s) => s.spray.level === 'ok')

  if (allOk) return { level: 'ok', text: 'พรุ่งนี้เหมาะพ่นยาทั้งวัน' }
  if (morningOk && afternoonBad) {
    const r = afternoon.spray.reason
    const why = r === 'wind' ? 'บ่ายลมแรง' : (r === 'both' ? 'บ่ายฝนและลม' : 'บ่ายมีฝน')
    return { level: 'warn', text: `พรุ่งนี้เช้าพ่นได้ (${why})` }
  }
  if (morningOk || lateMorningOk) return { level: 'ok', text: 'พรุ่งนี้ช่วงเช้าพ่นยาได้' }
  if (anyOk) return { level: 'warn', text: 'พรุ่งนี้พ่นได้บางช่วง' }

  const hasRainRisk = slots.some((s) => s.spray.reason === 'rain' || s.spray.reason === 'both')
  const hasWindRisk = slots.some((s) => s.spray.reason === 'wind' || s.spray.reason === 'both')
  const hasNo = slots.some((s) => s.spray.level === 'no')
  const level = hasNo ? 'no' : 'warn'

  if (hasRainRisk && hasWindRisk) {
    return { level, text: hasNo ? 'พรุ่งนี้ฝนและลมแรงทั้งวัน' : 'พรุ่งนี้ระวังฝนและลมทั้งวัน' }
  }
  if (hasRainRisk) {
    return { level, text: hasNo ? 'พรุ่งนี้เสี่ยงฝนทั้งวัน' : 'พรุ่งนี้ระวังฝนทั้งวัน' }
  }
  if (hasWindRisk) {
    return { level, text: hasNo ? 'พรุ่งนี้ลมแรงทั้งวัน' : 'พรุ่งนี้ลมค่อนข้างแรงทั้งวัน' }
  }
  return { level, text: 'พรุ่งนี้ไม่เหมาะพ่นยา' }
}

// แปลงผลลัพธ์ JSON จาก Open-Meteo เป็นโครงสร้างพร้อมแสดงผล
export function parseOpenMeteo(raw, nowDate = new Date()) {
  if (!raw?.current || !raw?.hourly?.time || !raw?.daily?.time) {
    throw new Error('ข้อมูลพยากรณ์ไม่สมบูรณ์')
  }

  const now = bangkokNowParts(nowDate)
  const cur = raw.current
  const h = raw.hourly
  const d = raw.daily

  // ดัชนีชั่วโมงปัจจุบันหรือชั่วโมงถัดไป
  let startIdx = h.time.findIndex((t) => t >= now.isoHour)
  if (startIdx < 0) startIdx = 0

  const next6Hours = []
  for (let i = startIdx; i < Math.min(startIdx + 6, h.time.length); i++) {
    const t = h.time[i]
    const hourStr = t.slice(11, 13)
    const rainProb = Math.round(Number(h.precipitation_probability?.[i]) || 0)
    const rainMm = Math.round((Number(h.precipitation?.[i]) || 0) * 10) / 10
    const wind = Math.round(Number(h.wind_speed_10m?.[i]) || 0)
    const code = Number(h.weather_code?.[i]) || 0
    const info = wmoInfo(code, { isNight: isNightHour(Number(hourStr)) })
    next6Hours.push({
      time: t,
      hourStr,
      hourLabel: `${hourStr}:00`,
      temp: Math.round(Number(h.temperature_2m?.[i]) || 0),
      rainProb,
      rainMm,
      wind,
      code,
      icon: info.icon,
      desc: info.desc,
      spray: evaluateSpray({ rainProb, rainMm, windKmh: wind, weatherCode: code }),
    })
  }

  // พรุ่งนี้ (แบ่ง 4 ช่วงเวลา: เช้า / สาย / บ่าย / เย็น)
  const tomorrowYmd = d.time[1] || addDaysYmd(now.ymd, 1)
  const tomorrowHourly = new Map()
  for (let i = 0; i < h.time.length; i++) {
    const t = h.time[i]
    if (t.startsWith(tomorrowYmd)) {
      const hr = Number(t.slice(11, 13))
      tomorrowHourly.set(hr, {
        temp: Number(h.temperature_2m?.[i]) || 0,
        rainProb: Number(h.precipitation_probability?.[i]) || 0,
        rainMm: Number(h.precipitation?.[i]) || 0,
        wind: Number(h.wind_speed_10m?.[i]) || 0,
        code: Number(h.weather_code?.[i]) || 0,
      })
    }
  }

  const tomorrowSlots = TOMORROW_SLOTS.map((slot) => {
    const rows = slot.hours.map((hr) => tomorrowHourly.get(hr)).filter(Boolean)
    if (!rows.length) {
      return {
        id: slot.id,
        label: slot.label,
        icon: '⛅',
        temp: Math.round(Number(d.temperature_2m_max?.[1]) || 0),
        rainProb: Math.round(Number(d.precipitation_probability_max?.[1]) || 0),
        wind: Math.round(Number(d.wind_speed_10m_max?.[1]) || 0),
        spray: evaluateSpray({
          rainProb: d.precipitation_probability_max?.[1],
          windKmh: d.wind_speed_10m_max?.[1],
          weatherCode: d.weather_code?.[1],
        }),
      }
    }
    const avgTemp = Math.round(rows.reduce((s, r) => s + r.temp, 0) / rows.length)
    const maxRainProb = Math.round(Math.max(...rows.map((r) => r.rainProb)))
    const maxRainMm = Math.round(Math.max(...rows.map((r) => r.rainMm)) * 10) / 10
    const maxWind = Math.round(Math.max(...rows.map((r) => r.wind)))
    const worstCode = Math.max(...rows.map((r) => r.code))
    const info = wmoInfo(worstCode)
    return {
      id: slot.id,
      label: slot.label,
      icon: info.icon,
      temp: avgTemp,
      rainProb: maxRainProb,
      rainMm: maxRainMm,
      wind: maxWind,
      spray: evaluateSpray({ rainProb: maxRainProb, rainMm: maxRainMm, windKmh: maxWind, weatherCode: worstCode }),
    }
  })

  // สรุปรายวัน 7 วัน
  const daily = d.time.slice(0, 7).map((ymd, idx) => {
    const code = Number(d.weather_code?.[idx]) || 0
    const rainProb = Math.round(Number(d.precipitation_probability_max?.[idx]) || 0)
    const windMax = Math.round(Number(d.wind_speed_10m_max?.[idx]) || 0)
    const tempMax = Math.round(Number(d.temperature_2m_max?.[idx]) || 0)
    const tempMin = Math.round(Number(d.temperature_2m_min?.[idx]) || 0)
    const info = wmoInfo(code)
    const spray = evaluateSpray({ rainProb, windKmh: windMax, weatherCode: code })
    const dayTag = spray.level === 'ok'
      ? 'ดีทั้งวัน'
      : (spray.level === 'warn'
        ? (spray.reason === 'wind' ? 'ลมค่อนข้างแรง' : (spray.reason === 'both' ? 'ระวังฝนและลม' : 'ระวังฝน'))
        : (spray.reason === 'wind' ? 'ลมแรง' : (spray.reason === 'both' ? 'ฝนและลมแรง' : 'เสี่ยงฝน')))
    return {
      date: ymd,
      dayLabel: formatThaiDayShort(ymd, idx),
      icon: info.icon,
      desc: info.desc,
      rainProb,
      windMax,
      tempMin,
      tempMax,
      spray,
      dayTag,
    }
  })

  const curCode = Number(cur.weather_code) || 0
  const curInfo = wmoInfo(curCode, { isNight: isNightHour(now.hour) })
  const tomorrowDaily = daily[1] || daily[0]

  return {
    fetchedAt: nowDate.getTime(),
    updatedLabel: `${String(now.hour).padStart(2, '0')}:${now.minute}`,
    current: {
      temp: Math.round(Number(cur.temperature_2m) || 0),
      humidity: Math.round(Number(cur.relative_humidity_2m) || 0),
      wind: Math.round(Number(cur.wind_speed_10m) || 0),
      rainProb: Math.round(Number(cur.precipitation_probability ?? next6Hours[0]?.rainProb) || 0),
      code: curCode,
      icon: curInfo.icon,
      desc: curInfo.desc,
      tempMax: daily[0]?.tempMax ?? Math.round(Number(cur.temperature_2m) || 0),
      tempMin: daily[0]?.tempMin ?? Math.round(Number(cur.temperature_2m) || 0),
    },
    todayBadge: summarizeNext6Badge(next6Hours),
    next6Hours,
    tomorrow: {
      date: tomorrowYmd,
      dateLabel: `พรุ่งนี้ · ${formatThaiShortDate(tomorrowYmd)}`,
      icon: tomorrowDaily?.icon || '⛅',
      desc: tomorrowDaily?.desc || '',
      tempMax: tomorrowDaily?.tempMax ?? 0,
      tempMin: tomorrowDaily?.tempMin ?? 0,
      maxRainProb: tomorrowDaily?.rainProb ?? 0,
      maxWind: tomorrowDaily?.windMax ?? 0,
      badge: summarizeTomorrowBadge(tomorrowSlots),
      slots: tomorrowSlots,
    },
    daily,
  }
}

export function weatherCacheKey(lat, lng) {
  return `${CACHE_PREFIX}${Number(lat).toFixed(2)},${Number(lng).toFixed(2)}`
}

export function readWeatherCache(lat, lng, storage = typeof localStorage !== 'undefined' ? localStorage : null, nowDate = new Date()) {
  if (!storage) return null
  try {
    const raw = storage.getItem(weatherCacheKey(lat, lng))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.raw && parsed?.fetchedAt) {
      const fresh = parseOpenMeteo(parsed.raw, nowDate)
      const fetchedParts = bangkokNowParts(new Date(parsed.fetchedAt))
      return {
        ...fresh,
        fetchedAt: parsed.fetchedAt,
        updatedLabel: `${String(fetchedParts.hour).padStart(2, '0')}:${fetchedParts.minute}`,
      }
    }
    if (!parsed?.fetchedAt || !parsed?.current || !Array.isArray(parsed?.next6Hours)) return null
    return parsed
  } catch {
    return null
  }
}

export function writeWeatherCache(lat, lng, data, storage = typeof localStorage !== 'undefined' ? localStorage : null, rawJson = null) {
  if (!storage || !data) return
  try {
    const payload = rawJson ? { fetchedAt: data.fetchedAt, raw: rawJson } : data
    storage.setItem(weatherCacheKey(lat, lng), JSON.stringify(payload))
  } catch {
    /* ignore quota errors */
  }
}

export function isWeatherCacheFresh(data, nowMs = Date.now(), ttlMs = WEATHER_CACHE_TTL_MS) {
  return Boolean(data?.fetchedAt && nowMs - data.fetchedAt < ttlMs)
}

export function readSavedGps(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return null
  try {
    const raw = storage.getItem(WEATHER_GPS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!isValidCoord(Number(parsed?.lat), Number(parsed?.lng))) return null
    return { lat: Number(parsed.lat), lng: Number(parsed.lng), label: parsed.label || 'ตำแหน่งปัจจุบัน' }
  } catch {
    return null
  }
}

export function writeSavedGps(lat, lng, label = 'ตำแหน่งปัจจุบัน', storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !isValidCoord(Number(lat), Number(lng))) return
  try {
    storage.setItem(WEATHER_GPS_KEY, JSON.stringify({ lat: Number(lat), lng: Number(lng), label }))
  } catch {
    /* ignore */
  }
}

// ดึงพยากรณ์อากาศ (คืนแคชก่อนถ้ายังไม่หมดอายุ, ออฟไลน์คืนแคชเดิมแบบ stale)
export async function loadWeatherForCoords(lat, lng, { force = false, fetchFn = globalThis.fetch, storage } = {}) {
  const cached = readWeatherCache(lat, lng, storage)
  if (!force && cached && isWeatherCacheFresh(cached)) {
    return { data: cached, stale: false, fromCache: true }
  }

  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false
  if (!online) {
    if (cached) return { data: cached, stale: true, fromCache: true }
    throw new Error('ไม่มีสัญญาณอินเทอร์เน็ต')
  }

  try {
    const res = await fetchFn(buildOpenMeteoUrl(lat, lng))
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json()
    const parsed = parseOpenMeteo(json)
    writeWeatherCache(lat, lng, parsed, storage, json)
    return { data: parsed, stale: false, fromCache: false }
  } catch (err) {
    if (cached) return { data: cached, stale: true, fromCache: true }
    throw err
  }
}
