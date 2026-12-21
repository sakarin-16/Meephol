import { Link, useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import Icon from '../../components/Icon.jsx'
import { db } from '../../db/db.js'
import { useGardenId } from '../../GardenContext.js'
import { money, num, thaiDate, ymd } from '../../lib/format.js'

export default function BillsPage() {
  const nav = useNavigate()
  const g = useGardenId()
  const bills = useLiveQuery(() => db.bills.where({ gardenId: g }).filter((b) => !b.deletedAt).reverse().sortBy('createdAt'), [g])
  if (!bills) return <section className="page" />
  return (
    <section className="page">
      <div className="row">
        <button className="icon-btn back-btn" onClick={() => nav('/weigh')} aria-label="กลับ"><Icon name="back" /></button>
        <h1 className="h-sm grow">บิลที่ออกแล้ว</h1>
      </div>
      {bills.length === 0 ? <p className="muted card">ยังไม่มีบิล</p> : (
        <div className="card card-tight list">
          {bills.map((b) => (
            <Link key={b.id} to={`/weigh/bill/${b.id}`} className="list-item">
              <span className="grow"><b>{b.number}</b> <span className="muted small">· {thaiDate(ymd(new Date(b.createdAt)))}</span><br />
                <span className="small muted">{b.snapshot.crop} · {b.totals.count} ตะกร้า · {num(b.totals.kg)} กก.{b.snapshot.buyer ? ` · ${b.snapshot.buyer}` : ''}</span></span>
              <b className="num">{money(b.totals.amount)}</b>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
