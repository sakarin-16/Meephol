import { useState } from 'react'
import { useNavigate } from 'react-router'
import Icon from '../../components/Icon.jsx'
import ActivityIcon from '../../components/ActivityIcon.jsx'
import { useActivityTypes, usePlots } from '../../db/hooks.js'
import { money, thaiDate } from '../../lib/format.js'
import ActivityRow from './ActivityRow.jsx'
import { useSummaries } from './useSummaries.js'

export default function HistoryPage() {
  const nav = useNavigate()
  const summaries = useSummaries()
  const types = useActivityTypes()
  const plots = usePlots()
  const [plotId, setPlotId] = useState('')
  const [typeId, setTypeId] = useState('')
  if (!summaries || !types || !plots) return <section className="page" />

  const activePlotId = plotId === '__garden' || plots.some((p) => p.id === plotId) ? plotId : ''
  const activeTypeId = types.some((t) => t.id === typeId) ? typeId : ''

  const list = summaries.filter((s) =>
    (!activeTypeId || s.activity.typeId === activeTypeId) &&
    (!activePlotId || (activePlotId === '__garden' ? !(s.activity.plotIds || []).length : s.activity.plotIds?.includes(activePlotId))))
  const byDate = []
  for (const s of list) {
    const last = byDate[byDate.length - 1]
    if (last && last.date === s.activity.date) last.items.push(s)
    else byDate.push({ date: s.activity.date, items: [s] })
  }

  return (
    <section className="page">
      <div className="row">
        <button className="icon-btn back-btn" onClick={() => nav(-1)} aria-label="กลับ"><Icon name="back" /></button>
        <h1 className="h-sm grow">ประวัติงาน</h1>
        <span className="muted small">{list.length} รายการ</span>
        <button className="icon-btn back-btn" onClick={() => nav('/calendar')} aria-label="ปฏิทินงาน" title="ปฏิทินงาน"><Icon name="calendar" /></button>
      </div>
      <div className="row">
        <select className="input grow" value={activePlotId} onChange={(e) => setPlotId(e.target.value)} aria-label="กรองตามแปลง">
          <option value="">ทุกแปลง</option>
          {plots.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value="__garden">ทั้งสวน (ไม่ระบุแปลง)</option>
        </select>
      </div>
      <div className="type-chips">
        <button className={`chip ${!activeTypeId ? 'on' : ''}`} onClick={() => setTypeId('')}>ทั้งหมด</button>
        {types.map((t) => (
          <button key={t.id} className={`chip ${activeTypeId === t.id ? 'on' : ''}`} onClick={() => setTypeId(t.id)}><ActivityIcon icon={t.icon} size={22} /> {t.name}</button>
        ))}
      </div>
      {byDate.length === 0 && <p className="muted card">ไม่มีงานที่ตรงกับตัวกรอง</p>}
      {byDate.map((g) => (
        <div key={g.date} className="stack-8">
          <div className="row">
            <h2 className="sub-h grow">{thaiDate(g.date)}</h2>
            <span className="small muted">{money(g.items.reduce((s, x) => s + x.cost, 0))} บ.</span>
          </div>
          <div className="card card-tight list">{g.items.map((s) => <ActivityRow key={s.activity.id} s={s} />)}</div>
        </div>
      ))}
    </section>
  )
}
