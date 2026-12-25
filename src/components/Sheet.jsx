import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon.jsx'

const sheetStack = []
let savedBodyOverflow = null

export default function Sheet({ title, onClose, children, footer, wide }) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const token = Symbol('sheet')
    sheetStack.push(token)
    if (sheetStack.length === 1) {
      savedBodyOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    const onKey = (e) => {
      if (e.key === 'Escape' && sheetStack[sheetStack.length - 1] === token) {
        onCloseRef.current?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      const idx = sheetStack.lastIndexOf(token)
      if (idx >= 0) sheetStack.splice(idx, 1)
      if (sheetStack.length === 0 && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow
        savedBodyOverflow = null
      }
    }
  }, [])
  // ลากแถบหัวลงเพื่อปิด (มือถือ/แท็บเล็ต จอคอมเป็นกล่องกลางจอ ไม่ต้องลาก)
  const sheet = useRef(null)
  const drag = useRef(null)
  const onDown = (e) => {
    if (e.target.closest('button') || window.matchMedia('(min-width: 960px)').matches) return
    drag.current = { y: e.clientY, dy: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
    sheet.current.style.transition = 'none'
  }
  const onMove = (e) => {
    if (!drag.current) return
    drag.current.dy = Math.max(0, e.clientY - drag.current.y)
    sheet.current.style.transform = `translateY(${drag.current.dy}px)`
  }
  const onUp = () => {
    if (!drag.current) return
    const { dy } = drag.current
    drag.current = null
    const el = sheet.current
    el.style.transition = 'transform .28s cubic-bezier(.2, .9, .3, 1)'
    if (dy > 110) {
      el.style.transform = 'translateY(100%)'
      setTimeout(() => onClose?.(), 180)
    } else el.style.transform = ''
  }
  const content = (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-scrim" onClick={onClose} />
      <div ref={sheet} className={`sheet ${wide ? 'wide' : ''}`}>
        <div className="sheet-drag" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="sheet-grip" />
          <div className="sheet-head">
            <h2>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="ปิด"><Icon name="close" /></button>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  )
  return typeof document !== 'undefined' ? createPortal(content, document.body) : content
}
