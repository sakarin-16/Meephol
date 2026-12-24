import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db.js'
import { useActivityTypes, useGarden, usePlots, useProducts } from '../../db/hooks.js'
import { useGardenId } from '../../GardenContext.js'
import { money, thaiDate, todayLocal } from '../../lib/format.js'
import { fetchLatestAnnouncement } from '../../lib/community.js'
import Icon from '../../components/Icon.jsx'
import { useUi } from '../../components/ui.jsx'
import ActivityRow from './ActivityRow.jsx'
import TypesSheet from './TypesSheet.jsx'
import WeatherCard from './WeatherCard.jsx'
import { useSummaries } from './useSummaries.js'
import { useAuth } from '../auth/AuthContext.jsx'

const DAY = 24 * 60 * 60 * 1000
const weekday = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('th-TH', { weekday: 'long' })
const TINT_CLS = ['ico-water', 'ico-leaf', 'ico-cream', 'ico-warm']

export default function TodayPage() {
  const gardenId = useGardenId()
  const types = useActivityTypes()
  const garden = useGarden()
  const summaries = useSummaries()
  const plots = usePlots()
  const products = useProducts()
  const auth = useAuth()
  const ui = useUi()
  const [typesOpen, setTypesOpen] = useState(false)
  const [hideGuestBar, setHideGuestBar] = useState(() => sessionStorage.getItem('hideGuestBar') === '1')
  const [announce, setAnnounce] = useState(null)
  const [dismissedAnnounceId, setDismissedAnnounceId] = useState(() => {
    try { return localStorage.getItem('dismissedAnnounceId') || '' } catch { return '' }
  })
  const lastBackup = useLiveQuery(async () => (await db.settings.get('lastBackupAt'))?.value ?? null, [])
  const today = todayLocal()

  useEffect(() => {
    if (!auth?.cloudEnabled) return
    let alive = true
    fetchLatestAnnouncement().then((p) => { if (alive) setAnnounce(p) }).catch(() => {})
    const openTypesEditor = async () => {
    const ok = await ui.confirm({
      title: 'แก้ไขปุ่มบันทึกงานด่วน?',
      text: 'คุณกำลังจะเข้าสู่หน้าเพิ่ม ลบ เปลี่ยนชื่อ หรือเรียงลำดับประเภทงานในสวน ต้องการดำเนินการต่อหรือไม่?',
      ok: 'เข้าสู่หน้าแก้ไข',
    })
    if (ok) setTypesOpen(true)
  }

  return () => { alive = false }
  }, [auth?.cloudEnabled])

  if (!types || !summaries) return <section className="page" />

  const todays = summaries.filter((s) => s.activity.date === today)
  const recent = summaries.filter((s) => s.activity.date !== today).slice(0, 5)
  const todayCost = todays.reduce((s, x) => s + x.cost, 0)
  const hasData = summaries.length > 0 || (plots?.length || 0) > 0 || (products?.length || 0) > 0
  const cloudProtected = Boolean(auth?.user && auth?.lastSyncAt && Date.now() - auth.lastSyncAt < 7 * DAY)
  const needBackup = hasData && !cloudProtected && lastBackup !== undefined && (!lastBackup || Date.now() - lastBackup > 7 * DAY)
  const showGuestBar = Boolean(auth?.cloudEnabled && !auth.loading && !auth.user && !hideGuestBar)
  const [big, small] = [types.slice(0, 4), types.slice(4)]

  const openTypesEditor = async () => {
    const ok = await ui.confirm({
      title: 'แก้ไขปุ่มบันทึกงานด่วน?',
      text: 'คุณกำลังจะเข้าสู่หน้าเพิ่ม ลบ เปลี่ยนชื่อ หรือเรียงลำดับประเภทงานในสวน ต้องการดำเนินการต่อหรือไม่?',
      ok: 'เข้าสู่หน้าแก้ไข',
    })
    if (ok) setTypesOpen(true)
  }

  return (
    <section className="page today-page">
      <div className="today-banner">
        <div className="today-hero">
          <div className="grow">
            <p className="muted today-wd">{weekday(today)}</p>
            <h1>{thaiDate(today)}</h1>
          </div>
          <div className="today-meta">
            {todayCost > 0 && <span className="cost-pill num">วันนี้ ฿{money(todayCost)}</span>}
            <Link to="/calendar" className="btn cal-open" data-tour="today-calendar"><Icon name="calendar" size={19} />ปฏิทิน</Link>
          </div>
        </div>
      </div>

      {announce && announce.id !== dismissedAnnounceId && (
        <div className="announce-card">
          <Link to="/posts" className="announce-main">
            <span className="announce-ico" aria-hidden="true">📢</span>
            <span className="announce-text">
              <b>ประกาศจากผู้ดูแล · กดอ่าน</b>
              <small>{announce.body}</small>
            </span>
            <span className="announce-chev" aria-hidden="true"><Icon name="chevron" size={19} /></span>
          </Link>
          <button
            type="button"
            className="announce-x"
            aria-label="ซ่อนประกาศนี้"
            title="ซ่อนประกาศนี้"
            onClick={() => {
              try { localStorage.setItem('dismissedAnnounceId', announce.id) } catch { /* ignore */ }
              setDismissedAnnounceId(announce.id)
            }}
          >
            ×
          </button>
        </div>
      )}

      {needBackup && (
        <div className="backup-bar">
          <span className="grow">ยังไม่ได้สำรองข้อมูลเกิน 7 วัน</span>
          <Link to="/settings" className="btn btn-gold">สำรองเลย</Link>
        </div>
      )}

      <WeatherCard plots={plots} garden={garden} />

      <div className="card quick-card" data-tour="today-types">
        <div className="quick-head">
          <h2 className="sub-h">บันทึกงานด่วน</h2>
          <button type="button" className="quick-edit-btn" onClick={openTypesEditor}>
            <Icon name="edit" size={14} />แก้ไข
          </button>
        </div>
        <div className="type-grid big">
          {big.map((t, i) => (
            <Link key={t.id} to={`/activity/new/${t.id}`} className="type-btn">
              <span className={`type-ico ${TINT_CLS[i % TINT_CLS.length]}`} aria-hidden="true">{t.icon}</span>
              <span className="type-label">{t.name}</span>
            </Link>
          ))}
        </div>
        {small.length > 0 && (
          <div className="type-grid">
            {small.map((t) => (
              <Link key={t.id} to={`/activity/new/${t.id}`} className="type-btn sm">
                <span className="type-ico" aria-hidden="true">{t.icon}</span>
                <span className="type-label">{t.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="tools-grid" data-tour="today-tools">
        <Link to="/plots" className="card tool-card tool-card-plots">
          <span className="tool-ico green" aria-hidden="true"><Icon name="map" size={20} /></span>
          <span className="tool-text">
            <b>แผนที่แปลง</b>
            <small>{plots?.length ? `${plots.length} แปลงในสวน` : 'วาดแปลงคำนวณไร่'}</small>
          </span>
        </Link>
        <Link to="/weigh" className="card tool-card tool-card-weigh">
          <span className="tool-ico gold" aria-hidden="true"><Icon name="scale" size={20} /></span>
          <span className="tool-text">
            <b>ชั่งผลผลิต</b>
            <small>หักเข่ง แยกเกรด ออกบิล</small>
          </span>
        </Link>
      </div>

      {showGuestBar && (
        <div className="guest-bar">
          <div className="grow">
            <b>โหมดทดลองใช้ (ข้อมูลเก็บในเครื่องนี้)</b>
            <span className="small muted">สมัครฟรีด้วย Google หรืออีเมลเพื่อสำรองขึ้นคลาวด์และใช้ข้ามเครื่อง</span>
          </div>
          <button type="button" className="btn btn-primary guest-cta" onClick={auth.openAuth}>สมัครฟรี</button>
          <button type="button" className="guest-x" aria-label="ซ่อนแถบนี้" onClick={() => { sessionStorage.setItem('hideGuestBar', '1'); setHideGuestBar(true) }}>×</button>
        </div>
      )}

      <div className="stack-8" data-tour="today-list">
        <div className="row section-head">
          <h2 className="sub-h grow">งานวันนี้{todays.length > 0 ? ` (${todays.length})` : ''}</h2>
          {todayCost > 0 && <span className="small muted num">รวม ฿{money(todayCost)}</span>}
        </div>
        {todays.length === 0 ? (
          <p className="muted small card empty-inline">ยังไม่ได้บันทึกงานวันนี้ กดปุ่มด้านบนได้เลย</p>
        ) : (
          <div className="card card-tight list">{todays.map((s) => <ActivityRow key={s.activity.id} s={s} />)}</div>
        )}
      </div>

      {recent.length > 0 && (
        <div className="stack-8">
          <div className="row section-head">
            <h2 className="sub-h grow">ก่อนหน้านี้</h2>
            <Link to="/history" className="small link">ดูทั้งหมด ›</Link>
          </div>
          <div className="card card-tight list">
            {recent.map((s) => (
              <div key={s.activity.id} className="recent">
                <span className="recent-date small muted">{thaiDate(s.activity.date)}</span>
                <ActivityRow s={s} />
              </div>
            ))}
          </div>
        </div>
      )}
      {summaries.length > 0 && recent.length === 0 && (
        <Link to="/history" className="btn"><Icon name="history" size={18} />ประวัติงานทั้งหมด</Link>
      )}
      {typesOpen && <TypesSheet types={types} gardenId={gardenId} onClose={() => setTypesOpen(false)} />}
    </section>
  )
}
