import { useRef, useState } from 'react'
import PlotMap from './PlotMap.jsx'
import PlotForm from './PlotForm.jsx'
import PlotSheet from './PlotSheet.jsx'
import Sheet from '../../components/Sheet.jsx'
import Icon from '../../components/Icon.jsx'
import { useUi } from '../../components/ui.jsx'
import { useGarden, usePlots } from '../../db/hooks.js'
import { insert, update, softDelete } from '../../db/repo.js'
import { db } from '../../db/db.js'
import { polygonAreaSqm, formatArea } from '../../lib/area.js'
import { DEFAULT_CENTER, DEFAULT_ZOOM } from '../../config.js'
import { useGardenId } from '../../GardenContext.js'
import { parseCoords, isShortMapLink, formatCoords } from '../../lib/coords.js'
import { searchPlaces, PLACE_SEARCH_CREDIT } from '../../lib/geocode.js'
import { trackEvent } from '../../lib/analytics.js'

export default function PlotsPage() {
  const gardenId = useGardenId()
  const garden = useGarden()
  const plots = usePlots()
  const ui = useUi()
  const mapRef = useRef(null)
  const [mode, setMode] = useState('view') // view | draw | edit
  const [selectedId, setSelectedId] = useState(null)
  const [drawn, setDrawn] = useState(null) // latlngs ที่เพิ่งวาดเสร็จ รอกรอกข้อมูล
  const [progress, setProgress] = useState({ n: 0, area: 0 })
  const [sheet, setSheet] = useState(null) // 'detail' | 'edit' | 'list'
  const [q, setQ] = useState('') // ช่องค้นหา: ชื่อสถานที่หรือพิกัด
  const [found, setFound] = useState(null) // null = ยังไม่ได้ค้น · [] = ไม่พบ · [...] = ผลลัพธ์
  const [searching, setSearching] = useState(false)
  const [hintHidden, setHintHidden] = useState(false)

  if (!garden || !plots) return <div className="map-shell" />
  const selected = plots.find((p) => p.id === selectedId)

  // พิกัดหรือลิงก์ Google → ไปเลย · ชื่อสถานที่ → ค้นหาแล้วให้เลือก
  const search = async (text) => {
    const c = parseCoords(text)
    if (c) {
      setFound(null)
      setQ(formatCoords(c.lat, c.lng))
      mapRef.current.showPin(c.lat, c.lng)
      document.activeElement?.blur?.()
      return
    }
    if (isShortMapLink(text)) {
      ui.toast('ลิงก์ย่อของ Google ไม่มีพิกัดในตัว ลองพิมพ์ชื่อสถานที่แทน หรือกดค้างที่จุดใน Google Maps แล้วคัดลอกตัวเลขพิกัดมาวาง')
      return
    }
    if ([...text.trim()].length < 2) return
    if (!navigator.onLine) return ui.toast('ค้นหาชื่อสถานที่ต้องต่ออินเทอร์เน็ต')
    document.activeElement?.blur?.()
    setSearching(true)
    try {
      setFound(await searchPlaces(text))
    } catch {
      ui.toast('ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง')
    } finally {
      setSearching(false)
    }
  }
  const pick = (p) => {
    setFound(null)
    setQ(p.name)
    mapRef.current.showPin(p.lat, p.lng, p.bounds)
  }
  const clearPin = () => {
    setQ('')
    setFound(null)
    mapRef.current.clearPin()
  }

  const saveView = (center, zoom) => db.gardens.update(gardenId, { center, zoom })

  const startDraw = () => {
    setSelectedId(null)
    setSheet(null)
    setMode('draw')
  }
  const onDrawn = (latlngs) => {
    setMode('view')
    setDrawn(latlngs)
  }
  const saveNew = async (data) => {
    const p = await insert('plots', { gardenId, ...data, latlngs: drawn, areaSqm: polygonAreaSqm(drawn) })
    setDrawn(null)
    setSelectedId(p.id)
    setSheet('detail')
    trackEvent('plot_created')
    ui.toast(`บันทึกแปลง "${p.name}" แล้ว`)
  }
  const saveEdit = async (data) => {
    await update('plots', selectedId, data)
    setSheet('detail')
  }
  const saveShape = async () => {
    const latlngs = mapRef.current.editedLatLngs()
    if (!latlngs || latlngs.length < 3) {
      return ui.toast('รูปแปลงต้องมีอย่างน้อย 3 จุด')
    }
    await update('plots', selectedId, { latlngs, areaSqm: polygonAreaSqm(latlngs) })
    setMode('view')
    setSheet('detail')
    ui.toast('บันทึกรูปแปลงใหม่แล้ว')
  }
  const remove = async () => {
    const ok = await ui.confirm({
      title: `ลบแปลง "${selected.name}"?`,
      text: 'ประวัติงานและต้นทุนเดิมยังอยู่ในรายงาน โดยจะแสดงว่า (ลบแล้ว)',
      ok: 'ลบแปลง',
      danger: true,
    })
    if (!ok) return
    await softDelete('plots', selectedId)
    setSelectedId(null)
    setSheet(null)
  }

  return (
    <div className="map-shell">
      <PlotMap
        ref={mapRef}
        plots={plots}
        selectedId={selectedId}
        mode={mode}
        center={garden.center || DEFAULT_CENTER}
        zoom={garden.zoom || DEFAULT_ZOOM}
        onSelect={(id) => {
          if (mode !== 'view') return
          setSelectedId(id)
          setSheet('detail')
        }}
        onDrawn={onDrawn}
        onDrawProgress={(n, area) => setProgress({ n, area })}
        onView={saveView}
        onLocateError={() => ui.toast('ใช้ตำแหน่งไม่ได้ ลองเลื่อนแผนที่ไปที่สวนเอง')}
      />

      {mode === 'view' && (
        <>
          <div className="map-top">
            <form className="map-search" data-tour="plots-search" role="search" onSubmit={(e) => { e.preventDefault(); search(q) }}>
              <Icon name="search" size={18} />
              <input
                value={q}
                onChange={(e) => { setQ(e.target.value); setFound(null) }}
                onPaste={(e) => {
                  const t = e.clipboardData.getData('text')
                  if (parseCoords(t)) { e.preventDefault(); search(t) }
                }}
                placeholder="ค้นหา วัด ตำบล อำเภอ หรือพิกัด"
                aria-label="ค้นหาสถานที่หรือพิกัด"
                enterKeyHint="search"
                autoComplete="off"
                spellCheck={false}
              />
              {q && (
                <button type="button" className="map-search-x" onClick={clearPin} aria-label="ล้างการค้นหา" title="ล้างการค้นหา">
                  <Icon name="close" size={18} />
                </button>
              )}
              {q.trim() && (
                <button type="submit" className="map-search-go" disabled={searching}>{searching ? 'กำลังหา…' : 'ค้นหา'}</button>
              )}
            </form>
            {found && (
              <div className="place-results" role="listbox" aria-label="ผลการค้นหา">
                {found.length === 0 ? (
                  <p className="place-empty">ไม่พบ “{q.trim()}” ลองพิมพ์ชื่อตำบล อำเภอ หรือวัดใกล้สวน</p>
                ) : found.map((p) => (
                  <button key={p.id} role="option" aria-selected="false" className="place-item" onClick={() => pick(p)}>
                    <Icon name="search" size={16} />
                    <span className="grow"><b>{p.name}</b>{p.detail && <span className="small muted">{p.detail}</span>}</span>
                  </button>
                ))}
                <span className="place-credit">{PLACE_SEARCH_CREDIT}</span>
              </div>
            )}
            <button className="map-btn" data-tour="plots-list" onClick={() => setSheet('list')}>
              <Icon name="map" size={18} />แปลงทั้งหมด ({plots.length})
            </button>
          </div>
          <div className="map-bottom">
            <button className="map-btn round" data-tour="plots-locate" onClick={() => mapRef.current.locate()} aria-label="ตำแหน่งของฉัน" title="ตำแหน่งของฉัน">
              <Icon name="locate" />
            </button>
            <button className="btn btn-primary btn-lg map-cta" data-tour="plots-draw" onClick={startDraw}>
              <Icon name="plus" />วาดแปลง
            </button>
          </div>
          {plots.length === 0 && !hintHidden && (
            <div className="map-hint">
              <span className="grow">กด <b>ตำแหน่งของฉัน</b> เมื่ออยู่ที่สวน หรือเลื่อนแผนที่ไปที่สวน แล้วกด <b>วาดแปลง</b></span>
              <button type="button" className="map-hint-x" aria-label="ซ่อนคำแนะนำ" onClick={() => setHintHidden(true)}>×</button>
            </div>
          )}
        </>
      )}

      {mode === 'draw' && (
        <div className="draw-bar">
          <div className="draw-info">
            {progress.n < 3
              ? <>แตะมุมของแปลงทีละจุด <span className="muted">({progress.n} จุด)</span></>
              : <>พื้นที่ประมาณ <b>{formatArea(progress.area)}</b> · {progress.n} จุด</>}
          </div>
          <div className="row">
            <button className="btn grow" onClick={() => setMode('view')}>ยกเลิก</button>
            <button className="btn grow" onClick={() => mapRef.current.undoVertex()} disabled={progress.n === 0}><Icon name="undo" size={18} />ย้อนจุด</button>
            <button className="btn btn-primary grow" onClick={() => mapRef.current.finishDraw()} disabled={progress.n < 3}><Icon name="check" size={18} />เสร็จ</button>
          </div>
        </div>
      )}

      {mode === 'edit' && (
        <div className="draw-bar">
          <div className="draw-info">ลากจุดสีขาวเพื่อปรับขอบแปลง <b>{selected?.name}</b></div>
          <div className="row">
            <button className="btn grow" onClick={() => { setMode('view'); setSheet('detail') }}>ยกเลิก</button>
            <button className="btn btn-primary grow" onClick={saveShape}><Icon name="check" size={18} />บันทึกรูปแปลง</button>
          </div>
        </div>
      )}

      {drawn && (
        <PlotForm areaSqm={polygonAreaSqm(drawn)} usedColors={plots.map((p) => p.color)} onSave={saveNew} onClose={() => setDrawn(null)} />
      )}
      {selected && sheet === 'detail' && (
        <PlotSheet
          plot={selected}
          onClose={() => { setSheet(null); setSelectedId(null) }}
          onEdit={() => setSheet('edit')}
          onReshape={() => { setSheet(null); setMode('edit'); mapRef.current.flyToPlot(selected.id) }}
          onDelete={remove}
        />
      )}
      {selected && sheet === 'edit' && (
        <PlotForm initial={selected} areaSqm={selected.areaSqm} onSave={saveEdit} onClose={() => setSheet('detail')} />
      )}
      {sheet === 'list' && (
        <Sheet title="แปลงทั้งหมด" onClose={() => setSheet(null)}>
          {plots.length === 0 ? (
            <p className="muted">ยังไม่มีแปลง กด “วาดแปลง” เพื่อเริ่ม</p>
          ) : (
            <div className="card card-tight list">
              {plots.map((p) => (
                <button key={p.id} className="list-item" onClick={() => { setSelectedId(p.id); setSheet('detail'); mapRef.current.flyToPlot(p.id) }}>
                  <span className="dot-lg" style={{ background: p.color }} />
                  <span className="grow"><b>{p.name}</b><br /><span className="muted small">{p.crop || 'ไม่ระบุพืช'}</span></span>
                  <span className="small">{formatArea(p.areaSqm)}</span>
                </button>
              ))}
            </div>
          )}
          {plots.length > 0 && <button className="btn" onClick={() => { setSheet(null); mapRef.current.fitAll() }}>ดูทุกแปลงบนแผนที่</button>}
        </Sheet>
      )}
    </div>
  )
}
