import { Link, useNavigate, useSearchParams } from 'react-router'
import Icon from '../../components/Icon.jsx'
import ActivityIcon from '../../components/ActivityIcon.jsx'
import { useActivityTypes } from '../../db/hooks.js'
import { money, thaiDate, todayLocal, MONTHS_TH, MONTHS_TH_FULL, beYear } from '../../lib/format.js'
import { monthGrid, inPeriod, shiftDate, periodSummary, heatLevel, groupByDate } from '../../lib/calendar.js'
import ActivityRow from './ActivityRow.jsx'
import { useSummaries } from './useSummaries.js'

const VIEWS = [['year', 'ปี'], ['month', 'เดือน'], ['day', 'วัน']]
const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
const ymdParts = (d) => d.split('-').map(Number)
const weekdayLong = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('th-TH', { weekday: 'long' })
const isYmd = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '')
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false
  const dt = new Date(y, mo - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d
}

function title(view, d) {
  const [y, m] = ymdParts(d)
  if (view === 'year') return `ปี ${beYear(y)}`
  if (view === 'month') return `${MONTHS_TH_FULL[m - 1]} ${beYear(y)}`
  return `${weekdayLong(d)} ${thaiDate(d)}`
}

const PREV = { year: 'ปีก่อน', month: 'เดือนก่อน', day: 'วันก่อน' }
const NEXT = { year: 'ปีถัดไป', month: 'เดือนถัดไป', day: 'วันถัดไป' }

export default function CalendarPage() {
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const summaries = useSummaries()
  const types = useActivityTypes()
  const today = todayLocal()
  const view = VIEWS.some(([v]) => v === sp.get('v')) ? sp.get('v') : 'month'
  const date = isYmd(sp.get('d')) ? sp.get('d') : today
  if (!summaries || !types) return <section className="page" />

  // เปลี่ยนมุมมอง = หน้าใหม่ (กดย้อนกลับได้) · เลื่อนช่วงเวลา = แทนที่หน้าเดิม
  const go = (v, d) => setSp({ v, d }, { replace: v === view })
  const byDate = groupByDate(summaries)
  const inView = summaries.filter((s) => inPeriod(view, date, s.activity.date))
  const sum = periodSummary(inView)
  const [y, m] = ymdParts(date)

  return (
    <section className="page cal-page">
      <div className="row">
        <button className="icon-btn back-btn" onClick={() => nav(-1)} aria-label="กลับ"><Icon name="back" /></button>
        <h1 className="h-sm grow">ปฏิทินงาน</h1>
        <button className="chip" onClick={() => go(view, today)} disabled={inPeriod(view, date, today)}>วันนี้</button>
      </div>

      <div className="seg" role="tablist" aria-label="มุมมองปฏิทิน" data-tour="cal-views">
        {VIEWS.map(([v, label]) => (
          <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => go(v, date)}>{label}</button>
        ))}
      </div>

      <div className="cal-nav" data-tour="cal-nav">
        <button className="icon-btn" onClick={() => go(view, shiftDate(view, date, -1))} aria-label={PREV[view]} title={PREV[view]}><Icon name="back" /></button>
        <h2 className="cal-title">{title(view, date)}</h2>
        <button className="icon-btn flip" onClick={() => go(view, shiftDate(view, date, 1))} aria-label={NEXT[view]} title={NEXT[view]}><Icon name="back" /></button>
      </div>

      <div className="card cal-sum" data-tour="cal-sum">
        {sum.count === 0 ? (
          <p className="muted">{view === 'day' ? `ไม่มีงานที่บันทึกไว้${date === today ? 'วันนี้' : 'ในวันนั้น'}` : `ยังไม่มีงานที่บันทึกไว้ใน${view === 'year' ? 'ปี' : 'เดือน'}นี้`}</p>
        ) : (
          <>
            <div className="cal-stats">
              <div><b className="num">{sum.count}</b><span className="small muted">งาน</span></div>
              {view !== 'day' && <div><b className="num">{sum.days}</b><span className="small muted">วันที่ลงสวน</span></div>}
              <div><b className="num">{money(sum.cost)}</b><span className="small muted">ต้นทุน (บาท)</span></div>
            </div>
            <div className="row-wrap">
              {sum.byType.map((t) => (
                <span key={t.typeId} className="cal-type"><ActivityIcon icon={t.icon} size={20} />{t.name} <b className="num">{t.count}</b></span>
              ))}
            </div>
          </>
        )}
      </div>

      {view === 'year' && <YearView year={y} byDate={byDate} today={today} onMonth={(m0) => go('month', `${y}-${String(m0 + 1).padStart(2, '0')}-01`)} />}
      {view === 'month' && <MonthView year={y} month0={m - 1} byDate={byDate} today={today} onDay={(d) => go('day', d)} />}

      {view === 'day' && date <= today && (
        <div>
          <h2 className="sub-h">{date === today ? 'จดงานของวันนี้เพิ่ม' : `จดงานย้อนหลังของวันที่ ${thaiDate(date)}`}</h2>
          <div className="type-chips">
            {types.map((t) => (
              <Link key={t.id} to={`/activity/new/${t.id}?date=${date}`} className="chip"><ActivityIcon icon={t.icon} size={22} /> {t.name}</Link>
            ))}
          </div>
        </div>
      )}

      {view !== 'year' && inView.length > 0 && <DayList summaries={inView} showDates={view === 'month'} onDay={(d) => go('day', d)} />}
    </section>
  )
}

function YearView({ year, byDate, today, onMonth }) {
  return (
    <>
      <div className="cal-year" data-tour="cal-body">
        {MONTHS_TH.map((name, m0) => {
          const weeks = monthGrid(year, m0)
          const n = weeks.flat().reduce((acc, d) => acc + (d ? byDate.get(d)?.length || 0 : 0), 0)
          return (
            <button key={m0} className="cal-mini" onClick={() => onMonth(m0)} aria-label={`${MONTHS_TH_FULL[m0]} ${n} งาน`}>
              <span className="cal-mini-h"><b>{name}</b><span className="small muted num">{n ? `${n} งาน` : ''}</span></span>
              <span className="cal-mini-grid" aria-hidden="true">
                {weeks.flat().map((d, i) => (
                  <span key={i} className={d ? `hc h${heatLevel(byDate.get(d)?.length || 0)}${d === today ? ' today' : ''}` : 'hc blank'} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <div className="cal-legend small muted" aria-hidden="true">
        น้อย<span className="hc h0" /><span className="hc h1" /><span className="hc h2" /><span className="hc h3" /><span className="hc h4" />มาก
        <span className="grow" />จำนวนงานต่อวัน
      </div>
    </>
  )
}

function MonthView({ year, month0, byDate, today, onDay }) {
  const weeks = monthGrid(year, month0)
  return (
    <div className="card cal-month" data-tour="cal-body">
      <div className="cal-wd">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
      {weeks.map((w, i) => (
        <div key={i} className="cal-week">
          {w.map((d, j) => {
            if (!d) return <span key={j} className="cal-day blank" />
            const items = byDate.get(d) || []
            const icons = [...new Set(items.map((s) => s.icon))]
            const label = `${thaiDate(d)}${items.length ? ` ${items.length} งาน: ${[...new Set(items.map((s) => s.typeName))].join(', ')}` : ''}`
            return (
              <button key={j} className={`cal-day${items.length ? ' has' : ''}${d === today ? ' today' : ''}`} onClick={() => onDay(d)} aria-label={label}>
                <span className="cal-dn num">{Number(d.slice(8))}</span>
                <span className="cal-ico" aria-hidden="true">
                  {icons.slice(0, 2).map((ic, idx) => <ActivityIcon key={idx} icon={ic} size={15} />)}
                  {icons.length > 2 && <i>+{icons.length - 2}</i>}
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function DayList({ summaries, showDates, onDay }) {
  const groups = [...groupByDate(summaries).entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  if (!showDates) return <div className="card card-tight list">{summaries.map((s) => <ActivityRow key={s.activity.id} s={s} />)}</div>
  return groups.map(([d, items]) => (
    <div key={d} className="stack-8">
      <div className="row">
        <button className="sub-h grow cal-dlink" onClick={() => onDay(d)}>{weekdayLong(d)} {thaiDate(d)}</button>
        <span className="small muted num">{money(items.reduce((acc, x) => acc + x.cost, 0))} บ.</span>
      </div>
      <div className="card card-tight list">{items.map((s) => <ActivityRow key={s.activity.id} s={s} />)}</div>
    </div>
  ))
}
