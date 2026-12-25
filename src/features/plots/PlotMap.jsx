import { useEffect, useImperativeHandle, useRef } from 'react'
import { plotsKey } from '../../lib/plotsKey.js'
import L from '../../map/L.js'
import { TILE_URL, TILE_ATTRIBUTION } from '../../config.js'
import { polygonAreaSqm } from '../../lib/area.js'
import { deepestImageryZoom, tileXY } from '../../lib/imagery.js'

// หมุดแบบ Google สำหรับพิกัดที่ผู้ใช้ใส่เอง (กดทะลุได้ เพื่อให้วาดแปลงทับได้)
const PIN_ICON = L.divIcon({
  className: 'coord-pin',
  html: '<svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 1C8.2 1 1 8 1 16.6 1 28.4 17 43 17 43s16-14.6 16-26.4C33 8 25.8 1 17 1z" fill="#d93025" stroke="#fff" stroke-width="2"/><circle cx="17" cy="16.5" r="5.5" fill="#fff"/></svg>',
  iconSize: [34, 44],
  iconAnchor: [17, 43],
})

const toPairs = (lls) => lls.map((ll) => [ll.lat, ll.lng])

const DRAW_OPTS = {
  tooltips: false,
  snappable: true,
  allowSelfIntersection: false,
  templineStyle: { color: '#F4D03F', weight: 3 },
  hintlineStyle: { color: '#F4D03F', dashArray: [6, 6] },
  pathOptions: { color: '#F4D03F', fillOpacity: 0.3 },
}

// แผนที่ดาวเทียม + วาด/แก้รูปแปลงด้วย Geoman
// mode: 'view' | 'draw' | 'edit'
export default function PlotMap({ ref, plots, selectedId, mode, center, zoom, onSelect, onDrawn, onDrawProgress, onView, onLocateError }) {
  const el = useRef(null)
  const map = useRef(null)
  const group = useRef(null)
  const layers = useRef(new Map())
  const me = useRef(null)
  const pin = useRef(null)
  const cb = useRef({})
  cb.current = { onSelect, onDrawn, onDrawProgress, onView, onLocateError }

  // สร้างแผนที่ครั้งเดียว
  useEffect(() => {
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, maxZoom: 20 })
    m.setView(center, zoom)
    const tiles = L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(m)

    // ซูมเกินภาพจริงของจุดนี้ ให้ขยายภาพชั้นที่ลึกสุดแทนภาพเทา "Map data not yet available"
    const depth = new Map() // ช่อง z16 (~600 ม.) → ซูมลึกสุดที่มีภาพ
    let asked = 0
    let alive = true
    const fitImagery = async () => {
      if (m.getZoom() < 15) return
      const c = m.getCenter()
      const { x, y } = tileXY(c.lat, c.lng, 16)
      const k = `${x}/${y}`
      const ticket = ++asked
      if (!depth.has(k)) {
        const z = await deepestImageryZoom(c.lat, c.lng)
        if (z == null) return // ออฟไลน์: คงค่าเดิม
        depth.set(k, z)
      }
      const z = depth.get(k)
      if (!alive || !tiles._map || ticket !== asked || tiles.options.maxNativeZoom === z) return
      tiles.options.maxNativeZoom = z
      tiles._resetView() // วาดไทล์ใหม่ด้วยซูมที่ปรับแล้ว
    }
    fitImagery()
    L.control.zoom({ position: 'topright', zoomInTitle: 'ซูมเข้า', zoomOutTitle: 'ซูมออก' }).addTo(m)
    group.current = L.featureGroup().addTo(m)

    let t
    m.on('moveend', () => {
      fitImagery()
      clearTimeout(t)
      t = setTimeout(() => {
        const c = m.getCenter()
        cb.current.onView?.([c.lat, c.lng], m.getZoom())
      }, 700)
    })
    m.on('pm:drawstart', ({ workingLayer }) => {
      const updateProgress = () => {
        const pts = toPairs(workingLayer.getLatLngs())
        cb.current.onDrawProgress?.(pts.length, polygonAreaSqm(pts))
      }
      workingLayer.on('pm:vertexadded', updateProgress)
      workingLayer.on('pm:vertexremoved', () => {
        const d = m.pm.Draw.Polygon
        if (d && !d.enabled()) {
          m.pm.enableDraw('Polygon', DRAW_OPTS)
          cb.current.onDrawProgress?.(0, 0)
        } else {
          updateProgress()
        }
      })
    })
    m.on('pm:create', (e) => {
      const pts = toPairs(e.layer.getLatLngs()[0])
      m.removeLayer(e.layer)
      cb.current.onDrawn?.(pts)
    })
    m.on('locationfound', (e) => {
      me.current?.remove()
      me.current = L.layerGroup([
        L.circle(e.latlng, { radius: e.accuracy, color: '#4285F4', weight: 1, fillOpacity: 0.12 }),
        L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#4285F4', fillOpacity: 1 }),
      ]).addTo(m)
    })
    m.on('locationerror', () => cb.current.onLocateError?.())
    map.current = m
    // ขนาดคอนเทนเนอร์อาจเปลี่ยนหลังฟอนต์/เลย์เอาต์โหลด
    const ro = new ResizeObserver(() => m.invalidateSize())
    ro.observe(el.current)
    return () => {
      alive = false
      ro.disconnect()
      clearTimeout(t)
      m.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // วาดแปลงทั้งหมดจากฐานข้อมูล (เฉพาะเมื่อเนื้อหาแปลงเปลี่ยนจริง)
  const plotsRef = useRef(plots)
  plotsRef.current = plots
  const key = plotsKey(plots)
  useEffect(() => {
    const g = group.current
    const plots = plotsRef.current
    if (!g || !plots) return
    g.clearLayers()
    layers.current.clear()
    for (const p of plots) {
      if (!p.latlngs || p.latlngs.length < 3) continue
      const sel = p.id === selectedId
      const poly = L.polygon(p.latlngs, {
        color: sel ? '#ffffff' : p.color,
        weight: sel ? 4 : 2.5,
        fillColor: p.color,
        fillOpacity: sel ? 0.45 : 0.35,
      })
      const lbl = document.createElement('span')
      lbl.textContent = p.name || ''
      poly.bindTooltip(lbl, { permanent: true, direction: 'center', className: 'plot-label' })
      poly.on('click', (e) => {
        L.DomEvent.stopPropagation(e)
        cb.current.onSelect?.(p.id)
      })
      poly.addTo(g)
      layers.current.set(p.id, poly)
    }
  }, [key, plots == null, selectedId])

  // โหมดวาด
  useEffect(() => {
    const m = map.current
    if (mode === 'draw') {
      m.pm.enableDraw('Polygon', DRAW_OPTS)
      cb.current.onDrawProgress?.(0, 0)
    } else {
      m.pm.disableDraw()
    }
  }, [mode])

  // โหมดแก้รูป
  useEffect(() => {
    if (mode !== 'edit' || !selectedId) return
    const layer = layers.current.get(selectedId)
    if (!layer) return
    const saved = plotsRef.current?.find((p) => p.id === selectedId)?.latlngs
    layer.pm.enable({ allowSelfIntersection: false, snappable: true, removeLayerBelowMinVertexCount: false })
    return () => {
      layer.pm?.disable()
      // คืนพิกัดเดิมหากผู้ใช้กดยกเลิก (ถ้าบันทึกจริง plots/key จะอัปเดตและวาดใหม่ทับอยู่แล้ว)
      const latest = plotsRef.current?.find((p) => p.id === selectedId)?.latlngs || saved
      if (latest?.length >= 3) layer.setLatLngs(latest)
    }
  }, [mode, selectedId, key])

  useImperativeHandle(ref, () => ({
    // bounds (ถ้ามี) = ขอบเขตของสถานที่ใหญ่ เช่น อำเภอ ตำบล ให้เห็นทั้งพื้นที่
    showPin: (lat, lng, bounds) => {
      const m = map.current
      pin.current?.remove()
      pin.current = L.marker([lat, lng], { icon: PIN_ICON, interactive: false, keyboard: false }).addTo(m)
      const b = bounds && L.latLngBounds(bounds)
      if (b?.isValid() && b.getNorthEast().distanceTo(b.getSouthWest()) > 400) m.fitBounds(b, { padding: [30, 30], maxZoom: 18 })
      else m.setView([lat, lng], Math.max(m.getZoom(), 18))
    },
    clearPin: () => {
      pin.current?.remove()
      pin.current = null
    },
    locate: () => map.current.locate({ setView: true, maxZoom: 18, enableHighAccuracy: true }),
    undoVertex: () => {
      const d = map.current.pm.Draw.Polygon
      d._removeLastVertex?.()
      if (!d.enabled()) {
        map.current.pm.enableDraw('Polygon', DRAW_OPTS)
        cb.current.onDrawProgress?.(0, 0)
        return
      }
      const pts = d._layer ? toPairs(d._layer.getLatLngs()) : []
      cb.current.onDrawProgress?.(pts.length, polygonAreaSqm(pts))
    },
    finishDraw: () => map.current.pm.Draw.Polygon._finishShape?.(),
    editedLatLngs: () => {
      const layer = layers.current.get(selectedId)
      return layer ? toPairs(layer.getLatLngs()[0]) : null
    },
    flyToPlot: (id) => {
      const layer = layers.current.get(id)
      if (layer) map.current.fitBounds(layer.getBounds(), { padding: [40, 40], maxZoom: 19 })
    },
    fitAll: () => {
      const b = group.current.getBounds()
      if (b.isValid()) map.current.fitBounds(b, { padding: [40, 40], maxZoom: 19 })
    },
  }), [selectedId])

  return <div ref={el} className="plot-map" />
}
