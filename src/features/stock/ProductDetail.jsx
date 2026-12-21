import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { useActivitiesAll, useActivityTypes, useLedgers, useMovesAll, useProducts } from '../../db/hooks.js'
import { money, num, thaiDate } from '../../lib/format.js'
import { sortMoves } from '../../lib/stock.js'
import { fmtQty } from './units.js'
import StockSheets from './StockSheets.jsx'
import { StockBadge } from './StockPage.jsx'

export default function ProductDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const products = useProducts()
  const ledgers = useLedgers()
  const moves = useMovesAll()
  const activities = useActivitiesAll()
  const types = useActivityTypes()
  const [open, setOpen] = useState(null)
  const [photoOpen, setPhotoOpen] = useState(false)

  const product = products?.find((p) => p.id === id)
  const mine = useMemo(() => (moves ? sortMoves(moves.filter((m) => m.productId === id)).reverse() : []), [moves, id])
  if (!products || !ledgers || !moves) return <section className="page" />
  if (!product) return <section className="page"><p>ไม่พบสินค้านี้</p><Link to="/stock">กลับไปสต็อก</Link></section>

  const L = ledgers.get(id) || { onHand: 0, avg: 0, value: 0, costs: new Map(), hasPrice: false }
  const actName = (aid) => {
    const a = activities?.find((x) => x.id === aid)
    const t = types?.find((x) => x.id === a?.typeId)
    return t?.name || 'งาน'
  }

  return (
    <section className="page">
      <div className="row">
        <button className="icon-btn back-btn" onClick={() => nav('/stock')} aria-label="กลับ"><Icon name="back" /></button>
        <div className="grow">
          <h1 className="h-sm">{product.name}</h1>
          <p className="muted small">{product.category}{product.subUnit ? ` · 1 ${product.unit} = ${num(product.subPerBase)} ${product.subUnit}` : ''}</p>
        </div>
        <button className="icon-btn" onClick={() => setOpen({ kind: 'product', initial: product })} aria-label="แก้ไขสินค้า"><Icon name="edit" /></button>
      </div>

      {product.photo ? (
        <button type="button" className="card prod-detail-photo" onClick={() => setPhotoOpen(true)} aria-label="ดูรูปสินค้าขนาดใหญ่">
          <img src={product.photo} alt={product.name} />
          {product.note && <p className="small muted">{product.note}</p>}
        </button>
      ) : (
        <div className="row">
          {product.note && <p className="small muted grow">{product.note}</p>}
          <button type="button" className="btn btn-ghost link-btn" onClick={() => setOpen({ kind: 'product', initial: product })}>
            <Icon name="camera" size={18} />เพิ่มรูปสินค้า
          </button>
        </div>
      )}

      <div className="grid-3 stats">
        <div className="card stat"><span>คงเหลือ</span><b className={L.onHand < 0 ? 'neg' : ''}>{num(L.onHand)}</b><span>{product.unit} <StockBadge onHand={L.onHand} lowAt={product.lowAt} /></span></div>
        <div className="card stat"><span>ราคาเฉลี่ย</span><b>{L.hasPrice ? money(L.avg) : '—'}</b><span>บ./{product.unit}</span></div>
        <div className="card stat"><span>มูลค่า</span><b>{money(L.value)}</b><span>บาท</span></div>
      </div>

      <div className="row">
        <button className="btn btn-primary grow" onClick={() => setOpen({ kind: 'buy', productId: id })}><Icon name="plus" size={18} />ซื้อเข้า</button>
        <button className="btn grow" onClick={() => setOpen({ kind: 'adjust', productId: id })}>ปรับยอด</button>
      </div>

      <h2 className="group-h">ความเคลื่อนไหว</h2>
      {mine.length === 0 ? (
        <p className="muted">ยังไม่มีรายการ</p>
      ) : (
        <div className="card card-tight list">
          {mine.map((m) => {
            if (m.type === 'buy') {
              return (
                <button key={m.id} className="list-item" onClick={() => setOpen({ kind: 'buy', initial: m })}>
                  <span className="mv-tag buy">ซื้อ</span>
                  <span className="grow">
                    +{fmtQty(m.qty, product)}<br />
                    <span className="muted small">{thaiDate(m.date)}{m.shop ? ` · ${m.shop}` : ''}</span>
                  </span>
                  <span className="right">{money(m.totalPrice)}<br /><span className="muted small">{money(m.totalPrice / m.qty)}/{product.unit}</span></span>
                </button>
              )
            }
            if (m.type === 'use') {
              const c = L.costs.get(m.id)
              return (
                <Link key={m.id} to={`/activity/${m.activityId}`} className="list-item">
                  <span className="mv-tag use">ใช้</span>
                  <span className="grow">
                    −{fmtQty(m.qty, product)}<br />
                    <span className="muted small">{thaiDate(m.date)} · {actName(m.activityId)}</span>
                  </span>
                  <span className="right">{c?.noPrice ? <span className="badge">ยังไม่มีราคา</span> : money(c?.cost || 0)}</span>
                </Link>
              )
            }
            return (
              <button key={m.id} className="list-item" onClick={() => setOpen({ kind: 'adjust', initial: m })}>
                <span className="mv-tag adj">ปรับ</span>
                <span className="grow">
                  {m.qty > 0 ? '+' : '−'}{fmtQty(Math.abs(m.qty), product)}<br />
                  <span className="muted small">{thaiDate(m.date)}{m.reason ? ` · ${m.reason}` : ''}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {photoOpen && product.photo && (
        <Sheet title={product.name} onClose={() => setPhotoOpen(false)}>
          <img src={product.photo} alt={product.name} className="prod-photo-full" />
        </Sheet>
      )}
      <StockSheets open={open} setOpen={setOpen} products={products} ledgers={ledgers} onProductDeleted={() => nav('/stock')} />
    </section>
  )
}
