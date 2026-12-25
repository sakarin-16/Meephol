import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  formatShortCoords,
  listWeatherPlots,
  loadWeatherForCoords,
  readSavedGps,
  readSelectedWeatherPlot,
  readWeatherCache,
  resolveGardenCoords,
  writeSavedGps,
  writeSelectedWeatherPlot,
} from '../../lib/weather.js'
import { readAreaCache, reverseGeocodeArea } from '../../lib/geocode.js'
import { trackEvent } from '../../lib/analytics.js'
import { useUi } from '../../components/ui.jsx'

const TABS = [
  { id: 'hourly', label: 'อีก 6 ชม.' },
  { id: 'tomorrow', label: 'พรุ่งนี้ (พ่นยา)' },
  { id: 'week', label: '7 วัน' },
]

export default function WeatherCard({ plots, garden }) {
  const ui = useUi()
  const gardenKey = garden?.id || 'default'
  const [savedGps, setSavedGps] = useState(() => readSavedGps())
  const [selectedPlotId, setSelectedPlotId] = useState(() => readSelectedWeatherPlot(gardenKey))
  const [tab, setTab] = useState('hourly')
  const [locating, setLocating] = useState(false)
  const reqIdRef = useRef(0)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      reqIdRef.current += 1
    }
  }, [])

  useEffect(() => {
    setSelectedPlotId(readSelectedWeatherPlot(gardenKey))
  }, [gardenKey])

  const weatherPlots = useMemo(() => listWeatherPlots(plots), [plots])
  const coords = useMemo(
    () => resolveGardenCoords(plots, garden, savedGps, selectedPlotId),
    [plots, garden, savedGps, selectedPlotId],
  )
  const latKey = coords ? coords.lat.toFixed(4) : ''
  const lngKey = coords ? coords.lng.toFixed(4) : ''

  const [areaName, setAreaName] = useState(() => {
    if (!coords) return ''
    return readAreaCache(coords.lat, coords.lng)?.name || ''
  })

  const [state, setState] = useState(() => {
    if (!coords) return { data: null, loading: false, stale: false, error: '' }
    const cached = readWeatherCache(coords.lat, coords.lng)
    return { data: cached, loading: !cached, stale: false, error: '' }
  })

  const refresh = useCallback(async (force = false) => {
    if (!latKey || !lngKey) return
    const lat = Number(latKey)
    const lng = Number(lngKey)
    const reqId = ++reqIdRef.current
    setState((prev) => ({ ...prev, loading: true, error: '' }))
    try {
      const res = await loadWeatherForCoords(lat, lng, { force })
      if (!mountedRef.current || reqId !== reqIdRef.current) return
      setState({ data: res.data, loading: false, stale: res.stale, error: '' })
      if (force) {
        ui.toast(res.stale ? 'อัปเดตไม่สำเร็จ กำลังแสดงข้อมูลล่าสุดที่เก็บไว้' : 'อัปเดตพยากรณ์อากาศแล้ว')
      }
    } catch (e) {
      if (!mountedRef.current || reqId !== reqIdRef.current) return
      setState((prev) => ({
        ...prev,
        loading: false,
        error: prev.data ? '' : (e?.message || 'โหลดพยากรณ์อากาศไม่สำเร็จ'),
      }))
      if (force) ui.toast('อัปเดตไม่สำเร็จ ลองใหม่เมื่อมีสัญญาณเน็ต')
    }
  }, [latKey, lngKey, ui])

  useEffect(() => {
    if (!latKey || !lngKey) return
    const reqId = ++reqIdRef.current
    const lat = Number(latKey)
    const lng = Number(lngKey)

    const cached = readWeatherCache(lat, lng)
    setState({ data: cached, loading: !cached, stale: false, error: '' })
    loadWeatherForCoords(lat, lng)
      .then((res) => {
        if (mountedRef.current && reqId === reqIdRef.current) {
          setState({ data: res.data, loading: false, stale: res.stale, error: '' })
        }
      })
      .catch((e) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return
        setState((prev) => ({
          ...prev,
          loading: false,
          error: prev.data ? '' : (e?.message || 'โหลดพยากรณ์อากาศไม่สำเร็จ'),
        }))
      })

    const cachedArea = readAreaCache(lat, lng)?.name || ''
    setAreaName(cachedArea)
    reverseGeocodeArea(lat, lng)
      .then((name) => {
        if (mountedRef.current && reqId === reqIdRef.current && name) setAreaName(name)
      })
      .catch(() => {})

    return () => { reqIdRef.current += 1 }
  }, [latKey, lngKey])

  const pickPlot = (id) => {
    setSelectedPlotId(id)
    writeSelectedWeatherPlot(gardenKey, id)
    trackEvent('weather_plot_switch')
  }

  const useCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      ui.toast('อุปกรณ์นี้ไม่รองรับการดึงตำแหน่ง GPS')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        writeSavedGps(lat, lng, 'ตำแหน่งปัจจุบัน')
        setSavedGps({ lat, lng, label: 'ตำแหน่งปัจจุบัน' })
        setLocating(false)
        trackEvent('weather_gps_set')
      },
      (err) => {
        if (!mountedRef.current) return
        setLocating(false)
        if (err?.code === 1) ui.toast('ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง ลองวาดแปลงแทนได้เลย')
        else if (err?.code === 3) ui.toast('หาตำแหน่ง GPS นานเกินไป ลองกดใหม่อีกครั้งหรือวาดแปลงแทน')
        else ui.toast('ไม่สามารถดึงพิกัด GPS ได้ในขณะนี้ ลองวาดแปลงแทนได้เลย')
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    )
  }

  const pickTab = (id) => {
    setTab(id)
    trackEvent('weather_tab', { tab: id })
  }

  // กรณียังไม่มีพิกัดแปลงและยังไม่เคยกดตำแหน่งปัจจุบัน
  if (!coords) {
    return (
      <div className="card weather-card weather-empty" data-tour="today-weather">
        <div className="weather-empty-main">
          <span className="weather-empty-ico" aria-hidden="true">⛅</span>
          <div className="grow">
            <b>พยากรณ์อากาศ &amp; เวลาพ่นยาของสวน</b>
            <p className="small muted">ดูฝนและลมอีก 6 ชม. และวางแผนพ่นยาพรุ่งนี้ตามพิกัดแปลงจริง</p>
          </div>
        </div>
        <div className="weather-empty-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={locating}
            onClick={useCurrentGps}
          >
            {locating ? 'กำลังหาตำแหน่ง…' : '📍 ใช้ตำแหน่งตอนนี้'}
          </button>
          <Link to="/plots" className="btn btn-soft">วาดแปลง</Link>
        </div>
      </div>
    )
  }

  const { data, loading, stale, error } = state
  const coordText = formatShortCoords(coords.lat, coords.lng)
  const areaLine = areaName ? `${areaName} · ${coordText}` : `พิกัด ${coordText}`

  if (!data && loading) {
    return (
      <div className="card weather-card weather-loading" data-tour="today-weather" aria-busy="true">
        <span aria-hidden="true">⛅</span>
        <span className="small muted">กำลังดึงพยากรณ์อากาศ {coords.label} ({coordText})…</span>
      </div>
    )
  }

  if (!data && error) {
    return (
      <div className="card weather-card weather-loading" data-tour="today-weather">
        <span className="small muted grow">⛅ {error}</span>
        <button type="button" className="btn btn-soft weather-retry" onClick={() => refresh(true)}>
          ลองใหม่
        </button>
      </div>
    )
  }

  if (!data) return null

  const badge = tab === 'tomorrow'
    ? data.tomorrow.badge
    : (tab === 'week'
      ? { level: 'ok', text: 'วางแผนงาน 7 วัน' }
      : data.todayBadge)

  const hero = tab === 'tomorrow'
    ? {
      icon: data.tomorrow.icon,
      temp: `${data.tomorrow.tempMax}°`,
      desc: data.tomorrow.dateLabel,
      meta: `ฝนสูงสุด ${data.tomorrow.maxRainProb}% · ลมสูงสุด ${data.tomorrow.maxWind} กม./ชม.`,
      range: `${data.tomorrow.tempMax}° / ${data.tomorrow.tempMin}°`,
    }
    : {
      icon: data.current.icon,
      temp: `${data.current.temp}°`,
      desc: data.current.desc,
      meta: `ฝน ${data.current.rainProb}% · ลม ${data.current.wind} กม./ชม. · ชื้น ${data.current.humidity}%`,
      range: `${data.current.tempMax}° / ${data.current.tempMin}°`,
    }

  const creditText = areaName ? 'Open-Meteo · © OpenStreetMap' : 'Open-Meteo'

  return (
    <div className="card weather-card" data-tour="today-weather">
      <div className="weather-top">
        <div className="weather-loc">
          <span aria-hidden="true">📍</span>
          {weatherPlots.length > 1 ? (
            <select
              className="weather-plot-select"
              aria-label="เลือกแปลงดูพยากรณ์อากาศ"
              value={coords.plotId}
              onChange={(e) => pickPlot(e.target.value)}
            >
              {weatherPlots.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          ) : (
            <b className="weather-loc-name">{coords.label}</b>
          )}
          <span className="weather-time num">
            {stale ? `· ออฟไลน์ ${data.updatedLabel}` : `· ${data.updatedLabel}`}
          </span>
          <button
            type="button"
            className={`weather-refresh ${loading ? 'spin' : ''}`}
            aria-label="อัปเดตพยากรณ์อากาศ"
            title="อัปเดตพยากรณ์อากาศ"
            disabled={loading}
            onClick={() => refresh(true)}
          >
            ↻
          </button>
        </div>
        <span className={`spray-badge lvl-${badge.level}`}>
          {badge.level === 'ok' ? '✓ ' : badge.level === 'warn' ? '⚠ ' : '✕ '}
          {badge.text}
        </span>
      </div>

      <div className="weather-area num" title={`พิกัดอ้างอิงจริง: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}>
        {areaLine}
      </div>

      <div className="weather-hero">
        <div className="weather-hero-left">
          <span className="weather-ico" aria-hidden="true">{hero.icon}</span>
          <div className="weather-hero-text">
            <div className="weather-temp-row">
              <strong className="weather-temp num">{hero.temp}</strong>
              <span className="weather-desc">{hero.desc}</span>
            </div>
            <div className="weather-meta num">{hero.meta}</div>
          </div>
        </div>
        <div className="weather-range">
          <span className="muted">สูง / ต่ำ</span>
          <b className="num">{hero.range}</b>
        </div>
      </div>

      <div className="weather-tabs" role="tablist" aria-label="เลือกช่วงเวลาพยากรณ์อากาศ">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`weather-tab ${tab === t.id ? 'on' : ''}`}
            onClick={() => pickTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'hourly' && (
        <div className="weather-panel">
          <div className="weather-hours">
            {data.next6Hours.map((h) => {
              const c = Number(h.code) || 0
              const rainHeavyCode = (c >= 61 && c <= 67) || (c >= 80 && c <= 82) || c >= 95
              const drizzleCode = c >= 51 && c <= 57
              const rainLvl = (h.rainProb >= 55 || h.rainMm >= 1.5 || rainHeavyCode)
                ? 'lvl-no'
                : (h.rainProb >= 30 || h.rainMm >= 0.3 || drizzleCode ? 'lvl-warn' : 'lvl-ok')
              const windLvl = h.wind >= 18 ? 'lvl-no' : (h.wind >= 12 ? 'lvl-warn' : '')
              return (
                <div key={h.time} className="weather-hour">
                  <span className="wh-time num">{h.hourLabel}</span>
                  <span className="wh-ico" aria-hidden="true">{h.icon}</span>
                  <b className="wh-temp num">{h.temp}°</b>
                  <span className={`wh-rain num ${rainLvl}`}>💧{h.rainProb}%</span>
                  <span className={`wh-wind num ${windLvl}`}>
                    <img className="wind-ico" src="/icons/wind.png" alt="" aria-hidden="true" />
                    {h.wind}
                  </span>
                  <span className={`spray-dot lvl-${h.spray.level}`} aria-label={h.spray.tag} title={h.spray.tag} />
                </div>
              )
            })}
          </div>
          <div className="weather-foot">
            <span className="weather-legend">
              <span className="wl-item"><span className="spray-dot lvl-ok" aria-hidden="true" /> เหมาะพ่นยา</span>
              <span className="wl-item"><span className="spray-dot lvl-warn" aria-hidden="true" /> ระวังฝนหรือลม</span>
              <span className="wl-item"><span className="spray-dot lvl-no" aria-hidden="true" /> เลี่ยงพ่น</span>
            </span>
            <span>{creditText}</span>
          </div>
        </div>
      )}

      {tab === 'tomorrow' && (
        <div className="weather-panel">
          <div className="weather-slots">
            {data.tomorrow.slots.map((s) => (
              <div key={s.id} className="weather-slot">
                <div className="ws-head">
                  <b>{s.label}</b>
                  <span className="ws-ico" aria-hidden="true">{s.icon}</span>
                </div>
                <div className="ws-meta num">
                  {s.temp}° · ฝน {s.rainProb}% · ลม {s.wind} กม./ชม.
                </div>
                <span className={`spray-pill lvl-${s.spray.level}`}>{s.spray.tag}</span>
              </div>
            ))}
          </div>
          <div className="weather-foot">
            <span>เกณฑ์แนะนำจากโอกาสฝนและลม (หน่วย กม./ชม.)</span>
            <span>{creditText}</span>
          </div>
        </div>
      )}

      {tab === 'week' && (
        <div className="weather-panel">
          <div className="weather-days">
            {data.daily.map((d) => (
              <div key={d.date} className="weather-day">
                <b className="wd-name">{d.dayLabel}</b>
                <span className="wd-ico" aria-hidden="true">{d.icon}</span>
                <span className="wd-stat num">
                  💧{d.rainProb}% · <img className="wind-ico" src="/icons/wind.png" alt="" aria-hidden="true" />{d.windMax}
                </span>
                <b className="wd-temp num">{d.tempMin}°/{d.tempMax}°</b>
                <span className={`spray-pill lvl-${d.spray.level}`}>{d.dayTag}</span>
              </div>
            ))}
          </div>
          <div className="weather-foot">
            <span>พยากรณ์เฉพาะพิกัดแปลง (ECMWF / GFS)</span>
            <span>{creditText}</span>
          </div>
        </div>
      )}
    </div>
  )
}
