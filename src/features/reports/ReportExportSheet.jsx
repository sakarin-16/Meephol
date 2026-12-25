import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { useUi } from '../../components/ui.jsx'
import { formatArea } from '../../lib/area.js'
import { money, thaiDate, todayLocal } from '../../lib/format.js'
import { isIOS } from '../../lib/install.js'
import { buildReportCsv } from '../../lib/reportUtils.js'
import { downloadFile, shareOrDownload } from '../../lib/share.js'
import { trackEvent } from '../../lib/analytics.js'
import { makeBillPdf, makeBillPng } from '../weigh/billPdf.js'

function safeSlug(s) {
  return String(s || 'report').replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'report'
}

export default function ReportExportSheet({
  gardenName,
  rangeLabel,
  range,
  rep,
  buysTotal,
  deltaText,
  breakdown,
  topProducts,
  lines,
  activities,
  types,
  products,
  plotsAll,
  colorOfCat,
  onClose,
}) {
  const ui = useUi()
  const cardRef = useRef(null)
  const wrapRef = useRef(null)
  const [zoom, setZoom] = useState(1)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const updateZoom = () => setZoom(Math.min(1, el.clientWidth / 640))
    updateZoom()
    const ro = new ResizeObserver(updateZoom)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const slug = safeSlug(`รายงาน-${gardenName}-${rangeLabel}`)
  const visiblePlots = rep.rows.filter((r) => r.total > 0 || !r.deleted)

  const handlePng = async () => {
    if (!cardRef.current) return
    setBusy(true)
    try {
      const blob = await makeBillPng(cardRef.current)
      if (!blob) throw new Error('empty')
      const file = new File([blob], `${slug}.png`, { type: 'image/png' })
      const r = await shareOrDownload(file, undefined, `รายงานต้นทุน ${rangeLabel}`)
      if (r !== 'cancelled') trackEvent('report_exported', { format: 'png' })
      if (r === 'downloaded') {
        ui.toast(isIOS() ? 'ดาวน์โหลดรูปสรุปรายงานแล้ว' : 'บันทึกรูปสรุปรายงานแล้ว')
      }
    } catch {
      ui.toast('สร้างรูปไม่สำเร็จ ลองอีกครั้ง')
    } finally {
      setBusy(false)
    }
  }

  const handlePdf = async () => {
    if (!cardRef.current) return
    setBusy(true)
    try {
      const blob = await makeBillPdf(cardRef.current)
      if (!blob) throw new Error('empty')
      const file = new File([blob], `${slug}.pdf`, { type: 'application/pdf' })
      const r = await shareOrDownload(file, undefined, `รายงานต้นทุน ${rangeLabel}`)
      if (r !== 'cancelled') trackEvent('report_exported', { format: 'pdf' })
      if (r === 'downloaded') ui.toast('ดาวน์โหลดไฟล์ PDF แล้ว')
    } catch {
      ui.toast('สร้างไฟล์ PDF ไม่สำเร็จ ลองอีกครั้ง')
    } finally {
      setBusy(false)
    }
  }

  const handleCsv = async () => {
    const csv = buildReportCsv({
      gardenName,
      rangeLabel,
      buysTotal,
      rep,
      lines,
      from: range.from,
      to: range.to,
      activities,
      types,
      products,
      plots: plotsAll,
    })
    const file = new File([csv], `${slug}.csv`, { type: 'text/csv;charset=utf-8' })
    downloadFile(file)
    trackEvent('report_exported', { format: 'csv' })
    ui.toast('ดาวน์โหลดไฟล์ CSV แล้ว (เปิดใน Excel / Google Sheets ได้เลย)')
  }

  return (
    <Sheet title="แชร์ / ส่งออกรายงาน" wide onClose={onClose}>
      <div className="bill-actions">
        <button type="button" className="btn btn-primary" onClick={handlePng} disabled={busy}>
          <Icon name="image" size={20} />
          {busy ? 'กำลังสร้าง...' : 'แชร์ / รูปภาพ'}
        </button>
        <button type="button" className="btn" onClick={handlePdf} disabled={busy}>
          <Icon name="file" size={20} />
          ไฟล์ PDF
        </button>
        <button type="button" className="btn" onClick={handleCsv} disabled={busy}>
          <Icon name="share" size={20} />
          CSV (Excel)
        </button>
      </div>

      <p className="small muted">พรีวิวการ์ดสรุปรายงาน (สำหรับส่งเข้า LINE หรือเก็บเป็น PDF):</p>

      <div className="bill-wrap" ref={wrapRef}>
        <div className="bill-scale" style={{ zoom }}>
          <div className="bill report-card-export" ref={cardRef}>
            <div className="bill-head">
              <img className="bill-logo" src="/brand/logo.png" alt="มีผล" />
              <div className="right">
                <b>รายงานสรุปต้นทุนสวน</b>
                <div>{gardenName}</div>
                <div className="muted small">{rangeLabel}</div>
              </div>
            </div>

            <div className="bill-total">
              <div>
                <div>ต้นทุนทั้งหมด</div>
                {deltaText && <div className="muted small">{deltaText}</div>}
                <div className="muted small">ซื้อของเข้า {money(buysTotal)} บาท</div>
              </div>
              <b className="num">{money(rep.total)} บ.</b>
            </div>

            {breakdown.items.length > 0 && (
              <div>
                <h3 className="exp-h">สัดส่วนค่าใช้จ่ายตามหมวด</h3>
                <table className="bill-table">
                  <thead>
                    <tr>
                      <th>หมวด</th>
                      <th className="r">สัดส่วน</th>
                      <th className="r">จำนวนเงิน (บ.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {breakdown.items.map((it, i) => (
                      <tr key={it.category}>
                        <td>
                          <span className="exp-dot" style={{ background: colorOfCat(it.category, i) }} />
                          {it.category}
                        </td>
                        <td className="r">{it.pct}%</td>
                        <td className="r">{money(it.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {visiblePlots.length > 0 && (
              <div>
                <h3 className="exp-h">ต้นทุนต่อแปลง</h3>
                <table className="bill-table">
                  <thead>
                    <tr>
                      <th>แปลง</th>
                      <th>พื้นที่</th>
                      <th className="r">บาท/ไร่</th>
                      <th className="r">รวม (บ.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePlots.map((r) => (
                      <tr key={r.plotId}>
                        <td>{r.deleted ? `${r.name} (ลบแล้ว)` : r.name}</td>
                        <td className="muted">{r.plotId === '__garden' ? 'ส่วนกลาง' : formatArea(r.areaSqm)}</td>
                        <td className="r">{r.perRai != null ? money(r.perRai) : '—'}</td>
                        <td className="r"><b>{money(r.total)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {topProducts.length > 0 && (
              <div>
                <h3 className="exp-h">สินค้าที่ใช้ต้นทุนสูงสุด</h3>
                <table className="bill-table">
                  <tbody>
                    {topProducts.map((p, idx) => (
                      <tr key={p.productId}>
                        <td>{idx + 1}. {p.name} <span className="muted small">({p.uses} ครั้ง)</span></td>
                        <td className="r"><b>{money(p.total)} บ.</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="bill-foot">
              พิมพ์เมื่อ {thaiDate(todayLocal())} · แอป มีผล (สมุดบันทึกสวน)
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  )
}
