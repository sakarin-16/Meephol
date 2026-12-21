import { useNavigate } from 'react-router'
import Icon from '../../components/Icon.jsx'
import { DraftInput, DraftNumberInput, Field, useUi } from '../../components/ui.jsx'
import { money, num } from '../../lib/format.js'
import { sessionTotals } from '../../lib/weigh.js'
import { useOpenSession } from './useSession.js'
import { billSession, patchSession } from './session.js'
import { db } from '../../db/db.js'
import BasketTable from './BasketTable.jsx'

export default function SummaryPage() {
  const s = useOpenSession()
  const nav = useNavigate()
  const ui = useUi()
  if (!s) return <section className="page" />
  const priced = { ...s, grades: s.grades.map((g) => ({ ...g, pricePerKg: Number(g.pricePerKg) || 0 })) }
  const t = sessionTotals(priced)
  const setPrice = (id, v) => db.weighSessions.where('id').equals(s.id).modify((x) => { x.grades = x.grades.map((g) => (g.id === id ? { ...g, pricePerKg: v } : g)); x.updatedAt = Date.now() })
  const used = new Set(s.baskets.map((b) => b.gradeId))

  const issue = async () => {
    if (!t.count) return
    const missing = s.grades.filter((g) => used.has(g.id) && !(Number(g.pricePerKg) > 0))
    if (missing.length) {
      const ok = await ui.confirm({ title: 'ยังไม่ได้ใส่ราคา', text: `${missing.map((g) => g.name).join(', ')} ยังไม่มีราคา จะออกบิลเป็น 0 บาท`, ok: 'ออกบิลเลย' })
      if (!ok) return
    }
    const billId = await billSession(s)
    nav(`/weigh/bill/${billId}`, { replace: true })
  }

  return (
    <section className="page">
      <div className="row">
        <button className="icon-btn back-btn" onClick={() => nav('/weigh')} aria-label="กลับไปชั่ง"><Icon name="back" /></button>
        <h1 className="h-sm grow">สรุปการชั่ง</h1>
      </div>
      <div className="card hero">
        <span className="muted small">{s.crop} · {t.count} ตะกร้า · {num(t.kg)} กก.</span>
        <b className="hero-num">{money(t.amount)} <small>บาท</small></b>
      </div>
      <div className="card stack-12">
        <h2>ราคาแต่ละเกรด</h2>
        {s.grades.filter((g) => used.has(g.id)).map((g) => {
          const row = t.byGrade.find((x) => x.gradeId === g.id)
          return (
            <div key={g.id} className="grade-price">
              <div className="row"><b className="grow">{g.name}</b><span className="muted small">{row.count} ตะกร้า · {num(row.kg)} กก.</span></div>
              <div className="row">
                <DraftNumberInput className="input grow" value={g.pricePerKg} onSave={(v) => setPrice(g.id, v)} placeholder="ราคา/กก." aria-label={`ราคาต่อกิโล ${g.name}`} />
                <span className="muted">บ./กก.</span>
                <b className="num amount">{money(row.amount)}</b>
              </div>
            </div>
          )
        })}
      </div>
      <div className="grid-2">
        <Field label="ผู้ขาย"><DraftInput value={s.seller} onSave={(v) => patchSession(s.id, { seller: v })} placeholder="ชื่อสวน/ผู้ขาย" /></Field>
        <Field label="ผู้ซื้อ"><DraftInput value={s.buyer} onSave={(v) => patchSession(s.id, { buyer: v })} placeholder="ชื่อล้ง/ผู้ซื้อ" /></Field>
      </div>
      <Field label="หมายเหตุ"><DraftInput value={s.note} onSave={(v) => patchSession(s.id, { note: v })} /></Field>
      <details className="card">
        <summary className="row"><b className="grow">ดูตะกร้าทั้งหมด</b></summary>
        <BasketTable session={s} />
      </details>
      <button className="btn btn-primary btn-lg btn-block" disabled={!t.count} onClick={issue}><Icon name="file" />ออกบิล</button>
    </section>
  )
}
