import { useMemo, useState } from 'react'
import { useActivities, useActivityTypes, useCostLines, useMovesAll, usePlots, usePlotsAll, useProductsAll } from '../../db/hooks.js'
import { costReport, CATEGORIES } from '../../lib/costs.js'
import { money, num, thaiDate, todayLocal, MONTHS_TH, MONTHS_TH_FULL } from '../../lib/format.js'
import { formatArea } from '../../lib/area.js'
import { EmptyState } from '../../components/ui.jsx'
import DateField from '../../components/DateField.jsx'
import Bars, { StackBar } from './Bars.jsx'

// สีหมวด: ช่องสี 1–4 ของชุดสีมาตรฐาน + สีเสริมสำหรับหมวดที่ผู้ใช้เพิ่มเอง
const CAT_COLOR = { 'ปุ๋ย': 'var(--s1)', 'ยาและสารเคมี': 'var(--s2)', 'อื่น ๆ': 'var(--s3)', 'ค่าใช้จ่ายอื่น': 'var(--s4)' }
const EXTRA_COLORS = ['#7c5cdb', '#0d9488', '#d946ef', '#e11d48', '#0284c7']
const colorOfCat = (c, i) => CAT_COLOR[c] || EXTRA_COLORS[i % EXTRA_COLORS.length]
const pad = (n) => String(n).padStart(2, '0')
const lastDay = (y, m) => new Date(y, m, 0).getDate()

export default function ReportsPage() {
  const today = todayLocal()
  const [mode, setMode] = useState('month')
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [month, setMonth] = useState(Number(today.slice(5, 7)))
  const [custom, setCustom] = useState({ from: `${today.slice(0, 4)}-01-01`, to: today })

  const lines = useCostLines()
  const plots = usePlots()
  const plotsAll = usePlotsAll()
  const moves = useMovesAll()
  const products = useProductsAll()
  const activities = useActivities()
  const types = useActivityTypes()

  const range = mode === 'month'
    ? { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDay(year, month))}` }
    : mode === 'year' ? { from: `${year}-01-01`, to: `${year}-12-31` } : custom
  const chartYear = Number(range.from.slice(0, 4))

  const data = useMemo(() => {
    if (!lines || !plotsAll || !moves || !products || !activities || !types) return null
    const rep = costReport(lines, { ...range, plots: plotsAll })
    const yearRep = costReport(lines, { from: `${chartYear}-01-01`, to: `${chartYear}-12-31`, plots: plotsAll })
    const inRange = (d) => d >= range.from && d <= range.to
    const buys = moves.filter((m) => !m.deletedAt && m.type === 'buy')
    const buyMonthly = Array(12).fill(0)
    buys.filter((m) => m.date.startsWith(String(chartYear))).forEach((m) => (buyMonthly[Number(m.date.slice(5, 7)) - 1] += m.totalPrice))
    const buysInRange = buys.filter((m) => inRange(m.date))
    const priceHistory = products
      .map((p) => ({ p, buys: buys.filter((m) => m.productId === p.id).sort((a, b) => (a.date < b.date ? 1 : -1)) }))
      .filter((x) => x.buys.length)
    const acts = activities.filter((a) => inRange(a.date))
    const plotName = new Map(plotsAll.map((p) => [p.id, p.deletedAt ? `${p.name} (ลบแล้ว)` : p.name]))
    const counts = types.map((t) => {
      const list = acts.filter((a) => a.typeId === t.id)
      const per = new Map()
      for (const a of list) for (const pid of a.plotIds?.length ? a.plotIds : ['__garden']) per.set(pid, (per.get(pid) || 0) + 1)
      return { t, n: list.length, per: [...per].map(([pid, n]) => `${pid === '__garden' ? 'ทั้งสวน' : plotName.get(pid) || 'แปลง?'} ${n}`) }
    }).filter((x) => x.n)
    return { rep, yearRep, buyMonthly, buysTotal: buysInRange.reduce((s, m) => s + m.totalPrice, 0), priceHistory, counts }
  }, [lines, plotsAll, moves, products, activities, types, range.from, range.to, chartYear])

  if (!data || !plots) return <section className="page" />
  const { rep, yearRep } = data
  const rows = rep.rows.filter((r) => r.total > 0 || !r.deleted)
  const extraCats = [...new Set(rows.flatMap((r) => Object.keys(r.byCategory).filter((c) => !CATEGORIES.includes(c) && (r.byCategory[c] || 0) > 0)))]
    .sort((a, b) => a.localeCompare(b, 'th'))
  const reportCats = ['ปุ๋ย', 'ยาและสารเคมี', ...extraCats, 'อื่น ๆ', 'ค่าใช้จ่ายอื่น']
  const maxRow = Math.max(...rows.map((r) => r.total), 0)
  const years = Array.from({ length: 6 }, (_, i) => Number(today.slice(0, 4)) - i)
  const rangeLabel = mode === 'month' ? `${MONTHS_TH_FULL[month - 1]} ${year + 543}` : mode === 'year' ? `ปี ${year + 543}` : `${thaiDate(range.from)} – ${thaiDate(range.to)}`

  return (
    <section className="page viz-root">
      <h1>รายงาน</h1>
      <div className="seg" role="tablist" data-tour="reports-range">
        {[['month', 'รายเดือน'], ['year', 'รายปี'], ['custom', 'เลือกเอง']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>
        ))}
      </div>
      {mode !== 'custom' ? (
        <div className="row">
          {mode === 'month' && (
            <select className="input grow" value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="เดือน">
              {MONTHS_TH_FULL.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          )}
          <select className="input grow" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="ปี">
            {years.map((y) => <option key={y} value={y}>พ.ศ. {y + 543}</option>)}
          </select>
        </div>
      ) : (
        <div className="grid-2">
          <DateField label="ตั้งแต่" value={custom.from} onChange={(v) => setCustom((c) => ({ ...c, from: v }))} />
          <DateField label="ถึง" value={custom.to} onChange={(v) => setCustom((c) => ({ ...c, to: v }))} />
        </div>
      )}

      <div className="card hero" data-tour="reports-total">
        <span className="muted small">ต้นทุนทั้งหมด · {rangeLabel}</span>
        <b className="hero-num">{money(rep.total)} <small>บาท</small></b>
        <span className="muted small">ซื้อของเข้า {money(data.buysTotal)} บาท ในช่วงเดียวกัน</span>
      </div>

      <div className="card stack-12" data-tour="reports-plots">
        <h2>ต้นทุนต่อแปลง</h2>
        {rows.length === 0 ? (
          <EmptyState title="ยังไม่มีแปลง">วาดแปลงที่แท็บแปลงก่อน</EmptyState>
        ) : (
          <>
            <div className="legend">
              {reportCats.map((c, ci) => <span key={c}><i style={{ background: colorOfCat(c, ci) }} />{c}</span>)}
            </div>
            {rows.map((r) => (
              <div key={r.plotId} className={`plot-cost ${r.deleted ? 'gone' : ''}`}>
                <div className="row">
                  {r.color && <span className="dot-lg" style={{ background: r.color }} />}
                  <b className="grow">{r.name}{r.deleted && ' (ลบแล้ว)'}</b>
                  <b className="num">{money(r.total)}</b>
                </div>
                <StackBar max={maxRow || 1} parts={reportCats.map((c, ci) => ({ key: c, value: r.byCategory[c] || 0, color: colorOfCat(c, ci) }))} />
                <div className="row small muted">
                  <span className="grow">{r.plotId === '__garden' ? 'งานที่ไม่ระบุแปลง' : formatArea(r.areaSqm)}</span>
                  <span>{r.perRai != null ? `${money(r.perRai)} บ./ไร่` : 'ยังไม่มีพื้นที่'}</span>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="card stack-12">
        <h2>ต้นทุนรายเดือน ปี {chartYear + 543}</h2>
        <Bars rows={yearRep.monthly.map((v, i) => ({ label: MONTHS_TH[i], value: v }))} />
        <div className="row small"><span className="grow muted">รวมทั้งปี</span><b className="num">{money(yearRep.total)} บ.</b></div>
      </div>

      <div className="card stack-12">
        <h2>ซื้อของเข้า ปี {chartYear + 543}</h2>
        <Bars rows={data.buyMonthly.map((v, i) => ({ label: MONTHS_TH[i], value: v }))} />
        {data.priceHistory.length > 0 && <h3 className="sub-h">ราคาต่อหน่วยแต่ละครั้งที่ซื้อ</h3>}
        {data.priceHistory.map(({ p, buys }) => (
          <details key={p.id} className="price-hist">
            <summary><b>{p.name}</b> <span className="muted small">ล่าสุด {money(buys[0].totalPrice / buys[0].qty)} บ./{p.unit}</span></summary>
            <div className="list">
              {buys.map((m) => (
                <div key={m.id} className="row small price-row">
                  <span className="grow">{thaiDate(m.date)}{m.shop ? ` · ${m.shop}` : ''}</span>
                  <span className="muted">{num(m.qty)} {p.unit}</span>
                  <b className="num">{money(m.totalPrice / m.qty)}</b>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>

      <div className="card stack-12">
        <h2>จำนวนครั้งที่ทำงาน · {rangeLabel}</h2>
        {data.counts.length === 0 ? <p className="muted small">ไม่มีงานในช่วงนี้</p> : data.counts.map(({ t, n, per }) => (
          <div key={t.id} className="count-row">
            <div className="row"><span aria-hidden="true">{t.icon}</span><b className="grow">{t.name}</b><b className="num">{n} ครั้ง</b></div>
            <div className="small muted">{per.join(' · ')}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
