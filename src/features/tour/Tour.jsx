import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getSetting, setSetting } from '../../db/repo.js'
import { tourFor } from './tours.js'
import { placeCard } from './place.js'

const TourCtx = createContext({ start: () => {} })
export const useTour = () => useContext(TourCtx)

const PAD = 6

// ครอบแอปไว้ เพื่อให้ทุกหน้าเรียก start('plots') ได้ และเปิดบทต้อนรับครั้งแรกที่เข้าแอป
export function TourProvider({ children }) {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const [run, setRun] = useState(null) // { tour, i }
  const reachedPathRef = useRef(false)

  const start = useCallback((id) => {
    const tour = tourFor(id)
    if (!tour) return
    reachedPathRef.current = window.location.pathname === tour.path
    if (!reachedPathRef.current) nav(tour.path)
    setRun({ tour, i: 0 })
  }, [nav])

  // ปิดทัวร์อัตโนมัติ (โดยไม่บันทึกว่าดูจบแล้ว) หากผู้ใช้กดย้อนกลับออกจากหน้าที่กำลังสอน
  useEffect(() => {
    if (!run) {
      reachedPathRef.current = false
      return
    }
    if (pathname === run.tour.path) {
      reachedPathRef.current = true
    } else if (reachedPathRef.current) {
      reachedPathRef.current = false
      setRun(null)
    }
  }, [pathname, run])

  useEffect(() => {
    if (pathname !== '/') return
    let live = true
    getSetting('tourDone.welcome').then((done) => {
      if (live && !done) {
        reachedPathRef.current = true
        setRun((r) => r || { tour: tourFor('welcome'), i: 0 })
      }
    })
    return () => { live = false }
  }, [pathname])

  const close = () => {
    setSetting(`tourDone.${run.tour.id}`, Date.now())
    setRun(null)
  }

  return (
    <TourCtx.Provider value={{ start }}>
      {children}
      {run && (
        <TourOverlay
          key={`${run.tour.id}-${run.i}`}
          step={run.tour.steps[run.i]}
          index={run.i}
          total={run.tour.steps.length}
          doneLabel={run.tour.id === 'welcome' ? 'เริ่มใช้งาน' : 'เข้าใจแล้ว'}
          onBack={() => setRun({ ...run, i: run.i - 1 })}
          onNext={() => (run.i + 1 < run.tour.steps.length ? setRun({ ...run, i: run.i + 1 }) : close())}
          onClose={close}
        />
      )}
    </TourCtx.Provider>
  )
}

function findTarget(name) {
  if (!name) return null
  // ชิ้นเดียวกันอาจมีสองที่ (เช่น ปุ่มตั้งค่าบนมือถือ/จอคอม) เลือกอันที่มองเห็น
  for (const el of document.querySelectorAll(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

function TourOverlay({ step, index, total, doneLabel, onBack, onNext, onClose }) {
  const cardRef = useRef(null)
  const nextRef = useRef(null)
  const [el, setEl] = useState(null)
  const [searching, setSearching] = useState(!!step.target)
  const [rect, setRect] = useState(null)
  const [size, setSize] = useState({ w: 320, h: 200 })
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight })

  // หน้าอาจยังโหลดไม่เสร็จ: ลองหาเป้าหมายซ้ำสักครู่ก่อนยอมแสดงกลางจอ
  useEffect(() => {
    if (!step.target) return
    let tries = 0
    const t = setInterval(() => {
      const found = findTarget(step.target)
      if (found || ++tries > 15) {
        clearInterval(t)
        if (found) found.scrollIntoView({ block: 'center', inline: 'nearest' })
        setEl(found)
        setSearching(false)
      }
    }, 100)
    return () => clearInterval(t)
  }, [step.target])

  useEffect(() => {
    const measure = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight })
      if (!el) return setRect(null)
      const r = el.getBoundingClientRect()
      setRect({ top: r.top - PAD, bottom: r.bottom + PAD, left: r.left - PAD, right: r.right + PAD })
    }
    measure()
    const t = setTimeout(measure, 250) // หลังเลื่อนหน้าจอเสร็จ
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [el])

  useLayoutEffect(() => {
    const c = cardRef.current
    if (c) setSize((s) => (s.w === c.offsetWidth && s.h === c.offsetHeight ? s : { w: c.offsetWidth, h: c.offsetHeight }))
  })

  useEffect(() => {
    nextRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') onNext()
      else if (e.key === 'ArrowLeft' && index > 0) onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, onBack, onNext, onClose])

  if (searching) return <div className="tour-root" aria-hidden="true"><div className="tour-dim" /></div>

  const pos = placeCard(rect, vp.w, vp.h, size)
  const last = index + 1 === total
  return (
    <div className="tour-root" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {rect ? (
        <>
          {/* มืดสี่ด้านรอบจุดที่ชี้ (เงาขนาดใหญ่มากบางเครื่องไม่วาด) */}
          <div className="tour-band" style={{ top: 0, left: 0, right: 0, height: Math.max(rect.top, 0) }} />
          <div className="tour-band" style={{ top: rect.bottom, left: 0, right: 0, bottom: 0 }} />
          <div className="tour-band" style={{ top: rect.top, left: 0, width: Math.max(rect.left, 0), height: rect.bottom - rect.top }} />
          <div className="tour-band" style={{ top: rect.top, left: rect.right, right: 0, height: rect.bottom - rect.top }} />
          <div className="tour-spot" style={{ top: rect.top, left: rect.left, width: rect.right - rect.left, height: rect.bottom - rect.top }} />
        </>
      ) : (
        <div className="tour-dim" />
      )}
      <div ref={cardRef} className={`tour-card ${pos.side}`} style={{ top: pos.top, left: pos.left }}>
        <div className="tour-step small">{index + 1} / {total}</div>
        <h2 id="tour-title" className="tour-title">{step.title}</h2>
        <p className="tour-text">{step.text}</p>
        <div className="tour-actions">
          {!last && <button className="tour-skip" onClick={onClose}>ข้าม</button>}
          <span className="grow" />
          {index > 0 && <button className="btn" onClick={onBack}>ย้อนกลับ</button>}
          <button ref={nextRef} className="btn btn-primary" onClick={onNext}>{last ? doneLabel : 'ต่อไป'}</button>
        </div>
      </div>
    </div>
  )
}
