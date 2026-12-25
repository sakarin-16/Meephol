import { useCallback, useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import Sheet from './Sheet.jsx'
import { filterProducts } from '../lib/productFilter.js'
import { collectCategories, fmtQty } from '../features/stock/units.js'

/**
 * ช่องเลือกสินค้าแบบค้นหาได้และเรียงตามตัวอักษร ก-ฮ / 0-9 / A-Z
 * แทน <select> เดิมที่ชื่อปุ๋ย/ยายาวและหาลำบากเมื่อมีหลายรายการ
 */
export default function ProductPicker({
  products = [],
  value,
  selectedProduct,
  ledgers,
  onChange,
  disabled = false,
  placeholder = 'เลือกสินค้า…',
  onNewProduct,
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('ทั้งหมด')

  const current = selectedProduct || products.find((p) => p.id === value) || null
  const categories = useMemo(() => {
    const list = collectCategories(products).filter((c) => products.some((p) => (p.category || 'อื่น ๆ') === c))
    return list.length > 1 ? ['ทั้งหมด', ...list] : []
  }, [products])
  const activeCat = categories.includes(cat) ? cat : 'ทั้งหมด'
  const visible = useMemo(() => filterProducts(products, q, activeCat), [products, q, activeCat])
  const closePicker = useCallback(() => setOpen(false), [])

  const openPicker = () => {
    if (disabled) return
    setQ('')
    setCat('ทั้งหมด')
    setOpen(true)
  }

  const pick = (id) => {
    onChange?.(id)
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className={`picker-trigger ${current ? '' : 'placeholder'} ${className}`.trim()}
        onClick={openPicker}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="picker-val">
          {current ? (current.deletedAt ? `${current.name} (ลบแล้ว)` : current.name) : placeholder}
        </span>
        {!disabled && <span className="picker-chev" aria-hidden="true"><Icon name="chevron" size={18} /></span>}
      </button>

      {open && (
        <Sheet
          title="เลือกสินค้า"
          onClose={closePicker}
          footer={onNewProduct ? (
            <button
              type="button"
              className="btn btn-block"
              onClick={() => { setOpen(false); onNewProduct() }}
            >
              <Icon name="plus" size={18} />เพิ่มสินค้าใหม่
            </button>
          ) : undefined}
        >
          <div className="search-box">
            <Icon name="search" size={18} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหาชื่อปุ๋ย ยา สูตร หรือสารออกฤทธิ์..."
              aria-label="ค้นหาสินค้า"
              autoComplete="off"
            />
            {q && (
              <button type="button" className="search-x" onClick={() => setQ('')} aria-label="ล้างคำค้น">
                <Icon name="close" size={16} />
              </button>
            )}
          </div>

          {categories.length > 0 && (
            <div className="type-chips" role="tablist" aria-label="กรองหมวดสินค้า">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={activeCat === c}
                  className={`chip ${activeCat === c ? 'on' : ''}`}
                  onClick={() => setCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <p className="muted small picker-empty">
              {products.length === 0
                ? 'ยังไม่มีสินค้าในสต็อก'
                : q.trim()
                  ? `ไม่พบสินค้าที่ตรงกับ “${q.trim()}”`
                  : 'ไม่พบสินค้าในหมวดนี้'}
            </p>
          ) : (
            <div className="card card-tight list picker-list">
              {visible.map((p) => {
                const isOn = p.id === value
                const L = ledgers?.get(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`list-item picker-item ${isOn ? 'on' : ''}`}
                    onClick={() => pick(p.id)}
                  >
                    {p.photo ? (
                      <img src={p.photo} alt="" className="picker-thumb" loading="lazy" />
                    ) : (
                      <span className="picker-thumb-empty" aria-hidden="true"><Icon name="box" size={18} /></span>
                    )}
                    <span className="grow picker-text">
                      <b>{p.name}</b>
                      <small className="muted">
                        {p.category || 'อื่น ๆ'}
                        {L ? ` · เหลือ ${fmtQty(L.onHand, p, { sub: false })}` : ` · หน่วย ${p.unit}`}
                      </small>
                    </span>
                    {isOn && <span className="picker-check" aria-label="เลือกอยู่"><Icon name="check" size={18} /></span>}
                  </button>
                )
              })}
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
