import { describe, expect, it, vi } from 'vitest'
import {
  WEATHER_CACHE_TTL_MS,
  buildOpenMeteoUrl,
  evaluateSpray,
  formatShortCoords,
  isWeatherCacheFresh,
  listWeatherPlots,
  loadWeatherForCoords,
  parseOpenMeteo,
  readWeatherCache,
  resolveGardenCoords,
  wmoInfo,
} from '../src/lib/weather.js'

function memStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  }
}

function makeOpenMeteoFixture() {
  const times = []
  const temps = []
  const probs = []
  const precs = []
  const codes = []
  const winds = []

  const addDay = (ymd, cfg) => {
    for (let h = 0; h < 24; h++) {
      times.push(`${ymd}T${String(h).padStart(2, '0')}:00`)
      const override = cfg(h)
      temps.push(override.temp ?? 29)
      probs.push(override.prob ?? 10)
      precs.push(override.prec ?? 0)
      codes.push(override.code ?? 1)
      winds.push(override.wind ?? 6)
    }
  }

  // วันนี้ 2026-12-24: เช้าดี (07–10 น.), 11 น. ฝนปรอย, 12 น. ฝนหนัก
  addDay('2026-12-24', (h) => {
    if (h === 11) return { temp: 33, prob: 45, prec: 0.4, code: 51, wind: 13 }
    if (h >= 12 && h <= 14) return { temp: 31, prob: 75, prec: 2.2, code: 63, wind: 16 }
    return { temp: 27 + (h % 5), prob: 10, prec: 0, code: 1, wind: 6 }
  })

  // พรุ่งนี้ 2026-12-25: เช้า-สายพ่นได้, บ่ายฝนหนัก, เย็นระวังฝนโปรย
  addDay('2026-12-25', (h) => {
    if (h >= 6 && h <= 8) return { temp: 26, prob: 10, prec: 0, code: 1, wind: 5 }
    if (h >= 9 && h <= 11) return { temp: 30, prob: 20, prec: 0, code: 2, wind: 8 }
    if (h >= 12 && h <= 15) return { temp: 32, prob: 70, prec: 3.1, code: 63, wind: 15 }
    if (h >= 16 && h <= 18) return { temp: 28, prob: 40, prec: 0.3, code: 51, wind: 9 }
    return { temp: 25, prob: 15, prec: 0, code: 2, wind: 5 }
  })

  return {
    current: {
      temperature_2m: 27.4,
      relative_humidity_2m: 74,
      weather_code: 2,
      wind_speed_10m: 6.2,
      precipitation_probability: 10,
    },
    hourly: {
      time: times,
      temperature_2m: temps,
      precipitation_probability: probs,
      precipitation: precs,
      weather_code: codes,
      wind_speed_10m: winds,
    },
    daily: {
      time: [
        '2026-12-24',
        '2026-12-25',
        '2026-12-26',
        '2026-12-27',
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
      ],
      weather_code: [63, 63, 0, 2, 95, 1, 51],
      temperature_2m_max: [33, 32, 34, 33, 30, 33, 31],
      temperature_2m_min: [23, 24, 23, 24, 23, 22, 24],
      precipitation_probability_max: [75, 70, 10, 20, 85, 15, 40],
      wind_speed_10m_max: [16, 15, 7, 8, 20, 9, 11],
    },
  }
}

describe('resolveGardenCoords & listWeatherPlots', () => {
  it('computes single plot centroid and uses plot name', () => {
    const plots = [
      {
        id: 'p1',
        name: 'แปลงเขาชะเมา',
        latlngs: [
          [12.90, 101.60],
          [12.90, 101.70],
          [13.00, 101.70],
          [13.00, 101.60],
        ],
      },
    ]
    const c = resolveGardenCoords(plots, { name: 'สวนมีผล' })
    expect(c.source).toBe('plot')
    expect(c.plotId).toBe('p1')
    expect(c.label).toBe('แปลงเขาชะเมา')
    expect(c.lat).toBeCloseTo(12.95, 4)
    expect(c.lng).toBeCloseTo(101.65, 4)
    expect(formatShortCoords(c.lat, c.lng)).toBe('12.950, 101.650')
  })

  it('picks each individual plot instead of averaging distant plots and ignores deleted plots', () => {
    const plots = [
      { id: 'p1', name: 'แปลงเขาชะเมา', latlngs: [[12.95, 101.65], [12.95, 101.65], [12.95, 101.65]] },
      { id: 'p2', name: 'แปลงจันทบุรี', latlngs: [[12.61, 102.10], [12.61, 102.10], [12.61, 102.10]] },
      { id: 'p3', name: 'Deleted', deletedAt: 123, latlngs: [[20.0, 99.0], [20.0, 99.0], [20.0, 99.0]] },
    ]
    expect(listWeatherPlots(plots).map((p) => p.id)).toEqual(['p1', 'p2'])

    const first = resolveGardenCoords(plots, { name: 'สวนมีผล' })
    expect(first.plotId).toBe('p1')
    expect(first.label).toBe('แปลงเขาชะเมา')
    expect(first.lat).toBeCloseTo(12.95, 4)
    expect(first.lng).toBeCloseTo(101.65, 4)

    const second = resolveGardenCoords(plots, { name: 'สวนมีผล' }, null, 'p2')
    expect(second.plotId).toBe('p2')
    expect(second.label).toBe('แปลงจันทบุรี')
    expect(second.lat).toBeCloseTo(12.61, 4)
    expect(second.lng).toBeCloseTo(102.1, 4)
  })

  it('returns null when no plots, no GPS, and garden center is default Bangkok', () => {
    const c = resolveGardenCoords([], { name: 'สวนของฉัน', center: [13.736, 100.523] }, null)
    expect(c).toBeNull()
  })

  it('falls back to saved GPS or custom garden center', () => {
    const fromGps = resolveGardenCoords([], null, { lat: 12.61, lng: 102.10, label: 'ตำแหน่งปัจจุบัน' })
    expect(fromGps).toEqual({ lat: 12.61, lng: 102.1, label: 'ตำแหน่งปัจจุบัน', source: 'gps', plotId: '' })

    const fromCenter = resolveGardenCoords([], { name: 'สวนระยอง', center: [12.68, 101.28] }, null)
    expect(fromCenter).toEqual({ lat: 12.68, lng: 101.28, label: 'สวนระยอง', source: 'garden', plotId: '' })
  })
})

describe('evaluateSpray & wmoInfo', () => {
  it('classifies ok, warn, and no spray conditions with explicit rain/wind reasons', () => {
    expect(evaluateSpray({ rainProb: 15, rainMm: 0, windKmh: 8, weatherCode: 1 })).toEqual({
      level: 'ok',
      reason: 'ok',
      tag: 'เหมาะพ่นยา',
    })
    expect(evaluateSpray({ rainProb: 35, rainMm: 0, windKmh: 6, weatherCode: 2 })).toEqual({
      level: 'warn',
      reason: 'rain',
      tag: 'ระวังฝนโปรย',
    })
    expect(evaluateSpray({ rainProb: 10, rainMm: 0, windKmh: 14, weatherCode: 0 })).toEqual({
      level: 'warn',
      reason: 'wind',
      tag: 'ลมเริ่มแรง',
    })
    expect(evaluateSpray({ rainProb: 65, rainMm: 0, windKmh: 6, weatherCode: 2 })).toEqual({
      level: 'no',
      reason: 'rain',
      tag: 'เสี่ยงฝนชะยา',
    })
    expect(evaluateSpray({ rainProb: 10, rainMm: 0, windKmh: 20, weatherCode: 0 })).toEqual({
      level: 'no',
      reason: 'wind',
      tag: 'ลมแรงจัด',
    })
    expect(evaluateSpray({ rainProb: 80, rainMm: 3, windKmh: 22, weatherCode: 95 })).toEqual({
      level: 'no',
      reason: 'both',
      tag: 'ฝนและลมแรง',
    })
  })

  it('maps WMO codes to Thai labels and icons (day and night)', () => {
    expect(wmoInfo(0)).toEqual({ icon: '☀️', desc: 'ฟ้าโปร่ง' })
    expect(wmoInfo(0, { isNight: true })).toEqual({ icon: '🌙', desc: 'ฟ้าโปร่ง' })
    expect(wmoInfo(1, { isNight: true })).toEqual({ icon: '🌙', desc: 'ฟ้าโปร่ง เมฆน้อย' })
    expect(wmoInfo(95)).toEqual({ icon: '⛈️', desc: 'พายุฝนฟ้าคะนอง' })
  })
})

describe('parseOpenMeteo', () => {
  it('extracts next 6 Bangkok hours, tomorrow 4 spray slots, and 7 daily rows', () => {
    // 2026-12-24 07:15 Asia/Bangkok = 2026-12-24T00:15:00Z
    const now = new Date('2026-12-24T00:15:00Z')
    const parsed = parseOpenMeteo(makeOpenMeteoFixture(), now)

    expect(parsed.updatedLabel).toBe('07:15')
    expect(parsed.current.temp).toBe(27)
    expect(parsed.current.humidity).toBe(74)
    expect(parsed.next6Hours).toHaveLength(6)
    expect(parsed.next6Hours[0].hourLabel).toBe('07:00')
    expect(parsed.next6Hours[5].hourLabel).toBe('12:00')
    expect(parsed.todayBadge).toEqual({ level: 'ok', text: 'พ่นยาได้ถึง 11:00' })

    expect(parsed.tomorrow.slots).toHaveLength(4)
    expect(parsed.tomorrow.slots[0].label).toBe('เช้า 06:00–09:00')
    expect(parsed.tomorrow.slots[1].label).toBe('สาย 09:00–12:00')
    expect(parsed.tomorrow.slots[2].label).toBe('บ่าย 12:00–16:00')
    expect(parsed.tomorrow.slots[3].label).toBe('เย็น 16:00–19:00')
    expect(parsed.tomorrow.slots[0].spray.level).toBe('ok')
    expect(parsed.tomorrow.slots[1].spray.level).toBe('ok')
    expect(parsed.tomorrow.slots[2].spray.level).toBe('no')
    expect(parsed.tomorrow.slots[3].spray.level).toBe('warn')
    expect(parsed.tomorrow.badge).toEqual({ level: 'warn', text: 'พรุ่งนี้เช้าพ่นได้ (บ่ายมีฝน)' })

    expect(parsed.daily).toHaveLength(7)
    expect(parsed.daily[0].dayLabel).toBe('วันนี้')
    expect(parsed.daily[1].dayLabel).toBe('พรุ่งนี้')
    expect(parsed.daily[2].dayTag).toBe('ดีทั้งวัน')
    expect(parsed.daily[4].dayTag).toBe('ฝนและลมแรง')
  })

  it('shows wind-only badge without mentioning rain when rain is 0% and wind is high', () => {
    const fixture = makeOpenMeteoFixture()
    // ตั้งค่าพรุ่งนี้ให้ฝน 0% แต่ลมแรง 16–21 กม./ชม. เหมือนเคสจริงหน้างาน
    for (let i = 0; i < fixture.hourly.time.length; i++) {
      if (fixture.hourly.time[i].startsWith('2026-12-25')) {
        const hr = Number(fixture.hourly.time[i].slice(11, 13))
        fixture.hourly.precipitation_probability[i] = 0
        fixture.hourly.precipitation[i] = 0
        fixture.hourly.weather_code[i] = 0
        fixture.hourly.wind_speed_10m[i] = hr >= 9 && hr <= 15 ? 21 : 16
      }
    }
    const parsed = parseOpenMeteo(fixture, new Date('2026-12-24T12:44:00Z'))
    expect(parsed.tomorrow.badge).toEqual({ level: 'no', text: 'พรุ่งนี้ลมแรงทั้งวัน' })
  })
})

describe('loadWeatherForCoords & cache', () => {
  it('builds Open-Meteo URL with Bangkok timezone and 7 forecast days', () => {
    const url = buildOpenMeteoUrl(12.95123, 101.65432)
    expect(url).toContain('latitude=12.9512')
    expect(url).toContain('longitude=101.6543')
    expect(url).toContain('timezone=Asia%2FBangkok')
    expect(url).toContain('forecast_days=7')
  })

  it('caches fresh response for 3 hours and serves stale cache on network error', async () => {
    const storage = memStorage()
    const okFetch = vi.fn(async () => ({
      ok: true,
      json: async () => makeOpenMeteoFixture(),
    }))

    const first = await loadWeatherForCoords(12.95, 101.65, { fetchFn: okFetch, storage })
    expect(first.fromCache).toBe(false)
    expect(first.stale).toBe(false)
    expect(okFetch).toHaveBeenCalledTimes(1)

    const second = await loadWeatherForCoords(12.95, 101.65, { fetchFn: okFetch, storage })
    expect(second.fromCache).toBe(true)
    expect(okFetch).toHaveBeenCalledTimes(1)

    // บังคับให้แคชหมดอายุแล้วจำลองเน็ตหลุด → ต้องคืนข้อมูลแคชเดิมแบบ stale
    const cached = readWeatherCache(12.95, 101.65, storage)
    expect(isWeatherCacheFresh(cached, cached.fetchedAt + WEATHER_CACHE_TTL_MS + 1)).toBe(false)
    const failFetch = vi.fn(async () => { throw new Error('network down') })
    const fallback = await loadWeatherForCoords(12.95, 101.65, { force: true, fetchFn: failFetch, storage })
    expect(fallback.stale).toBe(true)
    expect(fallback.fromCache).toBe(true)
    expect(fallback.data.current.temp).toBe(27)

    // อ่านแคชข้ามชั่วโมง (09:30 น. ของวันเดียวกัน) → next6Hours ต้องเลื่อนมาเริ่มที่ 09:00 ไม่ค้างอดีต
    const later = readWeatherCache(12.95, 101.65, storage, new Date('2026-12-24T02:30:00Z'))
    expect(later.next6Hours[0].hourLabel).toBe('09:00')
  })
})
