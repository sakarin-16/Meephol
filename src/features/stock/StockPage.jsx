import { useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/Icon.jsx'
import { EmptyState } from '../../components/ui.jsx'
import { useLedgers, useProducts } from '../../db/hooks.js'
import { money } from '../../lib/format.js'
import { filterProducts, sortProductsTh } from '../../lib/productFilter.js'
import { collectCategories, fmtQty } from './units.js'
import StockSheets from './StockSheets.jsx'

export function StockBadge({ onHand, lowAt }) {
  if (onHand < 0) return <span className="badge red">ติดลบ</span>
  if (lowAt != null && onHand <= lowAt) return <span className="badge">ใกล้หมด</span>
  return null
}

export default function StockPage() {
  const products = useProducts()
  const ledgers = useLedgers()
  const [open, setOpen] = useState(null)
  const [q, setQ] = useState('')
  if (!products || !ledgers) return <section className="page" />

  const total = products.reduce((s, p) => s + (ledgers.get(p.id)?.value || 0), 0)
  const filtered = q.trim() ? filterProducts(products, q) : sortProductsTh(products)
  const categories = collectCategories(filtered)
  const groups = categories
    .map((c) => [c, filtered.filter((p) => (p.category || 'อื่น ๆ') === c)])
    .filter(([, l]) => l.length)

  return (
    <section className="page">
      <div className="page-head">
        <div>
          <h1>สต็อก</h1>
          <p className="muted small" data-tour="stock-value">มูลค่าคงเหลือ {money(total)} บาท</p>
        </div>
      </div>

      <div className="stock-actions">
        <button
          type="button"
          className="btn btn-primary grow"
          data-tour="stock-buy"
          onClick={() => setOpen(products.length ? { kind: 'buy' } : { kind: 'product', thenBuy: true })}
        >
          <Icon name="plus" size={18} />ซื้อเข้า
        </button>
        <button type="button" className="btn grow" data-tour="stock-add" onClick={() => setOpen({ kind: 'product' })}>
          <Icon name="plus" size={18} />สินค้า
        </button>
        <button type="button" className="btn btn-soft" data-tour="stock-adjust" onClick={() => setOpen({ kind: 'adjust' })} disabled={!products.length}>
          ปรับยอด
        </button>
      </div>

      {products.length > 0 && (
        <div className="search-box" data-tour="stock-search">
          <Icon name="search" size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหาชื่อปุ๋ย ยา สูตร หรือสารออกฤทธิ์..."
            aria-label="ค้นหาสินค้าในสต็อก"
            autoComplete="off"
          />
          {q && (
            <button type="button" className="search-x" onClick={() => setQ('')} aria-label="ล้างคำค้น">
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
      )}

      {products.length === 0 ? (
        <div className="card">
          <EmptyState title="ยังไม่มีปุ๋ยหรือยาในสต็อก">
            <p className="small">เพิ่มสินค้าแล้วบันทึกการซื้อ ระบบจะคิดราคาเฉลี่ยและตัดสต็อกตอนใช้งานให้</p>
            <button className="btn btn-primary" onClick={() => setOpen({ kind: 'product', thenBuy: true })}>+ เพิ่มสินค้าแรก</button>
          </EmptyState>
        </div>
      ) : groups.length === 0 ? (
        <div className="card">
          <EmptyState title={`ไม่พบสินค้า “${q.trim()}”`}>
            <button type="button" className="btn" onClick={() => setQ('')}>ล้างคำค้นหา</button>
          </EmptyState>
        </div>
      ) : (
        groups.map(([cat, list]) => (
          <div key={cat} className="stack-8">
            <h2 className="group-h">{cat}</h2>
            <div className="card card-tight list">
              {list.map((p) => {
                const L = ledgers.get(p.id) || { onHand: 0, avg: 0, value: 0, hasPrice: false }
                return (
                  <Link key={p.id} to={`/stock/${p.id}`} className="list-item stock-row">
                    {p.photo ? (
                      <img src={p.photo} alt="" className="prod-thumb" loading="lazy" />
                    ) : (
                      <span className="prod-thumb-empty" aria-hidden="true"><Icon name="box" size={20} /></span>
                    )}
                    <div className="grow">
                      <div className="row"><b>{p.name}</b><StockBadge onHand={L.onHand} lowAt={p.lowAt} /></div>
                      <div className="muted small">{L.hasPrice ? `เฉลี่ย ${money(L.avg)} บ./${p.unit}` : 'ยังไม่มีราคา'}</div>
                    </div>
                    <div className="right">
                      <div className={`qty ${L.onHand < 0 ? 'neg' : ''}`}>{fmtQty(L.onHand, p, { sub: false })}</div>
                      <div className="muted small">{money(L.value)} บ.</div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        ))
      )}

      <StockSheets open={open} setOpen={setOpen} products={products} ledgers={ledgers} />
    </section>
  )
}
