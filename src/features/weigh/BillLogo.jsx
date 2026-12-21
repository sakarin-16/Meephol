import { useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db.js'
import { setSetting } from '../../db/repo.js'
import { useUi } from '../../components/ui.jsx'
import { imageFileToLogo } from '../../lib/logo.js'

export const DEFAULT_BILL_LOGO = '/brand/logo-print.png'

/** โลโก้หัวบิลที่เลือกไว้ (data URL) หรือ null = ใช้โลโก้มีผล · undefined ระหว่างโหลด */
export function useBillLogo() {
  return useLiveQuery(async () => (await db.settings.get('billLogo'))?.value ?? null, [])
}

// ช่องเลือกโลโก้หัวบิล: รูปตัวอย่าง + ปุ่มเลือกรูป + ปุ่มกลับไปใช้โลโก้มีผล
export function BillLogoField() {
  const ui = useUi()
  const logo = useBillLogo()
  const input = useRef(null)
  const pick = async (file) => {
    if (!file) return
    try {
      await setSetting('billLogo', await imageFileToLogo(file))
      ui.toast('เปลี่ยนโลโก้หัวบิลแล้ว')
    } catch {
      ui.toast('อ่านรูปนี้ไม่ได้ ลองเลือกรูปอื่น (PNG หรือ JPG)')
    }
  }
  return (
    <div className="field">
      <span>โลโก้หัวบิล</span>
      <div className="logo-field">
        <img src={logo || DEFAULT_BILL_LOGO} alt="โลโก้หัวบิล" />
        <div className="logo-actions">
          <button type="button" className="btn" onClick={() => input.current.click()}>เลือกรูปโลโก้</button>
          {logo && <button type="button" className="btn btn-ghost small" onClick={() => setSetting('billLogo', null)}>ใช้โลโก้มีผล</button>}
        </div>
      </div>
      <small className="hint">ใช้รูปโลโก้ร้านหรือสวนของคุณ พื้นใส (PNG) จะดูดีที่สุด ใช้กับบิลทุกใบ รวมถึงบิลเก่า</small>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; pick(f) }} />
    </div>
  )
}
