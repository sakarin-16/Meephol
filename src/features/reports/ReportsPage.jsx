import { useMemo, useState } from 'react'
import { useActivities, useActivityTypes, useCostLines, useGarden, useMovesAll, usePlots, usePlotsAll, useProductsAll } from '../../db/hooks.js'
import { costReport, CATEGORIES } from '../../lib/costs.js'
import {
  activeProductBuys,
  annotatePurchaseHistory,
  categoryBreakdown,
  periodDelta,
  plotDrilldownItems,
  previousPeriodRange,
  topProductsByCost,
} from '../../lib/reportUtils.js'
import { money, num, thaiDate, todayLocal, MONTHS_TH, MONTHS_TH_FULL } from '../../lib/format.js'
import { formatArea } from '../../lib/area.js'
import Icon from '../../components/Icon.jsx'
import ActivityIcon from '../../components/ActivityIcon.jsx'
import { EmptyState } from '../../components/ui.jsx'
import DateField from '../../components/DateField.jsx'
import Bars, { Donut, StackBar } from './Bars.jsx'
import PlotCostSheet from './PlotCostSheet.jsx'
import ReportExportSheet from './ReportExportSheet.jsx'

// สีหมวด: ช่องสี 1–4 ของชุดสีมาตรฐาน + สีเสริมสำหรับหมวดที่ผู้ใช้เพิ่มเอง
const CAT_COLOR = { 'ปุ๋ย': 'var(--s1)', 'ยาและสารเคมี': 'var(--s2)', 'อื่น ๆ': 'var(--s3)', 'ค่าใช้จ่ายอื่น': 'var(--s4)' }
const EXTRA_COLORS = ['#7c5cdb', '#0d9488', '#d946ef', '#e11d48', '#0284c7']
const colorOfCat = (c, i) => CAT_COLOR[c] || EXTRA_COLORS[i % EXTRA_COLORS.length]
const pad = (n) => String(n).padStart(2, '0')
const lastDay = (y, m) => new Date(y, m, 0).getDate()

function formatDeltaText(delta, prevLabel) {
  if (!delta || delta.direction === 'none') return null
  if (delta.direction === 'new') return `เริ่มมีต้นทุน (ช่วงก่อน 0 บ.)`
  if (delta.direction === 'flat') return `เท่าเดิม${prevLabel ? ` ${prevLabel}` : ''}`
  if (delta.direction === 'up') return `▲ เพิ่มขึ้น ${Math.abs(delta.pct)}% (${money(delta.diff)} บ.) ${prevLabel}`
  return `▼ ลดลง ${Math.abs(delta.pct)}% (${money(Math.abs(delta.diff))} บ.) ${prevLabel}`
}

export default function ReportsPage() {
  const today = todayLocal()
  const [mode, setMode] = useState('month')
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [month, setMonth] = useState(Number(today.slice(5, 7)))
  const [custom, setCustom] = useState({ from: `${today.slice(0, 4)}-01-01`, to: today })
  const [selectedPlotId, setSelectedPlotId] = useState(null)
  const [exportOpen, setExportOpen] = useState(false)

  const garden = useGarden()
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
    const prevRange = previousPeriodRange({ mode, year, month, from: range.from, to: range.to })
    const prevRep = prevRange ? costReport(lines, { from: prevRange.from, to: prevRange.to, plots: plotsAll }) : null
    const delta = prevRep ? periodDelta(rep.total, prevRep.total) : { direction: 'none' }

    const yearRep = costReport(lines, { from: `${chartYear}-01-01`, to: `${chartYear}-12-31`, plots: plotsAll })
    const inRange = (d) => d >= range.from && d <= range.to
    const activeProducts = products.filter((p) => !p.deletedAt)
    const buys = activeProductBuys(moves, products)
    const buyMonthly = Array(12).fill(0)
    buys.filter((m) => m.date.startsWith(String(chartYear))).forEach((m) => (buyMonthly[Number(m.date.slice(5, 7)) - 1] += m.totalPrice))
    const buysInRange = buys.filter((m) => inRange(m.date))
    const priceHistory = activeProducts
      .map((p) => ({ p, buys: annotatePurchaseHistory(buys.filter((m) => m.productId === p.id)) }))
      .filter((x) => x.buys.length)

    const acts = activities.filter((a) => inRange(a.date))
    const plotName = new Map(plotsAll.map((p) => [p.id, p.deletedAt ? `${p.name} (ลบแล้ว)` : p.name]))
    const counts = types.map((t) => {
      const list = acts.filter((a) => a.typeId === t.id)
      const per = new Map()
      for (const a of list) for (const pid of a.plotIds?.length ? a.plotIds : ['__garden']) per.set(pid, (per.get(pid) || 0) + 1)
      return { t, n: list.length, per: [...per].map(([pid, n]) => `${pid === '__garden' ? 'ทั้งสวน' : plotName.get(pid) || 'แปลง?'} ${n}`) }
    }).filter((x) => x.n)

    const topProducts = topProductsByCost(lines, products, { ...range, limit: 3 })
    return {
      rep,
      prevRange,
      delta,
      yearRep,
      buyMonthly,
      buysTotal: buysInRange.reduce((s, m) => s + m.totalPrice, 0),
      priceHistory,
      counts,
      topProducts,
    }
  }, [lines, plotsAll, moves, products, activities, types, mode, year, month, range.from, range.to, chartYear])

  const selectedDrill = useMemo(() => {
    if (!selectedPlotId || !lines || !activities || !types || !products) return null
    return plotDrilldownItems(lines, { plotId: selectedPlotId, ...range, activities, types, products })
  }, [selectedPlotId, lines, activities, types, products, range.from, range.to])

  if (!data || !plots) return <section className="page" />
  const { rep, prevRange, delta, yearRep } = data
  const rows = rep.rows.filter((r) => r.total > 0 || !r.deleted)
  const extraCats = [...new Set(rows.flatMap((r) => Object.keys(r.byCategory).filter((c) => !CATEGORIES.includes(c) && (r.byCategory[c] || 0) > 0)))]
    .sort((a, b) => a.localeCompare(b, 'th'))
  const reportCats = ['ปุ๋ย', 'ยาและสารเคมี', ...extraCats, 'อื่น ๆ', 'ค่าใช้จ่ายอื่น']
  const breakdown = categoryBreakdown(rows, reportCats)
  const maxRow = Math.max(...rows.map((r) => r.total), 0)
  const years = [...new Set([year, ...Array.from({ length: 6 }, (_, i) => Number(today.slice(0, 4)) - i)])].sort((a, b) => b - a)
  const rangeLabel = mode === 'month' ? `${MONTHS_TH_FULL[month - 1]} ${year + 543}` : mode === 'year' ? `ปี ${year + 543}` : `${thaiDate(range.from)} – ${thaiDate(range.to)}`
  const deltaText = formatDeltaText(delta, prevRange?.label)
  const activeMonthIdx = mode === 'month' && year === chartYear ? month - 1 : null
  const selectMonth = (mi) => {
    setMode('month')
    setYear(chartYear)
    setMonth(mi + 1)
  }
  const selectedPlotRow = selectedPlotId ? rep.rows.find((r) => r.plotId === selectedPlotId) : null

  return (
    <section className="page viz-root">
      <div className="page-head">
        <h1>รายงาน</h1>
        <button type="button" className="btn" data-tour="reports-export" onClick={() => setExportOpen(true)}>
          <Icon name="share" size={18} />
          แชร์ / ส่งออก
        </button>
      </div>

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
          <DateField
            label="ตั้งแต่"
            value={custom.from}
            onChange={(v) => setCustom((c) => ({ from: v, to: v > c.to ? v : c.to }))}
          />
          <DateField
            label="ถึง"
            value={custom.to}
            min={custom.from}
            onChange={(v) => setCustom((c) => ({ from: v < c.from ? v : c.from, to: v }))}
          />
        </div>
      )}

      <div className="card hero" data-tour="reports-total">
        <span className="muted small">ต้นทุนทั้งหมด · {rangeLabel}</span>
        <b className="hero-num">{money(rep.total)} <small>บาท</small></b>
        {deltaText && (
          <span className={`delta-pill ${delta.direction}`}>{deltaText}</span>
        )}
        <span className="muted small">ซื้อของเข้า {money(data.buysTotal)} บาท ในช่วงเดียวกัน</span>
      </div>

      <div className="card stack-12">
        <h2>สัดส่วนค่าใช้จ่าย</h2>
        {breakdown.total <= 0 ? (
          <p className="muted small">ยังไม่มีต้นทุนในช่วงเวลานี้</p>
        ) : (
          <div className="donut-layout">
            <Donut
              total={breakdown.total}
              parts={breakdown.items.map((it) => ({
                key: it.category,
                value: it.amount,
                color: colorOfCat(it.category, reportCats.indexOf(it.category)),
              }))}
            />
            <div className="donut-list">
              {breakdown.items.map((it) => (
                <div key={it.category} className="donut-row">
                  <span className="donut-dot" style={{ background: colorOfCat(it.category, reportCats.indexOf(it.category)) }} />
                  <span className="grow">{it.category}</span>
                  <span className="muted small num">{it.pct}%</span>
                  <b className="num">{money(it.amount)} บ.</b>
                </div>
              ))}
            </div>
          </div>
        )}
        {data.topProducts.length > 0 && (
          <div className="top-prods">
            <h3 className="sub-h">สินค้าที่ใช้ต้นทุนสูงสุด</h3>
            {data.topProducts.map((p, idx) => (
              <div key={p.productId} className="row small top-prod-row">
                <span className="top-rank">{idx + 1}</span>
                <span className="grow">
                  <b>{p.name}</b>
                  <span className="muted"> · {p.uses} ครั้ง</span>
                </span>
                <b className="num">{money(p.total)} บ.</b>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card stack-12" data-tour="reports-plots">
        <div className="row">
          <h2 className="grow">ต้นทุนต่อแปลง</h2>
          {rows.length > 0 && <span className="muted small">แตะดูรายการ</span>}
        </div>
        {rows.length === 0 ? (
          <EmptyState title="ยังไม่มีแปลง">วาดแปลงที่แท็บแปลงก่อน</EmptyState>
        ) : (
          <>
            <div className="legend">
              {reportCats.map((c, ci) => <span key={c}><i style={{ background: colorOfCat(c, ci) }} />{c}</span>)}
            </div>
            {rows.map((r) => (
              <button
                key={r.plotId}
                type="button"
                className={`plot-cost plot-cost-btn ${r.deleted ? 'gone' : ''}`}
                onClick={() => setSelectedPlotId(r.plotId)}
              >
                <div className="row">
                  {r.color && <span className="dot-lg" style={{ background: r.color }} />}
                  <b className="grow">{r.name}{r.deleted && ' (ลบแล้ว)'}</b>
                  <b className="num">{money(r.total)}</b>
                  <span className="plot-chev" aria-hidden="true"><Icon name="chevron" size={16} /></span>
                </div>
                <StackBar max={maxRow || 1} parts={reportCats.map((c, ci) => ({ key: c, value: r.byCategory[c] || 0, color: colorOfCat(c, ci) }))} />
                <div className="row small muted">
                  <span className="grow">{r.plotId === '__garden' ? 'งานที่ไม่ระบุแปลง' : formatArea(r.areaSqm)}</span>
                  <span>{r.perRai != null ? `${money(r.perRai)} บ./ไร่` : 'ยังไม่มีพื้นที่'}</span>
                </div>
              </button>
            ))}
          </>
        )}
      </div>

      <div className="card stack-12">
        <div className="row">
          <h2 className="grow">ต้นทุนรายเดือน ปี {chartYear + 543}</h2>
          <span className="muted small">แตะเดือนเพื่อดู</span>
        </div>
        <Bars
          rows={yearRep.monthly.map((v, i) => ({ label: MONTHS_TH[i], value: v }))}
          activeIndex={activeMonthIdx}
          onSelect={selectMonth}
        />
        <div className="row small"><span className="grow muted">รวมทั้งปี</span><b className="num">{money(yearRep.total)} บ.</b></div>
      </div>

      <div className="card stack-12">
        <div className="row">
          <h2 className="grow">ซื้อของเข้า ปี {chartYear + 543}</h2>
          <span className="muted small">แตะเดือนเพื่อดู</span>
        </div>
        <Bars
          rows={data.buyMonthly.map((v, i) => ({ label: MONTHS_TH[i], value: v }))}
          activeIndex={activeMonthIdx}
          onSelect={selectMonth}
        />
        {data.priceHistory.length > 0 && <h3 className="sub-h">ราคาต่อหน่วยแต่ละครั้งที่ซื้อ</h3>}
        {data.priceHistory.map(({ p, buys }) => {
          const latest = buys[0]
          return (
            <details key={p.id} className="price-hist">
              <summary>
                <b>{p.name}</b>
                <span className="muted small">ล่าสุด {money(latest.unitPrice)} บ./{p.unit}</span>
                {latest.direction === 'up' && <span className="price-tag up num">▲ +{money(latest.diff)}</span>}
                {latest.direction === 'down' && <span className="price-tag down num">▼ -{money(Math.abs(latest.diff))}</span>}
              </summary>
              <div className="list">
                {buys.map(({ move: m, unitPrice, diff, direction, isLowest }) => (
                  <div key={m.id} className="row small price-row">
                    <span className="grow">
                      {thaiDate(m.date)}{m.shop ? ` · ${m.shop}` : ''}
                      {isLowest && <span className="price-tag best">ถูกสุด</span>}
                    </span>
                    <span className="muted">{num(m.qty)} {p.unit}</span>
                    <span className="price-col">
                      <b className="num">{money(unitPrice)}</b>
                      {direction === 'up' && <small className="price-delta up num">▲+{money(diff)}</small>}
                      {direction === 'down' && <small className="price-delta down num">▼-{money(Math.abs(diff))}</small>}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          )
        })}
      </div>

      <div className="card stack-12">
        <h2>จำนวนครั้งที่ทำงาน · {rangeLabel}</h2>
        {data.counts.length === 0 ? <p className="muted small">ไม่มีงานในช่วงนี้</p> : data.counts.map(({ t, n, per }) => (
          <div key={t.id} className="count-row">
            <div className="row"><ActivityIcon icon={t.icon} size={24} /><b className="grow">{t.name}</b><b className="num">{n} ครั้ง</b></div>
            <div className="small muted">{per.join(' · ')}</div>
          </div>
        ))}
      </div>

      {selectedPlotRow && selectedDrill && (
        <PlotCostSheet
          plotRow={selectedPlotRow}
          rangeLabel={rangeLabel}
          drilldown={selectedDrill}
          colorOfCat={(c, i) => colorOfCat(c, reportCats.includes(c) ? reportCats.indexOf(c) : i)}
          onClose={() => setSelectedPlotId(null)}
        />
      )}

      {exportOpen && (
        <ReportExportSheet
          gardenName={garden?.name || 'สวนของฉัน'}
          rangeLabel={rangeLabel}
          range={range}
          rep={rep}
          buysTotal={data.buysTotal}
          deltaText={deltaText}
          breakdown={breakdown}
          topProducts={data.topProducts}
          lines={lines}
          activities={activities}
          types={types}
          products={products}
          plotsAll={plotsAll}
          colorOfCat={(c, i) => colorOfCat(c, reportCats.includes(c) ? reportCats.indexOf(c) : i)}
          onClose={() => setExportOpen(false)}
        />
      )}
    </section>
  )
}
