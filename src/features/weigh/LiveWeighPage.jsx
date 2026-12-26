import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import Icon from '../../components/Icon.jsx'
import { num } from '../../lib/format.js'
import { normalizeRoomCode } from '../../lib/liveWeigh.js'
import { useLiveViewer } from './useLiveBroadcast.js'
import { useUi } from '../../components/ui.jsx'
import {
  isSpeechSupported,
  warmVoices,
  speakThai,
  unlockSpeech,
  stopSpeech,
  formatWeightSpeech,
} from '../../lib/speech.js'

export default function LiveWeighPage() {
  const { code: paramCode } = useParams()
  const navigate = useNavigate()
  const ui = useUi()
  const [input, setInput] = useState(paramCode || '')
  const [voice, setVoice] = useState(false)
  const lastSpokenId = useRef(null)
  const viewer = useLiveViewer(paramCode || '')

  useEffect(() => { warmVoices() }, [])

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
  }

  // อ่านเสียงน้ำหนักอัตโนมัติเมื่อเครื่องชั่งเพิ่มตะกร้าใหม่ (ถ้าผู้ซื้อเปิดเสียงไว้)
  useEffect(() => {
    const added = viewer.payload?.lastAdded
    if (!voice || !added?.id || added.id === lastSpokenId.current) return
    lastSpokenId.current = added.id
    speakThai(formatWeightSpeech(added.netKg, added.gradeName || ''))
  }, [voice, viewer.payload?.lastAdded])

  const submitCode = (e) => {
    e.preventDefault()
    const clean = normalizeRoomCode(input)
    if (clean) navigate(`/weigh/live/${clean}`)
  }

  // หน้ากรอกรหัสห้อง 6 หลัก (เมื่อเปิด /weigh/live โดยไม่มีรหัส)
  if (!viewer.code) {
    const valid = Boolean(normalizeRoomCode(input))
    return (
      <section className="page">
        <div className="row">
          <Link to="/weigh" className="icon-btn back-btn" aria-label="กลับหน้าชั่ง"><Icon name="back" /></Link>
          <h1 className="h-sm grow">ดูจอชั่งสด (2 จอ)</h1>
        </div>

        <form className="card stack-12" onSubmit={submitCode}>
          <h2>กรอกรหัสห้อง 6 หลัก</h2>
          <p className="small muted">รับรหัสห้องจากเครื่องชั่งหลัก หรือสแกน QR Code จากเครื่องชั่งเพื่อดูน้ำหนักสด ๆ แบบเรียลไทม์</p>
          <input
            className="input code-input num"
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            placeholder="เช่น K4M8P2"
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!valid}>
            เชื่อมต่อดูน้ำหนักสด
          </button>
        </form>
      </section>
    )
  }

  const p = viewer.payload
  const rows = []
  if (p?.baskets?.length) {
    for (let i = 0; i < p.baskets.length; i += 5) rows.push(p.baskets.slice(i, i + 5))
  }

  return (
    <section className="page weigh">
      <div className="row weigh-top">
        <Link to="/weigh" className="icon-btn back-btn" aria-label="กลับหน้าชั่ง"><Icon name="back" /></Link>
        <span className={`live-pill ${viewer.status === 'live' && viewer.hostOnline ? 'on' : ''}`}>
          <span className="live-dot" aria-hidden="true" />
          {viewer.status === 'live'
            ? (viewer.hostOnline ? `สด · ห้อง ${viewer.code}` : `เครื่องชั่งพักเชื่อมต่อ · ${viewer.code}`)
            : viewer.status === 'waiting'
              ? `รอเครื่องชั่งส่งข้อมูล · ${viewer.code}`
              : viewer.status === 'error'
                ? 'เชื่อมต่อไม่ได้'
                : 'กำลังเชื่อมต่อ...'}
        </span>
        <span className="grow" />
        <button
          type="button"
          className={`icon-btn icon-pill ${voice ? 'on' : ''}`}
          aria-label={voice ? 'ปิดเสียงอ่าน' : 'เปิดเสียงอ่าน'}
          aria-pressed={voice}
          onClick={toggleVoice}
        >
          <Icon name={voice ? 'speaker' : 'mute'} />
        </button>
      </div>

      {!p ? (
        <div className="card empty">
          <b>กำลังรอสัญญาณจากเครื่องชั่ง</b>
          <p className="small muted">รหัสห้อง <b className="num">{viewer.code}</b> — เมื่อฝั่งเครื่องชั่งเปิดแชร์อยู่ ตัวเลขจะปรากฏที่นี่ทันที</p>
          <Link to="/weigh/live" className="btn">เปลี่ยนรหัสห้อง</Link>
        </div>
      ) : (
        <>
          <div className="scale-display" aria-live="polite">
            <div className="scale-top">
              <span className="scale-pill">{p.crop} · {p.gradeName}</span>
              <span className="scale-tare num">หักเข่ง {num(p.tareKg)} กก.</span>
            </div>
            <span className="scale-sub">น้ำหนักสุทธิหลังหักเข่ง (สด)</span>
            <div className="net"><b className="num">{num(p.netKg)}</b> <span>กก.</span></div>
            <div className="scale-foot num">
              <span>ตาชั่ง {p.display} − {num(p.tareKg)} กก.</span>
              <span>รวม {p.totals.count} เข่ง · {num(p.totals.kg)} กก.</span>
            </div>
          </div>

          {p.lastAdded && (
            <div className="live-added-bar num">
              <span>เข่งล่าสุดที่เพิ่ม:</span>
              <b>+{num(p.lastAdded.netKg)} กก. ({p.lastAdded.gradeName})</b>
            </div>
          )}

          <div className="grid-2 stats">
            <div className="card stat">
              <span>จำนวนเข่งรวม</span>
              <b className="num">{p.totals.count} เข่ง</b>
            </div>
            <div className="card stat">
              <span>น้ำหนักสุทธิรวม</span>
              <b className="num">{num(p.totals.kg)} กก.</b>
            </div>
          </div>

          {p.totals.byGrade?.length > 0 && (
            <div className="card stack-8">
              <h2 className="sub-h">สรุปแยกตามเกรด</h2>
              <div className="live-grades">
                {p.totals.byGrade.map((g) => (
                  <div key={g.name} className="row">
                    <b className="grow">{g.name}</b>
                    <span className="small muted num">{g.count} เข่ง</span>
                    <b className="num">{num(g.kg)} กก.</b>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card stack-8">
            <h2 className="sub-h">รายการตะกร้า ({p.baskets.length})</h2>
            {rows.length === 0 ? (
              <p className="small muted">ยังไม่มีตะกร้าในรอบนี้</p>
            ) : (
              <div className="basket-grid">
                {rows.map((r, ri) => {
                  const rowSum = r.reduce((s, b) => s + b.netKg, 0)
                  return (
                    <div key={ri} className="basket-row">
                      <span className="small muted num">#{ri * 5 + 1}</span>
                      {[0, 1, 2, 3, 4].map((ci) => {
                        const b = r[ci]
                        return (
                          <span key={ci} className={`b-cell b-view num ${b ? '' : 'empty'}`}>
                            {b ? num(b.netKg) : '—'}
                          </span>
                        )
                      })}
                      <b className="b-sum num">{num(rowSum)}</b>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
