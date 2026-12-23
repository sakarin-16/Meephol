import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import QRCode from 'qrcode'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { useUi } from '../../components/ui.jsx'
import { buildLiveShareUrl } from '../../lib/liveWeigh.js'
import { publicOrigin } from '../../config.js'

export default function LiveShareSheet({ live, onClose }) {
  const ui = useUi()
  const [qrUrl, setQrUrl] = useState('')
  const shareUrl = live.roomCode ? buildLiveShareUrl(publicOrigin(), live.roomCode) : ''
  const prettyCode = live.roomCode ? `${live.roomCode.slice(0, 3)} ${live.roomCode.slice(3)}` : ''

  useEffect(() => {
    if (!shareUrl) return
    let active = true
    QRCode.toDataURL(shareUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#163D18', light: '#FFFFFF' },
    }).then((url) => { if (active) setQrUrl(url) }).catch(() => {})
    return () => { active = false }
  }, [shareUrl])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      ui.toast('คัดลอกลิงก์ชั่งสดแล้ว ส่งให้คู่ค้าทาง LINE ได้เลย')
    } catch {
      ui.toast(shareUrl)
    }
  }

  const shareLink = async () => {
    const data = {
      title: 'มีผล — ดูน้ำหนักชั่งสด',
      text: `ดูน้ำหนักชั่งสดแบบเรียลไทม์ (รหัสห้อง ${live.roomCode})`,
      url: shareUrl,
    }
    try {
      if (navigator.share) return await navigator.share(data)
    } catch (e) {
      if (e?.name === 'AbortError') return
    }
    copyLink()
  }

  return (
    <Sheet title="ชั่งดูพร้อมกัน 2 จอ (สด)" onClose={onClose}>
      <div className="live-status-row">
        <span className={`live-pill ${live.status === 'live' ? 'on' : ''}`}>
          <span className="live-dot" aria-hidden="true" />
          {live.status === 'live' ? `กำลังส่งสด · ผู้ชม ${live.viewers} คน` : live.status === 'error' ? 'เชื่อมต่อไม่สำเร็จ' : 'กำลังเปิดห้องชั่งสด...'}
        </span>
      </div>

      <p className="small muted">
        ให้ล้งหรือผู้ซื้อสแกน QR Code ด้านล่าง หรือส่งลิงก์ทาง LINE เพื่อดูน้ำหนักสด ๆ บนมือถือได้ทันทีโดยไม่ต้องสมัครสมาชิก
      </p>

      <div className="qr-card">
        {qrUrl ? <img src={qrUrl} alt={`QR Code ห้อง ${live.roomCode}`} className="qr-img" /> : <div className="qr-placeholder">กำลังสร้าง QR...</div>}
        <span className="small muted">รหัสห้องชั่งสด</span>
        <b className="room-code num">{prettyCode}</b>
      </div>

      <div className="grid-2">
        <button type="button" className="btn btn-primary" onClick={shareLink}>
          <Icon name="share" size={18} />แชร์ลิงก์
        </button>
        <button type="button" className="btn" onClick={copyLink}>
          <Icon name="file" size={18} />คัดลอกลิงก์
        </button>
      </div>

      <Link to={`/weigh/live/${live.roomCode}`} target="_blank" rel="noreferrer" className="btn btn-block">
        เปิดหน้าดูสดในแท็บใหม่ (ทดสอบ)
      </Link>

      <button type="button" className="btn btn-danger btn-block" onClick={() => { live.stopLive(); onClose() }}>
        หยุดแชร์ 2 จอ
      </button>
    </Sheet>
  )
}
