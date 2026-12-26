import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import Icon from '../../components/Icon.jsx'
import { useUi } from '../../components/ui.jsx'
import { db } from '../../db/db.js'
import { money, num, thaiDate, ymd } from '../../lib/format.js'
import { netWeight } from '../../lib/weigh.js'
import { downloadFile, shareOrDownload } from '../../lib/share.js'
import { makeBillPdf, makeBillPng } from './billPdf.js'
import Sheet from '../../components/Sheet.jsx'
import { BillLogoField, DEFAULT_BILL_LOGO, useBillLogo } from './BillLogo.jsx'
import { deleteBill } from './session.js'
import { isIOS } from '../../lib/install.js'

export default function BillView() {
  const { id } = useParams()
  const nav = useNavigate()
  const ui = useUi()
  const bill = useLiveQuery(() => db.bills.get(id), [id])
  const garden = useLiveQuery(() => (bill ? db.gardens.get(bill.gardenId) : null), [bill?.gardenId])
  const ref = useRef()
  const wrapRef = useRef()
  const [busy, setBusy] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pic, setPic] = useState(null) // { file, url } รูปบิลที่สร้างแล้ว รอบันทึก
  const [logoOpen, setLogoOpen] = useState(false)
  const logo = useBillLogo()
  useEffect(() => () => pic && URL.revokeObjectURL(pic.url), [pic])
  // ย่อพรีวิวให้พอดีจอ (ตัวบิลจริงกว้าง 640px เพื่อให้ PDF คมชัด)
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setZoom(Math.min(1, el.clientWidth / 640)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [bill])
  if (bill === undefined) return <section className="page" />
  if (!bill || bill.deletedAt) return <section className="page"><p>ไม่พบบิล</p></section>

  const { snapshot: s, totals: t } = bill
  const d = new Date(bill.createdAt)
  const time = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
  const gradeName = (gid) => s.grades.find((g) => g.id === gid)?.name || ''
  const rows = []
  for (let i = 0; i < s.baskets.length; i += 5) rows.push(s.baskets.slice(i, i + 5))
  const fileName = `บิล-${bill.number}.pdf`

  const pdf = async () => {
    setBusy(true)
    try {
      return await makeBillPdf(ref.current)
    } finally {
      setBusy(false)
    }
  }
  const picture = async () => {
    setBusy(true)
    try {
      const blob = await makeBillPng(ref.current)
      if (!blob) throw new Error('empty')
      const file = new File([blob], `บิล-${bill.number}.png`, { type: 'image/png' })
      setPic({ file, url: URL.createObjectURL(blob) })
    } catch {
      ui.toast('สร้างรูปไม่สำเร็จ ลองอีกครั้ง')
    } finally {
      setBusy(false)
    }
  }
  // แชร์ได้ (https) → เปิดเมนูแชร์ ซึ่งมี "บันทึกรูปภาพ" · ไม่ได้ → ดาวน์โหลดไฟล์
  const savePicture = async () => {
    const r = await shareOrDownload(pic.file, undefined, `บิล ${bill.number}`)
    if (r === 'downloaded') ui.toast(isIOS() ? 'ถ้าไม่เห็นรูปในแอปรูปภาพ ให้กดค้างที่รูปบิลแล้วเลือก "บันทึกไปยังรูปภาพ"' : 'ดาวน์โหลดรูปบิลแล้ว')
  }
  const download = async () => {
    try {
      const blob = await pdf()
      if (!blob) throw new Error('empty')
      downloadFile(new File([blob], fileName, { type: 'application/pdf' }))
    } catch {
      ui.toast('สร้างไฟล์ PDF ไม่สำเร็จ ลองอีกครั้ง')
    }
  }
  const share = async () => {
    try {
      const blob = await pdf()
      if (!blob) throw new Error('empty')
      const file = new File([blob], fileName, { type: 'application/pdf' })
      const r = await shareOrDownload(file, undefined, `บิล ${bill.number}`)
      if (r === 'downloaded') ui.toast('แชร์ไม่ได้ในเครื่องนี้ ดาวน์โหลดไฟล์ PDF ให้แทน')
    } catch {
      ui.toast('สร้างไฟล์ PDF ไม่สำเร็จ ลองอีกครั้ง')
    }
  }

  const removeBill = async () => {
    const ok = await ui.confirm({
      title: `ลบบิล ${bill.number}?`,
      text: 'ข้อมูลบิลนี้จะถูกลบออกจากประวัติและคลาวด์ ไม่สามารถกู้คืนได้',
      ok: 'ลบบิล',
      danger: true,
    })
    if (!ok) return
    await deleteBill(bill.id)
    ui.toast('ลบบิลแล้ว')
    nav('/weigh/bills', { replace: true })
  }

  return (
    <section className="page">
      <div className="row">
        <button className="icon-btn back-btn" onClick={() => nav('/weigh')} aria-label="กลับ"><Icon name="back" /></button>
        <h1 className="h-sm grow">บิล {bill.number}</h1>
      </div>
      <div className="bill-actions">
        <button className="btn" onClick={picture} disabled={busy}><Icon name="image" size={20} />บันทึกเป็นรูป</button>
        <button className="btn" onClick={download} disabled={busy}><Icon name="file" size={20} />ไฟล์ PDF</button>
        <button className="btn btn-primary" onClick={share} disabled={busy}><Icon name="share" size={20} />แชร์ PDF</button>
      </div>

      <div className="bill-wrap" ref={wrapRef}>
        <div className="bill-scale" style={{ zoom }}>
        <div className="bill" ref={ref}>
          <div className="bill-head">
            <button type="button" className="bill-logo-btn" onClick={() => setLogoOpen(true)} aria-label="เปลี่ยนโลโก้หัวบิล">
              <img className="bill-logo" src={logo || DEFAULT_BILL_LOGO} alt="โลโก้" />
            </button>
            <div className="right">
              <b>ใบชั่งน้ำหนัก / บิลซื้อขาย</b>
              <div className="small">เลขที่ {bill.number}</div>
              <div className="small">{thaiDate(ymd(d))} เวลา {time} น.</div>
            </div>
          </div>
          <div className="bill-parties">
            <div><span className="muted small">ผู้ขาย</span><b>{s.seller || garden?.name || '—'}</b></div>
            <div><span className="muted small">ผู้ซื้อ</span><b>{s.buyer || '—'}</b></div>
            <div><span className="muted small">สินค้า</span><b>{s.crop || '—'}</b></div>
            <div><span className="muted small">หักเข่ง</span><b>{num(s.tareKg)} กก./ตะกร้า</b></div>
          </div>
          <table className="bill-table">
            <thead><tr><th>เกรด</th><th className="r">ตะกร้า</th><th className="r">น้ำหนัก (กก.)</th><th className="r">ราคา/กก.</th><th className="r">เป็นเงิน</th></tr></thead>
            <tbody>
              {t.byGrade.map((g) => (
                <tr key={g.gradeId}><td>{g.name}</td><td className="r">{g.count}</td><td className="r">{num(g.kg)}</td><td className="r">{money(g.pricePerKg)}</td><td className="r">{money(g.amount)}</td></tr>
              ))}
            </tbody>
            <tfoot><tr><td>รวม</td><td className="r">{t.count}</td><td className="r">{num(t.kg)}</td><td /><td className="r">{money(t.amount)}</td></tr></tfoot>
          </table>
          <div className="bill-total"><span>ยอดเงินรวม</span><b>{money(t.amount)} บาท</b></div>
          <div className="bill-baskets">
            <b className="small">น้ำหนักสุทธิรายตะกร้า (กก.)</b>
            {rows.map((row, ri) => (
              <div key={ri} className="bb-row">
                <span className="bb-idx">{ri * 5 + 1}–{ri * 5 + row.length}</span>
                {row.map((b) => <span key={b.id} className="bb-cell">{num(netWeight(b.scaleKg, b.tareKg))}<small>{gradeName(b.gradeId)}</small></span>)}
                {Array.from({ length: 5 - row.length }, (_, i) => <span key={i} className="bb-cell" />)}
                <b className="bb-sum">{num(row.reduce((a, b) => a + netWeight(b.scaleKg, b.tareKg), 0))}</b>
              </div>
            ))}
          </div>
          {s.note && <p className="small">หมายเหตุ: {s.note}</p>}
          <div className="bill-sign"><span>ลงชื่อผู้ขาย ....................................</span><span>ลงชื่อผู้ซื้อ ....................................</span></div>
          <p className="bill-foot">ออกโดยแอป มีผล</p>
        </div>
        </div>
      </div>
      <button type="button" className="btn" onClick={() => setLogoOpen(true)}><Icon name="image" size={18} />เปลี่ยนโลโก้หัวบิล</button>
      <Link to="/weigh" className="btn btn-gold btn-block">เริ่มชั่งรอบใหม่</Link>
      <button type="button" className="btn btn-danger btn-block" onClick={removeBill} disabled={busy}>
        <Icon name="trash" size={18} />ลบบิลนี้
      </button>

      {logoOpen && (
        <Sheet title="โลโก้หัวบิล" onClose={() => setLogoOpen(false)}>
          <BillLogoField />
        </Sheet>
      )}
      {pic && (
        <Sheet title="รูปบิล" onClose={() => setPic(null)}
          footer={<button className="btn btn-primary btn-block btn-lg" onClick={savePicture}><Icon name="share" size={20} />บันทึกลงเครื่อง</button>}>
          <img className="bill-pic" src={pic.url} alt={`รูปบิล ${bill.number}`} />
          <p className="small muted">กด "บันทึกลงเครื่อง" แล้วเลือก "บันทึกรูปภาพ" หรือกดค้างที่รูปแล้วเลือกบันทึกก็ได้</p>
        </Sheet>
      )}
    </section>
  )
}
