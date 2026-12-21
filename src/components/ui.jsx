import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import Sheet from './Sheet.jsx'

export function Field({ label, hint, error, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="hint">{hint}</small>}
      {error && <small className="err">{error}</small>}
    </label>
  )
}

// ช่องตัวเลขที่ใช้แป้นตัวเลขบนมือถือ เก็บค่าเป็นข้อความระหว่างพิมพ์
export function NumberInput({ value, onChange, placeholder, step = 'any', ...rest }) {
  return (
    <input
      type="text"
      inputMode="decimal"
      value={value ?? ''}
      placeholder={placeholder}
      onChange={(e) => {
        const v = e.target.value.replace(/,/g, '')
        if (v === '' || /^-?\d*\.?\d*$/.test(v)) onChange(v)
      }}
      data-step={step}
      {...rest}
    />
  )
}

// ช่องที่บันทึกลงฐานข้อมูลทุกครั้งที่พิมพ์: เก็บค่าที่พิมพ์ไว้เองระหว่างแก้
// (ถ้าให้ค่ามาจากฐานข้อมูลโดยตรง ตัวอักษรที่พิมพ์เร็ว ๆ หรือคีย์บอร์ดไทยจะหาย)
export function useDraft(value, onSave) {
  const [draft, setDraft] = useState(value ?? '')
  const editing = useRef(false)
  useEffect(() => {
    if (!editing.current) setDraft(value ?? '')
  }, [value])
  const bind = {
    value: draft,
    onFocus: () => { editing.current = true },
    onBlur: () => { editing.current = false },
  }
  const change = (v) => {
    setDraft(v)
    onSave(v)
  }
  return [bind, change]
}

export function DraftInput({ value, onSave, ...rest }) {
  const [bind, change] = useDraft(value, onSave)
  return <input {...rest} {...bind} onChange={(e) => change(e.target.value)} />
}

export function DraftNumberInput({ value, onSave, ...rest }) {
  const [bind, change] = useDraft(value, onSave)
  return <NumberInput {...rest} {...bind} onChange={change} />
}

export const toNum = (v) => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children}
    </div>
  )
}

// ---------- toast + confirm ----------
const UiCtx = createContext(null)
export const useUi = () => useContext(UiCtx)

export function UiProvider({ children }) {
  const [toast, setToast] = useState(null)
  const [ask, setAsk] = useState(null)
  const timer = useRef()
  const showToast = useCallback((text) => {
    clearTimeout(timer.current)
    setToast(text)
    timer.current = setTimeout(() => setToast(null), 3200)
  }, [])
  const confirm = useCallback(
    (opts) => new Promise((resolve) => setAsk({ ...opts, resolve })),
    [],
  )
  const close = (v) => {
    ask?.resolve(v)
    setAsk(null)
  }
  return (
    <UiCtx.Provider value={{ toast: showToast, confirm }}>
      {children}
      {toast && <div className="toast" role="status">{toast}</div>}
      {ask && (
        <Sheet
          title={ask.title}
          onClose={() => close(false)}
          footer={
            <>
              <button className="btn grow" onClick={() => close(false)}>ยกเลิก</button>
              <button className={`btn grow ${ask.danger ? 'btn-danger-solid' : 'btn-primary'}`} onClick={() => close(true)}>
                {ask.ok || 'ตกลง'}
              </button>
            </>
          }
        >
          {ask.text && <p>{ask.text}</p>}
        </Sheet>
      )}
    </UiCtx.Provider>
  )
}
