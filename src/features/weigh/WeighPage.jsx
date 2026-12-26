import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { Field, NumberInput, toNum, useUi } from '../../components/ui.jsx'
import { num } from '../../lib/format.js'
import { pressKey, netWeight, canAdd, sessionTotals } from '../../lib/weigh.js'
import { getSetting, setSetting } from '../../db/repo.js'
import Keypad from './Keypad.jsx'
import { BillLogoField } from './BillLogo.jsx'
import BasketTable from './BasketTable.jsx'
import LiveShareSheet from './LiveShareSheet.jsx'
import { useLiveHost } from './useLiveBroadcast.js'
import { useOpenSession } from './useSession.js'
import { addBasket, patchSession } from './session.js'
import { uuid } from '../../lib/uuid.js'
import { trackEvent } from '../../lib/analytics.js'
import {
  isSpeechSupported,
  warmVoices,
  speakThai,
  unlockSpeech,
  stopSpeech,
  formatWeightSpeech,
} from '../../lib/speech.js'

export default function WeighPage() {
  const s = useOpenSession()
  const ui = useUi()
  const [display, setDisplay] = useState('0')
  const [lastAdded, setLastAdded] = useState(null)
  const [sheet, setSheet] = useState(null) // 'settings' | 'grade' | 'table' | 'live'
  const [voice, setVoice] = useState(false)
  const sRef = useRef(s)
  sRef.current = s
  const displayRef = useRef(display)
  displayRef.current = display
  const addingRef = useRef(false)

  const live = useLiveHost(s, display, lastAdded)

  useEffect(() => {
    warmVoices()
    getSetting('weighVoice', false).then(setVoice)
  }, [])

  const toggleVoice = () => {
    const next = !voice
    if (next) {
      if (!isSpeechSupported()) {
        ui.toast('เบราว์เซอร์นี้ไม่รองรับเสียงพูด แนะนำเปิดผ่าน Chrome หรือ Safari')
        return
      }
      unlockSpeech('เปิดเสียงแล้ว')
    } else {
      stopSpeech()
    }
    setVoice(next)
    setSetting('weighVoice', next)
  }

  const add = useCallback(async () => {
    const cur = sRef.current
    if (!cur || addingRef.current) return
    const scale = toNum(displayRef.current)
    const net = netWeight(scale, cur.tareKg)
    if (!canAdd(net)) return
    addingRef.current = true
    const gName = (cur.grades.find((g) => g.id === cur.currentGradeId) || cur.grades[0])?.name || 'เกรด A'
    // เรียกพูดแบบ synchronous ก่อน await เพื่อให้ผ่าน user-gesture lock บน iOS Safari / มือถือ
    if (voice) speakThai(formatWeightSpeech(net))
    displayRef.current = '0'
    setDisplay('0')
    try {
      const added = await addBasket(cur.id, scale)
      if (added) {
        setLastAdded({ id: uuid(), netKg: net, gradeName: gName, at: Date.now() })
      }
    } finally {
      addingRef.current = false
    }
  }, [voice])

  // คีย์บอร์ดจริง: ตัวเลข จุด ลบ และ Enter
  useEffect(() => {
    const onKey = (e) => {
      if (sheet || e.target.closest?.('input, textarea, select')) return
      if (/^[0-9.]$/.test(e.key)) setDisplay((d) => pressKey(d, e.key))
      else if (e.key === 'Backspace') setDisplay((d) => pressKey(d, 'del'))
      else if (e.key === 'Enter') { e.preventDefault(); add() }
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [add, sheet])

  if (!s) return <section className="page" />
  const grade = s.grades.find((g) => g.id === s.currentGradeId) || s.grades[0]
  const scale = toNum(display)
  const net = netWeight(scale, s.tareKg)
  const t = sessionTotals(s)
  const last5 = s.baskets.slice(-5).reverse()
  const gradeName = (id) => s.grades.find((g) => g.id === id)?.name || '—'
  const gradeCount = (id) => s.baskets.filter((b) => b.gradeId === id).length

  const tapGrade = (g) => (g.id === s.currentGradeId ? setSheet({ kind: 'grade', grade: g }) : patchSession(s.id, { currentGradeId: g.id }))
  const addGrade = async () => {
    const g = { id: uuid(), name: `เกรด ${String.fromCharCode(65 + s.grades.length)}`, pricePerKg: '' }
    await patchSession(s.id, { grades: [...s.grades, g], currentGradeId: g.id })
    setSheet({ kind: 'grade', grade: g })
  }

  const openLiveShare = () => {
    if (!live.roomCode) {
      live.startLive()
      trackEvent('weigh_live_started')
    }
    setSheet({ kind: 'live' })
  }

  return (
    <section className="page weigh">
      {live.cloudEnabled && (
        <div className="weigh-modes" role="group" aria-label="โหมดการชั่ง" data-tour="weigh-modes">
          <button type="button" className={`mode-btn ${!live.roomCode ? 'on' : ''}`} onClick={() => live.roomCode && live.stopLive()}>
            จดคนเดียว
          </button>
          <button type="button" className={`mode-btn ${live.roomCode ? 'on live' : ''}`} onClick={openLiveShare}>
            {live.roomCode && <span className="live-dot" aria-hidden="true" />}
            {live.roomCode ? `ชั่งสด (${live.viewers})` : 'ชั่งดูพร้อมกัน'}
          </button>
          <Link to="/weigh/live" className="mode-btn">
            ดูจอสด
          </Link>
        </div>
      )}

      <div className="row weigh-top">
        <button className="chip chip-soft" data-tour="weigh-settings" onClick={() => setSheet({ kind: 'settings' })}>
          <span>{s.crop || 'ผลผลิต'} · หักเข่ง {num(s.tareKg)} กก.</span>
          <Icon name="edit" size={14} />
        </button>
        <span className="grow" />
        <button type="button" className={`weigh-pill ${voice ? 'on' : ''}`} aria-label={voice ? 'ปิดเสียงอ่าน' : 'เปิดเสียงอ่าน'} aria-pressed={voice}
          onClick={toggleVoice}>
          <Icon name={voice ? 'speaker' : 'mute'} size={17} />
          <span>เสียง</span>
        </button>
        <Link to="/weigh/bills" className="weigh-pill">
          <Icon name="file" size={17} />
          <span>บิลเก่า</span>
        </Link>
      </div>

      <div className="type-chips" data-tour="weigh-grades">
        {s.grades.map((g) => {
          const active = g.id === s.currentGradeId
          const cnt = gradeCount(g.id)
          return (
            <button key={g.id} className={`chip ${active ? 'on' : ''}`} onClick={() => tapGrade(g)}>
              <span>{g.name}{cnt > 0 ? ` (${cnt})` : ''}</span>
              {active && <Icon name="edit" size={14} />}
            </button>
          )
        })}
        <button className="chip chip-add" onClick={addGrade}><Icon name="plus" size={16} />เพิ่มเกรด</button>
      </div>

      <div className="scale-display" data-tour="weigh-display" aria-live="polite">
        <div className="scale-top">
          <span className="scale-pill">{s.crop || 'ผลผลิต'} · {grade?.name}</span>
          <span className="scale-tare num">หักเข่ง {num(s.tareKg)} กก.</span>
        </div>
        <span className="scale-sub">น้ำหนักสุทธิหลังหักเข่ง</span>
        <div className="net"><b className="num">{num(net)}</b> <span>กก.</span></div>
        <div className="scale-foot num">
          <span>ตาชั่ง {display} − {num(s.tareKg)} กก.</span>
          <span>รวม {t.count} เข่ง · {num(t.kg)} กก.</span>
        </div>
      </div>

      <div className="last5">
        {last5.length === 0 ? <span className="muted small">ยังไม่มีตะกร้าในรอบนี้</span> : last5.map((b, i) => (
          <button
            key={b.id}
            type="button"
            className={`last-chip ${i === 0 ? 'newest' : ''}`}
            title="แตะเพื่อดูหรือแก้ไขตะกร้า"
            onClick={() => setSheet({ kind: 'table' })}
          >
            {num(netWeight(b.scaleKg, b.tareKg))}
            <small>{gradeName(b.gradeId)}</small>
          </button>
        ))}
      </div>

      <div className="card keypad-card">
        <Keypad onKey={(k) => setDisplay((d) => pressKey(d, k))} />
        <div className="weigh-actions">
          <button className="btn btn-leaf btn-lg add-btn" disabled={!canAdd(net)} onClick={add}>
            <Icon name="plus" />เพิ่มตะกร้า{canAdd(net) ? ` · ${num(net)}` : ''}
          </button>
          <Link to="/weigh/summary" className={`btn btn-primary btn-lg ${t.count ? '' : 'disabled'}`} aria-disabled={!t.count} onClick={(e) => !t.count && e.preventDefault()}>
            สรุป / ออกบิล
          </Link>
        </div>
      </div>

      <div className="weigh-foot" data-tour="weigh-foot">
        <button className="btn btn-block" onClick={() => setSheet({ kind: 'table' })}>
          <span className="num">ดูรายการทั้งหมด · {t.count} ตะกร้า ({num(t.kg)} กก.)</span>
        </button>
      </div>

      {sheet?.kind === 'live' && <LiveShareSheet live={live} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'table' && (
        <Sheet title={`ตะกร้าทั้งหมด (${t.count})`} onClose={() => setSheet(null)}>
          <BasketTable session={s} />
        </Sheet>
      )}
      {sheet?.kind === 'settings' && <SettingsSheet s={s} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'grade' && (
        <GradeSheet s={s} grade={sheet.grade} onClose={() => setSheet(null)}
          onDelete={async () => {
            if (s.grades.length === 1) return ui.toast('ต้องมีอย่างน้อย 1 เกรด')
            if (s.baskets.some((b) => b.gradeId === sheet.grade.id)) return ui.toast('เกรดนี้มีตะกร้าแล้ว ย้ายหรือลบตะกร้าก่อน')
            const grades = s.grades.filter((g) => g.id !== sheet.grade.id)
            await patchSession(s.id, { grades, currentGradeId: grades[0].id })
            setSheet(null)
          }} />
      )}
    </section>
  )
}

function SettingsSheet({ s, onClose }) {
  const ui = useUi()
  const [crop, setCrop] = useState(s.crop || '')
  const [tare, setTare] = useState(String(s.tareKg ?? 0))
  const save = async () => {
    await patchSession(s.id, { crop: crop.trim(), tareKg: toNum(tare) })
    onClose()
  }
  const discard = async () => {
    const ok = await ui.confirm({ title: 'ล้างรอบชั่งนี้?', text: `ตะกร้าที่ชั่งไว้ ${s.baskets.length} ใบจะหายทั้งหมด`, ok: 'ล้างรอบ', danger: true })
    if (!ok) return
    await patchSession(s.id, { baskets: [] })
    onClose()
  }
  return (
    <Sheet title="ตั้งค่าการชั่ง" onClose={onClose} footer={<button className="btn btn-primary btn-block btn-lg" onClick={save}>บันทึก</button>}>
      <Field label="ผลผลิต / พันธุ์"><input value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="ทุเรียนหมอนทอง" /></Field>
      <Field label="น้ำหนักเข่ง/ตะกร้า (กก.)" hint="หักออกจากทุกตะกร้าที่ชั่งหลังจากนี้ ตะกร้าที่ชั่งไปแล้วไม่เปลี่ยน">
        <NumberInput value={tare} onChange={setTare} />
      </Field>
      <BillLogoField />
      {s.baskets.length > 0 && <button className="btn btn-danger" onClick={discard}>ล้างรอบชั่งนี้</button>}
    </Sheet>
  )
}

function GradeSheet({ s, grade, onClose, onDelete }) {
  const [name, setName] = useState(grade.name)
  const save = async () => {
    if (!name.trim()) return
    await patchSession(s.id, { grades: s.grades.map((g) => (g.id === grade.id ? { ...g, name: name.trim() } : g)) })
    onClose()
  }
  return (
    <Sheet title="แก้ชื่อเกรด" onClose={onClose}
      footer={<><button className="btn btn-danger" onClick={onDelete}>ลบเกรด</button><button className="btn btn-primary grow btn-lg" onClick={save}>บันทึก</button></>}>
      <Field label="ชื่อเกรด"><input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
    </Sheet>
  )
}
